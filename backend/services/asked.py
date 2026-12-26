"""
Someone has asked the church for something. Tell the office, and thank them.

Every page that takes a request promises an answer, so use this for all of them.
The request is saved before either email goes, and neither can stop it.
"""

import html
import re
from datetime import date, datetime

from fastapi import BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from models.contact_message import ContactMessage
from services import email_service


def day(d: date) -> str:
    """Monday 4 January 2027, with the time if it has one."""
    text = f"{d:%A} {d.day} {d:%B} {d.year}"
    return f"{text} at {d:%H:%M}" if isinstance(d, datetime) else text


def _one_line(text: str | None, longest: int = 120) -> str:
    return " ".join((text or "").split())[:longest]


def _page(lines: list[str]) -> str:
    # Escaped here, so braces someone types are never taken for a blank to fill in.
    return email_service._render_admin_template_body("\n".join(html.escape(line) for line in lines if line))


async def _email_is_on() -> bool:
    try:
        return bool((await email_service._email_config())["enabled"])
    except Exception as e:
        print(f"[asked] email settings could not be read: {type(e).__name__}: {e}", flush=True)
        return False


async def _send(to: list[str], subject: str, lines: list[str], reply_to: str | None) -> None:
    if not await _email_is_on():
        return  # send_email would print these words in the server's log instead.
    for address in to:
        try:
            await email_service.send_email(address, subject, _page(lines), reply_to=reply_to)
        except Exception as e:
            print(f"[asked] an email failed: {type(e).__name__}: {e}", flush=True)


async def tell_office(background: BackgroundTasks, subject: str, what: str, details: dict[str, str | None],
                      page: str, words: str | None = None, reply_to: str | None = None,
                      also: list[str | None] = ()) -> None:
    """Email the church inbox, and `also` whoever should act on it. `page` is
    where the request is in Admin. `words` is what the person wrote."""
    lines = [_one_line(what, 300), *(f"{name}: {_one_line(value, 300)}" for name, value in details.items() if value)]
    if words and words.strip():
        lines += ["What they wrote:", *words.strip()[:5000].split("\n")]
    lines.append(f"See it in Admin: {settings.FRONTEND_URL}{page}")
    if reply_to:
        lines.append("Pressing Reply writes to them.")
    to = [await email_service._admin_notify_email(), *(a for a in also if a)]
    # One each, so nobody sees the others' addresses.
    background.add_task(_send, list({a.lower(): a for a in to}.values()), _one_line(subject, 200), lines, reply_to)


async def write_to_them(background: BackgroundTasks, address: str | None, name: str | None,
                        subject: str, *lines: str) -> bool:
    """A short letter to the person who asked. Their answer reaches the office.
    False means nothing is being sent."""
    if not address or not await _email_is_on():
        return False
    name = _one_line(name, 60)
    if not name or re.search(r"://|www\.|\w\.\w{2,}/?", name):
        name = "Friend"  # Anyone can type anyone's address, so an advert must not travel in the name.
    background.add_task(_send, [address], subject, [f"Hi {name},", *lines, "Light Encounter Tabernacle Worldwide"],
                        await email_service._admin_notify_email())
    return True


async def keep_as_spam(db: AsyncSession, name: str | None, email: str | None, subject: str, message: str | None) -> None:
    """A robot filled in the box people cannot see. Kept in Contact Messages, in
    case it was a person after all, and emailed to nobody."""
    db.add(ContactMessage(kind="message", name=_one_line(name) or "Unknown", email=_one_line(email, 200), subject=subject,
                          message=(message or "")[:5000], status="spam"))
    await db.commit()
