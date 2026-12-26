"""
Service Request API endpoints.
Handles user requests to join services and admin approval workflow.
"""

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from pydantic import BaseModel, BeforeValidator, EmailStr, Field
from datetime import datetime
from typing import Annotated
import re
import uuid

from database import get_db
from models.contact_message import ContactMessage
from models.department import DepartmentMember, DepartmentType
from models.user import User, UserRole, UserStatus
from models.service_request import ServiceRequest, ServiceRequestStatus
from models.notification import Notification, NotificationType
from schemas.service_request import (
    ServiceRequestCreate,
    ServiceRequestAction,
    ServiceRequestResponse,
    ServiceRequestListResponse,
    MyServiceRequestsResponse,
)
from schemas.auth import MessageResponse
from utils.dependencies import get_current_active_user, get_admin_user, require_scope
from utils.rate_limit import rate_limit
from services.join_requests import MINISTRY_LIST, approve, decline, send_yes, set_in_study_group, tell_church

router = APIRouter()


def _request_to_response(request: ServiceRequest, include_user: bool = False) -> ServiceRequestResponse:
    """Convert ServiceRequest model to response schema."""
    data = {
        "id": request.id,
        "user_id": request.user_id,
        "service_name": request.service_name,
        "status": request.status,
        "reviewed_by": request.reviewed_by,
        "reviewed_at": request.reviewed_at,
        "admin_note": request.admin_note,
        "message": request.message,
        "created_at": request.created_at,
        "updated_at": request.updated_at,
    }
    
    if include_user and request.user:
        data["user_name"] = request.user.name
        data["user_email"] = request.user.email
        data["has_account"] = request.user.status != UserStatus.PENDING
    
    return ServiceRequestResponse(**data)


def _shown_as(service_name: str, message: str | None) -> str:
    """A request in a few words. A volunteer's also says which team, when and a phone number."""
    if service_name != "Volunteer" or not message:
        return service_name.removeprefix("Youth :: ")
    found = {k: m.group(1).strip() for k in ("Department", "Availability", "Phone")
             if (m := re.search(rf"{k}:\s*([^|\n]+)", message))}
    if "Phone" in found:
        found["Phone"] = f"📞 {found['Phone']}"
    return f"Volunteer ({', '.join(found.values())})" if found else service_name


# Admins, and the deputies an admin has given either screen to.
may_answer = require_scope("approvals", "service_requests")
# Private letters: admins only.
PRIVATE = "Counselling"

AUTO_APPROVED_SERVICES = ["Prayer", "Prayer meeting", "Evangelism"]


