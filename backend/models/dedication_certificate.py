"""
The certificate made when a child dedication is approved.

What is printed on it lives in LifeEventRequest.details and approved_date. This
row holds its number, its private link, and when it can be downloaded.
"""

import secrets
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


def new_code() -> str:
    return secrets.token_hex(8)


class DedicationCertificate(Base):
    __tablename__ = "dedication_certificates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("life_event_requests.id", ondelete="CASCADE"), unique=True, nullable=False)
    number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    # The family's private link. Whoever holds it can download while it is open.
    token: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, default=lambda: secrets.token_urlsafe(24))
    # Printed in the QR code. Changes when the details are corrected, so an
    # older copy no longer passes the check.
    code: Mapped[str] = mapped_column(String(32), nullable=False, default=new_code)

    opens_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, index=True)
    closes_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    withdrawn_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    emailed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    emailed_code: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    # Set while an email is on its way out, so two attempts never overlap.
    sending_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    downloads: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_download_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    @property
    def state(self) -> str:
        """waiting (before the dedication), open, closed or withdrawn."""
        now = datetime.utcnow()
        if self.withdrawn_at:
            return "withdrawn"
        if now < self.opens_at:
            return "waiting"
        return "open" if now < self.closes_at else "closed"

    @property
    def outdated(self) -> bool:
        """The details were corrected after the family was emailed."""
        return bool(self.emailed_code and self.emailed_code != self.code)
