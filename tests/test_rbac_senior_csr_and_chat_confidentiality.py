import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.auth import create_access_token
from src.db_pg import get_db, SessionLocal
from src.models import SupportRequestModel, RequestMessageModel, CustomerModel

client = TestClient(app)

@pytest.fixture(scope="module")
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def test_senior_csr_alpha_conversation_scoping():
    # Riya Kapoor (Team Alpha, Senior CSR)
    token = create_access_token({
        "sub": "STAFF-002",
        "name": "Riya Kapoor",
        "role": "Technical Support Specialist (Senior CSR)",
        "team": "Team Alpha",
        "realm": "staff"
    })
    response = client.get("/api/conversations", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    # Verify that EVERY returned conversation is Resolved AND belongs to Team Alpha
    for conv in data:
        assert conv["resolution_status"] == "Resolved", f"Found non-resolved conv: {conv['id']}"
        assert conv["team"] == "Team Alpha", f"Found non-Alpha team conv: {conv['id']}"
        # Agent must be one of Team Alpha Tier 3 members (name may include team suffix)
        alpha_agents = ["Sarah Jenkins", "Anita Ray", "David Chen", "Priya Nair"]
        agent_name_base = conv["agent_name"].split(" (")[0]  # strip " (Team Alpha)" suffix if present
        assert agent_name_base in alpha_agents, f"Unknown agent: {conv['agent_name']}"

def test_senior_csr_bravo_conversation_scoping():
    # James Wilson (Team Bravo, Senior CSR)
    token = create_access_token({
        "sub": "STAFF-003",
        "name": "James Wilson",
        "role": "Technical Support Specialist (Senior CSR)",
        "team": "Team Bravo",
        "realm": "staff"
    })
    response = client.get("/api/conversations", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    # Verify that EVERY returned conversation is Resolved AND belongs to Team Bravo
    for conv in data:
        assert conv["resolution_status"] == "Resolved", f"Found non-resolved conv: {conv['id']}"
        assert conv["team"] == "Team Bravo", f"Found non-Bravo team conv: {conv['id']}"
        # Agent must be one of Team Bravo Tier 3 members (name may include team suffix)
        bravo_agents = ["Rohan Gupta", "Emily Stone", "Arjun Mehta", "Lisa Park"]
        agent_name_base = conv["agent_name"].split(" (")[0]  # strip " (Team Bravo)" suffix if present
        assert agent_name_base in bravo_agents, f"Unknown agent: {conv['agent_name']}"

def test_csm_full_conversation_visibility():
    # Alex Mercer (CSM, Tier 1)
    token = create_access_token({
        "sub": "STAFF-001",
        "name": "Alex Mercer",
        "role": "Customer Service Manager (CSM)",
        "team": "Executive Operations",
        "realm": "staff"
    })
    response = client.get("/api/conversations", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    teams = {c.get("team") for c in data if c.get("team")}
    statuses = {c.get("resolution_status") for c in data}
    # CSM sees both teams and multiple statuses
    assert "Team Alpha" in teams
    assert "Team Bravo" in teams
    assert "Resolved" in statuses
    assert len(statuses) > 1

def test_customer_chat_confidentiality(db_session):
    # Ensure test support requests exist for CRM-101 and CRM-102
    req_101 = db_session.query(SupportRequestModel).filter(SupportRequestModel.customer_id == "CRM-101").first()
    if not req_101:
        req_101 = SupportRequestModel(
            id="REQ-TEST-101",
            customer_id="CRM-101",
            channel="text",
            original_query="Rahul private inquiry about car repair status.",
            redacted_query="Rahul private inquiry about car repair status.",
            status="received"
        )
        db_session.add(req_101)
        db_session.commit()

    req_102 = db_session.query(SupportRequestModel).filter(SupportRequestModel.customer_id == "CRM-102").first()
    if not req_102:
        req_102 = SupportRequestModel(
            id="REQ-TEST-102",
            customer_id="CRM-102",
            channel="text",
            original_query="Priya confidential inquiry about glass damage deductible.",
            redacted_query="Priya confidential inquiry about glass damage deductible.",
            status="received"
        )
        db_session.add(req_102)
        db_session.commit()

    # Token for Rahul Verma (CRM-101)
    token_101 = create_access_token({
        "sub": "CRM-101",
        "customer_id": "CRM-101",
        "email": "rahul.verma@example.com",
        "name": "Rahul Verma",
        "realm": "customer"
    })

    # Token for Priya Sharma (CRM-102)
    token_102 = create_access_token({
        "sub": "CRM-102",
        "customer_id": "CRM-102",
        "email": "priya.sharma@example.com",
        "name": "Priya Sharma",
        "realm": "customer"
    })

    # 1. Rahul (CRM-101) fetches requests: must ONLY receive CRM-101 inquiries
    res_101 = client.get("/api/portal/requests", headers={"Authorization": f"Bearer {token_101}"})
    assert res_101.status_code == 200
    requests_101 = res_101.json()
    for req in requests_101:
        assert req["customer_id"] == "CRM-101", f"Data leak! Found request for {req['customer_id']} in CRM-101 view"

    # 2. Priya (CRM-102) fetches requests: must ONLY receive CRM-102 inquiries
    res_102 = client.get("/api/portal/requests", headers={"Authorization": f"Bearer {token_102}"})
    assert res_102.status_code == 200
    requests_102 = res_102.json()
    for req in requests_102:
        assert req["customer_id"] == "CRM-102", f"Data leak! Found request for {req['customer_id']} in CRM-102 view"

    # 3. Cross-customer confidentiality attack: Priya attempts to access Rahul's request ID
    res_cross = client.get(f"/api/portal/requests/{req_101.id}", headers={"Authorization": f"Bearer {token_102}"})
    assert res_cross.status_code == 403, f"Cross-customer leak allowed! Status: {res_cross.status_code}"
    assert "Confidentiality Violation" in res_cross.json().get("detail", "")
