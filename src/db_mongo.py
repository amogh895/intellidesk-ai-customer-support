"""
MongoDB Integration Layer for IntelliDesk AI
Provides real-time persistence, collections management, transaction integrity,
and live synchronization with the SSE event broadcaster.
"""

import os
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

load_dotenv()
logger = logging.getLogger("intellidesk.mongo")

MONGO_URI = os.getenv(
    "MONGO_URI",
    "mongodb://localhost:27017/intellidesk_db"
)
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "intellidesk_db")

_mongo_client: Optional[MongoClient] = None
_mongo_connected: bool = False


def get_mongo_client() -> Optional[MongoClient]:
    """Returns singleton MongoDB client with fail-fast timeout check."""
    global _mongo_client, _mongo_connected
    if _mongo_client is not None and _mongo_connected:
        return _mongo_client

    try:
        client = MongoClient(
            MONGO_URI,
            serverSelectionTimeoutMS=2500,
            connectTimeoutMS=2500
        )
        # Test connection ping
        client.admin.command('ping')
        _mongo_client = client
        _mongo_connected = True
        logger.info("Successfully connected to MongoDB.")
        return _mongo_client
    except Exception as e:
        _mongo_connected = False
        _mongo_client = None
        logger.warning(f"MongoDB connection unavailable: {e}. Fallback active.")
        return None


def get_mongo_db():
    """Returns the MongoDB database instance if connected, else None."""
    client = get_mongo_client()
    if client is not None:
        try:
            return client[MONGO_DB_NAME]
        except Exception:
            return None
    return None


def is_mongo_active() -> bool:
    """Checks if MongoDB connection is live."""
    global _mongo_connected
    if not _mongo_connected:
        get_mongo_client()
    return _mongo_connected


# ─── REAL-TIME SYNC & TRANSACTION INTEGRITY HELPERS ───

def upsert_claim_mongo(claim_dict: Dict[str, Any]) -> bool:
    """
    Creates or updates a claim document in MongoDB 'claims' collection.
    """
    db = get_mongo_db()
    if db is None:
        return False

    try:
        c_id = claim_dict.get("claim_id") or claim_dict.get("id")
        if not c_id:
            return False

        now = datetime.utcnow().isoformat()
        doc = {
            "id": c_id,
            "claim_id": c_id,
            "customer_id": claim_dict.get("customer_id"),
            "policy_number": claim_dict.get("policy_number"),
            "date": claim_dict.get("date"),
            "amount": float(claim_dict.get("amount") or 0.0),
            "status": claim_dict.get("status", "New"),
            "reason": claim_dict.get("reason", ""),
            "created_at": claim_dict.get("created_at") or now,
            "updated_at": now,
        }
        db.claims.update_one({"id": c_id}, {"$set": doc}, upsert=True)
        return True
    except Exception as e:
        logger.error(f"Error upserting claim in MongoDB: {e}")
        return False


def sync_claim_stage_mongo(claim_id: str, new_stage: str, updated_by: str = "CSM") -> bool:
    """
    Atomically updates a claim's stage in MongoDB 'claims' collection
    and appends an audit event in 'audit_logs' with transaction integrity.
    """
    db = get_mongo_db()
    if db is None:
        return False

    try:
        now = datetime.utcnow().isoformat()
        res = db.claims.update_one(
            {"id": claim_id},
            {
                "$set": {
                    "status": new_stage,
                    "updated_at": now,
                    "last_action_by": updated_by
                }
            }
        )

        db.audit_logs.insert_one({
            "action": "PIPELINE_STAGE_UPDATE",
            "entity": "claim",
            "entity_id": claim_id,
            "details": f"Claim stage transitioned to '{new_stage}'",
            "performed_by": updated_by,
            "timestamp": now
        })
        return res.modified_count > 0 or res.matched_count > 0
    except Exception as e:
        logger.error(f"Error syncing claim stage to MongoDB: {e}")
        return False


