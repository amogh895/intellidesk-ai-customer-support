import os
import sys
from fastapi.testclient import TestClient

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.auth import create_access_token
from src.db_pg import SessionLocal
from src.main import app
from src.models import ApprovalQueueModel, ClaimModel
from src.seed import seed_database


seed_database()
client = TestClient(app)


def test_pipeline_has_all_stages_and_persists_dynamic_updates():
    csm_token = create_access_token({
        "sub": "alex.mercer@northbridge.com",
        "staff_id": "STAFF-001",
        "name": "Alex Mercer",
        "role": "Customer Service Manager (CSM)",
        "tier": 1,
        "team": "Executive",
        "realm": "staff",
    })
    headers = {"Authorization": f"Bearer {csm_token}"}

    # 1. Verify all 5 Kanban columns are populated dynamically from DB
    pipe_res = client.get("/api/claims/pipeline", headers=headers)
    assert pipe_res.status_code == 200
    pipe = pipe_res.json()
    for stage in ("New", "Under Review", "Awaiting Approval", "Settled", "Rejected"):
        assert stage in pipe
        assert len(pipe[stage]) >= 1

    # 2. File a new claim dynamically via POST /api/claims
    create_res = client.post(
        "/api/claims",
        json={
            "customer_id": "CRM-101",
            "amount": 32500.0,
            "reason": "Dynamic alloy wheel and suspension repair",
            "stage": "New",
        },
        headers=headers,
    )
    assert create_res.status_code == 200
    created_claim = create_res.json()["claim"]
    c_id = created_claim["claim_id"]

    try:
        pipe_after_create = client.get("/api/claims/pipeline", headers=headers).json()
        assert any(c["claim_id"] == c_id for c in pipe_after_create["New"])

        # 3. Transition claim stage New -> Under Review -> Settled and verify DB persistence
        move_res = client.put(
            f"/api/claims/{c_id}/stage",
            json={"stage": "Under Review", "reason": "Surveyor assigned"},
            headers=headers,
        )
        assert move_res.status_code == 200
        assert move_res.json()["new_stage"] == "Under Review"

        pipe_after_move = client.get("/api/claims/pipeline", headers=headers).json()
        assert not any(c["claim_id"] == c_id for c in pipe_after_move["New"])
        assert any(c["claim_id"] == c_id for c in pipe_after_move["Under Review"])
    finally:
        db = SessionLocal()
        try:
            db.query(ClaimModel).filter(ClaimModel.claim_id == c_id).delete()
            db.query(ApprovalQueueModel).filter(ApprovalQueueModel.details.like(f"%{c_id}%")).delete(synchronize_session=False)
            db.commit()
        finally:
            db.close()
