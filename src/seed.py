import sys
import os
import random
import bcrypt
from datetime import datetime
from faker import Faker
from dotenv import load_dotenv

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.db_pg import SessionLocal, init_db
from src.models import (
    CustomerModel, PolicyModel, ClaimModel, TicketModel,
    ApprovalQueueModel, AuditLogModel,
    EvaluationMetricModel, SupportRequestModel, RequestMessageModel,
    StaffModel
)

load_dotenv()

fake = Faker()
Faker.seed(42)
random.seed(42)

def hash_password(password: str = "Customer@2026") -> str:
    pwd_bytes = password.encode('utf-8')[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode('utf-8')

STAFF_DIRECTORY_SEEDS = [
    # Tier 1: Customer Service Manager (CSM)
    {"id": "STAFF-001", "name": "Alex Mercer", "email": "alex.mercer@northbridge.com", "password": "CSM@2026", "role": "Customer Service Manager (CSM)", "tier": 1, "team": "Executive", "supervisor": None, "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},

    # Tier 2: Technical Support Specialist (Senior CSR) — Team Alpha & Bravo
    {"id": "STAFF-002", "name": "Riya Kapoor", "email": "riya.kapoor@northbridge.com", "password": "SrCSR@2026A", "role": "Technical Support Specialist (Senior CSR)", "tier": 2, "team": "Team Alpha", "supervisor": "Alex Mercer", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-003", "name": "James Wilson", "email": "james.wilson@northbridge.com", "password": "SrCSR@2026B", "role": "Technical Support Specialist (Senior CSR)", "tier": 2, "team": "Team Bravo", "supervisor": "Alex Mercer", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},

    # Tier 3: Support Agent (CSR) — Team Alpha
    {"id": "STAFF-004", "name": "Sarah Jenkins", "email": "sarah.jenkins@northbridge.com", "password": "CSR@2026A1", "role": "Support Agent", "tier": 3, "team": "Team Alpha", "supervisor": "Riya Kapoor", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-005", "name": "Anita Ray", "email": "anita.ray@northbridge.com", "password": "CSR@2026A2", "role": "Support Agent", "tier": 3, "team": "Team Alpha", "supervisor": "Riya Kapoor", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-006", "name": "David Chen", "email": "david.chen@northbridge.com", "password": "CSR@2026A3", "role": "Support Agent", "tier": 3, "team": "Team Alpha", "supervisor": "Riya Kapoor", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-007", "name": "Priya Nair", "email": "priya.nair@northbridge.com", "password": "CSR@2026A4", "role": "Support Agent", "tier": 3, "team": "Team Alpha", "supervisor": "Riya Kapoor", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},

    # Tier 3: Support Agent (CSR) — Team Bravo
    {"id": "STAFF-008", "name": "Rohan Gupta", "email": "rohan.gupta@northbridge.com", "password": "CSR@2026B1", "role": "Support Agent", "tier": 3, "team": "Team Bravo", "supervisor": "James Wilson", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-009", "name": "Emily Stone", "email": "emily.stone@northbridge.com", "password": "CSR@2026B2", "role": "Support Agent", "tier": 3, "team": "Team Bravo", "supervisor": "James Wilson", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-010", "name": "Arjun Mehta", "email": "arjun.mehta@northbridge.com", "password": "CSR@2026B3", "role": "Support Agent", "tier": 3, "team": "Team Bravo", "supervisor": "James Wilson", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"},
    {"id": "STAFF-011", "name": "Lisa Park", "email": "lisa.park@northbridge.com", "password": "CSR@2026B4", "role": "Support Agent", "tier": 3, "team": "Team Bravo", "supervisor": "James Wilson", "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"}
]

def seed_staff(db):
    """Seed or update staff directory with bcrypt-hashed credentials"""
    for s in STAFF_DIRECTORY_SEEDS:
        existing = db.query(StaffModel).filter(StaffModel.id == s["id"]).first()
        if not existing:
            staff_obj = StaffModel(
                id=s["id"],
                name=s["name"],
                email=s["email"],
                role=s["role"],
                tier=s["tier"],
                team=s["team"],
                supervisor=s["supervisor"],
                avatar=s["avatar"],
                hashed_password=hash_password(s["password"])
            )
            db.add(staff_obj)
        else:
            # Update password if needed
            if not existing.hashed_password:
                existing.hashed_password = hash_password(s["password"])
    db.commit()

DEFAULT_HASHED_PASSWORD = hash_password("Customer@2026")

POLICY_TYPES = [
    "Comprehensive Private Car Policy",
    "Third Party + Theft Coverage",
    "Commercial Fleet Vehicle Policy",
    "Zero Depreciation Motor Shield",
    "EV Battery & Drive Cover"
]

RISK_TIERS = ["Low", "Medium", "High"]

COVERAGE_OPTIONS = [
    "Zero Depreciation, Engine Protect, Roadside Assistance, NCB 35%",
    "Third Party Property Damage up to Rs 7.5 Lakhs, Fire & Theft",
    "Fleet Comprehensive, Goods In Transit Cover, Driver PA Rs 15L",
    "Full Bumper-to-Bumper Indemnity, Hydrostatic Lock Cover, Key Replacement",
    "EV High Voltage Battery Warranty, Wall Charger Surge Protection, Towing Support"
]

CLAIM_REASONS = [
    "Bumper damage repair after parking scrape",
    "Windshield chip repair from highway gravel",
    "Multi-vehicle highway collision claim",
    "Engine flood damage due to heavy waterlogging",
    "Side mirror theft replacement claim"
]

TIER3_AGENTS = [
    ("STAFF-004", "Sarah Jenkins", "Team Alpha"),
    ("STAFF-005", "Anita Ray", "Team Alpha"),
    ("STAFF-006", "David Chen", "Team Alpha"),
    ("STAFF-007", "Priya Nair", "Team Alpha"),
    ("STAFF-008", "Rohan Gupta", "Team Bravo"),
    ("STAFF-009", "Emily Stone", "Team Bravo"),
    ("STAFF-010", "Arjun Mehta", "Team Bravo"),
    ("STAFF-011", "Lisa Park", "Team Bravo"),
]

def _ensure_team_tickets_and_text_channels(db):
    """Backfills team/assigned_agent on tickets and normalizes legacy voice channel labels to text."""
    # Ensure existing SupportRequest rows use 'text' channel
    legacy_voice_reqs = db.query(SupportRequestModel).filter(SupportRequestModel.channel != "text").all()
    for r in legacy_voice_reqs:
        r.channel = "text"

    # Purge old pre-seeded static tickets (TCK-2026-101..301) if present from earlier deployments
    legacy_ids = {f"TCK-2026-{i}" for i in range(101, 305)}
    existing_tickets = db.query(TicketModel).all()
    purged_legacy = False
    for t in existing_tickets:
        if t.ticket_id in legacy_ids:
            db.delete(t)
            purged_legacy = True
    if purged_legacy:
        db.commit()

    # Ensure fresh baseline tickets exist across BOTH Team Alpha and Team Bravo
    has_alpha = db.query(TicketModel).filter(TicketModel.team == "Team Alpha").count() > 0
    has_bravo = db.query(TicketModel).filter(TicketModel.team == "Team Bravo").count() > 0
    if not has_alpha or not has_bravo:
        now_ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        baseline = []
        if not has_alpha:
            baseline.extend([
                TicketModel(
                    ticket_id="TCK-2026-001",
                    customer_id="CRM-101",
                    customer_name="Rahul Verma",
                    policy_number="POL-NB-2026-9921",
                    issue_type="Comprehensive Private Car Policy - Deductible Inquiry",
                    priority="Normal",
                    risk_tier="Low",
                    status="Resolved",
                    team="Team Alpha",
                    assigned_agent="Sarah Jenkins",
                    created_at=now_ts,
                ),
                TicketModel(
                    ticket_id="TCK-2026-002",
                    customer_id="CRM-102",
                    customer_name="Priya Nair",
                    policy_number="POL-NB-2026-4410",
                    issue_type="Zero Depreciation Bumper Claim Inquiry",
                    priority="Normal",
                    risk_tier="Low",
                    status="Resolved",
                    team="Team Alpha",
                    assigned_agent="Anita Ray",
                    created_at=now_ts,
                ),
            ])
        if not has_bravo:
            baseline.extend([
                TicketModel(
                    ticket_id="TCK-2026-003",
                    customer_id="CRM-103",
                    customer_name="Amit Patel",
                    policy_number="POL-NB-2026-1189",
                    issue_type="Commercial Fleet Vehicle Policy - Endorsement",
                    priority="High Priority",
                    risk_tier="High",
                    status="Under Review",
                    team="Team Bravo",
                    assigned_agent="Rohan Gupta",
                    created_at=now_ts,
                ),
                TicketModel(
                    ticket_id="TCK-2026-004",
                    customer_id="CRM-104",
                    customer_name="Meera Iyer",
                    policy_number="POL-NB-2026-0104",
                    issue_type="Third-Party Liability Coverage Verification",
                    priority="Normal",
                    risk_tier="Medium",
                    status="Resolved",
                    team="Team Bravo",
                    assigned_agent="Emily Stone",
                    created_at=now_ts,
                ),
            ])
        for ft in baseline:
            db.merge(ft)
        db.commit()

    all_tickets = db.query(TicketModel).order_by(TicketModel.ticket_id.asc()).all()
    for idx, t in enumerate(all_tickets):
        if not t.team or not t.assigned_agent:
            _, ag_name, ag_team = TIER3_AGENTS[idx % len(TIER3_AGENTS)]
            t.team = ag_team
            t.assigned_agent = ag_name

    # Ensure Claims Pipeline Board has baseline claims across all 5 stages when only legacy single claim exists
    if db.query(ClaimModel).count() <= 1:
        today_str = datetime.now().strftime("%Y-%m-%d")
        baseline_claims = [
            ClaimModel(
                claim_id="CLM-8812",
                customer_id="CRM-101",
                policy_number="POL-NB-2026-9921",
                date=today_str,
                amount=12500.0,
                status="Settled",
                reason="Bumper damage repair",
            ),
            ClaimModel(
                claim_id="CLM-9101",
                customer_id="CRM-102",
                policy_number="POL-NB-2026-4410",
                date=today_str,
                amount=18500.0,
                status="New",
                reason="Side mirror & door panel scrape in parking lot",
            ),
            ClaimModel(
                claim_id="CLM-9102",
                customer_id="CRM-104",
                policy_number="POL-NB-2026-0104",
                date=today_str,
                amount=42000.0,
                status="Under Review",
                reason="Front windshield & headlamp assembly replacement",
            ),
            ClaimModel(
                claim_id="CLM-9104",
                customer_id="CRM-103",
                policy_number="POL-NB-2026-1189",
                date=today_str,
                amount=84000.0,
                status="Awaiting Approval",
                reason="Commercial fleet axle & suspension repair (exceeds threshold)",
            ),
            ClaimModel(
                claim_id="CLM-9105",
                customer_id="CRM-105",
                policy_number="POL-NB-2026-0105",
                date=today_str,
                amount=29000.0,
                status="Rejected",
                reason="Routine wear & tear outside accidental damage coverage",
            ),
        ]
        for bc in baseline_claims:
            db.merge(bc)
    db.commit()

def seed_database():
    init_db()
    db = SessionLocal()

    try:
        # Always ensure staff directory is seeded
        seed_staff(db)

        # Check if customer passwords & support requests exist
        existing_count = db.query(CustomerModel).count()
        sample_cust = db.query(CustomerModel).first()
        if existing_count >= 200 and sample_cust and sample_cust.hashed_password:
            _ensure_team_tickets_and_text_channels(db)
            print(f"Database already contains {existing_count} customers with hashed passwords. Staff directory & tickets verified.")
            return

        print("Seeding ~200 Customer, Policy, Claim, and Team Ticket records...")

        # Clear tables cleanly
        db.query(RequestMessageModel).delete()
        db.query(SupportRequestModel).delete()
        db.query(ClaimModel).delete()
        db.query(PolicyModel).delete()
        db.query(TicketModel).delete()
        db.query(CustomerModel).delete()
        db.commit()

        # Seed fixed default customers first
        default_customers = [
            CustomerModel(
                id="CRM-101",
                name="Rahul Verma",
                email="rahul.verma@example.com",
                phone="+91 98765 43210",
                policy_number="POL-NB-2026-9921",
                policy_type="Comprehensive Private Car Policy",
                status="Active",
                premium=18450.0,
                risk_tier="Low",
                coverage_details="Zero Depreciation, Engine Protect, Roadside Assistance, NCB 35%",
                hashed_password=DEFAULT_HASHED_PASSWORD
            ),
            CustomerModel(
                id="CRM-102",
                name="Priya Sharma",
                email="priya.sharma@example.com",
                phone="+91 91234 56789",
                policy_number="POL-NB-2026-4410",
                policy_type="Third Party + Theft Coverage",
                status="Active",
                premium=9200.0,
                risk_tier="Medium",
                coverage_details="Third Party Property Damage up to Rs 7.5 Lakhs, Fire & Theft",
                hashed_password=DEFAULT_HASHED_PASSWORD
            ),
            CustomerModel(
                id="CRM-103",
                name="Amit Patel",
                email="amit.patel@example.com",
                phone="+91 99887 76655",
                policy_number="POL-NB-2026-1189",
                policy_type="Commercial Fleet Vehicle Policy",
                status="Under Review",
                premium=45000.0,
                risk_tier="High",
                coverage_details="Fleet Comprehensive, Goods In Transit Cover, Driver PA Rs 15L",
                hashed_password=DEFAULT_HASHED_PASSWORD
            )
        ]

        for c in default_customers:
            db.merge(c)
            pol = PolicyModel(
                policy_number=c.policy_number,
                customer_id=c.id,
                policy_type=c.policy_type,
                premium=c.premium,
                status=c.status,
                coverage_details=c.coverage_details
            )
            db.merge(pol)

        # Seed default claims across all 5 Kanban pipeline stages
        today_str = datetime.now().strftime("%Y-%m-%d")
        for bc in [
            ClaimModel(
                claim_id="CLM-8812",
                customer_id="CRM-101",
                policy_number="POL-NB-2026-9921",
                date=today_str,
                amount=12500.0,
                status="Settled",
                reason="Bumper damage repair",
            ),
            ClaimModel(
                claim_id="CLM-9101",
                customer_id="CRM-102",
                policy_number="POL-NB-2026-4410",
                date=today_str,
                amount=18500.0,
                status="New",
                reason="Side mirror & door panel scrape in parking lot",
            ),
            ClaimModel(
                claim_id="CLM-9102",
                customer_id="CRM-104",
                policy_number="POL-NB-2026-0104",
                date=today_str,
                amount=42000.0,
                status="Under Review",
                reason="Front windshield & headlamp assembly replacement",
            ),
            ClaimModel(
                claim_id="CLM-9104",
                customer_id="CRM-103",
                policy_number="POL-NB-2026-1189",
                date=today_str,
                amount=84000.0,
                status="Awaiting Approval",
                reason="Commercial fleet axle & suspension repair (exceeds threshold)",
            ),
            ClaimModel(
                claim_id="CLM-9105",
                customer_id="CRM-105",
                policy_number="POL-NB-2026-0105",
                date=today_str,
                amount=29000.0,
                status="Rejected",
                reason="Routine wear & tear outside accidental damage coverage",
            ),
        ]:
            db.merge(bc)

        # Seed fresh baseline ticket records across Team Alpha & Team Bravo
        now_ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        fresh_tickets = [
            TicketModel(
                ticket_id="TCK-2026-001",
                customer_id="CRM-101",
                customer_name="Rahul Verma",
                policy_number="POL-NB-2026-9921",
                issue_type="Comprehensive Private Car Policy - Deductible Inquiry",
                priority="Normal",
                risk_tier="Low",
                status="Resolved",
                team="Team Alpha",
                assigned_agent="Sarah Jenkins",
                created_at=now_ts,
            ),
            TicketModel(
                ticket_id="TCK-2026-002",
                customer_id="CRM-102",
                customer_name="Priya Nair",
                policy_number="POL-NB-2026-4410",
                issue_type="Zero Depreciation Bumper Claim Inquiry",
                priority="Normal",
                risk_tier="Low",
                status="Resolved",
                team="Team Alpha",
                assigned_agent="Anita Ray",
                created_at=now_ts,
            ),
            TicketModel(
                ticket_id="TCK-2026-003",
                customer_id="CRM-103",
                customer_name="Amit Patel",
                policy_number="POL-NB-2026-1189",
                issue_type="Commercial Fleet Vehicle Policy - Endorsement",
                priority="High Priority",
                risk_tier="High",
                status="Under Review",
                team="Team Bravo",
                assigned_agent="Rohan Gupta",
                created_at=now_ts,
            ),
            TicketModel(
                ticket_id="TCK-2026-004",
                customer_id="CRM-104",
                customer_name="Meera Iyer",
                policy_number="POL-NB-2026-0104",
                issue_type="Third-Party Liability Coverage Verification",
                priority="Normal",
                risk_tier="Medium",
                status="Resolved",
                team="Team Bravo",
                assigned_agent="Emily Stone",
                created_at=now_ts,
            ),
        ]
        for ft in fresh_tickets:
            db.merge(ft)

        # Generate 198 unique customer & policy records (CRM-104 to CRM-301) without bulk fake static tickets
        for i in range(104, 302):
            c_id = f"CRM-{i}"
            pol_no = f"POL-NB-2026-{i:04d}"
            p_type = random.choice(POLICY_TYPES)
            risk = random.choice(RISK_TIERS)
            cov = random.choice(COVERAGE_OPTIONS)
            prem = round(random.uniform(8000, 50000), 2)

            cust = CustomerModel(
                id=c_id,
                name="Meera Iyer" if i == 104 else fake.name(),
                email=fake.email(),
                phone=fake.phone_number(),
                policy_number=pol_no,
                policy_type=p_type,
                status="Active" if random.random() > 0.15 else "Under Review",
                premium=prem,
                risk_tier=risk,
                coverage_details=cov,
                hashed_password=DEFAULT_HASHED_PASSWORD
            )
            db.add(cust)

            pol = PolicyModel(
                policy_number=pol_no,
                customer_id=c_id,
                policy_type=p_type,
                premium=prem,
                status=cust.status,
                coverage_details=cov
            )
            db.add(pol)

        # Seed initial pending approvals with 2-level RBAC metadata
        db.merge(ApprovalQueueModel(
            id="APP-401",
            thread_id="tr_8f9a2b1c",
            customer_id="CRM-103",
            customer_name="Amit Patel",
            action_type="Claim Payout Approval",
            amount=84000.0,
            requestor="Claims HITL Agent",
            risk_tier="High Risk",
            confidence=68,
            details="Commercial fleet claim CLM-9104 exceeds single-agent payout limit ($1,000 threshold). Policy Clause 6.1 deductible applies.",
            status="pending",
            required_level=2,
            required_role="Customer Service Manager (CSM)"
        ))

        # Seed initial audit log entries
        db.merge(AuditLogModel(
            trace_id="tr_9a8f12c4",
            actor="Supervisor Agent",
            role="AI Router",
            action="CLASSIFY_INTENT",
            intent="policy_rag",
            status="COMPLETED",
            compliance="SOC2 PASSED",
            details="Routed query to Policy RAG Agent. Top vector match: Clause 4 (Deductibles)."
        ))

        # Seed initial Support Requests & Request Messages for demo customer CRM-101
        req1 = SupportRequestModel(
            id="REQ-2026-001",
            customer_id="CRM-101",
            channel="text",
            original_query="Hello, I had a minor parking scrape last night on my vehicle. What is the compulsory deductible for my policy POL-NB-2026-9921?",
            redacted_query="Hello, I had a minor parking scrape last night on my vehicle. What is the compulsory deductible for my policy POL-NB-2026-9921?",
            status="answered",
            assigned_agent_id="STAFF-004",
            created_at="2026-09-15 22:14:05",
            updated_at="2026-09-15 22:15:30"
        )
        db.merge(req1)

        msg1 = RequestMessageModel(
            id="MSG-9001",
            request_id="REQ-2026-001",
            sender_role="customer",
            body="Hello, I had a minor parking scrape last night on my vehicle. What is the compulsory deductible for my policy POL-NB-2026-9921?",
            created_at="2026-09-15 22:14:05"
        )
        msg2 = RequestMessageModel(
            id="MSG-9002",
            request_id="REQ-2026-001",
            sender_role="agent",
            body="Based on your Comprehensive Private Car Policy (POL-NB-2026-9921), your compulsory deductible is Rs 1,000. However, because your account has the active Zero Depreciation Rider, replacement of bumper and body components will be covered without standard age depreciation.",
            citations=[
                {
                    "id": 1,
                    "title": "Clause 4: Deductibles & Compulsory Excess",
                    "doc": "Vehicle_Insurance_Policy_Handbook_2026_2027.md",
                    "snippet": "Compulsory deductible per accidental claim: Vehicles <= 1500cc: Rs 1,000.",
                    "similarity": 0.942
                }
            ],
            created_at="2026-09-15 22:15:30"
        )
        db.merge(msg1)
        db.merge(msg2)

        req2 = SupportRequestModel(
            id="REQ-2026-002",
            customer_id="CRM-103",
            channel="text",
            original_query="What is the status of my commercial fleet collision claim CLM-9104?",
            redacted_query="What is the status of my commercial fleet collision claim CLM-9104?",
            status="awaiting_approval",
            assigned_agent_id=None,
            created_at="2026-09-16 10:30:00",
            updated_at="2026-09-16 10:30:00"
        )
        db.merge(req2)

        msg3 = RequestMessageModel(
            id="MSG-9003",
            request_id="REQ-2026-002",
            sender_role="customer",
            body="What is the status of my commercial fleet collision claim CLM-9104?",
            created_at="2026-09-16 10:30:00"
        )
        db.merge(msg3)

        db.commit()
        total_c = db.query(CustomerModel).count()
        total_t = db.query(TicketModel).count()
        print(f"Successfully seeded database! Total Customers: {total_c}, Team Tickets: {total_t}")
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
