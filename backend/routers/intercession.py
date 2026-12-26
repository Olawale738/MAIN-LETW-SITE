"""
Live Prayer Command Center API.
- Member submits a quick prayer request (anonymous option).
- Auto-routes to the next available intercessor (least-recently-assigned).
- Intercessor marks "praying" then "prayed" / "answered" with optional testimony.
"""

import asyncio
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, desc, func, update
from sqlalchemy.ext.asyncio import AsyncSession

from database import AsyncSessionLocal, get_db
from models.user import User, UserStatus
from models.intercession import Intercessor, IntercessionRequest
from services import email_service
from services.asked import keep_as_spam, tell_office
from utils.dependencies import get_admin_user, get_current_active_user
from utils.rate_limit import rate_limit


router = APIRouter(prefix="/api/intercession", tags=["Live Prayer"])


class IntercessorIn(BaseModel):
    user_id: str
    display_name: str
    bio: Optional[str] = None
    languages: Optional[str] = None
    is_active: bool = True


class IntercessorOut(BaseModel):
    id: str
    user_id: str
    display_name: str
    bio: Optional[str]
    languages: Optional[str]
    is_active: bool
    is_available_now: bool
    total_prayed_for: int


# ─── Public: submit a request ────────────────────────────────────────────────

class RequestIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    display_name: str = Field("A child of God", max_length=200)
    category: Optional[str] = Field(None, max_length=40)
    is_anonymous: bool = False
    # Hidden from people on the page, so only a robot fills it in.
    fax_number: str = ""


# One person is given at most this many requests to pray for at a time.
AT_ONCE = 5


async def _pick_up_waiting(db: AsyncSession, me: Intercessor) -> None:
    """Give someone who is online the requests that came when nobody was."""
    if not (me.is_active and me.is_available_now):
        return
    has = await db.scalar(select(func.count(IntercessionRequest.id)).where(
        IntercessionRequest.intercessor_id == me.id, IntercessionRequest.status.in_(["assigned", "praying"])))
    if has >= AT_ONCE:
        return
    # Locked, so two people coming online together do not take the same ones.
    ids = (await db.execute(
        select(IntercessionRequest.id).where(IntercessionRequest.status == "waiting")
        .order_by(IntercessionRequest.created_at).limit(AT_ONCE - has).with_for_update(skip_locked=True)
    )).scalars().all()
    if ids:
        await db.execute(update(IntercessionRequest).where(IntercessionRequest.id.in_(ids)).values(
            intercessor_id=me.id, status="assigned", assigned_at=datetime.utcnow()))
    await db.commit()


async def _email_prayer_team(name: str, text: str) -> None:
    """Everyone on the prayer team gets it, online or not."""
    try:
        if not (await email_service._email_config())["enabled"]:
            return
        async with AsyncSessionLocal() as db:
            team = (await db.execute(
                select(User.email).join(Intercessor, Intercessor.user_id == User.id)
                .where(Intercessor.is_active.is_(True), User.status == UserStatus.ACTIVE)
            )).scalars().all()
        for i, address in enumerate(team):
            if i:
                # Spaced out, so the mail provider does not turn some away for coming too fast.
                await asyncio.sleep(0.6)
            await email_service.send_prayer_team_copy(address, name=name, message=text)
    except Exception as e:
        print(f"[intercession] prayer team email failed: {type(e).__name__}: {e}", flush=True)


@router.post("/requests", status_code=201)
async def submit_intercession_request(
    body: RequestIn,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _rl=Depends(rate_limit(5, 600, "intercession")),  # 5 / 10 min / IP
):
    if body.fax_number.strip():
        await keep_as_spam(db, body.display_name, "", "Live prayer line", body.text)
        return {"ok": True, "request_id": "", "assigned_intercessor": None, "status": "waiting",
                "message": "Your request has gone to the prayer team."}

    # Find an available intercessor: active + available + least-recently assigned
    res = await db.execute(
        select(Intercessor).where(
            Intercessor.is_active == True,
            Intercessor.is_available_now == True,
        ).order_by(Intercessor.last_assigned_at.asc().nulls_first())
    )
    intercessor = res.scalars().first()

    req = IntercessionRequest(
        is_anonymous=body.is_anonymous,
        display_name=body.display_name if not body.is_anonymous else "A child of God",
        category=body.category,
        text=body.text,
        intercessor_id=intercessor.id if intercessor else None,
        status="assigned" if intercessor else "waiting",
        assigned_at=datetime.utcnow() if intercessor else None,
    )
    db.add(req)
    if intercessor:
        intercessor.last_assigned_at = datetime.utcnow()
    await db.commit()
    await db.refresh(req)
    who = intercessor.display_name if intercessor else "nobody yet. No one on the prayer team was online"
    await tell_office(
        background, f"[Prayer line] {req.display_name} has asked for prayer",
        f"{req.display_name} asked for prayer on the live prayer line.",
        {"About": req.category, "Given to": who}, page="/admin/intercessors", words=req.text)
    background.add_task(_email_prayer_team, req.display_name, req.text)
    return {
        "ok": True,
        "request_id": req.id,
        "assigned_intercessor": intercessor.display_name if intercessor else None,
        "status": req.status,
        "message": (
            f"{intercessor.display_name} is online and has your request." if intercessor
            else "No one is online at this moment, so your request has gone to the whole prayer team."
        ),
    }


