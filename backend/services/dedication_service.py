"""
Making, sending and closing child dedication certificates.

Approve a dedication and the certificate is made. If the dedication has already
happened it is emailed at once; if not, it waits until the day, because it says
the child has been dedicated. The download on the site then stays open for
DAYS_OPEN days, and an admin can close or reopen it at any time.
"""

import asyncio
import uuid
from datetime import date, datetime, time, timedelta
from typing import Any, Optional

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from models.dedication_certificate import DedicationCertificate as Cert, new_code
from models.life_event import LifeEventRequest
from services.dedication_certificate import build_dedication_certificate, clean, long_date

DAYS_OPEN = 14
# Noon UTC: after a morning service in both Lagos and London.
HOUR_READY = 12
MAX_ATTEMPTS = 6
CHURCH = "Light Encounter Tabernacle Worldwide"

TEXT_FIELDS = {"child_name": 120, "birth_place": 120, "father_name": 120,
               "mother_name": 120, "minister": 120, "place": 160}


def facts(r: LifeEventRequest) -> dict[str, Any]:
    """What the certificate says. The public form fills most of this in, so
    nothing here trusts its shape."""
    d = r.details if isinstance(r.details, dict) else {}
    out: dict[str, Any] = {k: clean(d[k])[:n] if isinstance(d.get(k), str) else "" for k, n in TEXT_FIELDS.items()}
    try:
        out["child_dob"] = date.fromisoformat(str(d.get("child_dob"))[:10])
    except ValueError:
        out["child_dob"] = None
    out["dedicated_on"] = r.approved_date or r.preferred_date
    return out


def missing(f: dict[str, Any]) -> list[str]:
    need = []
    if not f["child_name"]:
        need.append("the child's full name")
    if not f["child_dob"]:
        need.append("the date of birth")
    if not (f["father_name"] or f["mother_name"]):
        need.append("a parent's name")
    if not f["minister"]:
        need.append("the minister's name")
    return need


def end_of_day(days: int) -> datetime:
    return datetime.combine(datetime.utcnow().date() + timedelta(days=days), time(23, 59, 59))


def _ready_at(day: date) -> datetime:
    now = datetime.utcnow()
    return now if day <= now.date() else datetime.combine(day, time(HOUR_READY))


def fingerprint(code: str) -> str:
    s = code[:12].upper()
    return f"{s[:4]}-{s[4:8]}-{s[8:]}"


def _site() -> str:
    from routers.marriage_prep import _public_base
    return _public_base()


def page_url(cert: Cert) -> str:
    return f"{_site()}/life-events/certificate/{cert.token}"


def check_url(cert: Cert) -> str:
    # Kept short so the printed QR code stays coarse enough for a phone camera.
    return f"{_site()}/verify/dedication/{cert.number.rsplit('-', 1)[-1]}?s={cert.code}"


async def cert_of(db: AsyncSession, request_id: str) -> Optional[Cert]:
    return (await db.execute(select(Cert).where(Cert.request_id == request_id))).scalar_one_or_none()


async def issue(db: AsyncSession, r: LifeEventRequest) -> Cert:
    """Make the certificate for an approved dedication, or bring back one that
    was withdrawn. The caller commits."""
    opens = _ready_at(facts(r)["dedicated_on"])
    closes = datetime.combine(opens.date() + timedelta(days=DAYS_OPEN), time(23, 59, 59))
    cert = await cert_of(db, r.id)
    if cert is None:
        cid = str(uuid.uuid4())
        cert = Cert(id=cid, request_id=r.id, number=f"LETW-CD-{cid[:8].upper()}", opens_at=opens, closes_at=closes)
        db.add(cert)
    elif cert.withdrawn_at:
        cert.withdrawn_at = None
        cert.opens_at, cert.closes_at = opens, closes
        cert.emailed_at = cert.emailed_code = cert.sending_at = None
        cert.attempts = 0
    r.certificate_number = cert.number
    return cert


async def details_changed(db: AsyncSession, r: LifeEventRequest, before: dict[str, Any]) -> None:
    """After a correction: retire the old QR code, and move the day if it has
    not been sent yet. The caller commits."""
    cert = await cert_of(db, r.id)
    if not cert or facts(r) == before:
        return
    cert.code = new_code()
    if not cert.emailed_at:
        cert.opens_at = _ready_at(facts(r)["dedicated_on"])
        cert.closes_at = datetime.combine(cert.opens_at.date() + timedelta(days=DAYS_OPEN), time(23, 59, 59))
        cert.attempts = 0


