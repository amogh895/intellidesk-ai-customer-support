import os
import sys
import uuid
from fastapi.testclient import TestClient

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.agent.refiner import _deterministic_trim, refine_customer_response
from src.auth import create_access_token
from src.db_pg import SessionLocal
from src.main import app
from src.models import RequestMessageModel, SupportRequestModel, TicketModel
from src.seed import seed_database


seed_database()
client = TestClient(app)


SAMPLE_INTERNAL_DRAFT = """Dear William Wilson,

Thank you for reaching out to NorthBridge Assurance. Regarding your inquiry regarding your Comprehensive Private Car Policy (Policy Number: POL-NB-2026-0124), here are the details based on our Vehicle Insurance Policy Handbook (Session 2026-2027):

* **Third-Party Property Damage & Liability:** Under Clause 1 (Liability Coverage), the insurer pays damages for bodily injury or property damage for which an insured becomes legally responsible because of a covered auto accident [1]. Liability coverage protects you when a covered accident results in a legal obligation to compensate another person for injuries or damage to their property [1]. Typical split limits include ₹1,00,000 per person/accident as detailed in the handbook [1].
* **Fire and Theft (Comprehensive Coverage):** Comprehensive (Other Than Collision) Coverage is **COVERED** under Clause 3 [3, 4, 5]. It pays for loss to the covered auto from causes other than collision, specifically including fire, theft, vandalism, falling objects, hail, flood, windstorm, riot, contact with animals, and glass breakage [3, 4, 5].
* **Claim Deductibles and Payouts:** A separate deductible applies to Comprehensive coverage [4]. Glass-only claims may be settled with no deductible where state law or the endorsement provides [3, 4]. For direct and accidental physical loss, payment is made at the actual cash value (ACV) or cost to repair, whichever is less, minus the applicable deductible [2].

*Note: The provided policy handbook text does not contain specific step-by-step instructions on what you need to do to file a claim when your car is damaged in a fire, nor does it detail limits specifically tied to a ₹7.5 Lakhs valuation beyond standard ACV/repair costs.* Because the handbook lacks these specific procedural details and valuation limits for your exact scenario, this portion of your inquiry is flagged for human staff review.

Please keep checking your Customer Assistance portal regularly until further updates.

Regards,
Customer Support Team,
NorthBridge Assurance Pvt. Ltd."""


def test_deterministic_and_ai_refiner_trims_internal_details():
    for fn in (_deterministic_trim, refine_customer_response):
        cleaned = fn(SAMPLE_INTERNAL_DRAFT)
        lowered = cleaned.lower()

        # Internal details must be stripped
        assert "[1]" not in cleaned
        assert "[2]" not in cleaned
        assert "[3, 4, 5]" not in cleaned
        assert "clause 1" not in lowered
        assert "clause 3" not in lowered
        assert "policy handbook" not in lowered
        assert "handbook" not in lowered
        assert "session 2026-2027" not in lowered
        assert "flagged for human staff review" not in lowered

        # Customer-facing facts must be preserved
        assert "William Wilson" in cleaned
        assert "POL-NB-2026-0124" in cleaned
        assert "₹1,00,000" in cleaned
        assert "COVERED" in cleaned
        assert "actual cash value (ACV)" in cleaned
        assert "NorthBridge Assurance Pvt. Ltd." in cleaned


def test_approve_endpoint_refines_before_customer_dispatch():
    req_id = f"REQ-REF-{uuid.uuid4().hex[:6].upper()}"
    db = SessionLocal()
    try:
        db.add(SupportRequestModel(
            id=req_id,
            customer_id="CRM-101",
            channel="text",
            original_query="Is fire damage covered?",
            redacted_query="Is fire damage covered?",
            status="awaiting_approval",
        ))
        db.add(RequestMessageModel(
            id=f"MSG-DRAFT-{uuid.uuid4().hex[:6].upper()}",
            request_id=req_id,
            sender_role="ai_draft",
            body=SAMPLE_INTERNAL_DRAFT,
            citations=[{"id": 1, "title": "Clause 1"}],
        ))
        db.commit()

        # Preview endpoint works
        preview_res = client.post(
            "/api/staff/refine-preview",
            json={"draft_text": SAMPLE_INTERNAL_DRAFT, "customer_name": "William Wilson"},
        )
        assert preview_res.status_code == 200
        assert "[1]" not in preview_res.json()["refined_answer"]

        # Approve & dispatch enforces refining automatically
        staff_token = create_access_token({
            "sub": "sarah.jenkins@northbridge.com",
            "staff_id": "STAFF-004",
            "name": "Sarah Jenkins",
            "role": "Support Agent",
            "tier": 3,
            "team": "Team Alpha",
            "realm": "staff",
        })
        appr_res = client.post(
            f"/api/staff/requests/{req_id}/approve",
            json={"approved": True, "edited_content": SAMPLE_INTERNAL_DRAFT},
            headers={"Authorization": f"Bearer {staff_token}"},
        )
        assert appr_res.status_code == 200
        dispatched = appr_res.json()["final_answer"]
        assert "[1]" not in dispatched
        assert "clause 1" not in dispatched.lower()
        assert "handbook" not in dispatched.lower()

        # Customer portal endpoint must not expose ai_draft or citations
        cust_token = create_access_token({
            "sub": "CRM-101",
            "email": "rahul.verma@example.com",
            "name": "Rahul Verma",
            "realm": "customer",
        })
        cust_res = client.get(
            f"/api/portal/requests/{req_id}",
            headers={"Authorization": f"Bearer {cust_token}"},
        )
        assert cust_res.status_code == 200
        msgs = cust_res.json()["messages"]
        assert all(m["sender_role"] != "ai_draft" for m in msgs)
        agent_msgs = [m for m in msgs if m["sender_role"] == "agent"]
        assert len(agent_msgs) == 1
        assert agent_msgs[0]["citations"] == []
        assert "clause 3" not in agent_msgs[0]["body"].lower()
    finally:
        db.query(RequestMessageModel).filter(RequestMessageModel.request_id == req_id).delete()
        db.query(SupportRequestModel).filter(SupportRequestModel.id == req_id).delete()
        db.query(TicketModel).filter(TicketModel.customer_id == "CRM-101", TicketModel.ticket_id != "TCK-2026-001").delete()
        db.commit()
        db.close()
