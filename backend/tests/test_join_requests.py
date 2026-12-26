"""
Asking to join a ministry must reach the church, and a yes must really open
the door, whether or not the person had an account when they asked.

Run from the backend folder (needs aiosqlite; touches no real database and
sends no email):

    python -m unittest tests.test_join_requests
"""

import os
import re
import sqlite3
import sys
import unittest

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///file:joining?mode=memory&cache=shared&uri=true"
os.environ["DEBUG"] = os.environ["EMAIL_ENABLED"] = "false"
os.environ["RESEND_API_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "only-for-tests")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import event, func, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles


@compiles(JSONB, "sqlite")
def _jsonb_as_json(_type, _compiler, **_kw):
    return "JSON"


import httpx
from fastapi import FastAPI

import models  # noqa: F401  (registers every table)
from database import AsyncSessionLocal, Base, engine
from models.bible_study import BibleReadingPlan, BibleStudyGroupMember, BibleStudyPageSettings, BibleStudyResource
from models.contact_message import ContactMessage, ContactReply
from models.department import DepartmentMember, DepartmentType
from models.custom_ministry import CustomMinistry, CustomMinistryMember
from models.moderator_grant import ModeratorGrant
from models.notification import Notification
from models.service_request import ServiceRequest, ServiceRequestStatus
from models.user import User, UserRole, UserStatus
from models.verification_token import VerificationToken
from models.youth_program import YouthProgram
from routers import auth, bible_study, departments, ministries, service_requests, youth_program
from services import email_service
from utils import rate_limit
from utils.security import create_tokens

app = FastAPI()
app.include_router(auth.router, prefix="/api/auth")
app.include_router(service_requests.router, prefix="/api/service-requests")
for module in (bible_study, departments, ministries, youth_program):
    app.include_router(module.router)
app.include_router(departments.admin_router)

# Keeps the practice database, which lives in memory, alive between requests.
_open = sqlite3.connect("file:joining?mode=memory&cache=shared", uri=True)

_used = {m.__table__ for m in (User, ServiceRequest, Notification, DepartmentMember, YouthProgram,
                               VerificationToken, ContactMessage, ContactReply, CustomMinistry, CustomMinistryMember,
                               ModeratorGrant, BibleReadingPlan, BibleStudyGroupMember, BibleStudyPageSettings, BibleStudyResource)}
_used |= {key.column.table for table in _used for key in table.foreign_keys}
TABLES = [t for t in Base.metadata.sorted_tables if t in _used]
OFFICE = "office@example.com"
IDENTITY = "Youth :: Relationships & Identity"

mail = []


async def _keep(to, subject, html, *_a, **_k):
    mail.append((to, subject, html))
    return True


async def _office():
    return OFFICE


email_service.send_email = _keep
email_service._admin_notify_email = _office


class JoinCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        async with engine.begin() as c:
            if not _open.execute("select 1 from sqlite_master").fetchone():
                await c.run_sync(lambda k: Base.metadata.create_all(k, tables=TABLES))
            for t in reversed(TABLES):
                await c.execute(t.delete())
        mail.clear()
        rate_limit._history.clear()
        self.web = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.web.aclose)
        self.admin = await self.person("Pastor", role=UserRole.ADMIN)
        await self.save(YouthProgram(slug="relationships-and-identity", title="Relationships & Identity",
                                     service_request_label=IDENTITY))

    async def save(self, row):
        async with AsyncSessionLocal() as s:
            s.add(row)
            await s.commit()
        return row

    async def person(self, name, **kw):
        kw = {"status": UserStatus.ACTIVE, "services": [], **kw}
        return await self.save(User(name=name, email=f"{name.lower()}@example.com", **kw))

    def key(self, user):
        return {"Authorization": "Bearer " + create_tokens(user.id, user.email)["access_token"]}

    async def ask(self, user, service=IDENTITY, message="I would love to come"):
        r = await self.web.post("/api/service-requests", headers=self.key(user), json={"services": [service], "message": message})
        self.assertEqual(r.status_code, 201, r.text)

    async def visitor(self, service=IDENTITY, name="Ada Obi", email="ada@example.com", message="I would love to come", **kw):
        return await self.web.post("/api/service-requests/visitor",
                                   json={"name": name, "email": email, "services": [service], "message": message, **kw})

    async def inbox(self, status="pending"):
        r = await self.web.get(f"/api/service-requests?status_filter={status}", headers=self.key(self.admin))
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()["requests"]

    async def approve(self, request=None):
        request = request or (await self.inbox())[0]
        r = await self.web.put(f"/api/service-requests/{request['id']}/approve", headers=self.key(self.admin), json={})
        self.assertEqual(r.status_code, 200, r.text)

    async def may_enter(self, key, slug="relationships-and-identity"):
        r = await self.web.get(f"/api/youth/programs/{slug}/membership", headers=key)
        return r.json()["can_access"]

    async def on_list(self, user, dept):
        r = await self.web.get(f"/api/departments/{dept}/membership/me", headers=self.key(user))
        return r.json()["is_active"]

    async def count(self, model):
        async with AsyncSessionLocal() as s:
            return await s.scalar(select(func.count()).select_from(model))

    async def told(self, user):
        async with AsyncSessionLocal() as s:
            return [n.message for n in (await s.execute(select(Notification).where(Notification.user_id == user.id))).scalars()]

    def mail_to(self, address):
        return [html for to, _subject, html in mail if to == address]


