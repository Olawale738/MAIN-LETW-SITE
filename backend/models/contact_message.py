"""
Messages visitors send from the Contact page, "Tell us you're coming" from the
Sunday page, and requests from the Prayer Request page.
"""

import uuid
from datetime import date, datetime
from typing import List, Optional
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


# message = the Contact page form, visit = "Tell us you're coming",
# prayer = the Prayer Request page
KINDS = ("message", "visit", "prayer")
# spam = filled in a field people cannot see. Kept, never emailed.
STATUSES = ("new", "answered", "spam")


class ContactMessage(Base):
    __tablename__ = "contact_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    kind: Mapped[str] = mapped_column(String(20), default="message", nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(320), nullable=False, index=True)
    subject: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    message: Mapped[str] = mapped_column(Text, default="", nullable=False)

    visit_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    party_size: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    status: Mapped[str] = mapped_column(String(20), default="new", nullable=False, index=True)
    # Whether the copy to the church inbox went out. The dashboard shows a
    # warning on any message where it did not.
    emailed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False, index=True)

    replies: Mapped[List["ContactReply"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin", order_by="ContactReply.created_at")


class ContactReply(Base):
    """An answer an admin wrote in the dashboard and the site emailed."""
    __tablename__ = "contact_replies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    message_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("contact_messages.id", ondelete="CASCADE"), nullable=False, index=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    sent_by: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    # False only while the email is on its way out.
    sent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