@router.get("/online-count")
async def online_count(db: AsyncSession = Depends(get_db)):
    """Public: how many intercessors are online right now."""
    res = await db.execute(
        select(func.count(Intercessor.id)).where(
            Intercessor.is_active == True, Intercessor.is_available_now == True
        )
    )
    return {"online": res.scalar() or 0}


# ─── Intercessor self-service ────────────────────────────────────────────────

@router.get("/me")
async def me(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user)):
    res = await db.execute(select(Intercessor).where(Intercessor.user_id == user.id))
    i = res.scalar_one_or_none()
    if not i:
        return None
    return {
        "id": i.id, "display_name": i.display_name,
        "is_active": i.is_active, "is_available_now": i.is_available_now,
        "total_prayed_for": i.total_prayed_for,
    }


@router.post("/me/toggle-available")
async def toggle_available(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user)):
    res = await db.execute(select(Intercessor).where(Intercessor.user_id == user.id))
    i = res.scalar_one_or_none()
    if not i:
        raise HTTPException(404, "You are not on the intercessor rota.")
    i.is_available_now = not i.is_available_now
    await db.commit()
    await _pick_up_waiting(db, i)
    return {"is_available_now": i.is_available_now}


@router.get("/me/queue")
async def my_queue(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user)):
    res = await db.execute(select(Intercessor).where(Intercessor.user_id == user.id))
    i = res.scalar_one_or_none()
    if not i:
        return []
    await _pick_up_waiting(db, i)
    res2 = await db.execute(
        select(IntercessionRequest)
        .where(IntercessionRequest.intercessor_id == i.id)
        .where(IntercessionRequest.status.in_(["assigned", "praying"]))
        .order_by(IntercessionRequest.assigned_at)
        .limit(50)
    )
    return [{
        "id": r.id, "display_name": r.display_name, "text": r.text,
        "category": r.category, "status": r.status,
        "created_at": r.created_at, "assigned_at": r.assigned_at,
    } for r in res2.scalars().all()]


class StatusIn(BaseModel):
    status: str  # praying | answered | closed
    answered_testimony: Optional[str] = None