class Members(JoinCase):
    async def test_a_members_request_shows_in_admin_with_their_name(self):
        await self.ask(await self.person("Tolu"))
        [seen] = await self.inbox()
        self.assertEqual((seen["user_name"], seen["user_email"], seen["service_name"], seen["message"]),
                         ("Tolu", "tolu@example.com", IDENTITY, "I would love to come"))

    async def test_a_yes_opens_the_youth_programme(self):
        tolu = await self.person("Tolu")
        await self.ask(tolu)
        self.assertFalse(await self.may_enter(self.key(tolu)))
        await self.approve()
        self.assertTrue(await self.may_enter(self.key(tolu)))

    async def test_a_yes_puts_them_on_the_youth_and_children_lists(self):
        for service, dept in (("Youth Ministry", "youth"), ("Children Ministry", "children")):
            with self.subTest(service):
                who = await self.person(dept)
                await self.ask(who, service)
                await self.approve()
                self.assertTrue(await self.on_list(who, dept))

    async def test_people_approved_before_this_was_fixed_are_let_in_too(self):
        tolu = await self.person("Tolu")
        await self.save(ServiceRequest(user_id=tolu.id, service_name="Youth Ministry", status=ServiceRequestStatus.APPROVED))
        self.assertTrue(await self.on_list(tolu, "youth"))

    async def test_someone_still_waiting_is_not_let_in(self):
        tolu = await self.person("Tolu")
        await self.ask(tolu, "Youth Ministry")
        self.assertFalse(await self.on_list(tolu, "youth"))

    async def test_pausing_bringing_back_and_removing_works_on_the_youth_list(self):
        tolu = await self.person("Tolu")
        await self.ask(tolu, "Youth Ministry")
        [request] = await self.inbox()
        await self.approve(request)
        url = f"/api/service-requests/{request['id']}"
        for step, inside in (("suspend", False), ("reinstate", True)):
            await self.web.put(f"{url}/{step}", headers=self.key(self.admin), json={})
            self.assertEqual(await self.on_list(tolu, "youth"), inside, step)
        await self.web.delete(url, headers=self.key(self.admin))
        self.assertFalse(await self.on_list(tolu, "youth"))

    async def test_the_yes_email_leads_to_the_programme(self):
        tolu = await self.person("Tolu")
        for service, page in ((IDENTITY, "/youth/relationships-and-identity/dashboard"), ("Men's Ministry", "/men/dashboard"),
                              ("Women's Ministry", "/women/dashboard"), ("Children Ministry", "/children/dashboard"),
                              ("Something else", "/dashboard")):
            with self.subTest(service):
                await self.ask(tolu, service)
                await self.approve()
                self.assertIn(f'{page}"', self.mail_to(tolu.email)[-1])

    async def test_the_list_does_not_slow_down_with_every_request(self):
        for n in range(12):
            await self.ask(await self.person(f"Person{n}"))
        seen = []
        count = lambda *a: seen.append(a[2])
        event.listen(engine.sync_engine, "before_cursor_execute", count)
        try:
            self.assertEqual(len(await self.inbox()), 12)
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", count)
        self.assertLessEqual(len(seen), 5)


