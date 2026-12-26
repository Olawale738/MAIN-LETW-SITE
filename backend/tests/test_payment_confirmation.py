"""
A payment may only be marked as paid when the payment company really said so,
for the right amount, and only once.

Run from the backend folder (needs aiosqlite; touches no real database, sends
no email and contacts no payment company):

    python -m unittest tests.test_payment_confirmation
"""

import hashlib
import hmac
import json
import os
import sqlite3
import sys
import time
import unittest
from datetime import datetime, timedelta
from unittest import mock

os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///file:payments?mode=memory&cache=shared&uri=true"
os.environ["DEBUG"] = os.environ["EMAIL_ENABLED"] = "false"
os.environ["RESEND_API_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "only-for-tests")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles


@compiles(JSONB, "sqlite")
def _jsonb_as_json(_type, _compiler, **_kw):
    return "JSON"


import httpx
from fastapi import FastAPI

import models  # noqa: F401  (registers every table)
from database import AsyncSessionLocal, Base, engine
from models.payment import Donation, PaymentProvider
from models.sanctuary import SanctuaryBooking, SanctuaryRoom
from models.theology import TheologyApplication, TheologyProgram
from routers import payments, sanctuary, theology
from utils.dependencies import get_admin_user

app = FastAPI()
for module in (payments, sanctuary, theology):
    app.include_router(module.router)


class _Admin:
    id = None
    name = email = "admin@example.test"


app.dependency_overrides[get_admin_user] = lambda: _Admin()


async def _nothing(*_a, **_k):
    return None


# The outside world: SharePoint, the admission letter and the audit log.
theology._bridge_to_sharepoints = theology._issue_admission = _nothing
payments.log_action = _nothing



# Keeps the practice database, which lives in memory, alive between requests.
_open = sqlite3.connect("file:payments?mode=memory&cache=shared", uri=True)

TABLES = [m.__table__ for m in (PaymentProvider, Donation, SanctuaryRoom, SanctuaryBooking, TheologyProgram, TheologyApplication)]


class PaymentCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        needed = set(TABLES)
        for t in TABLES:
            needed |= {fk.column.table for fk in t.foreign_keys}
        tables = [t for t in Base.metadata.sorted_tables if t in needed]
        async with engine.begin() as c:
            await c.run_sync(lambda k: Base.metadata.create_all(k, tables=tables))
            for t in reversed(tables):
                await c.execute(t.delete())
        self.web = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.web.aclose)

    async def save(self, row):
        async with AsyncSessionLocal() as s:
            s.add(row)
            await s.commit()
        return row

    async def company(self, slug, **kw):
        kw = {"name": slug, "currency": "NGN", "secret_key": f"sk_{slug}", "webhook_secret": f"hook_{slug}", "is_active": True, **kw}
        return await self.save(PaymentProvider(slug=slug, **kw))

    async def gift(self, provider=None, ref="LETW-1", amount=500, currency="NGN", **kw):
        return await self.save(Donation(reference=ref, provider_id=provider and provider.id, amount=amount, currency=currency, **kw))

    async def status(self, ref="LETW-1"):
        r = await self.web.get(f"/api/payments/donations/by-reference/{ref}")
        return r.json()["status"]

    # What each payment company really sends.

    async def stripe(self, ref="LETW-1", kobo=50000, currency="ngn", key="hook_stripe", when=None, sign=True,
                     event="checkout.session.completed", paid="paid"):
        body = json.dumps({"type": event, "data": {"object": {
            "client_reference_id": ref, "amount_total": kobo, "currency": currency, "payment_status": paid}}})
        when = int(when or time.time())
        mac = hmac.new(key.encode(), f"{when}.{body}".encode(), hashlib.sha256).hexdigest()
        return await self.web.post("/api/payments/webhook/stripe", content=body,
                                   headers={"Stripe-Signature": f"t={when},v1={mac}"} if sign else {})

    async def paystack(self, ref="LETW-1", kobo=50000, currency="NGN", key="sk_paystack", event="charge.success", sign=True):
        body = json.dumps({"event": event, "data": {"reference": ref, "amount": kobo, "currency": currency}})
        mac = hmac.new(key.encode(), body.encode(), hashlib.sha512).hexdigest()
        return await self.web.post("/api/payments/webhook/paystack", content=body,
                                   headers={"x-paystack-signature": mac} if sign else {})

    async def flutterwave(self, ref="LETW-1", amount=500, currency="NGN", key="hook_flutterwave"):
        return await self.web.post("/api/payments/webhook/flutterwave", headers={"verif-hash": key} if key else {},
                                   json={"data": {"tx_ref": ref, "status": "successful", "amount": amount, "currency": currency}})


