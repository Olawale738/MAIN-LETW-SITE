"""
Whoever asks the church for something is promised an answer, so every request
must reach the church office, and be counted in Admin until it is dealt with.

Run from the backend folder (needs aiosqlite; touches no real database and
sends no email):

    python -m unittest tests.test_requests_reach_the_office
"""

import os
import sqlite3
import sys
import unittest
from datetime import datetime, timedelta

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///file:asking?mode=memory&cache=shared&uri=true"
os.environ["DEBUG"] = os.environ["EMAIL_ENABLED"] = "false"
os.environ["RESEND_API_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "only-for-tests")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import event, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles


@compiles(JSONB, "sqlite")
def _jsonb_as_json(_type, _compiler, **_kw):
    return "JSON"


import httpx
from fastapi import FastAPI

import models  # noqa: F401  (registers every table)
from database import AsyncSessionLocal, Base, engine
from models.contact_message import ContactMessage, ContactReply
from models.conversion_journey import ConversionJourney
from models.counselling import CounsellingAvailability, CounsellingBooking
from models.decision import Decision
from models.department import DepartmentMember, DepartmentType
from models.evangelism import EvangelismInterest
from models.intercession import IntercessionRequest, Intercessor
from models.life_event import LifeEventRequest
from models.marriage_prep import MarriagePrepCouple
from models.ministry_content import MinistryContent
from models.online_campus import AltarCallResponse, OnlineCommunion, OnlineService, RaiseHand
from models.sanctuary import SanctuaryBooking, SanctuaryRoom
from models.small_group import SmallGroup, SmallGroupInterest
from models.theology import TheologyApplication, TheologyProgram
from models.user import User, UserRole, UserStatus
from routers import (counselling, decisions, evangelism, intercession, marriage_prep, online_campus,
                     small_groups, theology, waiting)
from services import email_service
from utils import rate_limit
from utils.security import create_tokens

app = FastAPI()
for module in (counselling, decisions, evangelism, intercession, marriage_prep, online_campus,
               small_groups, theology, waiting):
    app.include_router(module.router)

# Keeps the practice database, which lives in memory, alive between requests.
_open = sqlite3.connect("file:asking?mode=memory&cache=shared", uri=True)

_used = {m.__table__ for m in (User, ContactMessage, ContactReply, ConversionJourney, CounsellingAvailability,
                               CounsellingBooking, Decision, DepartmentMember, EvangelismInterest, IntercessionRequest,
                               Intercessor, LifeEventRequest, MarriagePrepCouple, MinistryContent, AltarCallResponse,
                               OnlineCommunion, OnlineService, RaiseHand, SanctuaryBooking, SanctuaryRoom, SmallGroup,
                               SmallGroupInterest, TheologyApplication, TheologyProgram)}
_used |= {key.column.table for table in _used for key in table.foreign_keys}
TABLES = [t for t in Base.metadata.sorted_tables if t in _used]
OFFICE = "office@example.com"
ADA = {"name": "Ada Obi", "email": "ada@example.com"}

mail = []


async def _keep(to, subject, html, *_a, reply_to=None, **_k):
    mail.append({"to": to, "subject": subject, "html": html, "reply_to": reply_to})
    return True


async def _office():
    return OFFICE


async def _email_is_on():
    return {"enabled": True}


email_service.send_email = _keep
email_service._admin_notify_email = _office
email_service._email_config = _email_is_on


class Case(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        async with engine.begin() as c:
            if not _open.execute("select 1 from sqlite_master").fetchone():
                await c.run_sync(lambda k: Base.metadata.create_all(k, tables=TABLES))
            for t in reversed(TABLES):
                await c.execute(t.delete())
        mail.clear()
        rate_limit._history.clear()
        email_service._email_config = _email_is_on
        self.web = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.web.aclose)
        self.admin = await self.person("Pastor", role=UserRole.ADMIN)

    async def save(self, row):
        async with AsyncSessionLocal() as s:
            s.add(row)
            await s.commit()
        return row

    async def person(self, name, **kw):
        return await self.save(User(name=name, email=f"{name.lower()}@example.com",
                                    **{"status": UserStatus.ACTIVE, "services": [], **kw}))

    def key(self, user):
        return {"Authorization": "Bearer " + create_tokens(user.id, user.email)["access_token"]}

    async def send(self, path, body, expect=201):
        r = await self.web.post("/api" + path, json=body)
        self.assertEqual(r.status_code, expect, r.text)
        return r.json()

    async def admin_does(self, method, path, body=None, expect=200):
        r = await self.web.request(method, "/api" + path, json=body, headers=self.key(self.admin))
        self.assertEqual(r.status_code, expect, r.text)
        return r.json()

    async def waiting(self):
        return await self.admin_does("GET", "/waiting")

    def to(self, address):
        return [m for m in mail if m["to"] == address]

    def told(self, address, *words):
        """Exactly one email went to this address, and these words are in it."""
        letters = self.to(address)
        self.assertEqual(len(letters), 1, f"{address}: {[m['subject'] for m in letters]}")
        for w in words:
            self.assertIn(w, letters[0]["subject"] + letters[0]["html"])
        return letters[0]


class TheOfficeIsTold(Case):
    async def test_evangelism(self):
        lead = await self.person("Lead")
        other = await self.person("Helper")
        await self.save(DepartmentMember(user_id=lead.id, department=DepartmentType.EVANGELISM, is_coordinator=True))
        await self.save(DepartmentMember(user_id=other.id, department=DepartmentType.EVANGELISM))
        await self.send("/evangelism/interest", {**ADA, "phone": "0800", "availability": "Saturdays", "message": "Street outreach"})
        letter = self.told(OFFICE, "Ada Obi", "ada@example.com", "0800", "Saturdays", "Street outreach", "/admin/evangelism-signups")
        self.assertEqual(letter["reply_to"], "ada@example.com")
        self.told(lead.email, "Ada Obi")
        self.assertFalse(self.to(other.email))
        self.told(ADA["email"], "Hi Ada Obi")
        self.assertEqual((await self.waiting())["/admin/evangelism-signups"], 1)
        [row] = await self.admin_does("GET", "/evangelism/interests")
        self.assertIsNone(row["contacted_at"])
        await self.admin_does("PUT", f"/evangelism/interests/{row['id']}/contacted", {"contacted": True})
        self.assertNotIn("/admin/evangelism-signups", await self.waiting())
        self.assertTrue((await self.admin_does("GET", "/evangelism/interests"))[0]["contacted_at"])
        await self.admin_does("PUT", f"/evangelism/interests/{row['id']}/contacted", {"contacted": False})
        self.assertEqual((await self.waiting())["/admin/evangelism-signups"], 1)

    async def test_altar_call(self):
        await self.send("/online-campus/altar-call", {**ADA, "phone": "0800", "kind": "salvation", "note": "I said yes"})
        self.told(OFFICE, "Ada Obi", "0800", "give their life to Jesus", "I said yes", "/admin/online-campus")
        self.assertEqual(len(self.to(ADA["email"])), 1)
        self.assertEqual((await self.waiting())["/admin/online-campus"], 1)

    async def test_altar_call_without_an_email(self):
        await self.send("/online-campus/altar-call", {"name": "Ada Obi", "phone": "0800"})
        self.assertIsNone(self.told(OFFICE, "0800")["reply_to"])

    async def test_raised_hand(self):
        await self.send("/online-campus/raise-hand", {"display_name": "Ada Obi", "message": "Please call me\nReach me on: 0800"})
        self.told(OFFICE, "Ada Obi", "Please call me", "Reach me on: 0800", "/admin/online-campus")
        self.assertEqual((await self.waiting())["/admin/online-campus"], 1)

    async def test_communion_is_told_and_its_confirmation_reaches_the_person(self):
        r = await self.send("/online-campus/communion", {**ADA, "requested_date": "2027-01-10", "timezone": "Africa/Lagos", "note": "First time"})
        self.told(OFFICE, "Ada Obi", "Sunday 10 January 2027", "First time", "/admin/online-campus")
        self.told(ADA["email"], "Sunday 10 January 2027")
        mail.clear()
        communion = f"/online-campus/communion/{r['id']}"
        r = await self.admin_does("PUT", communion,
                              {"status": "confirmed", "confirmed_datetime": "2027-01-10T18:30:00", "link": "https://meet.example.com/letw"})
        self.assertTrue(r["emailed"])
        letter = self.told(ADA["email"], "Sunday 10 January 2027 at 18:30", "Africa/Lagos", "https://meet.example.com/letw")
        self.assertEqual(letter["reply_to"], OFFICE)
        self.assertEqual(await self.waiting(), {})
        mail.clear()
        await self.admin_does("PUT", communion, {"status": "completed"})
        self.assertEqual(mail, [])

    async def test_admin_is_warned_when_a_communion_answer_cannot_be_emailed(self):
        async def off():
            return {"enabled": False}

        r = await self.send("/online-campus/communion", {**ADA, "requested_date": "2027-01-10"})
        email_service._email_config = off
        r = await self.admin_does("PUT", f"/online-campus/communion/{r['id']}", {"status": "cancelled"})
        self.assertFalse(r["emailed"])

    async def test_communion_link_must_be_a_web_address(self):
        r = await self.send("/online-campus/communion", {**ADA, "requested_date": "2027-01-10"})
        await self.admin_does("PUT", f"/online-campus/communion/{r['id']}",
                              {"status": "confirmed", "confirmed_datetime": "2027-01-10T18:30:00", "link": "javascript:alert(1)"}, expect=422)

    async def test_theology_school(self):
        p = await self.save(TheologyProgram(name="Diploma in Theology", slug="dip", tuition_amount=100))
        body = {"program_id": p.id, "full_name": "Ada Obi", "email": ADA["email"], "phone": "0800"}
        await self.send("/theology/apply", body)
        self.told(OFFICE, "Ada Obi", "Diploma in Theology", "0800", "/admin/theology-admissions")
        self.assertEqual((await self.waiting())["/admin/theology-admissions"], 1)
        await self.send("/theology/apply", body)
        self.assertEqual(len(self.to(OFFICE)), 1, "applying again is the same application")

    async def test_marriage_preparation(self):
        c = await self.send("/marriage-prep/enrol", {"partner_a_name": "Ada", "partner_a_email": ADA["email"],
                                                     "partner_b_name": "Tobi", "intended_wedding_date": "2027-06-05T00:00:00"})
        letter = self.told(OFFICE, "Ada and Tobi", "Saturday 5 June 2027", "/admin/marriage-prep")
        self.assertNotIn(c["id"], letter["html"], "the couple's own link opens their course, so it stays with them")
        self.assertEqual((await self.waiting())["/admin/marriage-prep"], 1)
        async with AsyncSessionLocal() as s:
            (await s.scalar(select(MarriagePrepCouple))).assigned_pastor_user_id = self.admin.id
            await s.commit()
        self.assertEqual(await self.waiting(), {})

    async def test_testimony(self):
        await self.send("/decisions/testimonies/submit", {**ADA, "testimony": "The Lord healed me."})
        self.told(OFFICE, "Ada Obi", "The Lord healed me.", "/admin/decisions")
        self.told(ADA["email"], "Hi Ada Obi")
        self.assertEqual((await self.waiting())["/admin/decisions"], 1)

    async def test_counselling_time(self):
        pastor = await self.person("Wale")
        when = "2027-01-04T10:00:00"
        b = await self.send("/counselling/bookings", {"pastor_id": pastor.id, "user_name": "Ada Obi", "user_email": ADA["email"],
                                                      "scheduled_at": when, "topic": "Marriage", "notes": "We are struggling"})
        for address in (OFFICE, pastor.email):
            letter = self.told(address, "Ada Obi", "Monday 4 January 2027 at 10:00", "Wale", "/admin/counselling")
            self.assertNotIn("struggling", letter["html"], "what they wrote in confidence is not put in an email")
        self.told(ADA["email"], "Monday 4 January 2027 at 10:00")
        self.assertEqual((await self.waiting())["/admin/counselling"], 1)
        mail.clear()
        await self.admin_does("PUT", f"/counselling/bookings/{b['id']}", {"status": "confirmed"})
        self.assertEqual(self.told(ADA["email"], "Monday 4 January 2027 at 10:00", "confirmed")["reply_to"], OFFICE)
        self.assertEqual(await self.waiting(), {})
        mail.clear()
        await self.admin_does("PUT", f"/counselling/bookings/{b['id']}", {"status": "confirmed"})
        await self.admin_does("PUT", f"/counselling/bookings/{b['id']}", {"pastor_notes": "Called"})
        await self.admin_does("PUT", f"/counselling/bookings/{b['id']}", {"status": "completed"})
        self.assertEqual(mail, [], "they are told once")

    async def test_a_counselling_time_that_cannot_be_kept(self):
        b = await self.send("/counselling/bookings", {"user_name": "Ada Obi", "user_email": ADA["email"], "scheduled_at": "2027-01-04T10:00:00"})
        mail.clear()
        await self.admin_does("PUT", f"/counselling/bookings/{b['id']}", {"status": "cancelled"})
        self.told(ADA["email"], "cannot", "/counselling/book")

    async def test_small_group(self):
        leader = await self.person("Grace")
        g = await self.save(SmallGroup(name="Ikeja Fellowship", leader_name="Grace", leader_user_id=leader.id))
        await self.send(f"/small-groups/{g.id}/interest", {**ADA, "phone": "0800", "note": "I live nearby"})
        for address in (OFFICE, leader.email):
            self.told(address, "Ada Obi", "Ikeja Fellowship", "0800", "I live nearby")
        self.told(ADA["email"], "Ikeja Fellowship")
        self.assertEqual((await self.waiting())["/admin/small-groups"], 1)

    async def test_a_group_leader_without_an_account_is_told_by_the_address_given(self):
        g = await self.save(SmallGroup(name="Ikeja Fellowship", leader_contact="grace@example.com"))
        await self.send(f"/small-groups/{g.id}/interest", ADA)
        self.told("grace@example.com", "Ada Obi")
        mail.clear()
        g = await self.save(SmallGroup(name="Lekki Fellowship", leader_contact="0800 000 000"))
        await self.send(f"/small-groups/{g.id}/interest", ADA)
        self.assertEqual({m["to"] for m in mail}, {OFFICE, ADA["email"]})


class ThePrayerLine(Case):
    async def intercessor(self, name, **kw):
        user = await self.person(name)
        await self.save(Intercessor(user_id=user.id, display_name=name, **kw))
        return user

    async def test_with_nobody_online_the_whole_team_and_the_office_are_told(self):
        a, b = await self.intercessor("Esther"), await self.intercessor("Daniel")
        paused = await self.intercessor("Paul", is_active=False)
        r = await self.send("/intercession/requests", {"text": "Pray for my mother", "display_name": "Ada", "category": "Health"})
        self.assertIsNone(r["assigned_intercessor"])
        for address in (OFFICE, a.email, b.email):
            self.told(address, "Ada", "Pray for my mother")
        self.assertFalse(self.to(paused.email))
        self.assertEqual((await self.waiting())["/admin/intercessors"], 1)

    async def test_an_anonymous_request_stays_anonymous(self):
        await self.send("/intercession/requests", {"text": "Pray for me", "display_name": "Ada", "is_anonymous": True})
        self.assertNotIn("Ada", self.told(OFFICE, "A child of God")["html"])

    async def test_whoever_comes_online_next_picks_up_what_is_waiting(self):
        esther = await self.intercessor("Esther")
        await self.send("/intercession/requests", {"text": "Pray for my mother"})
        r = await self.web.post("/api/intercession/me/toggle-available", headers=self.key(esther))
        self.assertTrue(r.json()["is_available_now"])
        queue = (await self.web.get("/api/intercession/me/queue", headers=self.key(esther))).json()
        self.assertEqual([q["text"] for q in queue], ["Pray for my mother"])
        self.assertEqual(await self.waiting(), {})

    async def test_someone_offline_is_given_nothing(self):
        esther = await self.intercessor("Esther")
        await self.send("/intercession/requests", {"text": "Pray for my mother"})
        queue = (await self.web.get("/api/intercession/me/queue", headers=self.key(esther))).json()
        self.assertEqual(queue, [])

    async def test_one_person_is_not_handed_everything(self):
        esther = await self.intercessor("Esther", is_available_now=True)
        for n in range(8):
            await self.save(IntercessionRequest(text=f"Request {n}", status="waiting", created_at=datetime.utcnow() + timedelta(minutes=n)))
        queue = (await self.web.get("/api/intercession/me/queue", headers=self.key(esther))).json()
        self.assertEqual({q["text"] for q in queue}, {f"Request {n}" for n in range(5)}, "the five who waited longest")

    async def test_admin_can_mark_one_as_prayed_for(self):
        r = await self.send("/intercession/requests", {"text": "Pray for my mother"})
        await self.admin_does("PUT", f"/intercession/admin/requests/{r['request_id']}/prayed")
        self.assertEqual(await self.waiting(), {})


class Safety(Case):
    async def test_only_admins_see_what_is_waiting(self):
        member = await self.person("Member")
        self.assertEqual((await self.web.get("/api/waiting", headers=self.key(member))).status_code, 403)
        self.assertIn((await self.web.get("/api/waiting")).status_code, (401, 403))

    async def test_what_is_waiting_takes_one_question_to_the_database(self):
        asked = []
        listen = lambda *a: asked.append(a[2]) if "count(" in a[2].lower() else None
        event.listen(engine.sync_engine, "before_cursor_execute", listen)
        try:
            self.assertEqual(await self.waiting(), {})
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", listen)
        self.assertEqual(len(asked), 1)

    async def test_other_lists_already_told_are_counted_too(self):
        await self.save(ContactMessage(name="A", email="a@example.com", subject="", message="Hi"))
        await self.save(ContactMessage(name="B", email="b@example.com", subject="", message="Hi", status="answered"))
        await self.save(ContactMessage(name="C", email="c@example.com", subject="", message="Hi", status="spam"))
        await self.save(LifeEventRequest(kind="wedding", requester_name="A", requester_email="a@example.com", preferred_date=datetime(2027, 1, 1).date()))
        self.assertEqual(await self.waiting(), {"/admin/contact-messages": 1, "/admin/life-events": 1})

    async def test_an_old_unpaid_application_stops_being_counted(self):
        p = await self.save(TheologyProgram(name="Diploma", slug="dip"))
        await self.save(TheologyApplication(program_id=p.id, full_name="A", email="a@example.com", created_at=datetime.utcnow() - timedelta(days=40)))
        self.assertEqual(await self.waiting(), {})

    async def test_words_from_a_visitor_cannot_change_the_email(self):
        await self.send("/evangelism/interest", {"name": "Ada <b>\nBcc: x@example.com", "email": ADA["email"], "message": "<script>alert(1)</script> {email}"})
        letter = self.told(OFFICE)
        self.assertNotIn("<script>", letter["html"])
        self.assertNotIn("<b>", letter["html"])
        self.assertIn("{email}", letter["html"], "braces are left as typed")
        self.assertNotIn("\n", letter["subject"])

    async def test_our_thank_you_cannot_carry_someone_elses_advert(self):
        await self.send("/evangelism/interest", {"name": "Win money at https://bad.example.com", "email": "stranger@example.com"})
        self.assertNotIn("bad.example.com", self.told("stranger@example.com", "Hi Friend")["html"])

    async def test_a_robot_reaches_nobody_but_can_be_found(self):
        await self.send("/evangelism/interest", {**ADA, "fax_number": "1"})
        await self.send("/decisions/testimonies/submit", {**ADA, "testimony": "Buy now please", "fax_number": "1"})
        await self.send("/intercession/requests", {"text": "Buy now please", "fax_number": "1"})
        self.assertEqual(mail, [])
        self.assertEqual(await self.waiting(), {})
        async with AsyncSessionLocal() as s:
            self.assertEqual({m.status for m in (await s.scalars(select(ContactMessage))).all()}, {"spam"})
            self.assertEqual(len((await s.scalars(select(ContactMessage))).all()), 3)

    async def test_nobody_can_flood_the_office(self):
        for path, body, room in (("/evangelism/interest", ADA, 5), ("/decisions/testimonies/submit", {**ADA, "testimony": "He healed me"}, 5),
                                 ("/marriage-prep/enrol", {"partner_a_name": "A", "partner_a_email": "a@example.com", "partner_b_name": "B"}, 5)):
            codes = [(await self.web.post("/api" + path, json=body)).status_code for _ in range(room + 1)]
            self.assertEqual(codes[-1], 429, path)
            self.assertNotIn(429, codes[:-1], path)

    async def test_the_request_is_kept_when_email_is_off_or_fails(self):
        async def off():
            return {"enabled": False}

        email_service._email_config = off
        await self.send("/evangelism/interest", ADA)
        self.assertEqual(mail, [], "nothing private is written to the server's log instead")
        email_service._email_config = _email_is_on

        async def broken(*_a, **_k):
            raise RuntimeError("the mail provider is down")

        email_service.send_email = broken
        try:
            await self.send("/evangelism/interest", ADA)
        finally:
            email_service.send_email = _keep
        self.assertEqual((await self.waiting())["/admin/evangelism-signups"], 2)

    async def test_a_wrong_email_address_is_refused(self):
        await self.send("/evangelism/interest", {"name": "Ada", "email": "not an address"}, expect=422)
        await self.send("/decisions/testimonies/submit", {"testimony": "He healed me", "email": "a@example.com, b@example.com"}, expect=422)


if __name__ == "__main__":
    unittest.main()
