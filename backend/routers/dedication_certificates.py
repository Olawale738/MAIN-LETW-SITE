"""
Child dedication certificates: the family's page, the QR check, the member's
own list, and the admin's controls.
"""

import hmac
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models.dedication_certificate import DedicationCertificate as Cert
from models.life_event import LifeEventRequest
from models.user import User
from routers.life_events import RequestOut
from services import dedication_service as ds
from services.dedication_certificate import clean, unprintable
from utils.dependencies import get_admin_user, get_current_active_user
from utils.rate_limit import rate_limit

router = APIRouter(prefix="/api/life-events", tags=["Dedication certificates"])

PRIVATE = {"Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow"}


def _pdf(data: bytes, name: str, how: str = "attachment") -> Response:
    return Response(data, media_type="application/pdf",
                    headers={**PRIVATE, "Content-Disposition": f'{how}; filename="{name}"'})


async def _by_token(db: AsyncSession, token: str) -> tuple[Cert, LifeEventRequest]:
    row = (await db.execute(select(Cert, LifeEventRequest).join(
        LifeEventRequest, LifeEventRequest.id == Cert.request_id).where(Cert.token == token))).first()
    if not row:
        raise HTTPException(404, "We can't find a certificate at this link.")
    return row[0], row[1]


# ── Anyone with the link ─────────────────────────────────────────────────────

@router.get("/certificates/check/{ref}")
async def check_certificate(ref: str, s: str = "", db: AsyncSession = Depends(get_db),
                            _rl=Depends(rate_limit(30, 60, "dedication-check"))):
    """Where the QR code leads. Says only what is needed to compare with the
    paper: a child's date of birth and parents are not shown to strangers."""
    row = (await db.execute(select(Cert, LifeEventRequest).join(
        LifeEventRequest, LifeEventRequest.id == Cert.request_id)
        .where(Cert.number == f"LETW-CD-{ref.upper()}"))).first()
    if not row or row[0].withdrawn_at or not hmac.compare_digest(row[0].code.encode(), s.strip().lower().encode()):
        return {"valid": False}
    f = ds.facts(row[1])
    return {"valid": True, "number": row[0].number, "fingerprint": ds.fingerprint(row[0].code),
            "child_name": f["child_name"], "dedicated_on": f["dedicated_on"], "minister": f["minister"]}


@router.get("/certificates/{token}")
async def certificate_page(token: str, db: AsyncSession = Depends(get_db),
                           _rl=Depends(rate_limit(60, 60, "dedication-page"))):
    cert, r = await _by_token(db, token)
    out = {"state": cert.state, "number": cert.number}
    if cert.state in ("waiting", "open"):
        f = ds.facts(r)
        out |= {"child_name": f["child_name"], "dedicated_on": f["dedicated_on"], "place": f["place"] or ds.CHURCH,
                "opens_on": cert.opens_at.date(), "closes_on": cert.closes_at.date()}
    return out


@router.get("/certificates/{token}/file")
async def certificate_file(token: str, db: AsyncSession = Depends(get_db),
                           _rl=Depends(rate_limit(20, 60, "dedication-file"))):
    cert, r = await _by_token(db, token)
    if cert.state != "open":
        # The page explains why, which a bare error would not.
        return RedirectResponse(ds.page_url(cert), status_code=303, headers=PRIVATE)
    data = await ds.draw(db, r, cert)
    await db.execute(update(Cert).where(Cert.id == cert.id).values(
        downloads=Cert.downloads + 1, last_download_at=datetime.utcnow()))
    await db.commit()
    return _pdf(data, ds.file_name(r))


# ── The member who asked ─────────────────────────────────────────────────────

@router.get("/mine")
async def my_certificates(db: AsyncSession = Depends(get_db), me: User = Depends(get_current_active_user)):
    """Certificates this member asked for, signed in or with the same email.
    Only accounts that have confirmed their email get this far. A closed one
    stays for a month, so the member knows where it went."""
    rows = (await db.execute(select(Cert, LifeEventRequest).join(
        LifeEventRequest, LifeEventRequest.id == Cert.request_id).where(
        Cert.withdrawn_at.is_(None), Cert.closes_at > datetime.utcnow() - timedelta(days=30),
        or_(LifeEventRequest.user_id == me.id, func.lower(LifeEventRequest.requester_email) == me.email.lower()))
        .order_by(Cert.created_at.desc()))).all()
    return [{"token": c.token, "state": c.state, "number": c.number, "child_name": ds.facts(r)["child_name"],
             "opens_on": c.opens_at.date(), "closes_on": c.closes_at.date()} for c, r in rows]


