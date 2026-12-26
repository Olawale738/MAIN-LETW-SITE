"""
Daily Verse API.

Public:  GET /api/daily-verse/today — today's verse (one a day through the whole list)
Admin:   GET/POST/PUT/DELETE /api/daily-verse/*
"""

from datetime import datetime, date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from data.kjv_daily_verses import KJV_VERSES, MORE_VERSES, in_order
from database import AsyncSessionLocal, get_db
from models.daily_verse import DailyVerse
from models.user import User
from utils.dependencies import get_admin_user


router = APIRouter(prefix="/api/daily-verse", tags=["Daily Verse"])


class VerseIn(BaseModel):
    reference: str
    text: str
    translation: Optional[str] = None
    is_active: bool = True
    sort_order: int = 0


class VerseOut(VerseIn):
    id: str


async def rotation(db: AsyncSession) -> list[DailyVerse]:
    return list((await db.execute(
        select(DailyVerse).where(DailyVerse.is_active == True).order_by(DailyVerse.sort_order, DailyVerse.created_at, DailyVerse.id)
    )).scalars().all())


def verse_for(day: date, verses: list[DailyVerse]) -> DailyVerse:
    """One a day right through the list, then from the top again. The same for every
    visitor. It does not start again on 1 January: the list is longer than a year."""
    return verses[day.toordinal() % len(verses)]


@router.get("/today")
async def today_verse(db: AsyncSession = Depends(get_db)):
    verses = await rotation(db)
    if not verses:
        return None
    pick = verse_for(date.today(), verses)
    return {
        "id": pick.id, "reference": pick.reference, "text": pick.text,
        "translation": pick.translation, "date": date.today().isoformat(),
    }


@router.get("/", response_model=List[VerseOut])
async def list_verses(db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    res = await db.execute(select(DailyVerse).order_by(DailyVerse.sort_order, DailyVerse.created_at))
    return res.scalars().all()


@router.post("/", response_model=VerseOut, status_code=201)
async def create_verse(body: VerseIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    v = DailyVerse(**body.model_dump())
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return v


@router.put("/{vid}", response_model=VerseOut)
async def update_verse(vid: str, body: VerseIn, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    res = await db.execute(select(DailyVerse).where(DailyVerse.id == vid))
    v = res.scalar_one_or_none()
    if not v:
        raise HTTPException(404, "Not found")
    for k, val in body.model_dump().items():
        setattr(v, k, val)
    await db.commit()
    await db.refresh(v)
    return v


@router.post("/seed-kjv")
async def seed_kjv(
    force: bool = False,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    """Fill the rotation with King James verses from every book of the Bible (public
    domain). Skips by default if any verses already exist. Pass ?force=true to add anyway."""
    existing = list((await db.execute(select(DailyVerse))).scalars().all())
    every = in_order()
    if existing and not force:
        return {"added": 0, "skipped": len(every), "total_now": len(existing), "reason": "verses already exist; pass force=true to add anyway"}
    have = {(v.reference, v.text) for v in existing}
    new = [v for v in every if v[1:] not in have]
    _add(db, new)
    await db.commit()
    return {"added": len(new), "skipped": len(every) - len(new), "total_now": len(existing) + len(new)}


def _add(db: AsyncSession, verses: list[tuple[int, str, str]]) -> None:
    db.add_all(DailyVerse(reference=ref, text=text, translation="KJV", is_active=True, sort_order=place) for place, ref, text in verses)


async def add_missing_books() -> int:
    """The first list had nothing from 25 books of the Bible. When the server starts,
    a church using that list gets the rest, once. What Admin deletes stays deleted,
    and a church with a list of its own is left alone."""
    async with AsyncSessionLocal() as db:
        have = {(ref, text) for ref, text in await db.execute(select(DailyVerse.reference, DailyVerse.text))}
        if have.isdisjoint(KJV_VERSES) or not have.isdisjoint(MORE_VERSES):
            return 0
        new = in_order()[len(KJV_VERSES):]
        _add(db, new)
        await db.commit()
        return len(new)


@router.delete("/{vid}")
async def delete_verse(vid: str, db: AsyncSession = Depends(get_db), _: User = Depends(get_admin_user)):
    res = await db.execute(select(DailyVerse).where(DailyVerse.id == vid))
    v = res.scalar_one_or_none()
    if not v:
        return {"deleted": 0}
    await db.delete(v)
    await db.commit()
    return {"deleted": 1}