class FakeMessages(PaymentCase):
    async def refused(self, response, ref="LETW-1"):
        self.assertEqual((response.status_code, await self.status(ref)), (400, "pending"))

    async def test_stripe_message_is_refused_when_the_church_has_no_stripe(self):
        await self.gift(await self.company("paystack"))
        await self.refused(await self.stripe(sign=False))

    async def test_stripe_message_without_a_signature_is_refused(self):
        await self.gift(await self.company("stripe"))
        await self.refused(await self.stripe(sign=False))

    async def test_stripe_message_signed_with_the_wrong_secret_is_refused(self):
        await self.gift(await self.company("stripe"))
        await self.refused(await self.stripe(key="guess"))

    async def test_stripe_message_is_refused_when_no_webhook_secret_is_saved(self):
        await self.gift(await self.company("stripe", webhook_secret=None))
        await self.refused(await self.stripe(key=""))

    async def test_old_stripe_message_cannot_be_sent_again(self):
        await self.gift(await self.company("stripe"))
        await self.refused(await self.stripe(when=time.time() - 3600))

    async def test_broken_stripe_signature_is_refused(self):
        await self.gift(await self.company("stripe"))
        for header in ("t=abc,v1=x", "nonsense", "t=1", "v1=\xe9"):
            with self.subTest(header):
                await self.refused(await self.web.post("/api/payments/webhook/stripe", content="{}",
                                                       headers={"Stripe-Signature": header.encode("latin-1")}))

    async def test_flutterwave_message_is_refused_when_the_church_has_no_flutterwave(self):
        await self.gift(await self.company("paystack"))
        await self.refused(await self.flutterwave(key=None))

    async def test_flutterwave_message_with_the_wrong_hash_is_refused(self):
        await self.gift(await self.company("flutterwave"))
        await self.refused(await self.flutterwave(key="guess"))

    async def test_flutterwave_message_is_refused_when_no_hash_is_saved(self):
        await self.gift(await self.company("flutterwave", webhook_secret=None))
        await self.refused(await self.flutterwave(key=None))

    async def test_paystack_message_is_refused_when_the_church_has_no_paystack(self):
        await self.gift(await self.company("stripe"))
        await self.refused(await self.paystack(sign=False))

    async def test_paystack_message_with_the_wrong_signature_is_refused(self):
        await self.gift(await self.company("paystack"))
        await self.refused(await self.paystack(key="guess"))

    async def test_custom_message_without_the_secret_is_refused(self):
        p = await self.company("custom")
        await self.gift(p)
        await self.refused(await self.web.post(f"/api/payments/webhook/custom/{p.id}", json={"reference": "LETW-1", "status": "success"}))

    async def test_custom_message_is_refused_when_no_secret_is_saved(self):
        p = await self.company("custom", webhook_secret=None)
        await self.gift(p)
        await self.refused(await self.web.post(f"/api/payments/webhook/custom/{p.id}", headers={"X-Webhook-Secret": ""},
                                               json={"reference": "LETW-1", "status": "success"}))

    async def test_one_company_cannot_confirm_a_gift_made_through_another(self):
        await self.company("stripe")
        await self.gift(await self.company("paystack"))
        await self.stripe()
        self.assertEqual(await self.status(), "pending")


