from fastapi.testclient import TestClient

from src.auth import create_access_token
from src.db_pg import SessionLocal
from src.main import app
from src.models import TicketModel
from src.seed import seed_database


seed_database()
client = TestClient(app)


def test_dynamic_ticket_lifecycle_and_no_sentiment_or_channel():
    staff_token = create_access_token({
        "sub": "sarah.jenkins@northbridge.com",
        "staff_id": "STAFF-004",
        "name": "Sarah Jenkins",
        "role": "Support Agent",
        "tier": 3,
        "team": "Team Alpha",
        "realm": "staff",
    })
    headers = {"Authorization": f"Bearer {staff_token}"}

    # 1. Create a fresh ticket dynamically
    create_res = client.post(
        "/api/tickets",
        json={
            "customer_id": "CRM-101",
            "issue_type": "Dynamic Windshield Crack Claim",
            "priority": "High Priority",
            "status": "Active",
        },
        headers=headers,
    )
    assert create_res.status_code == 200
    created_ticket = create_res.json()["ticket"]
    t_id = created_ticket["ticket_id"]
    try:
        assert created_ticket["status"] == "Active"
        assert "sentiment" not in created_ticket
        assert "channel" not in created_ticket

        # 2. Verify GET /api/tickets returns it cleanly without channel or sentiment
        list_res = client.get("/api/tickets")
        assert list_res.status_code == 200
        matching = [t for t in list_res.json() if t["ticket_id"] == t_id]
        assert len(matching) == 1
        assert "sentiment" not in matching[0]
        assert "channel" not in matching[0]

        # 3. Dynamically transition status Active -> Under Review -> Resolved
        upd_review = client.put(
            f"/api/tickets/{t_id}/status",
            json={"status": "Under Review"},
            headers=headers,
        )
        assert upd_review.status_code == 200
        assert upd_review.json()["ticket"]["status"] == "Under Review"

        upd_resolved = client.put(
            f"/api/tickets/{t_id}/status",
            json={"status": "Resolved"},
            headers=headers,
        )
        assert upd_resolved.status_code == 200
        assert upd_resolved.json()["ticket"]["status"] == "Resolved"

        # 4. Verify live analytics endpoint reflects real DB ticket metrics
        csm_token = create_access_token({
            "sub": "alex.mercer@northbridge.com",
            "staff_id": "STAFF-001",
            "name": "Alex Mercer",
            "role": "Customer Service Manager (CSM)",
            "tier": 1,
            "team": "Executive",
            "realm": "staff",
        })
        analytics_res = client.get(
            "/api/analytics/claims-manager",
            headers={"Authorization": f"Bearer {csm_token}"},
        )
        assert analytics_res.status_code == 200
        team_perf = analytics_res.json()["team_performance"]
        sarah_row = next((r for r in team_perf if r["agent"] == "Sarah Jenkins"), None)
        assert sarah_row is not None
        assert sarah_row["handled"] >= 1
        assert sarah_row["resolved"] >= 1
    finally:
        db = SessionLocal()
        try:
            db.query(TicketModel).filter(TicketModel.ticket_id == t_id).delete()
            db.commit()
        finally:
            db.close()