@router.put("/requests/{rid}/status")
async def update_request_status(
    rid: str, body: StatusIn,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    res = await db.execute(select(IntercessionRequest).where(IntercessionRequest.id == rid))
    r = res.scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Request not found")
    res2 = await db.execute(select(Intercessor).where(Intercessor.user_id == user.id))
    me = res2.scalar_one_or_none()
    if not me or r.intercessor_id != me.id:
        raise HTTPException(403, "Not your assigned request")
    r.status = body.status
    if body.status in ("answered", "closed"):
        r.closed_at = datetime.utcnow()
        me.total_prayed_for += 1
    if body.answered_testimony:
        r.answered_testimony = body.answered_testimony
    await db.commit()
    return {"ok": True, "status": r.status}


# ─── Admin: rota management ──────────────────────────────────────────────────

@router.get("/admin/candidates")
async def admin_candidate_search(
    q: str = "",
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    """Search members by name/email to add as intercessors — excludes already-rostered."""
    from sqlalchemy import or_
    # Subquery: users already on rota
    rostered = select(Intercessor.user_id).subquery()
    query = select(User).where(~User.id.in_(select(rostered.c.user_id)))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.where(or_(User.name.ilike(like), User.email.ilike(like)))
    query = query.order_by(User.name).limit(25)
    res = await db.execute(query)
    return [{"id": u.id, "name": u.name, "email": u.email} for u in res.scalars().all()]


@router.get("/admin/intercessors")
async def admin_list(db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """List rota with the linked user's email so admins can verify who's been added."""
    res = await db.execute(select(Intercessor).order_by(Intercessor.display_name))
    rows = res.scalars().all()
    if not rows:
        return []
    user_ids = [r.user_id for r in rows if r.user_id]
    user_emails: dict[str, str] = {}
    if user_ids:
        res2 = await db.execute(select(User).where(User.id.in_(user_ids)))
        for u in res2.scalars().all():
            user_emails[u.id] = u.email or ""
    return [{
        "id": r.id, "user_id": r.user_id, "display_name": r.display_name,
        "bio": r.bio, "languages": r.languages, "is_active": r.is_active,
        "is_available_now": r.is_available_now, "total_prayed_for": r.total_prayed_for,
        "user_email": user_emails.get(r.user_id, ""),
    } for r in rows]


@router.post("/admin/intercessors/{iid}/resend-invite")
async def resend_invite(iid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """Resend the welcome / instructions email to an intercessor."""
    res = await db.execute(select(Intercessor).where(Intercessor.id == iid))
    i = res.scalar_one_or_none()
    if not i:
        raise HTTPException(404, "Not found")
    res2 = await db.execute(select(User).where(User.id == i.user_id))
    u = res2.scalar_one_or_none()
    if not u or not u.email:
        raise HTTPException(400, "Linked user has no email on file.")
    try:
        from services.email_service import send_email
        subject = "Reminder: your LETW Intercessor portal"
        html = f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#140152">
            <p style="color:#f5bb00;font-weight:bold;letter-spacing:.2em;text-transform:uppercase;font-size:11px">Live Prayer · LETW</p>
            <h1 style="margin:8px 0 16px;font-size:24px">Hi {i.display_name},</h1>
            <p>Just a reminder — your intercessor portal is ready and waiting.</p>
            <p>1. Sign in at <a href="https://letw.org/auth/login?redirect=/intercessor">letw.org/auth/login</a> with <strong>{u.email}</strong>.<br/>
               2. Open <a href="https://letw.org/intercessor">letw.org/intercessor</a> and toggle <strong>Go online</strong>.</p>
            <p style="color:#666;font-size:13px">If you're seeing "Not yet an intercessor", you're signed in with a different account than the one we registered.</p>
        </div>
        """
        await send_email(u.email, subject, html)
        return {"ok": True, "email": u.email}
    except Exception as e:
        raise HTTPException(500, f"Send failed: {type(e).__name__}: {e}")


@router.post("/admin/intercessors", response_model=IntercessorOut, status_code=201)
async def admin_add(body: IntercessorIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    # Ensure user exists
    res = await db.execute(select(User).where(User.id == body.user_id))
    target_user = res.scalar_one_or_none()
    if not target_user:
        raise HTTPException(404, "User not found")
    # Ensure not duplicated
    res2 = await db.execute(select(Intercessor).where(Intercessor.user_id == body.user_id))
    if res2.scalar_one_or_none():
        raise HTTPException(409, "Already on the rota")
    i = Intercessor(**body.model_dump())
    db.add(i)
    await db.commit()
    # Fire-and-forget invitation email so the intercessor knows to sign in & toggle ONLINE
    try:
        from services.email_service import send_email
        subject = "You're on the LETW Intercessor team"
        html = f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#140152">
            <p style="color:#f5bb00;font-weight:bold;letter-spacing:.2em;text-transform:uppercase;font-size:11px;margin:0">Live Prayer · LETW</p>
            <h1 style="margin:8px 0 16px;font-size:24px">Welcome to the Intercessor team, {body.display_name}!</h1>
            <p>You've been added to the Light Encounter Tabernacle Worldwide intercessor rota. When believers around the world need urgent prayer, we'll route their requests to whoever is online.</p>
            <h3 style="margin-top:24px">Your next steps</h3>
            <ol>
                <li>Sign in at <a href="https://letw.org/auth/login?redirect=/intercessor">letw.org/auth/login</a> with the email this message was sent to.</li>
                <li>Open your portal at <a href="https://letw.org/intercessor">letw.org/intercessor</a>.</li>
                <li>Toggle <strong>Go online</strong> when you're available to pray. Toggle off when you're not.</li>
                <li>When a request appears, click <strong>I'll pray</strong>, then <strong>Done</strong> when finished.</li>
            </ol>
            <p style="margin-top:24px;color:#666;font-size:13px">"And whatsoever ye shall ask in my name, that will I do, that the Father may be glorified in the Son." — John 14:13</p>
        </div>
        """
        await send_email(target_user.email, subject, html)
    except Exception as e:
        print(f"[intercession] Welcome email skipped: {type(e).__name__}: {e}", flush=True)
    await db.refresh(i)
    return i


@router.delete("/admin/intercessors/{iid}")
async def admin_remove(iid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    res = await db.execute(select(Intercessor).where(Intercessor.id == iid))
    i = res.scalar_one_or_none()
    if not i:
        return {"deleted": 0}
    await db.delete(i)
    await db.commit()
    return {"deleted": 1}


@router.put("/admin/requests/{rid}/prayed")
async def admin_mark_prayed(rid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """The church prayed for this one without the prayer line."""
    r = await db.get(IntercessionRequest, rid)
    if not r:
        raise HTTPException(404, "Request not found")
    r.status = "closed"
    r.closed_at = datetime.utcnow()
    await db.commit()
    return {"ok": True, "status": r.status}


@router.get("/admin/requests")
async def admin_all_requests(
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    q = select(IntercessionRequest).order_by(desc(IntercessionRequest.created_at))
    if status:
        q = q.where(IntercessionRequest.status == status)
    res = await db.execute(q.limit(500))
    return [{
        "id": r.id, "display_name": r.display_name, "text": r.text,
        "is_anonymous": r.is_anonymous, "category": r.category, "status": r.status,
        "intercessor_id": r.intercessor_id, "created_at": r.created_at,
        "assigned_at": r.assigned_at, "closed_at": r.closed_at,
        "answered_testimony": r.answered_testimony,
    } for r in res.scalars().all()]
