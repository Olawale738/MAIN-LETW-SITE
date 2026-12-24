"""
Alter Sound songs must play on every phone, and showing the page must not load
the songs themselves.

Run from the backend folder (needs aiosqlite; touches no real database):

    python -m unittest tests.test_alter_sound_songs
"""

import os
import sqlite3
import sys
import unittest

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///file:songs?mode=memory&cache=shared&uri=true"
os.environ["DEBUG"] = os.environ["EMAIL_ENABLED"] = "false"
os.environ["RESEND_API_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "only-for-tests")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import httpx
from fastapi import FastAPI
from sqlalchemy import event

import models  # noqa: F401  (registers every table)
from database import AsyncSessionLocal, Base, engine
from models.alter_sound import AlterSoundPageSettings, AudioCategory, AudioTrack
from routers import alter_sound
from utils.dependencies import get_admin_user

app = FastAPI()
app.include_router(alter_sound.router)
app.dependency_overrides[get_admin_user] = lambda: None

# Keeps the practice database, which lives in memory, alive between requests.
_open = sqlite3.connect("file:songs?mode=memory&cache=shared", uri=True)

TABLES = [m.__table__ for m in (AudioCategory, AudioTrack, AlterSoundPageSettings)]
SONG = bytes(range(256)) * 40
PICTURE = b"picture"


class SongCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        async with engine.begin() as c:
            await c.run_sync(lambda s: Base.metadata.drop_all(s, tables=TABLES))
            await c.run_sync(lambda s: Base.metadata.create_all(s, tables=TABLES))
        async with AsyncSessionLocal() as db:
            db.add(AudioCategory(id="c", name="Worship"))
            for n, filename in (("one", "song.mp3"), ("two", "Ọlọ́run “tóbi”.mp3")):
                db.add(AudioTrack(
                    id=n, category_id="c", title=n, is_featured=True, audio_data=SONG, audio_size=len(SONG),
                    audio_filename=filename, audio_mime_type="audio/mpeg",
                    cover_image_data=PICTURE, cover_image_mime_type="image/webp"))
            await db.commit()
        self.http = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.sql = []
        event.listen(engine.sync_engine, "before_cursor_execute", self._note)

    async def asyncTearDown(self):
        event.remove(engine.sync_engine, "before_cursor_execute", self._note)
        await self.http.aclose()
        await engine.dispose()

    def _note(self, _conn, _cursor, statement, *_rest):
        self.sql.append(statement)

    async def song(self, which="one", part=None):
        return await self.http.get(f"/api/alter-sound/tracks/{which}/audio", headers={"Range": part} if part else {})


class Playing(SongCase):
    async def test_iphone_asks_for_two_bytes_first(self):
        r = await self.song(part="bytes=0-1")
        self.assertEqual(r.status_code, 206)
        self.assertEqual(r.content, SONG[:2])
        self.assertEqual(r.headers["content-range"], f"bytes 0-1/{len(SONG)}")
        self.assertEqual(r.headers["content-length"], "2")

    async def test_skipping_ahead(self):
        r = await self.song(part="bytes=5000-")
        self.assertEqual((r.status_code, r.content), (206, SONG[5000:]))

    async def test_whole_song(self):
        r = await self.song()
        self.assertEqual((r.status_code, r.content), (200, SONG))
        self.assertEqual(r.headers["accept-ranges"], "bytes")
        self.assertEqual(r.headers["content-type"], "audio/mpeg")

    async def test_yoruba_file_name(self):
        r = await self.song("two")
        self.assertEqual((r.status_code, r.content), (200, SONG))
        self.assertTrue(r.headers["content-disposition"].startswith("inline"))

    async def test_missing_song(self):
        self.assertEqual((await self.song("none")).status_code, 404)


class ShowingThePage(SongCase):
    def assertNoSongsLoaded(self):
        self.assertTrue(self.sql)
        for statement in self.sql:
            self.assertNotIn("audio_data", statement)
            self.assertNotIn("cover_image_data", statement)

    async def test_page_lists_songs_without_loading_them(self):
        r = await self.http.get("/api/alter-sound/page-data")
        self.assertEqual(r.status_code, 200)
        self.assertEqual([t["id"] for t in r.json()["all_tracks"]], ["one", "two"])
        self.assertEqual(len(r.json()["featured_tracks"]), 2)
        self.assertNoSongsLoaded()

    async def test_admin_list_does_not_load_them(self):
        r = await self.http.get("/api/alter-sound/admin/tracks")
        self.assertEqual(len(r.json()), 2)
        self.assertNoSongsLoaded()

    async def test_counting_a_play_does_not_load_the_song(self):
        for _ in range(2):
            r = await self.http.post("/api/alter-sound/tracks/one/play")
        self.assertEqual((r.status_code, r.json()["play_count"]), (200, 2))
        self.assertNoSongsLoaded()

    async def test_changing_a_title_keeps_the_song(self):
        r = await self.http.put("/api/alter-sound/admin/tracks/one", data={"title": "New name"})
        self.assertEqual((r.status_code, r.json()["title"]), (200, "New name"))
        self.assertEqual((await self.song()).content, SONG)
        self.assertEqual((await self.http.get("/api/alter-sound/tracks/one/cover")).content, PICTURE)


if __name__ == "__main__":
    unittest.main()
