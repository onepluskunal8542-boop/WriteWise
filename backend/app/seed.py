"""Development seed: demo Admin + Employee accounts for instant exploration.

Usage (from `backend/`):

    python -m app.seed

Creates (idempotently):
- The default demo organisation ("WriteWise Workspace")
- admin@writewise.example     (Organisation Admin → practical "Admin")
- employee@writewise.example  (Employee)

Both demo users belong to the default organisation so Phase 6 organisation
settings are explorable immediately. Existing demo users without an
organisation are assigned to it; users already in an organisation are left
untouched.

Both accounts use the demo password ``DemoPass1``. **Demo only** — this
script refuses to run when ENVIRONMENT=production, and the accounts must
never exist in a real deployment.
"""
from __future__ import annotations

import asyncio

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import get_password_hash
from app.models.organization import Organization
from app.models.user import User, UserRole

DEMO_PASSWORD = "DemoPass1"
DEMO_ORG_NAME = "WriteWise Workspace"
DEMO_ORG_SLUG = "writewise-workspace"
DEMO_USERS: list[tuple[str, str, UserRole]] = [
    ("Admin User", "admin@writewise.example", UserRole.ORG_ADMIN),
    ("Employee User", "employee@writewise.example", UserRole.EMPLOYEE),
]


async def _ensure_demo_org(db) -> Organization:
    org = (
        await db.execute(select(Organization).where(Organization.slug == DEMO_ORG_SLUG))
    ).scalars().first()
    if org is None:
        org = Organization(
            name=DEMO_ORG_NAME,
            slug=DEMO_ORG_SLUG,
            description="Demo workspace for exploring WriteWise locally.",
            website_url="",
            is_active=True,
        )
        db.add(org)
        await db.flush()
        print(f"created organisation: {DEMO_ORG_NAME}")
    return org


async def main() -> None:
    if settings.is_production:
        raise SystemExit("Refusing to seed demo accounts in production.")
    async with SessionLocal() as db:
        org = await _ensure_demo_org(db)
        for full_name, email, role in DEMO_USERS:
            existing = (
                await db.execute(select(User).where(User.email == email))
            ).scalars().first()
            if existing is not None:
                if existing.organization_id is None:
                    existing.organization_id = org.id
                    print(f"assigned to {DEMO_ORG_NAME}: {email}")
                else:
                    print(f"exists:  {email}")
                continue
            db.add(
                User(
                    full_name=full_name,
                    email=email,
                    hashed_password=get_password_hash(DEMO_PASSWORD),
                    role=role,
                    is_active=True,
                    organization_id=org.id,
                )
            )
            print(f"created: {email} ({role.value}) -> {DEMO_ORG_NAME}")
        await db.commit()
    print(f"Demo password for both accounts: {DEMO_PASSWORD} (local demo only)")


if __name__ == "__main__":
    asyncio.run(main())
