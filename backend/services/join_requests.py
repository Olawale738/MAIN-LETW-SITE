"""Asking to join a ministry: who hears about it, and what a yes opens."""

from datetime import datetime
from urllib.parse import quote, urlencode

from fastapi import BackgroundTasks
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from models.bible_study import BibleStudyGroupMember, BibleStudyPageSettings
from models.department import DepartmentMember, DepartmentType
from models.notification import Notification, NotificationType
from models.service_request import ServiceRequest, ServiceRequestStatus
from models.user import User, UserRole, UserStatus
from models.verification_token import TokenType
from models.youth_program import YouthProgram
from services import email_service

# These dashboards look at the ministry's own list, so a yes must put people on it.
MINISTRY_LIST = {
    "Youth Ministry": DepartmentType.YOUTH,
    "Children Ministry": DepartmentType.CHILDREN,
}

# Where each ministry's members go. Youth programmes are looked up by name.
PAGES = {
    "Youth Ministry": "/youth/dashboard",
    "Children Ministry": "/children/dashboard",
    "Men's Ministry": "/men/dashboard",
    "Women's Ministry": "/women/dashboard",
    "Volunteer": "/dashboard/volunteer",
    "Choir": "/services/alter-sound/dashboard",
    "Bible Mentoring": "/bible-study?focus=mentoring",
    "Bible Study": "/bible-study",
}

# "Bible Study: Faith" is the group called Faith.
STUDY_GROUP = "Bible Study: "


async def programme_for(db: AsyncSession, service: str) -> YouthProgram | None:
    """The youth programme a request is for, if it is for one."""
    if not service.startswith("Youth :: "):
        return None
    return (await db.execute(select(YouthProgram).where(or_(
        YouthProgram.service_request_label == service,
        YouthProgram.title == service.removeprefix("Youth :: "),
    )).limit(1))).scalar_one_or_none()


async def study_group_for(db: AsyncSession, service: str) -> str | None:
    """The id of the Bible study group a request is for. Groups live in the page's settings."""
    if not service.startswith(STUDY_GROUP):
        return None
    settings = (await db.execute(select(BibleStudyPageSettings).limit(1))).scalar_one_or_none()
    name = service.removeprefix(STUDY_GROUP).strip().lower()
    return next((g["id"] for g in (settings and settings.study_groups) or []
                 if g.get("id") and str(g.get("name", "")).strip().lower() == name), None)


async def set_in_study_group(db: AsyncSession, user_id: str, service: str, inside: bool) -> None:
    group = await study_group_for(db, service)
    if not group:
        return
    member = (await db.execute(select(BibleStudyGroupMember).where(
        BibleStudyGroupMember.user_id == user_id, BibleStudyGroupMember.group_id == group,
    ))).scalar_one_or_none()
    if inside and not member:
        db.add(BibleStudyGroupMember(user_id=user_id, group_id=group))
    elif member and not inside:
        await db.delete(member)


async def tell_church(db: AsyncSession, background: BackgroundTasks, person: User, services: list[str],
                      names: list[str], message: str | None) -> None:
    """Admins and the programme's own coordinators see it in the site. Admins
    and the church inbox get an email."""
    leads = [i for s in services if (p := await programme_for(db, s)) for i in p.coordinator_user_ids or []]
    admins = (await db.execute(select(User).where(User.role == UserRole.ADMIN))).scalars().all()
    for user_id in {a.id for a in admins} | set(leads):
        db.add(Notification(
            user_id=user_id,
            title="New Service Requests",
            message=f"{person.name} has requested to join: {', '.join(names)}",
            type=NotificationType.NEW_SERVICE_REQUEST,
            reference_id=person.id,
        ))
    letters = {a.email.lower(): a.name for a in admins}
    letters.setdefault((await email_service._admin_notify_email()).lower(), "church office")
    for address, name in letters.items():
        background.add_task(
            email_service.send_new_request_notification_email,
            to_email=address, admin_name=name, user_name=person.name, user_email=person.email,
            services=names, message=message,
        )


async def put_on_list(db: AsyncSession, user_id: str, service: str) -> DepartmentMember | None:
    """Open the ministry's own dashboard to them, if it has one."""
    dept = MINISTRY_LIST.get(service)
    if not dept:
        return None
    member = (await db.execute(select(DepartmentMember).where(
        DepartmentMember.user_id == user_id, DepartmentMember.department == dept,
    ))).scalar_one_or_none()
    if not member:
        member = DepartmentMember(user_id=user_id, department=dept)
        db.add(member)
    member.is_active = True
    return member


async def send_yes(db: AsyncSession, background: BackgroundTasks, person: User, service: str, shown_as: str) -> None:
    """The email that says yes. Someone who asked without an account sets a
    password from it, and arrives at the page they asked for."""
    programme = await programme_for(db, service)
    page = f"/youth/{programme.slug}/dashboard" if programme else PAGES.get(service, "/dashboard")
    if service.startswith(STUDY_GROUP):
        group = await study_group_for(db, service)
        name = urlencode({"name": service.removeprefix(STUDY_GROUP)})
        page = f"/bible-study/groups/{quote(group)}?{name}" if group else "/bible-study"
    if person.status == UserStatus.PENDING:
        from services.auth_service import AuthService
        token = await AuthService(db)._create_verification_token(
            person.id, TokenType.EMAIL_VERIFICATION, expires_hours=24 * 7)
        page = "/auth/setup-password?" + urlencode({"token": token, "redirect": page}, safe="/")
    background.add_task(email_service.send_service_approved_email, person.email, person.name, [shown_as],
                        page=page, first_time=person.status == UserStatus.PENDING)


async def approve(db: AsyncSession, background: BackgroundTasks, request: ServiceRequest, reviewer: User,
                  note: str | None = None, shown_as: str | None = None, extra: str = "") -> None:
    """Say yes: open the door, then tell them."""
    shown_as = shown_as or request.service_name.removeprefix("Youth :: ")
    request.status = ServiceRequestStatus.APPROVED
    request.reviewed_by = reviewer.id
    request.reviewed_at = datetime.utcnow()
    if note:
        request.admin_note = note

    person = await db.get(User, request.user_id)
    services = list(person.services or [])
    if request.service_name not in services:
        person.services = services + [request.service_name]
        flag_modified(person, "services")
    await put_on_list(db, person.id, request.service_name)
    await set_in_study_group(db, person.id, request.service_name, True)

    volunteer = request.service_name == "Volunteer"
    db.add(Notification(
        user_id=person.id,
        title="Volunteer Application Approved! 🎉" if volunteer else "Service Request Approved",
        message=f"Your request to join '{shown_as}' has been approved!{extra}",
        type=NotificationType.SERVICE_APPROVED,
        reference_id=request.id,
    ))
    await send_yes(db, background, person, request.service_name, shown_as)
    await db.commit()


async def decline(db: AsyncSession, request: ServiceRequest, reviewer: User, note: str | None = None) -> None:
    request.status = ServiceRequestStatus.REJECTED
    request.reviewed_by = reviewer.id
    request.reviewed_at = datetime.utcnow()
    if note:
        request.admin_note = note
    db.add(Notification(
        user_id=request.user_id,
        title="Service Request Declined",
        message=f"Your request to join '{request.service_name.removeprefix('Youth :: ')}' was not approved."
                + (f" Reason: {note}" if note else ""),
        type=NotificationType.SERVICE_REJECTED,
        reference_id=request.id,
    ))
    await db.commit()