class RealMessages(PaymentCase):
    async def test_real_stripe_payment_is_recorded(self):
        await self.gift(await self.company("stripe"))
        self.assertEqual((await self.stripe()).status_code, 200)
        self.assertEqual(await self.status(), "success")

    async def test_real_paystack_payment_is_recorded(self):
        await self.gift(await self.company("paystack"))
        self.assertEqual((await self.paystack()).status_code, 200)
        self.assertEqual(await self.status(), "success")

    async def test_real_flutterwave_payment_is_recorded(self):
        await self.gift(await self.company("flutterwave"))
        self.assertEqual((await self.flutterwave()).status_code, 200)
        self.assertEqual(await self.status(), "success")

    async def test_real_custom_payment_is_recorded(self):
        p = await self.company("custom")
        await self.gift(p)
        await self.web.post(f"/api/payments/webhook/custom/{p.id}", headers={"X-Webhook-Secret": "hook_custom"},
                            json={"reference": "LETW-1", "status": "success"})
        self.assertEqual(await self.status(), "success")

    async def test_failed_paystack_payment_is_recorded(self):
        await self.gift(await self.company("paystack"))
        await self.paystack(event="charge.failed")
        self.assertEqual(await self.status(), "failed")

    async def test_payment_started_before_the_company_was_switched_off_is_recorded(self):
        await self.gift(await self.company("paystack", is_active=False))
        await self.paystack()
        self.assertEqual(await self.status(), "success")

    async def test_payment_is_recorded_after_the_company_entry_was_deleted_and_added_again(self):
        await self.company("paystack")
        await self.gift(None)
        await self.paystack()
        self.assertEqual(await self.status(), "success")

    async def test_two_paystack_entries_with_one_key_both_work(self):
        await self.gift(await self.company("paystack"))
        await self.gift(await self.company("paystack", currency="USD"), ref="LETW-2", currency="USD")
        await self.paystack()
        await self.paystack(ref="LETW-2", currency="USD")
        self.assertEqual((await self.status(), await self.status("LETW-2")), ("success", "success"))

    async def test_stripe_bank_payment_waits_until_the_money_arrives(self):
        await self.gift(await self.company("stripe"))
        await self.stripe(paid="unpaid")
        self.assertEqual(await self.status(), "pending")
        await self.stripe(event="checkout.session.async_payment_succeeded")
        self.assertEqual(await self.status(), "success")


class RightAmount(PaymentCase):
    async def test_paying_too_little_does_not_count(self):
        await self.gift(await self.company("paystack"), ref="p")
        await self.gift(await self.company("stripe"), ref="s")
        await self.gift(await self.company("flutterwave"), ref="f")
        await self.paystack("p", kobo=100)
        await self.stripe("s", kobo=100)
        await self.flutterwave("f", amount=1)
        self.assertEqual([await self.status(r) for r in "psf"], ["pending"] * 3)

    async def test_paying_in_another_currency_does_not_count(self):
        await self.gift(await self.company("paystack"), ref="p", currency="USD")
        await self.gift(await self.company("stripe"), ref="s", currency="USD")
        await self.gift(await self.company("flutterwave"), ref="f", currency="USD")
        await self.paystack("p")
        await self.stripe("s")
        await self.flutterwave("f")
        self.assertEqual([await self.status(r) for r in "psf"], ["pending"] * 3)

    async def test_paying_the_card_fee_on_top_still_counts(self):
        await self.gift(await self.company("paystack"))
        await self.paystack(kobo=50761)
        self.assertEqual(await self.status(), "success")

    async def test_checkout_refuses_a_currency_the_company_does_not_charge(self):
        p = await self.company("manual")
        r = await self.web.post("/api/payments/checkout", json={"provider_id": p.id, "amount": 500, "currency": "USD"})
        self.assertEqual(r.status_code, 400)
        r = await self.web.post("/api/payments/checkout", json={"provider_id": p.id, "amount": 500, "currency": "ngn"})
        self.assertEqual(r.status_code, 200)