# ── Admin ────────────────────────────────────────────────────────────────────

class DetailsIn(BaseModel):
    child_name: str = Field("", max_length=120)
    child_dob: Optional[date] = None
    birth_place: str = Field("", max_length=120)
    father_name: str = Field("", max_length=120)
    mother_name: str = Field("", max_length=120)
    minister: str = Field("", max_length=120)
    place: str = Field("", max_length=160)
    dedicated_on: Optional[date] = None


class WindowIn(BaseModel):
    days: int = Field(ge=0, le=365)  # 0 closes it now


async def _dedication(db: AsyncSession, rid: str) -> LifeEventRequest:
    r = (await db.execute(select(LifeEventRequest).where(LifeEventRequest.id == rid))).scalar_one_or_none()
    if not r or r.kind != "dedication":
        raise HTTPException(404, "Dedication request not found.")
    return r


async def _reload(db: AsyncSession, rid: str) -> LifeEventRequest:
    return (await db.execute(select(LifeEventRequest).where(LifeEventRequest.id == rid)
                             .execution_options(populate_existing=True))).scalar_one()


@router.get("/certificates-defaults")
async def certificate_defaults(db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    """The minister and place used last time, to save typing them again."""
    r = (await db.execute(select(LifeEventRequest).join(Cert, Cert.request_id == LifeEventRequest.id)
                          .order_by(Cert.created_at.desc()).limit(1))).scalar_one_or_none()
    f = ds.facts(r) if r else {}
    return {"minister": f.get("minister") or "", "place": f.get("place") or ds.CHURCH}


@router.put("/{rid}/certificate", response_model=RequestOut)
async def save_details(rid: str, body: DetailsIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    r = await _dedication(db, rid)
    new = {k: clean(getattr(body, k)) for k in ds.TEXT_FIELDS}
    odd = "".join(dict.fromkeys("".join(unprintable(v) for v in new.values())))
    if odd:
        raise HTTPException(422, f"The certificate can't print these characters: {odd} Please write the names in English letters.")
    if body.child_dob and body.child_dob > (body.dedicated_on or r.approved_date or r.preferred_date):
        raise HTTPException(422, "The date of birth is after the dedication. Please check both dates.")
    before = ds.facts(r)
    r.details = {**(r.details if isinstance(r.details, dict) else {}), **new,
                 "child_dob": body.child_dob.isoformat() if body.child_dob else None}
    if body.dedicated_on:
        r.approved_date = body.dedicated_on
    if await ds.cert_of(db, rid) and (need := ds.missing(ds.facts(r))):
        raise HTTPException(422, f"The certificate still needs {', '.join(need)}.")
    await ds.details_changed(db, r, before)
    await db.commit()
    return await _reload(db, rid)


@router.get("/{rid}/certificate/preview")
async def preview_certificate(rid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    r = await _dedication(db, rid)
    cert = await ds.cert_of(db, rid)
    return _pdf(await ds.draw(db, r, cert if cert and not cert.withdrawn_at else None), ds.file_name(r), "inline")


@router.post("/{rid}/certificate/send", response_model=RequestOut)
async def send_certificate(rid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    await _dedication(db, rid)
    if not await ds.cert_of(db, rid):
        raise HTTPException(409, "Approve the dedication first. That makes the certificate.")
    result = await ds.deliver(db, rid, again=True)
    if result == "busy":
        raise HTTPException(409, "It is being sent now. Give it a moment.")
    if result == "failed":
        raise HTTPException(502, "The email did not go out. Nothing was lost, so please try again.")
    if result == "skipped":
        raise HTTPException(409, "This certificate was withdrawn. Approve the dedication again first.")
    return await _reload(db, rid)


@router.put("/{rid}/certificate/download", response_model=RequestOut)
async def set_download(rid: str, body: WindowIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    await _dedication(db, rid)
    cert = await ds.cert_of(db, rid)
    if not cert or cert.state in ("withdrawn", "waiting"):
        raise HTTPException(409, "There is no certificate to download yet.")
    cert.closes_at = ds.end_of_day(body.days) if body.days else datetime.utcnow()
    await db.commit()
    return await _reload(db, rid)
