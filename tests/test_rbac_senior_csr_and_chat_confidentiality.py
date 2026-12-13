import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient
from src.main import app
from src.auth import create_access_token
from src.db_pg import SessionLocal
from src.models import SupportRequestModel

client = TestClient(app)

@pytest.fixture(scope="module")
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def test_call_records_endpoint_removed():
    res = client.get("/api/conversations")
    assert res.status_code == 404

def test_senior_csr_alpha_team_performance_records():
    # Riya Kapoor (Team Alpha, Senior CSR)
    token = create_access_token({
        "sub": "riya.kapoor@northbridge.com",
        "staff_id": "STAFF-002",
        "name": "Riya Kapoor",
        "role": "Technical Support Specialist (Senior CSR)",
        "tier": 2,
        "team": "Team Alpha",
        "realm": "staff"
    })
    response = client.get("/api/team/performance-records", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    alpha_agents = ["Sarah Jenkins", "Anita Ray", "David Chen", "Priya Nair"]
    for rec in data:
        assert rec["team"] == "Team Alpha", f"Cross-team leak in Team Alpha view: {rec['ticket_id']}"
        assert rec["assigned_agent"] in alpha_agents, f"Non-Alpha specialist found: {rec['assigned_agent']}"

def test_senior_csr_bravo_team_performance_records():
    # James Wilson (Team Bravo, Senior CSR)
    token = create_access_token({
        "sub": "james.wilson@northbridge.com",
        "staff_id": "STAFF-003",
        "name": "James Wilson",
        "role": "Technical Support Specialist (Senior CSR)",
        "tier": 2,
        "team": "Team Bravo",
        "realm": "staff"
    })
    response = client.get("/api/team/performance-records", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    bravo_agents = ["Rohan Gupta", "Emily Stone", "Arjun Mehta", "Lisa Park"]
    for rec in data:
        assert rec["team"] == "Team Bravo", f"Cross-team leak in Team Bravo view: {rec['ticket_id']}"
        assert rec["assigned_agent"] in bravo_agents, f"Non-Bravo specialist found: {rec['assigned_agent']}"

def test_support_agent_forbidden_from_team_performance_records():
    token = create_access_token({
        "sub": "sarah.jenkins@northbridge.com",
        "staff_id": "STAFF-004",
        "name": "Sarah Jenkins",
        "role": "Support Agent",
        "tier": 3,
        "team": "Team Alpha",
        "realm": "staff"
    })
    response = client.get("/api/team/performance-records", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 403

def test_csm_full_team_records_visibility():
    # Alex Mercer (CSM, Tier 1)
    token = create_access_token({
        "sub": "alex.mercer@northbridge.com",
        "staff_id": "STAFF-001",
        "name": "Alex Mercer",
        "role": "Customer Service Manager (CSM)",
        "tier": 1,
        "team": "Executive",
        "realm": "staff"
    })
    response = client.get("/api/team/performance-records", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0

    teams = {r.get("team") for r in data if r.get("team")}
    assert "Team Alpha" in teams
    assert "Team Bravo" in teams

def test_customer_chat_confidentiality(db_session):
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

    token_101 = create_access_token({
        "sub": "CRM-101",
        "customer_id": "CRM-101",
        "email": "rahul.verma@example.com",
        "name": "Rahul Verma",
        "realm": "customer"
    })

    token_102 = create_access_token({
        "sub": "CRM-102",
        "customer_id": "CRM-102",
        "email": "priya.sharma@example.com",
        "name": "Priya Sharma",
        "realm": "customer"
    })

    res_101 = client.get("/api/portal/requests", headers={"Authorization": f"Bearer {token_101}"})
    assert res_101.status_code == 200
    for req in res_101.json():
        assert req["customer_id"] == "CRM-101"

    res_102 = client.get("/api/portal/requests", headers={"Authorization": f"Bearer {token_102}"})
    assert res_102.status_code == 200
    for req in res_102.json():
        assert req["customer_id"] == "CRM-102"

    res_cross = client.get(f"/api/portal/requests/{req_101.id}", headers={"Authorization": f"Bearer {token_102}"})
    assert res_cross.status_code == 403
    assert "Confidentiality Violation" in res_cross.json().get("detail", "")
