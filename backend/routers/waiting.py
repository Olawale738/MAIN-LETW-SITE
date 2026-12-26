"""
How many people are waiting for the church to answer, for each list in Admin.
The numbers stand beside the lists in the Admin menu.
"""

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models.contact_message import ContactMessage
from models.counselling import CounsellingBooking
from models.decision import Decision
from models.evangelism import EvangelismInterest
from models.intercession import IntercessionRequest
from models.life_event import LifeEventRequest
from models.marriage_prep import MarriagePrepCouple
from models.online_campus import AltarCallResponse, OnlineCommunion, RaiseHand
from models.sanctuary import SanctuaryBooking
from models.small_group import SmallGroupInterest
from models.theology import TheologyApplication
from models.user import User
from utils.dependencies import get_admin_user


router = APIRouter(prefix="/api/waiting", tags=["Waiting"])


def _lists():
    """The Admin page, and what still needs an answer on it."""
    return [
        ("/admin/contact-messages", ContactMessage.status == "new"),
        ("/admin/evangelism-signups", EvangelismInterest.contacted_at.is_(None)),
        ("/admin/online-campus", AltarCallResponse.followed_up.is_(False)),
        ("/admin/online-campus", RaiseHand.status == "open"),
        ("/admin/online-campus", OnlineCommunion.status == "requested"),
        ("/admin/intercessors", IntercessionRequest.status == "waiting"),
        ("/admin/decisions", Decision.is_verified.is_(False) & (func.trim(func.coalesce(Decision.testimony, "")) != "")),
        # Many people apply and never pay the fee, so a new one is counted for two weeks.
        ("/admin/theology-admissions", (TheologyApplication.status == "pending")
         & (TheologyApplication.created_at > datetime.utcnow() - timedelta(days=14))),
        ("/admin/marriage-prep", MarriagePrepCouple.assigned_pastor_user_id.is_(None)
         & MarriagePrepCouple.status.in_(["enrolled", "in_progress"])),
        ("/admin/counselling", CounsellingBooking.status == "pending"),
        ("/admin/small-groups", SmallGroupInterest.status == "pending"),
        ("/admin/life-events", LifeEventRequest.status == "pending"),
        ("/admin/sanctuary", SanctuaryBooking.status == "requested"),
    ]


@router.get("")
async def waiting(db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)) -> dict[str, int]:
    lists = _lists()
    counts = (await db.execute(select(*[
        select(func.count()).where(still_waiting).scalar_subquery() for _page, still_waiting in lists
    ]))).one()
    out: dict[str, int] = {}
    for (page, _still), n in zip(lists, counts):
        if n:
            out[page] = out.get(page, 0) + n
    return out
