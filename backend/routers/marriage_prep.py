"""
Marriage Prep router.

Admin owns the curriculum (modules) and approves couples + signs off at the end.
Couples enrol publicly, work through modules, log reflections, request sign-off.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr
from sqlalchemy import select, desc, and_
from sqlalchemy.ext.asyncio import AsyncSession
import io

from database import get_db
from models.user import User
from models.marriage_prep import MarriagePrepModule, MarriagePrepCouple, MarriagePrepProgress, MarriagePrepModuleResource
from services.asked import day, tell_office
from utils.dependencies import get_admin_user, get_current_active_user
from utils.rate_limit import rate_limit

router = APIRouter(prefix="/api/marriage-prep", tags=["Marriage Prep"])

MAX_RESOURCE_FILE_BYTES = 25 * 1024 * 1024   # 25 MB hard cap — matches /downloads


async def _resources_by_module(db: AsyncSession, module_ids: list[str]) -> dict[str, list[dict]]:
    if not module_ids:
        return {}
    res = await db.execute(
        select(MarriagePrepModuleResource)
        .where(MarriagePrepModuleResource.module_id.in_(module_ids))
        .order_by(MarriagePrepModuleResource.created_at)
    )
    out: dict[str, list[dict]] = {mid: [] for mid in module_ids}
    for r in res.scalars().all():
        out.setdefault(r.module_id, []).append(_resource(r))
    return out


# ── Public: modules + couple flow ──────────────────────────────────────────

@router.get("/modules")
async def list_modules(db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(MarriagePrepModule).where(MarriagePrepModule.is_published == True).order_by(MarriagePrepModule.week_number)  # noqa: E712
    )
    modules = res.scalars().all()
    by_module = await _resources_by_module(db, [m.id for m in modules])
    return [_module(m, by_module.get(m.id, [])) for m in modules]


class CoupleIn(BaseModel):
    partner_a_name:     str
    partner_a_email:    EmailStr
    partner_b_name:     str
    partner_b_email:    Optional[EmailStr] = None
    intended_wedding_date: Optional[datetime] = None


def _public_base() -> str:
    """Public site origin for links baked into emails and QR codes. Guards
    against a misconfigured FRONTEND_URL (config default is localhost:3000):
    a printed certificate whose QR encodes localhost is unscannable from any
    phone, so anything that leaves the building falls back to letw.org."""
    from config import settings
    base = (settings.FRONTEND_URL or "").rstrip("/")
    if not base or "localhost" in base or "127.0.0.1" in base:
        return "https://letw.org"
    return base


@router.post("/enrol", status_code=201)
async def enrol_couple(
    body: CoupleIn,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _rl=Depends(rate_limit(5, 600, "marriage-prep")),
):
    c = MarriagePrepCouple(**body.model_dump())
    db.add(c)
    await db.commit()
    await db.refresh(c)

    # Welcome email with the couple's portal link — the UUID link is their
    # access credential, so mailing it means they can always find their way
    # back to the course. Best-effort: mail hiccups never block enrolment.
    portal_url = f"{_public_base()}/marriage-prep/journey/{c.id}"
    # Their private video room — same room the pastor joins; handed over now so
    # they can jump into a call without opening the portal first.
    jitsi_domain = "meet.jit.si"
    try:
        from models.ministry_content import MinistryContent
        row = (await db.execute(select(MinistryContent).where(MinistryContent.key == "marriage-prep-page"))).scalar_one_or_none()
        if row and isinstance(row.content, dict) and row.content.get("jitsi_domain"):
            jitsi_domain = str(row.content["jitsi_domain"]).strip() or "meet.jit.si"
    except Exception:
        pass
    join_url = f"https://{jitsi_domain}/LETW-MarriagePrep-{c.id}"
    try:
        from services.email_service import send_marriage_prep_enrolled_email
        for addr in {c.partner_a_email, c.partner_b_email}:
            if addr:
                await send_marriage_prep_enrolled_email(
                    to_email=addr,
                    partner_a=c.partner_a_name, partner_b=c.partner_b_name,
                    portal_url=portal_url, join_url=join_url,
                )
    except Exception as e:
        print(f"[marriage-prep] enrolment email failed: {type(e).__name__}: {e}", flush=True)
    couple = f"{c.partner_a_name} and {c.partner_b_name}"
    await tell_office(
        background, f"[Marriage preparation] {couple} have enrolled",
        f"{couple} have started marriage preparation. Please give them a counsellor.",
        {"Wedding": day(c.intended_wedding_date.date()) if c.intended_wedding_date else None,
         c.partner_a_name: c.partner_a_email, c.partner_b_name: c.partner_b_email},
        page="/admin/marriage-prep", reply_to=c.partner_a_email)

    out = _couple(c)
    out["portal_url"] = portal_url
    return out


class ProgressIn(BaseModel):
    couple_id:   str
    module_id:   str
    reflections: Optional[str] = None
    completed:   bool = True


@router.post("/progress")
async def log_progress(body: ProgressIn, db: AsyncSession = Depends(get_db)):
    # Validate FKs.
    if not (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == body.couple_id))).scalar_one_or_none():
        raise HTTPException(404, "Couple not found")
    if not (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == body.module_id))).scalar_one_or_none():
        raise HTTPException(404, "Module not found")
    # Upsert.
    existing = (await db.execute(
        select(MarriagePrepProgress)
        .where(and_(MarriagePrepProgress.couple_id == body.couple_id, MarriagePrepProgress.module_id == body.module_id))
    )).scalar_one_or_none()
    if existing:
        existing.reflections = body.reflections
        existing.completed_at = datetime.utcnow() if body.completed else None
    else:
        existing = MarriagePrepProgress(
            couple_id=body.couple_id, module_id=body.module_id,
            reflections=body.reflections,
            completed_at=datetime.utcnow() if body.completed else None,
        )
        db.add(existing)
    # If we just completed the last module, move couple to in_progress→completed
    # only the pastor sign-off transitions to completed, but flip in_progress now.
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == body.couple_id))).scalar_one()
    if c.status == "enrolled":
        c.status = "in_progress"
    await db.commit()
    await db.refresh(existing)
    return _progress(existing)


@router.get("/couples/{couple_id}/progress")
async def get_couple_progress(couple_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(MarriagePrepProgress).where(MarriagePrepProgress.couple_id == couple_id))
    return [_progress(p) for p in res.scalars().all()]


@router.get("/couples/{couple_id}")
async def get_couple_public(couple_id: str, db: AsyncSession = Depends(get_db)):
    """Public capability-link lookup for the couple portal. The UUID is
    unguessable, so knowing it is the access credential — same model as the
    certificate page. Only non-sensitive fields are returned."""
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    pastor_name = None
    if c.assigned_pastor_user_id:
        u = (await db.execute(select(User).where(User.id == c.assigned_pastor_user_id))).scalar_one_or_none()
        pastor_name = u.name if u else None
    return {
        "id": c.id,
        "partner_a_name": c.partner_a_name,
        "partner_b_name": c.partner_b_name,
        "intended_wedding_date": c.intended_wedding_date,
        "status": c.status,
        "pastor_signed_off": c.pastor_signed_off,
        "assigned_pastor_name": pastor_name,
        "session_at": c.session_at.isoformat() if c.session_at else None,
        "session_note": c.session_note,
    }


# ── Admin: modules CRUD + sign-off ─────────────────────────────────────────

class ModuleIn(BaseModel):
    week_number:  int
    title:        str
    summary:      Optional[str] = None
    body_html:    Optional[str] = None
    scripture:    Optional[str] = None
    homework:     Optional[str] = None
    is_published: bool = True


@router.post("/admin/modules", status_code=201)
async def create_module(body: ModuleIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    m = MarriagePrepModule(**body.model_dump())
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return _module(m)


@router.put("/admin/modules/{module_id}")
async def update_module(module_id: str, body: ModuleIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    m = (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == module_id))).scalar_one_or_none()
    if not m:
        raise HTTPException(404, "Module not found")
    for k, v in body.model_dump().items():
        setattr(m, k, v)
    await db.commit()
    await db.refresh(m)
    return _module(m)


@router.delete("/admin/modules/{module_id}")
async def delete_module(module_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    m = (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == module_id))).scalar_one_or_none()
    if m:
        await db.delete(m)
        await db.commit()
    return {"deleted": 1 if m else 0}


# ── Admin: per-module resources (link / PDF / document) ────────────────────

@router.post("/admin/modules/{module_id}/resources/url", status_code=201)
async def add_module_resource_url(
    module_id: str,
    title: str = Form(...),
    external_url: str = Form(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    if not (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == module_id))).scalar_one_or_none():
        raise HTTPException(404, "Module not found")
    r = MarriagePrepModuleResource(module_id=module_id, title=title, kind="url", external_url=external_url)
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return _resource(r)


@router.post("/admin/modules/{module_id}/resources/video", status_code=201)
async def add_module_resource_video(
    module_id: str,
    title: str = Form(...),
    video_url: str = Form(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    """A YouTube/Vimeo link, stored the same way as a plain URL resource but
    tagged kind='video' so the frontend renders an embedded player instead
    of a bare link."""
    if not (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == module_id))).scalar_one_or_none():
        raise HTTPException(404, "Module not found")
    r = MarriagePrepModuleResource(module_id=module_id, title=title, kind="video", external_url=video_url)
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return _resource(r)


@router.post("/admin/modules/{module_id}/resources/file", status_code=201)
async def add_module_resource_file(
    module_id: str,
    title: str = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    """Accepts a PDF, Word doc, or any other document — same 25MB cap and
    binary-in-Postgres storage as /downloads."""
    if not (await db.execute(select(MarriagePrepModule).where(MarriagePrepModule.id == module_id))).scalar_one_or_none():
        raise HTTPException(404, "Module not found")
    data = await file.read()
    if len(data) > MAX_RESOURCE_FILE_BYTES:
        raise HTTPException(413, f"File exceeds {MAX_RESOURCE_FILE_BYTES // (1024 * 1024)} MB. Use a URL instead.")
    r = MarriagePrepModuleResource(
        module_id=module_id, title=title, kind="file", file_data=data,
        file_name=file.filename or "untitled",
        file_mime_type=file.content_type or "application/octet-stream",
        file_size=len(data),
    )
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return _resource(r)


@router.delete("/admin/modules/resources/{resource_id}")
async def delete_module_resource(resource_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    r = (await db.execute(select(MarriagePrepModuleResource).where(MarriagePrepModuleResource.id == resource_id))).scalar_one_or_none()
    if r:
        await db.delete(r)
        await db.commit()
    return {"deleted": 1 if r else 0}


@router.get("/modules/resources/{resource_id}/file")
async def stream_module_resource_file(resource_id: str, db: AsyncSession = Depends(get_db)):
    """Public — curriculum previews and the couple portal are both public
    (capability-link, no auth), so an attached PDF/document is fetchable the
    same way the page that shows it already is."""
    r = (await db.execute(select(MarriagePrepModuleResource).where(MarriagePrepModuleResource.id == resource_id))).scalar_one_or_none()
    if not r or r.kind != "file" or not r.file_data:
        raise HTTPException(404, "Not found")
    safe_name = (r.file_name or f"{r.id}.bin").replace('"', "")
    mime = r.file_mime_type or "application/octet-stream"
    return StreamingResponse(
        io.BytesIO(r.file_data),
        media_type=mime,
        headers={
            "Content-Disposition": f'inline; filename="{safe_name}"',
            "Cache-Control": "public, max-age=86400",
        },
    )


@router.get("/admin/pastors")
async def list_pastors(q: Optional[str] = None, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """Counselors/pastors who can be assigned to shepherd a couple. With no
    search, returns the default staff pool (admins, moderators, mentors). With a
    search query the admin can assign ANY active member as a counselor —
    assignment is just a label; only admins can sign off."""
    from models.user import UserRole, UserStatus
    from sqlalchemy import or_, func as sql_func
    term = (q or "").strip().lower()
    if len(term) >= 2:
        like = f"%{term}%"
        query = select(User).where(
            User.status == UserStatus.ACTIVE,
            or_(sql_func.lower(User.name).like(like), sql_func.lower(User.email).like(like)),
        ).order_by(User.name).limit(30)
    else:
        query = select(User).where(
            User.role.in_([UserRole.ADMIN, UserRole.MODERATOR, UserRole.MENTOR]),
            User.status == UserStatus.ACTIVE,
        ).order_by(User.name)
    res = await db.execute(query)
    return [{"id": u.id, "name": u.name, "email": u.email, "role": u.role.value if hasattr(u.role, "value") else str(u.role)} for u in res.scalars().all()]


async def _pastor_names(db: AsyncSession, ids: list[str]) -> dict[str, str]:
    ids = [i for i in set(ids) if i]
    if not ids:
        return {}
    res = await db.execute(select(User).where(User.id.in_(ids)))
    return {u.id: u.name for u in res.scalars().all()}


@router.get("/admin/couples")
async def list_couples_admin(status: Optional[str] = None, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    q = select(MarriagePrepCouple).order_by(desc(MarriagePrepCouple.created_at))
    if status:
        q = q.where(MarriagePrepCouple.status == status)
    res = await db.execute(q.limit(500))
    couples = res.scalars().all()
    names = await _pastor_names(db, [c.assigned_pastor_user_id for c in couples])
    return [_couple(c, pastor_name=names.get(c.assigned_pastor_user_id)) for c in couples]


class AssignPastorIn(BaseModel):
    pastor_user_id: Optional[str] = None   # None clears the assignment


@router.post("/admin/couples/{couple_id}/assign-pastor")
async def assign_pastor(couple_id: str, body: AssignPastorIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    pastor = None
    previous = c.assigned_pastor_user_id
    if body.pastor_user_id:
        pastor = (await db.execute(select(User).where(User.id == body.pastor_user_id))).scalar_one_or_none()
        if not pastor:
            raise HTTPException(404, "Pastor not found")
    c.assigned_pastor_user_id = body.pastor_user_id or None
    await db.commit()
    await db.refresh(c)

    # Notify the newly-assigned pastor (best-effort; only on a real change).
    if pastor and pastor.email and previous != c.assigned_pastor_user_id:
        try:
            from services.email_service import send_email
            couple = f"{c.partner_a_name} & {c.partner_b_name}"
            portal_url = f"{_public_base()}/marriage-prep/counsellor"
            body_html = f"""
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1f2937">
              <div style="background:#140152;color:#fff;padding:20px;border-radius:14px 14px 0 0">
                <h2 style="margin:0;color:#f5bb00">You've been assigned a couple</h2>
              </div>
              <div style="border:1px solid #eee;border-top:none;padding:20px;border-radius:0 0 14px 14px">
                <p>Hi {pastor.name},</p>
                <p>You are now the counsellor shepherding <strong>{couple}</strong> through Marriage Prep.</p>
                <p style="margin:20px 0"><a href="{portal_url}" style="background:#140152;color:#fff;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:999px">Open your counselling portal</a></p>
                <p style="font-size:13px;color:#6b7280">Sign in with your LETW account. From there you can schedule a video session (the couple is emailed an invite) and open the room. No admin access needed.</p>
              </div>
            </div>
            """
            await send_email(pastor.email, f"You're now shepherding {couple}", body_html)
        except Exception as e:
            print(f"[marriage-prep] pastor-assigned email failed: {type(e).__name__}: {e}", flush=True)

    names = await _pastor_names(db, [c.assigned_pastor_user_id])
    return _couple(c, pastor_name=names.get(c.assigned_pastor_user_id))


class CoupleUpdateIn(BaseModel):
    """Any subset — admin can rename, fix an email, push the wedding date,
    change status, or wipe / rewrite the pastor note without redoing sign-off."""
    partner_a_name:        Optional[str] = None
    partner_a_email:       Optional[EmailStr] = None
    partner_b_name:        Optional[str] = None
    partner_b_email:       Optional[EmailStr] = None
    intended_wedding_date: Optional[datetime] = None
    status:                Optional[str] = None      # enrolled | in_progress | completed | withdrew
    pastor_signature:      Optional[str] = None
    pastor_note:           Optional[str] = None
    photo_url:             Optional[str] = None       # couple photo for the certificate
    marriage_date:         Optional[datetime] = None
    marriage_venue:        Optional[str] = None
    officiant_name:        Optional[str] = None
    witness_1:             Optional[str] = None
    witness_2:             Optional[str] = None


@router.put("/admin/couples/{couple_id}")
async def update_couple(couple_id: str, body: CoupleUpdateIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    # Only apply keys the admin actually sent — model_dump(exclude_unset=True)
    # so a blank field doesn't overwrite with None. Strip tz on datetimes so
    # ISO '...Z' values from the browser fit the naive TIMESTAMP columns.
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(c, k, _naive(v) if isinstance(v, datetime) else v)
    await db.commit()
    await db.refresh(c)
    return _couple(c)


class SessionScheduleIn(BaseModel):
    session_at: Optional[datetime] = None   # None clears the schedule
    note: Optional[str] = None


def _naive(dt):
    """Drop tzinfo so a tz-aware datetime (e.g. an ISO '...Z' from the browser)
    can be stored in our naive TIMESTAMP columns without asyncpg erroring."""
    return dt.replace(tzinfo=None) if (dt is not None and getattr(dt, "tzinfo", None) is not None) else dt


async def _apply_schedule(c: MarriagePrepCouple, session_at, note, db: AsyncSession):
    """Set/clear a couple's session and email both partners a calendar invite +
    video-room link. Shared by the admin and counsellor endpoints."""
    c.session_at = _naive(session_at)
    c.session_note = (note or None) if session_at else None
    await db.commit()
    await db.refresh(c)
    if c.session_at:
        jitsi_domain = "meet.jit.si"
        try:
            from models.ministry_content import MinistryContent
            row = (await db.execute(select(MinistryContent).where(MinistryContent.key == "marriage-prep-page"))).scalar_one_or_none()
            if row and isinstance(row.content, dict) and row.content.get("jitsi_domain"):
                jitsi_domain = str(row.content["jitsi_domain"]).strip() or "meet.jit.si"
        except Exception:
            pass
        join_url = f"https://{jitsi_domain}/LETW-MarriagePrep-{c.id}"
        try:
            from services.email_service import send_marriage_prep_session_email
            for addr in {c.partner_a_email, c.partner_b_email}:
                if addr:
                    await send_marriage_prep_session_email(
                        to_email=addr, partner_a=c.partner_a_name, partner_b=c.partner_b_name,
                        when=c.session_at, note=c.session_note or "", join_url=join_url,
                    )
        except Exception as e:
            print(f"[marriage-prep] session email failed: {type(e).__name__}: {e}", flush=True)


@router.post("/admin/couples/{couple_id}/schedule")
async def schedule_session(couple_id: str, body: SessionScheduleIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """Pastor proposes (or clears) a session time. When a time is set, both
    partners are emailed a calendar invite (.ics) with the couple's video-room
    link. Best-effort email — a mail hiccup never blocks the schedule save."""
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    await _apply_schedule(c, body.session_at, body.note, db)
    return _couple(c)


# ── Counsellor portal — for the member assigned to shepherd a couple ──────────
# These endpoints need only a logged-in user, and are scoped to couples that
# user is personally assigned to (assigned_pastor_user_id). This lets a
# non-admin marriage counsellor run sessions without admin access.

@router.get("/counsellor/couples")
async def counsellor_couples(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user)):
    res = await db.execute(
        select(MarriagePrepCouple)
        .where(MarriagePrepCouple.assigned_pastor_user_id == user.id)
        .order_by(desc(MarriagePrepCouple.created_at))
    )
    return [_couple(c, pastor_name=user.name) for c in res.scalars().all()]


@router.post("/counsellor/couples/{couple_id}/schedule")
async def counsellor_schedule(couple_id: str, body: SessionScheduleIn, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user)):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c or c.assigned_pastor_user_id != user.id:
        raise HTTPException(404, "Couple not found among the ones assigned to you.")
    await _apply_schedule(c, body.session_at, body.note, db)
    return _couple(c)


@router.post("/admin/couples/{couple_id}/resend-certificate")
async def resend_certificate(couple_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """Re-send the completion email (with the certificate link + next steps) to
    both partners. Useful when a couple lost their link, or after re-creating a
    couple whose old printed certificate no longer matches the live record."""
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    if not c.pastor_signed_off:
        raise HTTPException(400, "This couple hasn't been signed off yet — no certificate to send.")
    sent = 0
    try:
        from services.email_service import send_marriage_prep_completion_email
        wedding_date = c.intended_wedding_date.strftime("%A, %B %d, %Y") if c.intended_wedding_date else ""
        for addr in [c.partner_a_email, c.partner_b_email]:
            if not addr:
                continue
            ok = await send_marriage_prep_completion_email(
                to_email=addr,
                partner_a_name=c.partner_a_name or "", partner_b_name=c.partner_b_name or "",
                couple_id=c.id, pastor_signature=c.pastor_signature or "",
                pastor_note=c.pastor_note or "", wedding_date=wedding_date,
            )
            if ok:
                sent += 1
    except Exception as e:
        print(f"[marriage-prep] resend certificate failed: {type(e).__name__}: {e}", flush=True)
    cert_url = f"{_public_base()}/marriage-prep/complete/{c.id}"
    return {"ok": True, "emails_sent": sent, "certificate_url": cert_url}


@router.delete("/admin/couples/{couple_id}")
async def delete_couple(couple_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        return {"deleted": 0}
    # Cascade — remove their progress rows first so we don't orphan them.
    from sqlalchemy import delete as sql_delete
    await db.execute(sql_delete(MarriagePrepProgress).where(MarriagePrepProgress.couple_id == couple_id))
    await db.delete(c)
    await db.commit()
    return {"deleted": 1}


class SignOffIn(BaseModel):
    pastor_signature: str
    pastor_note:      Optional[str] = None


@router.post("/admin/couples/{couple_id}/sign-off")
async def pastor_sign_off(
    couple_id: str,
    body: SignOffIn,
    db: AsyncSession = Depends(get_db),
    pastor: User = Depends(get_admin_user),
):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Couple not found")
    c.pastor_signed_off = True
    c.pastor_signed_at = datetime.utcnow()
    c.pastor_signature = body.pastor_signature
    c.pastor_note      = body.pastor_note
    c.assigned_pastor_user_id = pastor.id
    c.status = "completed"
    if not c.certificate_number:
        c.certificate_number = _make_cert_number(c.id)
    await db.commit()
    await db.refresh(c)

    # Hand the completed couple to the partner system (sharepoints) so the
    # marriage certificate can be issued — webhook + office email. Best-effort.
    try:
        from routers.integrations import push_marriage_completion
        await push_marriage_completion(db, c)
    except Exception as e:
        print(f"[marriage-prep] partner push failed: {type(e).__name__}: {e}", flush=True)

    # Notify both partners with a link to their certificate + next steps.
    # Best-effort — a mail hiccup must not roll back the sign-off itself.
    try:
        from services.email_service import send_marriage_prep_completion_email
        wedding_date = c.intended_wedding_date.strftime("%A, %B %d, %Y") if c.intended_wedding_date else ""
        for addr in [c.partner_a_email, c.partner_b_email]:
            if not addr:
                continue
            await send_marriage_prep_completion_email(
                to_email=addr,
                partner_a_name=c.partner_a_name or "",
                partner_b_name=c.partner_b_name or "",
                couple_id=c.id,
                pastor_signature=c.pastor_signature or "",
                pastor_note=c.pastor_note or "",
                wedding_date=wedding_date,
            )
    except Exception as e:
        print(f"[marriage-prep] completion email failed: {type(e).__name__}: {e}", flush=True)

    return _couple(c)


# ── Public certificate lookup — only the id is used (UUIDs are
#    unguessable enough for this use). Returns a minimal view: no
#    email addresses, no pastor's private note. Used by
#    /marriage-prep/complete/{id} on the frontend so the couple can
#    view + print their certificate.
def _make_cert_number(couple_id: str) -> str:
    """Stable, human-facing training-certificate number derived from the couple
    UUID: LETW-MP-XXXXXXXX. Partner systems look the couple up by this."""
    return "LETW-MP-" + couple_id.replace("-", "")[:8].upper()


def _cert_signature(c: MarriagePrepCouple) -> str:
    """HMAC-SHA256 over the certificate's immutable facts, keyed with the
    server secret. Anyone can RE-VERIFY via /verify (server recomputes);
    nobody can FORGE without the key. Payload pins id + names + sign-off
    timestamp so editing any of them invalidates old QR codes."""
    import hmac as _hmac, hashlib as _hashlib
    from config import settings as _settings
    signed_at = c.pastor_signed_at.isoformat() if c.pastor_signed_at else ""
    payload = f"letw-marriage-cert|{c.id}|{c.partner_a_name}|{c.partner_b_name}|{signed_at}"
    return _hmac.new(_settings.JWT_SECRET.encode(), payload.encode(), _hashlib.sha256).hexdigest()


def _fingerprint(sig: str) -> str:
    """Human-checkable short form printed on the certificate: 3F2A-9B41-C8D0."""
    s = sig[:12].upper()
    return f"{s[0:4]}-{s[4:8]}-{s[8:12]}"


def _short_sig(sig: str) -> str:
    """First 16 hex chars (64 bits) of the HMAC — used in the QR URL.

    Why truncate: the full 64-hex sig pushes the URL to ~114 chars, which
    forces a 45×45-module QR. Printed inside the ~22mm chip that meant
    0.49mm modules — right at the failure threshold of phone cameras
    (diagnosed by machine-decoding a real certificate PDF: the data was
    perfect, phones just couldn't resolve the print). Truncating to 64 bits
    drops the QR to 33×33 modules → ~0.7mm modules at the same size.

    64 bits stays safe here because verification is exclusively server-side:
    a forger can't test candidates offline (no oracle without the key) and
    online guessing 2^63 sigs against letw.org isn't a real attack. The
    full signature is still returned in the certificate payload for anyone
    who wants maximum-strength manual verification."""
    return sig[:16]


@router.get("/certificate/{couple_id}")
async def get_certificate(couple_id: str, db: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Not found")
    if not c.pastor_signed_off:
        # Not signed off yet — don't expose a "certificate" for an
        # unfinished couple. Frontend can decide what to render.
        raise HTTPException(404, "Certificate not yet issued")
    # Backfill a certificate number for couples signed off before this feature.
    if not c.certificate_number:
        c.certificate_number = _make_cert_number(c.id)
        await db.commit()
    sig = _cert_signature(c)
    # Admin-adjustable church seal (shared with the sharepoints handshake).
    seal_url = None
    try:
        from models.integration import IntegrationSettings
        row = (await db.execute(select(IntegrationSettings).where(IntegrationSettings.id == "default"))).scalar_one_or_none()
        seal_url = (row.marriage_seal_url or None) if row else None
    except Exception:
        seal_url = None
    base = _public_base()
    return {
        "id":                c.id,
        "certificate_number": c.certificate_number,
        "partner_a_name":    c.partner_a_name,
        "partner_b_name":    c.partner_b_name,
        "wedding_date":      c.intended_wedding_date.isoformat() if c.intended_wedding_date else None,
        "pastor_signature":  c.pastor_signature,
        "pastor_signed_at":  c.pastor_signed_at.isoformat() if c.pastor_signed_at else None,
        "photo_url":         getattr(c, "photo_url", None),
        "marriage_date":     c.marriage_date.isoformat() if getattr(c, "marriage_date", None) else None,
        "marriage_venue":    getattr(c, "marriage_venue", None),
        "officiant_name":    getattr(c, "officiant_name", None),
        "witness_1":         getattr(c, "witness_1", None),
        "witness_2":         getattr(c, "witness_2", None),
        "status":            c.status,
        # Cryptographic identity — QR encodes verify_url; fingerprint is the
        # short human-checkable form printed under the chip.
        "signature":         sig,
        "fingerprint":       _fingerprint(sig),
        "verify_url":        f"{base}/verify/cert/{c.id}?sig={_short_sig(sig)}",
        "qr_svg_url":        f"/api/marriage-prep/certificate/{c.id}/qr.svg",
        "seal_url":          seal_url,
        "logo_url":          f"{base}/NewLETWlogo.png",
    }


def _qr_to_svg(matrix: list[list[bool]], box_size: int = 8, border: int = 2) -> str:
    """
    Hand-rolled QR → SVG renderer using plain pixel units and an explicit
    viewBox. We deliberately do NOT use qrcode.image.svg.SvgPathImage: its
    default output uses physical units (e.g. width="29mm") with no viewBox,
    which browsers happily rescale on screen but which print/PDF rasterizers
    (Chrome "Save as PDF", etc.) handle inconsistently — sometimes shrinking
    to nothing, sometimes not rendering at all. A deterministic px-based SVG
    with an opaque white background renders identically everywhere: on
    screen, in print preview, and baked into a PDF.
    """
    n = len(matrix)
    size = (n + border * 2) * box_size
    rects = []
    for r, row in enumerate(matrix):
        for c, dark in enumerate(row):
            if not dark:
                continue
            x = (c + border) * box_size
            y = (r + border) * box_size
            rects.append(f'<rect x="{x}" y="{y}" width="{box_size}" height="{box_size}" fill="#000"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 {size} {size}" shape-rendering="crispEdges">'
        f'<rect x="0" y="0" width="{size}" height="{size}" fill="#fff"/>'
        + "".join(rects) +
        "</svg>"
    )


@router.get("/certificate/{couple_id}/qr.svg")
async def certificate_qr(couple_id: str, db: AsyncSession = Depends(get_db)):
    """QR chip for the printed certificate. Encodes the verify URL so any
    phone camera lands on letw.org's verification page. Deterministic
    pixel-based SVG (see _qr_to_svg) so it renders identically in the
    browser, in print preview, and in a saved PDF."""
    from fastapi.responses import Response
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c or not c.pastor_signed_off:
        raise HTTPException(404, "Certificate not yet issued")
    # Short sig keeps the QR at ~33×33 modules so the printed chip stays
    # comfortably scannable by phone cameras (see _short_sig for the maths).
    verify_url = f"{_public_base()}/verify/cert/{c.id}?sig={_short_sig(_cert_signature(c))}"
    try:
        import qrcode
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0)
        qr.add_data(verify_url)
        qr.make(fit=True)
        svg = _qr_to_svg(qr.get_matrix(), box_size=8, border=2)
        return Response(
            content=svg,
            media_type="image/svg+xml",
            headers={
                "Cache-Control": "public, max-age=86400",
                "Access-Control-Allow-Origin": "*",
            },
        )
    except ImportError:
        raise HTTPException(503, "QR generator not installed on the server yet — redeploy with the updated requirements.txt.")


@router.get("/verify/{couple_id}")
async def verify_certificate(couple_id: str, sig: str = "", db: AsyncSession = Depends(get_db)):
    """Public verification endpoint the QR code lands on (via the frontend
    /verify/cert page). Recomputes the HMAC server-side and compares in
    constant time — a forged or tampered signature comes back valid=false."""
    import hmac as _hmac
    c = (await db.execute(select(MarriagePrepCouple).where(MarriagePrepCouple.id == couple_id))).scalar_one_or_none()
    if not c or not c.pastor_signed_off:
        return {"valid": False, "reason": "No issued certificate matches this code."}
    expected = _cert_signature(c)
    # Accept the full 64-hex signature (older printed PDFs, manual checks)
    # OR a truncated prefix of at least 16 hex chars (what new QR codes
    # carry). Both paths use constant-time comparison; anything shorter
    # than 16 is rejected outright so there's no weak-prefix loophole.
    sig = (sig or "").strip().lower()
    ok = False
    if len(sig) == len(expected):
        ok = _hmac.compare_digest(expected, sig)
    elif 16 <= len(sig) < len(expected):
        ok = _hmac.compare_digest(expected[:len(sig)], sig)
    if not ok:
        return {"valid": False, "reason": "Signature does not match — this certificate may have been altered or forged."}
    return {
        "valid": True,
        "partner_a_name":   c.partner_a_name,
        "partner_b_name":   c.partner_b_name,
        "pastor_signature": c.pastor_signature,
        "pastor_signed_at": c.pastor_signed_at.isoformat() if c.pastor_signed_at else None,
        "wedding_date":     c.intended_wedding_date.isoformat() if c.intended_wedding_date else None,
        "fingerprint":      _fingerprint(expected),
        "issuer":           "letw.org",
    }


# ── Helpers ────────────────────────────────────────────────────────────────

def _module(m: MarriagePrepModule, resources: Optional[list[dict]] = None) -> dict[str, Any]:
    return {
        "id": m.id, "week_number": m.week_number, "title": m.title,
        "summary": m.summary, "body_html": m.body_html,
        "scripture": m.scripture, "homework": m.homework,
        "is_published": m.is_published,
        "resources": resources or [],
    }


def _resource(r: MarriagePrepModuleResource) -> dict[str, Any]:
    """Metadata only — never includes file_data, so this is safe to send
    to the public curriculum preview and the couple portal alike."""
    return {
        "id": r.id, "module_id": r.module_id, "title": r.title, "kind": r.kind,
        "external_url": r.external_url,
        "file_name": r.file_name, "file_mime_type": r.file_mime_type, "file_size": r.file_size,
    }


def _couple(c: MarriagePrepCouple, pastor_name: Optional[str] = None) -> dict[str, Any]:
    return {
        "id": c.id,
        "partner_a_name": c.partner_a_name, "partner_a_email": c.partner_a_email,
        "partner_b_name": c.partner_b_name, "partner_b_email": c.partner_b_email,
        "intended_wedding_date": c.intended_wedding_date.isoformat() if c.intended_wedding_date else None,
        "assigned_pastor_user_id": c.assigned_pastor_user_id,
        "assigned_pastor_name": pastor_name,
        "status": c.status, "pastor_signed_off": c.pastor_signed_off,
        "pastor_signed_at": c.pastor_signed_at.isoformat() if c.pastor_signed_at else None,
        "pastor_signature": c.pastor_signature, "pastor_note": c.pastor_note,
        "session_at": c.session_at.isoformat() if c.session_at else None,
        "session_note": c.session_note,
        "certificate_number": c.certificate_number,
        "photo_url": getattr(c, "photo_url", None),
        "marriage_date": c.marriage_date.isoformat() if getattr(c, "marriage_date", None) else None,
        "marriage_venue": getattr(c, "marriage_venue", None),
        "officiant_name": getattr(c, "officiant_name", None),
        "witness_1": getattr(c, "witness_1", None),
        "witness_2": getattr(c, "witness_2", None),
        "created_at": c.created_at.isoformat(),
    }


def _progress(p: MarriagePrepProgress) -> dict[str, Any]:
    return {
        "id": p.id, "couple_id": p.couple_id, "module_id": p.module_id,
        "completed_at": p.completed_at.isoformat() if p.completed_at else None,
        "reflections": p.reflections,
    }
