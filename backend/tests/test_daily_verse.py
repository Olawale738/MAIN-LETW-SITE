"""
The verse for the day goes through every book of the Bible, one a day, and what
the church changed in Admin stays as they left it.

Run from the backend folder (needs aiosqlite; touches no real database):

    python -m unittest tests.test_daily_verse
"""

import os
import re
import sqlite3
import sys
import unittest
from datetime import date, timedelta
from unittest.mock import patch

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///file:verses?mode=memory&cache=shared&uri=true"
os.environ["DEBUG"] = os.environ["EMAIL_ENABLED"] = "false"
os.environ["RESEND_API_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "only-for-tests")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import httpx
from fastapi import FastAPI
from sqlalchemy import delete, select

import models  # noqa: F401  (registers every table)
from data.kjv_daily_verses import KJV_VERSES, MORE_VERSES
from database import AsyncSessionLocal, Base, engine
from models.daily_verse import DailyVerse
from routers import daily_verse
from utils.dependencies import get_admin_user

app = FastAPI()
app.include_router(daily_verse.router)
app.dependency_overrides[get_admin_user] = lambda: None

# Keeps the practice database, which lives in memory, alive between requests.
_open = sqlite3.connect("file:verses?mode=memory&cache=shared", uri=True)

BOOKS = """Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,
1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalm,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,
Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,
Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,
1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,
3 John,Jude,Revelation""".replace("\n", "").split(",")


def book(reference):
    return re.sub(r" \d+:.*$", "", reference)


class Verses(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        async with engine.begin() as c:
            await c.run_sync(lambda s: Base.metadata.drop_all(s, tables=[DailyVerse.__table__]))
            await c.run_sync(lambda s: Base.metadata.create_all(s, tables=[DailyVerse.__table__]))
        self.http = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")

    async def asyncTearDown(self):
        await self.http.aclose()
        await engine.dispose()

    async def first_list(self):
        """The church's list as it is today: the first 365 and nothing else."""
        async with AsyncSessionLocal() as db:
            for i, (ref, text) in enumerate(KJV_VERSES):
                db.add(DailyVerse(reference=ref, text=text, translation="KJV", sort_order=i))
            await db.commit()

    async def kept(self):
        async with AsyncSessionLocal() as db:
            return [v.reference for v in (await db.execute(select(DailyVerse))).scalars()]

    async def days(self, start, many):
        """What is shown on so many days in a row. The address the pages use is asked about three of them."""
        async with AsyncSessionLocal() as db:
            verses = await daily_verse.rotation(db)
        shown = [daily_verse.verse_for(start + timedelta(days=n), verses).reference for n in range(many)]
        for n in (0, many // 2, many - 1):
            today = start + timedelta(days=n)
            with patch.object(daily_verse, "date", type("Day", (date,), {"today": classmethod(lambda _: today)})):
                self.assertEqual((await self.http.get("/api/daily-verse/today")).json()["reference"], shown[n])
        return shown

    async def test_every_verse_of_every_book_has_its_day(self):
        await self.first_list()
        await daily_verse.add_missing_books()
        many = len(KJV_VERSES) + len(MORE_VERSES)
        *shown, after = await self.days(date(2026, 12, 27), many + 1)
        self.assertCountEqual(shown, [ref for ref, _ in KJV_VERSES + MORE_VERSES])
        self.assertEqual({book(r) for r in shown}, set(BOOKS))
        self.assertEqual(after, shown[0])

    async def test_the_added_books_are_spread_out(self):
        await self.first_list()
        await daily_verse.add_missing_books()
        added = {ref for ref, _ in MORE_VERSES}
        shown = await self.days(date(2027, 1, 1), 60)
        self.assertGreater(sum(r in added for r in shown), 10)

    async def test_they_are_added_once_and_a_deleted_one_stays_deleted(self):
        await self.first_list()
        await daily_verse.add_missing_books()
        gone = MORE_VERSES[0][0]
        async with AsyncSessionLocal() as db:
            await db.execute(delete(DailyVerse).where(DailyVerse.reference == gone))
            await db.commit()
        before = await self.kept()
        await daily_verse.add_missing_books()
        self.assertCountEqual(await self.kept(), before)
        self.assertNotIn(gone, before)

    async def test_a_church_with_its_own_list_is_left_alone(self):
        await daily_verse.add_missing_books()
        self.assertEqual(await self.kept(), [])
        async with AsyncSessionLocal() as db:
            db.add(DailyVerse(reference="John 3:16", text="Our own words"))
            await db.commit()
        await daily_verse.add_missing_books()
        self.assertEqual(await self.kept(), ["John 3:16"])

    async def test_the_button_in_admin_adds_them_all_and_nothing_twice(self):
        await self.http.post("/api/daily-verse/seed-kjv")
        first = await self.kept()
        self.assertEqual({book(r) for r in first}, set(BOOKS))
        again = (await self.http.post("/api/daily-verse/seed-kjv?force=true")).json()
        self.assertEqual((again["added"], len(await self.kept())), (0, len(first)))


class Words(unittest.TestCase):
    def test_the_added_verses_are_new_and_clean(self):
        first = {ref for ref, _ in KJV_VERSES}
        refs = [ref for ref, _ in MORE_VERSES]
        self.assertEqual((len(refs), first & set(refs)), (len(set(refs)), set()))
        for ref, text in MORE_VERSES:
            self.assertRegex(ref, r"^(\d )?[A-Z][A-Za-z ]+ \d+:\d+(-\d+)?$")
            self.assertRegex(text, r"^[A-Z][^\[\]{}<>¶\n]+$", ref)
            self.assertNotIn("  ", text, ref)


if __name__ == "__main__":
    unittest.main()
