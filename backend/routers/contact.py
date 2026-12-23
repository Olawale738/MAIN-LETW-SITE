"""
Contact messages.

- Public: send a message, ask for prayer, or say you are coming on a Sunday
- Admin:  read them, reply by email, mark them answered, delete them

A message is saved before anything is emailed, so a mail problem can delay the
office seeing it but can never lose it.
"""

import asyncio
from datetime import date, datetime, timedelta
from typing import Dict, List, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database import AsyncSessionLocal, get_db
from models.contact_message import ContactMessage, ContactReply
from models.intercession import Intercessor
from models.user import User, UserStatus
from utils.dependencies import get_admin_user
from utils.rate_limit import rate_limit


router = APIRouter(prefix="/api/contact", tags=["Contact"])


class MessageIn(BaseModel):
    kind: Literal["message", "visit", "prayer"] = "message"
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    subject: str = Field("", max_length=200)
    message: str = Field("", max_length=5000)
    visit_date: Optional[date] = None
    party_size: Optional[int] = Field(None, ge=1, le=99)
    # Hidden from people on the page, so only a robot fills it in.
    fax_number: str = Field("", max_length=200)

    @field_validator("name", "subject", mode="before")
    @classmethod
    def one_line(cls, v):
        # Both end up in an email subject, where a line break is not allowed.
        return " ".join(v.split()) if isinstance(v, str) else v

    @field_validator("message", mode="before")
    @classmethod
    def trimmed(cls, v):
        return v.strip() if isinstance(v, str) else v


class ReplyOut(BaseModel):
    id: str
    body: str
    sent_by: str
    sent: bool
    created_at: datetime


class MessageOut(BaseModel):
    id: str
    kind: str
    name: str
    email: str
    subject: str
    message: str
    visit_date: Optional[date]
    party_size: Optional[int]
    status: str
    emailed: bool
    created_at: datetime
    replies: List[ReplyOut]


class MessageList(BaseModel):
    items: List[MessageOut]
    counts: Dict[str, int]


class ReplyIn(BaseModel):
    # Made by the dashboard when the reply is started, and kept for every try.
    id: UUID
    subject: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=10000)

    @field_validator("subject", mode="before")
    @classmethod
    def one_line(cls, v):
        return " ".join(v.split()) if isinstance(v, str) else v

    @field_validator("body", mode="before")
    @classmethod
    def trimmed(cls, v):
        return v.strip() if isinstance(v, str) else v


class StatusIn(BaseModel):
    status: Literal["new", "answered", "spam"]


async def _email_church(message_id: str) -> None:
    """Send the church inbox its copy and record whether it went. A prayer
    request then goes to everyone on the prayer team as well."""
    try:
        from services.email_service import send_contact_message_notice, send_prayer_team_copy
        async with AsyncSessionLocal() as db:
            row = await db.get(ContactMessage, message_id)
            if not row:
                return
            row.emailed = await send_contact_message_notice(
                kind=row.kind, name=row.name, email=row.email,
                subject=row.subject, message=row.message,
                visit_date=row.visit_date, party_size=row.party_size,
            )
            await db.commit()
            if row.kind != "prayer":
                return
            team = (await db.execute(
                select(User.email).join(Intercessor, Intercessor.user_id == User.id)
                .where(Intercessor.is_active.is_(True), User.status == UserStatus.ACTIVE)
            )).scalars().all()
        for address in team:
            # One each, so nobody sees the others' addresses, and spaced out so
            # the mail provider does not turn some away for coming too fast.
            await send_prayer_team_copy(address, name=row.name, message=row.message)
            await asyncio.sleep(0.6)
    except Exception as e:
        print(f"[contact] email failed for {message_id}: {type(e).__name__}: {e}", flush=True)


@router.post("", status_code=201)
async def send_message(
    body: MessageIn,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    # Phones on the same network often share one address, so this leaves room
    # for a family filling the form in together.
    _rl=Depends(rate_limit(10, 600, "contact")),
):
    if body.kind != "visit" and not body.message:
        raise HTTPException(400, "Please write your message.")
    if body.kind == "visit" and not body.visit_date:
        raise HTTPException(400, "Please choose the Sunday you are coming.")

    fields = body.model_dump(exclude={"fax_number"})
    fields["status"] = "spam" if body.fax_number.strip() else "new"

    # The site tries again when the connection drops, so the same message can
    # arrive twice. Keep one.
    same = [getattr(ContactMessage, k) == v for k, v in fields.items() if v is not None]
    recent = ContactMessage.created_at >= datetime.utcnow() - timedelta(minutes=10)
    if (await db.execute(select(ContactMessage.id).where(recent, *same).limit(1))).first():
        return {"ok": True}

    row = ContactMessage(**fields)
    db.add(row)
    await db.commit()
    if row.status == "new":
        background.add_task(_email_church, row.id)
    return {"ok": True}


@router.get("/admin", response_model=MessageList)
async def list_messages(
    status: Literal["new", "answered", "spam"] = "new",
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    rows = await db.execute(
        select(ContactMessage).where(ContactMessage.status == status)
        .order_by(ContactMessage.created_at.desc()).limit(300)
    )
    counts = await db.execute(select(ContactMessage.status, func.count()).group_by(ContactMessage.status))
    return {"items": rows.scalars().all(), "counts": dict(counts.all())}


@router.put("/admin/{message_id}")
async def set_status(
    message_id: str,
    body: StatusIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    row = await db.get(ContactMessage, message_id)
    if not row:
        raise HTTPException(404, "Message not found")
    row.status = body.status
    await db.commit()
    return {"ok": True}


@router.post("/admin/{message_id}/reply")
async def reply(
    message_id: str,
    body: ReplyIn,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_admin_user),
):
    """Email an answer to the visitor and move their message to Answered."""
    from services.email_service import send_contact_reply
    row = await db.get(ContactMessage, message_id)
    if not row:
        raise HTTPException(404, "Message not found")

    # A double click, or the dashboard trying again after the connection drops,
    # must not email the visitor twice. So the reply is saved before it is sent,
    # and the database refuses a second one with the same id.
    note = ContactReply(id=str(body.id), message_id=row.id, body=body.body, sent_by=admin.name or admin.email)
    db.add(note)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        earlier = await db.get(ContactReply, str(body.id))
        if earlier and earlier.sent:
            return {"ok": True}
        raise HTTPException(409, "This reply is still being sent. Refresh the page in a minute to see it.")
    try:
        sent = await send_contact_reply(row.email, body.subject, body.body)
    except Exception as e:
        print(f"[contact] reply failed for {message_id}: {type(e).__name__}: {e}", flush=True)
        sent = False
    if not sent:
        await db.delete(note)
        await db.commit()
        raise HTTPException(502, "The email could not be sent.")
    note.sent = True
    row.status = "answered"
    await db.commit()
    return {"ok": True}


@router.delete("/admin/{message_id}")
async def delete_message(
    message_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    row = await db.get(ContactMessage, message_id)
    if not row:
        raise HTTPException(404, "Message not found")
    await db.delete(row)
    await db.commit()
    return {"ok": True}