class GiftsEveryMonth(PaymentCase):
    async def asyncSetUp(self):
        await super().asyncSetUp()
        self.asked = []

        def paystack(request):
            """Answers as Paystack's published rules say: it needs an email and an
            amount even when a plan is given."""
            body = json.loads(request.content)
            self.asked.append((request.url.path, body))
            if request.url.path == "/plan":
                return httpx.Response(201, json={"status": True, "data": {"plan_code": "PLN_1"}})
            if not body.get("email") or not body.get("amount"):
                return httpx.Response(400, json={"status": False, "message": "Invalid Amount Sent"})
            return httpx.Response(200, json={"status": True, "data": {"authorization_url": "https://checkout.example/1"}})

        outside = mock.patch.object(payments, "httpx", mock.Mock(
            AsyncClient=lambda **_k: httpx.AsyncClient(transport=httpx.MockTransport(paystack))))
        outside.start()
        self.addCleanup(outside.stop)

    async def give(self, **kw):
        p = await self.company("paystack")
        return await self.web.post("/api/payments/checkout", json={
            "provider_id": p.id, "amount": 5000, "fund": "Charity", "interval": "monthly", "payer_email": "ada@example.com", **kw})

    async def test_a_monthly_gift_reaches_the_payment_page(self):
        r = await self.give()
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["checkout_url"], "https://checkout.example/1")
        (_, plan), (_, start) = self.asked
        self.assertEqual((plan["amount"], plan["interval"]), (500000, "monthly"))
        self.assertEqual((start["plan"], start["amount"], start["email"]), ("PLN_1", 500000, "ada@example.com"))

    async def test_a_monthly_gift_needs_an_email_so_the_giver_can_stop_it(self):
        r = await self.give(payer_email=None)
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.json()["detail"])
        self.assertEqual(self.asked, [])

    async def test_a_single_gift_does_not_need_an_email(self):
        r = await self.give(payer_email=None, interval=None)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertNotIn("plan", self.asked[0][1])