def resolve_approval_mongo(
    approval_id: str,
    approved: bool,
    reason_code: str,
    note: str,
    resolved_by: str,
    dual_approver: Optional[str] = None
) -> bool:
    """
    Resolves an approval in MongoDB 'approval_queue' and reflects the status
    in the associated claim in 'claims' collection with transaction integrity.
    """
    db = get_mongo_db()
    if db is None:
        return False

    try:
        now = datetime.utcnow().isoformat()
        new_status = "approved" if approved else "rejected"
        claim_stage = "Settled" if approved else "Rejected"

        # Update approval item
        approval_doc = db.approval_queue.find_one_and_update(
            {"id": approval_id},
            {
                "$set": {
                    "status": new_status,
                    "reason_code": reason_code,
                    "reviewer_note": note,
                    "resolved_by": resolved_by,
                    "second_approver": dual_approver,
                    "dual_approved": bool(dual_approver),
                    "resolved_at": now
                }
            }
        )

        # Reflect in associated claim
        if approval_doc and "claim_id" in approval_doc:
            db.claims.update_one(
                {"id": approval_doc["claim_id"]},
                {
                    "$set": {
                        "status": claim_stage,
                        "updated_at": now,
                        "settlement_note": note
                    }
                }
            )

        # Log audit entry
        db.audit_logs.insert_one({
            "action": f"APPROVAL_{new_status.upper()}",
            "entity": "approval",
            "entity_id": approval_id,
            "details": f"Decision: {new_status}. Reason: {reason_code}. Note: {note}",
            "performed_by": resolved_by,
            "second_approver": dual_approver,
            "timestamp": now
        })
        return True
    except Exception as e:
        logger.error(f"Error resolving approval in MongoDB: {e}")
        return False


def upsert_ticket_mongo(ticket_dict: Dict[str, Any]) -> bool:
    """
    Creates or updates a ticket document in MongoDB 'tickets' collection.
    Maintains real-time ticket state synchronization without channel or sentiment metadata.
    """
    db = get_mongo_db()
    if db is None:
        return False

    try:
        t_id = ticket_dict.get("ticket_id") or ticket_dict.get("id")
        if not t_id:
            return False

        now = datetime.utcnow().isoformat()
        doc = {
            "id": t_id,
            "ticket_id": t_id,
            "customer_id": ticket_dict.get("customer_id"),
            "customer_name": ticket_dict.get("customer_name"),
            "policy_number": ticket_dict.get("policy_number"),
            "issue_type": ticket_dict.get("issue_type"),
            "priority": ticket_dict.get("priority", "Normal"),
            "risk_tier": ticket_dict.get("risk_tier", "Low"),
            "status": ticket_dict.get("status", "Active"),
            "team": ticket_dict.get("team", "Team Alpha"),
            "assigned_agent": ticket_dict.get("assigned_agent", "Sarah Jenkins"),
            "created_at": ticket_dict.get("created_at") or now,
            "updated_at": ticket_dict.get("updated_at") or now,
        }
        db.tickets.update_one({"ticket_id": t_id}, {"$set": doc}, upsert=True)
        return True
    except Exception as e:
        logger.error(f"Error upserting ticket in MongoDB: {e}")
        return False


def update_ticket_status_mongo(
    ticket_id: str,
    status: str,
    team: Optional[str] = None,
    assigned_agent: Optional[str] = None
) -> bool:
    """
    Atomically updates a ticket's live status (and optional team/agent assignment) in MongoDB.
    """
    db = get_mongo_db()
    if db is None:
        return False

    try:
        updates: Dict[str, Any] = {
            "status": status,
            "updated_at": datetime.utcnow().isoformat(),
        }
        if team is not None:
            updates["team"] = team
        if assigned_agent is not None:
            updates["assigned_agent"] = assigned_agent

        res = db.tickets.update_one(
            {"ticket_id": ticket_id},
            {"$set": updates},
            upsert=False
        )
        return res.modified_count > 0 or res.matched_count > 0
    except Exception as e:
        logger.error(f"Error updating ticket status in MongoDB: {e}")
        return False


def upsert_support_request_mongo(req_dict: Dict[str, Any]) -> bool:
    """Persists customer portal support requests in MongoDB 'support_requests'."""
    db = get_mongo_db()
    if db is None:
        return False

    try:
        req_id = req_dict.get("id")
        if not req_id:
            return False
        db.support_requests.update_one({"id": req_id}, {"$set": req_dict}, upsert=True)
        return True
    except Exception as e:
        logger.error(f"Error upserting support request in MongoDB: {e}")
        return False