async def draw(db: AsyncSession, r: LifeEventRequest, cert: Optional[Cert]) -> bytes:
    """The PDF. Without a certificate row it is a preview, and marked as one."""
    from models.integration import IntegrationSettings
    f = facts(r)
    row = (await db.execute(select(IntegrationSettings).where(IntegrationSettings.id == "default"))).scalar_one_or_none()
    return await asyncio.to_thread(
        build_dedication_certificate,
        child_name=f["child_name"] or "The child's full name", born_on=f["child_dob"],
        birth_place=f["birth_place"], father_name=f["father_name"], mother_name=f["mother_name"],
        dedicated_on=f["dedicated_on"], place=f["place"] or CHURCH, minister=f["minister"],
        number=cert.number if cert else "LETW-CD-00000000",
        fingerprint=fingerprint(cert.code) if cert else "0000-0000-0000",
        verify_url=check_url(cert) if cert else _site(),
        seal_url=row.marriage_seal_url if row else None,
        photo_url=r.photo_url, sample=cert is None,
    )


def file_name(r: LifeEventRequest) -> str:
    import re
    import unicodedata
    plain = unicodedata.normalize("NFKD", facts(r)["child_name"]).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^A-Za-z0-9]+", "-", plain).strip("-") or "Child"
    return f"{slug}-Dedication-Certificate.pdf"


async def _tell_member(db: AsyncSession, r: LifeEventRequest, cert: Cert) -> None:
    """A note in the account of whoever asked, if they have one."""
    from models.notification import Notification, NotificationType
    from models.user import User, UserStatus
    uid = r.user_id or (await db.execute(select(User.id).where(
        func.lower(User.email) == r.requester_email.lower(), User.status == UserStatus.ACTIVE))).scalar_one_or_none()
    if uid:
        db.add(Notification(
            user_id=uid, title="Your dedication certificate is ready", type=NotificationType.GENERAL,
            message=f"{facts(r)['child_name']}'s certificate is on your dashboard. "
                    f"You can download it until {long_date(cert.closes_at.date())}.",
        ))


async def deliver(db: AsyncSession, request_id: str, again: bool = False) -> str:
    """Email the certificate and open its download.

    Returns sent, failed, busy (another attempt is running) or skipped.
    `again` is an admin asking for it, whatever the date and whether or not it
    has gone before."""
    from services.email_service import send_dedication_certificate
    now = datetime.utcnow()
    cert = await cert_of(db, request_id)
    if not cert or cert.withdrawn_at:
        return "skipped"
    if again and cert.emailed_code == cert.code and cert.emailed_at and cert.state == "open" \
            and now - cert.emailed_at < timedelta(seconds=60):
        return "sent"  # the same request repeated after a dropped connection
    claim = update(Cert).where(
        Cert.id == cert.id, or_(Cert.sending_at.is_(None), Cert.sending_at < now - timedelta(minutes=10)))
    if not again:
        claim = claim.where(Cert.emailed_at.is_(None), Cert.opens_at <= now, Cert.attempts < MAX_ATTEMPTS)
    got = await db.execute(claim.values(sending_at=now, attempts=Cert.attempts + 1)
                           .execution_options(synchronize_session=False))
    await db.commit()
    if got.rowcount != 1:
        return "busy" if again else "skipped"
    await db.refresh(cert)
    r = (await db.execute(select(LifeEventRequest).where(LifeEventRequest.id == request_id))).scalar_one()

    code, until, ok = cert.code, end_of_day(DAYS_OPEN), False
    try:
        ok = await send_dedication_certificate(
            to_email=r.requester_email, name=r.requester_name, child=facts(r)["child_name"],
            until=long_date(until.date()), link=page_url(cert), pdf=await draw(db, r, cert), filename=file_name(r))
    except Exception as e:
        print(f"[dedication] certificate {cert.number} not sent: {type(e).__name__}: {e}", flush=True)

    cert.sending_at = None
    if ok:
        first = cert.emailed_at is None
        cert.emailed_at, cert.emailed_code, cert.closes_at = datetime.utcnow(), code, until
        cert.opens_at = min(cert.opens_at, cert.emailed_at)
        if first:
            await _tell_member(db, r, cert)
    await db.commit()
    return "sent" if ok else "failed"


async def send_due() -> int:
    """Send every certificate whose day has come."""
    from database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        ids = (await db.execute(select(Cert.request_id).where(
            Cert.emailed_at.is_(None), Cert.withdrawn_at.is_(None),
            Cert.opens_at <= datetime.utcnow(), Cert.attempts < MAX_ATTEMPTS))).scalars().all()
    sent = 0
    for rid in ids:
        async with AsyncSessionLocal() as db:
            sent += await deliver(db, rid) == "sent"
    return sent


async def clock(every: int = 600) -> None:
    """Runs beside the site. If the server was asleep on the day, the
    certificates go out when it next wakes."""
    while True:
        try:
            await send_due()
        except Exception as e:
            print(f"[dedication] could not check for certificates: {type(e).__name__}: {e}", flush=True)
        await asyncio.sleep(every)