@router.post("", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def create_service_requests(
    request: ServiceRequestCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Submit requests to join services.
    Creates pending requests for each service that needs admin approval.
    Auto-approves specific services like Theology school.
    """
    # Filter out services that already have pending or approved requests
    # BUT if a message is provided, we assume this is a specific inquiry/appointment request and allow it.
    if request.message:
        new_services = request.services
    else:
        existing_result = await db.execute(
            select(ServiceRequest.service_name).where(
                ServiceRequest.user_id == current_user.id,
                ServiceRequest.status.in_([ServiceRequestStatus.PENDING, ServiceRequestStatus.APPROVED])
            )
        )
        existing_services = set(existing_result.scalars().all())
        new_services = [s for s in request.services if s not in existing_services]
    
    if not new_services:
        return MessageResponse(
            message="You already have pending or approved requests for all selected services.",
            success=True
        )
    
    # Refresh user to ensure session state is clean
    await db.refresh(current_user)
    
    # Split into auto-approved and pending services
    auto_approved = [s for s in new_services if s in AUTO_APPROVED_SERVICES]
    pending_services = [s for s in new_services if s not in AUTO_APPROVED_SERVICES]
    
    # Process auto-approved services
    if auto_approved:
        # Add to user's services list immediately
        current_services = list(current_user.services) if current_user.services else []
        services_added = False
        
        for service_name in auto_approved:
            if service_name not in current_services:
                current_services.append(service_name)
                services_added = True
            
            # Create approved service request record
            service_request = ServiceRequest(
                user=current_user,
                service_name=service_name,
                status=ServiceRequestStatus.APPROVED,
                reviewed_at=datetime.utcnow(),
                admin_note="Auto-approved by system",
                message=request.message
            )
            db.add(service_request)
            
            # Create notification for user (using raw SQL to avoid ORM conflicts)
            notif_id = str(uuid.uuid4())
            await db.execute(
                text("""
                    INSERT INTO notifications (id, user_id, title, message, type, is_read, reference_id, created_at)
                    VALUES (:id, :user_id, :title, :message, :type, :is_read, :reference_id, :created_at)
                """),
                {
                    "id": notif_id,
                    "user_id": current_user.id,
                    "title": "Service Joined",
                    "message": f"You have successfully joined '{service_name}'.",
                    "type": NotificationType.SERVICE_APPROVED.name,
                    "is_read": False,
                    "reference_id": service_request.id,
                    "created_at": datetime.utcnow()
                }
            )
        
        if services_added:
            current_user.services = current_services
            from sqlalchemy.orm.attributes import flag_modified
            flag_modified(current_user, "services")
    
    # Process pending services
    if pending_services:
        for service_name in pending_services:
            service_request = ServiceRequest(
                user=current_user,
                service_name=service_name,
                status=ServiceRequestStatus.PENDING,
                message=request.message
            )
            db.add(service_request)
        
        # Tell the church
        await tell_church(db, background_tasks, current_user, pending_services,
                          [_shown_as(s, request.message) for s in pending_services], request.message)
    
    await db.commit()
    
    # Construct response message
    if auto_approved and pending_services:
        msg = f"Successfully joined {len(auto_approved)} service(s). {len(pending_services)} other request(s) are awaiting approval."
    elif auto_approved:
        msg = f"Successfully joined {len(auto_approved)} service(s)."
    else:
        msg = f"Successfully submitted {len(pending_services)} service request(s). Awaiting admin approval."
    
    return MessageResponse(
        message=msg,
        success=True
    )


def _one_line(v):
    return " ".join(v.split()) if isinstance(v, str) else v


class VisitorAsks(BaseModel):
    """Someone asking to join without signing in."""
    name: Annotated[str, BeforeValidator(_one_line)] = Field(..., min_length=1, max_length=120)
    email: EmailStr
    services: list[Annotated[str, BeforeValidator(_one_line), Field(min_length=1, max_length=255)]] = Field(..., min_length=1, max_length=5)
    message: str = Field("", max_length=5000)
    # Hidden from people on the page, so only a robot fills it in.
    fax_number: str = Field("", max_length=200)


@router.post("/visitor", status_code=status.HTTP_201_CREATED)
async def ask_without_an_account(
    body: VisitorAsks,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _rl=Depends(rate_limit(10, 600, "join")),
):
    """
    Ask to join with only a name and an email. It waits in the same list as a
    member's request. A yes emails them a link to set a password.
    The answer is the same for everyone, so it never tells who has an account.
    """
    if body.fax_number.strip():
        db.add(ContactMessage(kind="message", name=body.name, email=body.email, status="spam",
                              subject=f"Join: {', '.join(body.services)}"[:200], message=body.message))
        await db.commit()
        return {"ok": True}

    email = body.email.lower()
    find = select(User).where(User.email == email)
    person = (await db.execute(find)).scalar_one_or_none()
    if not person:
        try:
            person = User(name=body.name, email=email, status=UserStatus.PENDING, services=[])
            db.add(person)
            await db.commit()
        except IntegrityError:
            # The site tries again when the connection drops: the other try won.
            await db.rollback()
            person = (await db.execute(find)).scalar_one()

    message = body.message.strip()
    if person.status != UserStatus.PENDING:
        message = f"{message}\n\n(Sent without signing in, by {body.name}.)".strip()

    earlier = (await db.execute(select(ServiceRequest.service_name, ServiceRequest.status).where(
        ServiceRequest.user_id == person.id, ServiceRequest.service_name.in_(body.services),
    ))).all()
    approved = {name for name, state in earlier if state == ServiceRequestStatus.APPROVED}
    waiting = {name for name, state in earlier if state == ServiceRequestStatus.PENDING}
    new = [name for name in dict.fromkeys(body.services) if name not in approved | waiting]

    for name in approved:
        # They lost the email, or its link ran out.
        await send_yes(db, background_tasks, person, name, name.removeprefix("Youth :: "))
    for name in new:
        db.add(ServiceRequest(user_id=person.id, service_name=name, message=message or None))
    if new:
        await tell_church(db, background_tasks, person, new, [_shown_as(name, message) for name in new], message)
    await db.commit()
    return {"ok": True}


@router.get("/my", response_model=MyServiceRequestsResponse)
async def get_my_service_requests(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get current user's service requests grouped by status.
    """
    result = await db.execute(
        select(ServiceRequest)
        .where(ServiceRequest.user_id == current_user.id)
        .order_by(ServiceRequest.created_at.desc())
    )
    requests = result.scalars().all()
    
    pending = [_request_to_response(r) for r in requests if r.status == ServiceRequestStatus.PENDING]
    approved = [_request_to_response(r) for r in requests if r.status == ServiceRequestStatus.APPROVED]
    rejected = [_request_to_response(r) for r in requests if r.status == ServiceRequestStatus.REJECTED]
    
    return MyServiceRequestsResponse(
        pending=pending,
        approved=approved,
        rejected=rejected
    )


@router.get("", response_model=ServiceRequestListResponse)
async def get_all_service_requests(
    status_filter: ServiceRequestStatus | None = None,
    admin_user: User = Depends(may_answer),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all service requests (admins and the deputies who answer them).
    Optionally filter by status.
    """
    query = select(ServiceRequest).options(selectinload(ServiceRequest.user)).order_by(ServiceRequest.created_at.desc())

    if status_filter:
        query = query.where(ServiceRequest.status == status_filter)
    if admin_user.role != UserRole.ADMIN:
        query = query.where(ServiceRequest.service_name != PRIVATE)

    requests = (await db.execute(query)).scalars().all()

    return ServiceRequestListResponse(
        requests=[_request_to_response(r, include_user=True) for r in requests],
        total=len(requests)
    )


@router.put("/{request_id}/approve", response_model=ServiceRequestResponse)
async def approve_service_request(
    request_id: str,
    action: ServiceRequestAction | None = None,
    background_tasks: BackgroundTasks = None,
    admin_user: User = Depends(may_answer),
    db: AsyncSession = Depends(get_db)
):
    """
    Approve a service request (admin only).
    Adds the service to user's approved services and sends email notification.
    """
    # Get the service request
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.id == request_id)
    )
    service_request = result.scalar_one_or_none()
    
    if not service_request or (service_request.service_name == PRIVATE and admin_user.role != UserRole.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service request not found"
        )
    
    if service_request.status != ServiceRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Service request is already {service_request.status.value}"
        )
    
    # For Volunteer requests: extract department from message for richer notifications
    display_name = service_request.service_name.removeprefix("Youth :: ")
    notif_extra = ""
    if service_request.service_name == "Volunteer" and service_request.message:
        import re as _re
        dept_match = _re.search(r'Department:\s*([^|]+)', service_request.message)
        avail_match = _re.search(r'Availability:\s*([^|]+)', service_request.message)
        if dept_match:
            dept = dept_match.group(1).strip()
            display_name = f"Volunteer – {dept}"
            avail = avail_match.group(1).strip() if avail_match else None
            notif_extra = f" You're assigned to the {dept} team" + (f" ({avail})" if avail else "") + ". Your coordinator will contact you soon."

    await approve(db, background_tasks, service_request, admin_user, note=action.note if action else None,
                  shown_as=display_name, extra=notif_extra)
    await db.refresh(service_request)

    return _request_to_response(service_request)


# The lists each of these opens. Suspending someone closes them again.
_LISTS = {
    "Volunteer": [DepartmentType.MEDIA, DepartmentType.HOSPITALITY, DepartmentType.USHERING, DepartmentType.SECURITY],
    **{service: [dept] for service, dept in MINISTRY_LIST.items()},
}


async def _set_memberships_active(db: AsyncSession, user_id: str, service_name: str, active: bool):
    """Open or close the ministry dashboards that go with a service."""
    await db.execute(
        update(DepartmentMember)
        .where(DepartmentMember.user_id == user_id, DepartmentMember.department.in_(_LISTS.get(service_name, [])))
        .values(is_active=active)
    )
    await set_in_study_group(db, user_id, service_name, active)


@router.put("/{request_id}/suspend", response_model=ServiceRequestResponse)
async def suspend_service_request(
    request_id: str,
    action: ServiceRequestAction | None = None,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Temporarily suspend an approved volunteer/service (admin only, reversible).
    Revokes access (service + dept dashboards) but keeps the record so it can be
    reinstated later."""
    result = await db.execute(select(ServiceRequest).where(ServiceRequest.id == request_id))
    sr = result.scalar_one_or_none()
    if not sr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service request not found")
    if sr.status != ServiceRequestStatus.APPROVED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Only approved requests can be suspended (currently {sr.status.value}).")

    sr.status = ServiceRequestStatus.SUSPENDED
    sr.reviewed_by = admin_user.id
    sr.reviewed_at = datetime.utcnow()
    if action and action.note:
        sr.admin_note = action.note

    # Revoke service access (unless another approved request grants the same service)
    user_result = await db.execute(select(User).where(User.id == sr.user_id))
    user = user_result.scalar_one_or_none()
    if user:
        other_approved = await db.execute(
            select(ServiceRequest).where(
                ServiceRequest.user_id == sr.user_id,
                ServiceRequest.service_name == sr.service_name,
                ServiceRequest.status == ServiceRequestStatus.APPROVED,
                ServiceRequest.id != request_id,
            )
        )
        if not other_approved.scalar_one_or_none():
            current = list(user.services) if user.services else []
            if sr.service_name in current:
                current.remove(sr.service_name)
                user.services = current
                from sqlalchemy.orm.attributes import flag_modified
                flag_modified(user, "services")
        await _set_memberships_active(db, sr.user_id, sr.service_name, False)

        db.add(Notification(
            user_id=user.id,
            title="Volunteer access suspended" if sr.service_name == "Volunteer" else "Service suspended",
            message=f"Your access to '{sr.service_name}' has been temporarily suspended by an admin."
                    + (f" Reason: {action.note}" if action and action.note else ""),
            type=NotificationType.GENERAL,
            reference_id=sr.id,
        ))

    await db.commit()
    await db.refresh(sr)
    await db.refresh(sr, ["user"])   # load user relationship so name/email are returned
    return _request_to_response(sr, include_user=True)


@router.put("/{request_id}/reinstate", response_model=ServiceRequestResponse)
async def reinstate_service_request(
    request_id: str,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Reinstate a suspended volunteer/service (admin only)."""
    result = await db.execute(select(ServiceRequest).where(ServiceRequest.id == request_id))
    sr = result.scalar_one_or_none()
    if not sr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service request not found")
    if sr.status != ServiceRequestStatus.SUSPENDED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Only suspended requests can be reinstated (currently {sr.status.value}).")

    sr.status = ServiceRequestStatus.APPROVED
    sr.reviewed_by = admin_user.id
    sr.reviewed_at = datetime.utcnow()

    user_result = await db.execute(select(User).where(User.id == sr.user_id))
    user = user_result.scalar_one_or_none()
    if user:
        current = list(user.services) if user.services else []
        if sr.service_name not in current:
            current.append(sr.service_name)
            user.services = current
            from sqlalchemy.orm.attributes import flag_modified
            flag_modified(user, "services")
        await _set_memberships_active(db, sr.user_id, sr.service_name, True)

        db.add(Notification(
            user_id=user.id,
            title="Volunteer access reinstated 🎉" if sr.service_name == "Volunteer" else "Service reinstated",
            message=f"Your access to '{sr.service_name}' has been reinstated. Welcome back!",
            type=NotificationType.SERVICE_APPROVED,
            reference_id=sr.id,
        ))

    await db.commit()
    await db.refresh(sr)
    await db.refresh(sr, ["user"])   # load user relationship so name/email are returned
    return _request_to_response(sr, include_user=True)


@router.delete("/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_service_request(
    request_id: str,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a service request (admin only).
    If the request was approved, removes the service from the user's services list.
    Sends an in-app notification to the user informing them of the removal.
    """
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.id == request_id)
    )
    service_request = result.scalar_one_or_none()

    if not service_request:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service request not found")

    # If the request was approved, revoke access from user.services
    if service_request.status == ServiceRequestStatus.APPROVED:
        user_result = await db.execute(select(User).where(User.id == service_request.user_id))
        user = user_result.scalar_one_or_none()
        if user:
            current_services = list(user.services) if user.services else []
            # Only remove if no other approved request for the same service exists
            other_approved = await db.execute(
                select(ServiceRequest).where(
                    ServiceRequest.user_id == service_request.user_id,
                    ServiceRequest.service_name == service_request.service_name,
                    ServiceRequest.status == ServiceRequestStatus.APPROVED,
                    ServiceRequest.id != request_id
                )
            )
            if not other_approved.scalar_one_or_none():
                if service_request.service_name in current_services:
                    current_services.remove(service_request.service_name)
                    user.services = current_services
                    from sqlalchemy.orm.attributes import flag_modified
                    flag_modified(user, "services")
                await _set_memberships_active(db, user.id, service_request.service_name, False)

            # Notify the user
            notif_id = str(uuid.uuid4())
            await db.execute(
                text("""
                    INSERT INTO notifications (id, user_id, title, message, type, is_read, reference_id, created_at)
                    VALUES (:id, :user_id, :title, :message, :type, :is_read, :reference_id, :created_at)
                """),
                {
                    "id": notif_id,
                    "user_id": service_request.user_id,
                    "title": "Volunteer Record Removed",
                    "message": f"Your volunteer record for '{service_request.service_name}' has been removed by an administrator. Please contact the church office if you have questions.",
                    "type": NotificationType.SERVICE_REJECTED.name,
                    "is_read": False,
                    "reference_id": service_request.id,
                    "created_at": datetime.utcnow()
                }
            )

    await db.delete(service_request)
    await db.commit()


@router.put("/{request_id}/reject", response_model=ServiceRequestResponse)
async def reject_service_request(
    request_id: str,
    action: ServiceRequestAction | None = None,
    admin_user: User = Depends(may_answer),
    db: AsyncSession = Depends(get_db)
):
    """
    Reject a service request (admin only).
    """
    # Get the service request
    result = await db.execute(
        select(ServiceRequest).where(ServiceRequest.id == request_id)
    )
    service_request = result.scalar_one_or_none()
    
    if not service_request or (service_request.service_name == PRIVATE and admin_user.role != UserRole.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service request not found"
        )
    
    if service_request.status != ServiceRequestStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Service request is already {service_request.status.value}"
        )
    
    await decline(db, service_request, admin_user, note=action.note if action else None)
    await db.refresh(service_request)
    
    return _request_to_response(service_request)