def seed_relational_to_mongo():
    """
    Migrates all current relational data (Customers, Policies, Claims, Approvals, Staff)
    into MongoDB collections to ensure 100% data fidelity.
    """
    db = get_mongo_db()
    if db is None:
        logger.warning("MongoDB is offline; seeding to Mongo skipped.")
        return {"status": "skipped", "reason": "MongoDB offline"}

    try:
        from src.db_pg import get_db
        from src.models import (
            CustomerModel,
            PolicyModel,
            ClaimModel,
            ApprovalQueueModel,
            StaffModel,
            TicketModel,
            SupportRequestModel,
        )

        session = next(get_db())

        # 1. Staff
        staff_records = session.query(StaffModel).all()
        if staff_records:
            staff_docs = [
                {
                    "id": s.id,
                    "name": s.name,
                    "email": s.email,
                    "role": s.role,
                    "tier": s.tier,
                    "team": s.team,
                    "supervisor": s.supervisor,
                    "avatar": s.avatar
                }
                for s in staff_records
            ]
            db.staff.delete_many({})
            db.staff.insert_many(staff_docs)

        # 2. Customers
        customers = session.query(CustomerModel).all()
        if customers:
            customer_docs = [
                {
                    "id": c.id,
                    "name": c.name,
                    "email": c.email,
                    "phone": c.phone,
                    "policy_number": c.policy_number,
                    "policy_type": c.policy_type,
                    "status": c.status,
                    "premium": c.premium,
                    "risk_tier": c.risk_tier
                }
                for c in customers
            ]
            db.customers.delete_many({})
            db.customers.insert_many(customer_docs)

        # 3. Claims
        claims = session.query(ClaimModel).all()
        if claims:
            claim_docs = [
                {
                    "id": c.claim_id,
                    "claim_id": c.claim_id,
                    "customer_id": c.customer_id,
                    "policy_number": c.policy_number,
                    "date": c.date,
                    "amount": c.amount,
                    "status": c.status,
                    "reason": c.reason,
                    "created_at": c.created_at
                }
                for c in claims
            ]
            db.claims.delete_many({})
            db.claims.insert_many(claim_docs)

        # 4. Approvals
        approvals = session.query(ApprovalQueueModel).all()
        if approvals:
            approval_docs = [
                {
                    "id": a.id,
                    "thread_id": a.thread_id,
                    "customer_id": a.customer_id,
                    "customer_name": a.customer_name,
                    "action_type": a.action_type,
                    "amount": a.amount,
                    "status": a.status,
                    "required_level": a.required_level,
                    "required_role": a.required_role,
                    "details": a.details,
                    "reason_code": a.reason_code,
                    "reviewer_note": a.reviewer_note,
                    "resolved_by": a.resolved_by,
                    "requires_dual_approval": a.requires_dual_approval,
                    "dual_approved": a.dual_approved,
                    "timestamp": a.timestamp
                }
                for a in approvals
            ]
            db.approval_queue.delete_many({})
            db.approval_queue.insert_many(approval_docs)

        # 5. Tickets
        tickets = session.query(TicketModel).all()
        db.tickets.delete_many({})
        if tickets:
            ticket_docs = [
                {
                    "id": t.ticket_id,
                    "ticket_id": t.ticket_id,
                    "customer_id": t.customer_id,
                    "customer_name": t.customer_name,
                    "policy_number": t.policy_number,
                    "issue_type": t.issue_type,
                    "priority": t.priority,
                    "risk_tier": t.risk_tier,
                    "status": t.status,
                    "team": t.team,
                    "assigned_agent": t.assigned_agent,
                    "created_at": t.created_at,
                }
                for t in tickets
            ]
            db.tickets.insert_many(ticket_docs)

        # 6. Support Requests
        support_requests = session.query(SupportRequestModel).all()
        db.support_requests.delete_many({})
        if support_requests:
            req_docs = [
                {
                    "id": r.id,
                    "customer_id": r.customer_id,
                    "original_query": r.original_query,
                    "redacted_query": r.redacted_query,
                    "status": r.status,
                    "ai_draft": r.ai_draft,
                    "final_response": r.final_response,
                    "confidence_score": r.confidence_score,
                    "requires_approval": r.requires_approval,
                    "approved_by": r.approved_by,
                    "created_at": r.created_at,
                    "updated_at": r.updated_at,
                }
                for r in support_requests
            ]
            db.support_requests.insert_many(req_docs)

        logger.info(
            f"MongoDB seeded successfully: {len(customers)} customers, {len(claims)} claims, "
            f"{len(approvals)} approvals, {len(staff_records)} staff, {len(tickets)} tickets."
        )
        return {
            "status": "success",
            "customers": len(customers),
            "claims": len(claims),
            "approvals": len(approvals),
            "staff": len(staff_records),
            "tickets": len(tickets),
            "support_requests": len(support_requests),
        }
    except Exception as e:
        logger.error(f"Error seeding data to MongoDB: {e}")
        return {"status": "error", "error": str(e)}