class SavingACompany(PaymentCase):
    async def add(self, **kw):
        return await self.web.post("/api/payments/providers", json={"name": "x", "secret_key": "sk_live_12345", **kw})

    async def test_stripe_and_flutterwave_cannot_be_switched_on_without_the_webhook_secret(self):
        for slug in ("stripe", "flutterwave"):
            with self.subTest(slug):
                r = await self.add(slug=slug)
                self.assertEqual(r.status_code, 400)
                self.assertIn("Webhook Secret", r.json()["detail"])

    async def test_they_can_be_saved_switched_off_or_complete(self):
        self.assertEqual((await self.add(slug="stripe", is_active=False)).status_code, 201)
        self.assertEqual((await self.add(slug="stripe", webhook_secret="whsec_123456789")).status_code, 201)
        self.assertEqual((await self.add(slug="paystack")).status_code, 201)

    async def test_editing_keeps_the_hidden_webhook_secret(self):
        p = (await self.add(slug="stripe", webhook_secret="whsec_123456789")).json()
        r = await self.web.put(f"/api/payments/providers/{p['id']}", json={**p, "name": "New name"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual((await self.stripe(key="whsec_123456789")).status_code, 200)

    async def test_the_webhook_secret_cannot_be_removed_while_stripe_is_on(self):
        p = (await self.add(slug="stripe", webhook_secret="whsec_123456789")).json()
        r = await self.web.put(f"/api/payments/providers/{p['id']}", json={**p, "webhook_secret": ""})
        self.assertEqual(r.status_code, 400)


class HallBookings(PaymentCase):
    async def booking(self, amount=50000):
        room = await self.save(SanctuaryRoom(name="Main hall", price=amount))
        day = datetime.utcnow() + timedelta(days=9)
        return await self.save(SanctuaryBooking(room_id=room.id, purpose="Wedding", contact_name="A", contact_email="a@example.test",
                                                starts_at=day, ends_at=day + timedelta(hours=2), amount=amount, currency="NGN"))

    async def attach(self, b, ref="LETW-1"):
        return (await self.web.post(f"/api/sanctuary/bookings/{b.id}/attach-payment", json={"reference": ref})).status_code

    async def paid(self, b):
        return (await self.web.get(f"/api/sanctuary/bookings/{b.id}/payment-status")).json()["payment_status"]

    async def test_full_payment_marks_the_hall_paid(self):
        b = await self.booking()
        await self.gift(await self.company("paystack"), amount=50000)
        self.assertEqual(await self.attach(b), 200)
        await self.paystack(kobo=5000000)
        self.assertEqual(await self.paid(b), "paid")

    async def test_a_small_gift_does_not_pay_for_a_hall(self):
        b = await self.booking()
        await self.gift(await self.company("paystack"), amount=100)
        await self.attach(b)
        await self.paystack(kobo=10000)
        self.assertEqual((await self.status(), await self.paid(b)), ("success", "unpaid"))

    async def test_one_payment_cannot_pay_for_two_halls(self):
        first, second = await self.booking(), await self.booking()
        await self.gift(await self.company("paystack"), amount=50000)
        self.assertEqual((await self.attach(first), await self.attach(second)), (200, 409))
        await self.paystack(kobo=5000000)
        self.assertEqual((await self.paid(first), await self.paid(second)), ("paid", "unpaid"))

    async def test_a_paid_hall_keeps_its_payment(self):
        b = await self.booking()
        await self.gift(await self.company("paystack"), amount=50000)
        await self.attach(b)
        await self.paystack(kobo=5000000)
        self.assertEqual(await self.attach(b, "LETW-other"), 409)

    async def test_trying_to_pay_again_replaces_the_unused_payment(self):
        b = await self.booking()
        p = await self.company("paystack")
        await self.gift(p, amount=50000)
        await self.gift(p, ref="LETW-2", amount=50000)
        self.assertEqual((await self.attach(b), await self.attach(b, "LETW-2")), (200, 200))
        await self.paystack("LETW-2", kobo=5000000)
        self.assertEqual(await self.paid(b), "paid")


class Tuition(PaymentCase):
    async def asyncSetUp(self):
        await super().asyncSetUp()
        self.course = await self.save(TheologyProgram(name="Diploma", slug="diploma", tuition_amount=500, currency="NGN"))

    async def student(self, name, **kw):
        return await self.save(TheologyApplication(program_id=self.course.id, full_name=name, email=f"{name}@example.test", status="pending", **kw))

    async def confirm(self, a, ref="LETW-1"):
        return (await self.web.post(f"/api/theology/applications/{a.id}/confirm-payment", json={"reference": ref})).status_code

    async def test_a_real_payment_is_accepted(self):
        a = await self.student("ada", payment_reference="LETW-1")
        await self.gift(await self.company("paystack"))
        await self.paystack()
        self.assertEqual(await self.confirm(a), 200)

    async def test_a_faked_stripe_message_admits_nobody(self):
        a = await self.student("ada", payment_reference="LETW-1")
        await self.gift(await self.company("paystack"))
        await self.stripe(sign=False)
        self.assertEqual(await self.confirm(a), 400)

    async def test_one_payment_cannot_admit_two_students(self):
        ada, ben = await self.student("ada", payment_reference="LETW-1"), await self.student("ben")
        await self.gift(await self.company("paystack"))
        await self.paystack()
        self.assertEqual((await self.confirm(ada), await self.confirm(ben)), (200, 409))


if __name__ == "__main__":
    unittest.main()