class Visitors(JoinCase):
    async def test_a_visitors_request_shows_in_admin_with_their_name(self):
        r = await self.visitor()
        self.assertEqual(r.status_code, 201, r.text)
        [seen] = await self.inbox()
        self.assertEqual((seen["user_name"], seen["user_email"], seen["service_name"], seen["has_account"]),
                         ("Ada Obi", "ada@example.com", IDENTITY, False))
        self.assertIn("I would love to come", seen["message"])

    async def test_a_yes_emails_a_link_that_ends_inside_the_programme(self):
        await self.visitor()
        await self.approve()
        [letter] = self.mail_to("ada@example.com")
        token, page = re.search(r'/auth/setup-password\?token=([\w-]+)&amp;redirect=([^"]+)"', letter).groups()
        self.assertEqual(page, "/youth/relationships-and-identity/dashboard")
        r = await self.web.post("/api/auth/set-password", json={"token": token, "password": "a-good-long-password"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertTrue(await self.may_enter({"Authorization": "Bearer " + r.json()["access_token"]}))

    async def test_a_member_who_did_not_sign_in_keeps_their_account(self):
        tolu = await self.person("Tolu")
        r = await self.visitor(name="Someone", email="TOLU@example.com")
        self.assertEqual(r.json(), {"ok": True})
        [seen] = await self.inbox()
        self.assertEqual((seen["user_id"], seen["user_name"], seen["has_account"]), (tolu.id, "Tolu", True))
        await self.approve()
        self.assertTrue(await self.may_enter(self.key(tolu)))
        self.assertNotIn("setup-password", self.mail_to(tolu.email)[-1])

    async def test_the_answer_never_tells_who_has_an_account(self):
        await self.person("Tolu")
        known, new = await self.visitor(email="tolu@example.com"), await self.visitor(email="new@example.com")
        self.assertEqual((known.status_code, known.text), (new.status_code, new.text))

    async def test_asking_twice_is_one_request(self):
        await self.visitor()
        await self.visitor()
        self.assertEqual((len(await self.inbox()), await self.count(User)), (1, 2))

    async def test_asking_again_after_a_yes_sends_the_link_again(self):
        await self.visitor()
        await self.approve()
        await self.visitor()
        self.assertEqual(await self.inbox(), [])
        self.assertEqual([("setup-password" in m) for m in self.mail_to("ada@example.com")], [True, True])

    async def test_a_visitor_is_never_let_straight_in(self):
        await self.visitor("Evangelism")
        self.assertEqual([r["service_name"] for r in await self.inbox()], ["Evangelism"])

    async def test_a_robots_request_goes_to_spam_only(self):
        r = await self.visitor(fax_number="123")
        self.assertEqual(r.json(), {"ok": True})
        self.assertEqual((await self.inbox(), await self.count(User), mail), ([], 1, []))
        async with AsyncSessionLocal() as s:
            self.assertEqual((await s.scalar(select(ContactMessage))).status, "spam")

    async def test_bad_details_are_refused(self):
        for wrong in ({"email": "not an email"}, {"name": "  "}, {"service": "  "}, {"message": "x" * 5001}):
            with self.subTest(wrong):
                self.assertEqual((await self.visitor(**wrong)).status_code, 422)
        self.assertEqual(await self.count(User), 1)

    async def test_words_from_a_visitor_cannot_change_the_email(self):
        await self.visitor(name="<b>Ada</b>", message="<a href='https://bad.example'>press</a>")
        for letter in self.mail_to(OFFICE):
            self.assertNotIn("<b>Ada", letter)
            self.assertNotIn("<a href='https://bad.example'", letter)


class TellingTheChurch(JoinCase):
    async def test_admins_the_office_and_the_programmes_coordinator_are_told(self):
        lead = await self.person("Lead")
        async with AsyncSessionLocal() as s:
            (await s.scalar(select(YouthProgram))).coordinator_user_ids = [lead.id]
            await s.commit()
        await self.visitor()
        self.assertEqual([len(self.mail_to(a)) for a in (self.admin.email, OFFICE)], [1, 1])
        for who in (self.admin, lead):
            self.assertIn("Ada Obi has requested to join: Relationships & Identity", (await self.told(who))[0])

    async def test_a_coordinators_yes_tells_the_person(self):
        tolu = await self.person("Tolu")
        await self.ask(tolu)
        [request] = await self.inbox()
        r = await self.web.post(f"/api/youth/programs/relationships-and-identity/coord/pending/{request['id']}/approve",
                                headers=self.key(self.admin))
        self.assertEqual(r.status_code, 200, r.text)
        self.assertIn("approved", (await self.told(tolu))[0])
        self.assertEqual(len(self.mail_to(tolu.email)), 1)

    async def test_a_custom_ministry_with_no_coordinator_tells_the_admins(self):
        await self.save(CustomMinistry(slug="media-team", name="Media Team"))
        r = await self.web.post("/api/ministries/media-team/join", headers=self.key(await self.person("Tolu")), json={})
        self.assertEqual(r.status_code, 201, r.text)
        self.assertIn("Tolu requested to join Media Team", await self.told(self.admin))


class Deputies(JoinCase):
    """An admin can let a deputy look after the requests."""

    async def deputy(self, name, *scopes):
        person = await self.person(name, role=UserRole.DEPUTY_ADMIN_1)
        for scope in scopes:
            await self.save(ModeratorGrant(user_id=person.id, scope=scope))
        return person

    async def seen_by(self, person):
        r = await self.web.get("/api/service-requests?status_filter=pending", headers=self.key(person))
        return [x["service_name"] for x in r.json()["requests"]] if r.status_code == 200 else r.status_code

    async def test_a_deputy_given_the_requests_sees_and_answers_them(self):
        await self.visitor()
        for scope in ("approvals", "service_requests"):
            self.assertEqual(await self.seen_by(await self.deputy(scope.title(), scope)), [IDENTITY])
        deputy = await self.deputy("Bisi", "approvals")
        request = (await self.inbox())[0]
        r = await self.web.put(f"/api/service-requests/{request['id']}/approve", headers=self.key(deputy), json={})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertIn("ada@example.com", [to for to, *_ in mail])
        r = await self.web.get("/api/admin/pending-dept-requests", headers=self.key(deputy))
        self.assertEqual(r.status_code, 200, r.text)

    async def test_other_deputies_and_members_do_not(self):
        await self.visitor()
        request = (await self.inbox())[0]
        for person in (await self.deputy("Ken", "blog"), await self.deputy("Uche"), await self.person("Tolu")):
            self.assertEqual(await self.seen_by(person), 403)
            for path in (f"/api/service-requests/{request['id']}/approve", f"/api/service-requests/{request['id']}/reject"):
                self.assertEqual((await self.web.put(path, headers=self.key(person), json={})).status_code, 403)

    async def test_a_deputy_cannot_take_someone_off_a_team(self):
        deputy, tolu, ada = await self.deputy("Bisi", "approvals"), await self.person("Tolu"), await self.person("Ada")
        for who, on in ((tolu, True), (ada, False)):
            await self.save(DepartmentMember(user_id=who.id, department=DepartmentType.MEDIA, is_active=on))
        for who, key, answer in ((tolu, deputy, 404), (ada, deputy, 200), (tolu, self.admin, 200)):
            r = await self.web.post(f"/api/admin/dept-members/media/{who.id}/reject", headers=self.key(key))
            self.assertEqual(r.status_code, answer, r.text)

    async def test_counselling_letters_stay_with_the_admins(self):
        await self.ask(await self.person("Tolu"), "Counselling", "Something private")
        deputy = await self.deputy("Bisi", "approvals", "service_requests")
        self.assertEqual(await self.seen_by(deputy), [])
        request = (await self.inbox())[0]
        for step in ("approve", "reject"):
            r = await self.web.put(f"/api/service-requests/{request['id']}/{step}", headers=self.key(deputy), json={})
            self.assertEqual(r.status_code, 404, r.text)


class StudyGroups(JoinCase):
    """Joining a Bible study group. Members join by themselves; a visitor asks."""

    async def asyncSetUp(self):
        await super().asyncSetUp()
        await self.save(BibleStudyPageSettings(
            study_groups=[{"id": "g1", "name": "Faith", "leader": "Ajayi", "contact": "0800 000", "is_open": True}],
            mentors=[{"id": "m1", "name": "John", "contact": "john@example.com", "user_id": "secret-id"}]))

    async def groups_of(self, email):
        async with AsyncSessionLocal() as s:
            return list((await s.execute(select(BibleStudyGroupMember.group_id).join(User).where(User.email == email))).scalars())

    async def test_a_yes_puts_a_visitor_in_the_group_and_leads_to_its_chat(self):
        self.assertEqual((await self.visitor("Bible Study: Faith")).status_code, 201)
        self.assertEqual(await self.groups_of("ada@example.com"), [])
        await self.approve()
        self.assertEqual(await self.groups_of("ada@example.com"), ["g1"])
        html = next(h for to, _, h in mail if to == "ada@example.com" and "setup-password" in h)
        self.assertIn("redirect=/bible-study/groups/g1", html)

    async def test_a_group_that_is_gone_leads_to_the_bible_study_page(self):
        await self.visitor("Bible Study: Old group")
        await self.approve()
        self.assertEqual(await self.groups_of("ada@example.com"), [])
        self.assertIn("redirect=/bible-study", next(h for to, _, h in mail if to == "ada@example.com" and "setup-password" in h))

    async def test_pausing_someone_takes_them_out_and_back_in(self):
        await self.visitor("Bible Study: Faith")
        request = (await self.inbox())[0]
        await self.approve(request)
        for step, groups in (("suspend", []), ("reinstate", ["g1"]), ("suspend", [])):
            r = await self.web.put(f"/api/service-requests/{request['id']}/{step}", headers=self.key(self.admin), json={})
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(await self.groups_of("ada@example.com"), groups)

    async def test_a_member_sees_who_is_in_their_group(self):
        tolu = await self.person("Tolu")
        self.assertEqual((await self.web.post("/api/bible-study/groups/g1/join", headers=self.key(tolu))).status_code, 200)
        r = await self.web.get("/api/bible-study/groups/g1/info", headers=self.key(tolu))
        self.assertEqual([m["name"] for m in r.json()["members"]], ["Tolu"])

    async def test_private_contact_details_are_for_admins_only(self):
        shown = (await self.web.get("/api/bible-study/settings")).text + (await self.web.get("/api/bible-study/page-data")).text
        for secret in ("john@example.com", "secret-id", "0800 000"):
            self.assertNotIn(secret, shown)
        self.assertIn("John", shown)
        r = await self.web.get("/api/bible-study/admin/settings", headers=self.key(self.admin))
        self.assertIn("john@example.com", r.text)


if __name__ == "__main__":
    unittest.main()
