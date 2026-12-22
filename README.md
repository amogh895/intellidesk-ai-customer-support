### NorthBridge IntelliDesk AI
## An Enterprise AI-Powered Insurance Customer Support & Operations Platform

NorthBridge IntelliDesk AI is an AI-powered insurance customer support and operations platform designed to make customer service faster, more reliable, and more secure.

Traditional insurance customer support often involves manually searching through lengthy policy documents, checking claim conditions, understanding coverage rules, and preparing responses to customer queries. This process can be time-consuming, especially when support teams handle multiple customer requests simultaneously.

NorthBridge IntelliDesk AI addresses this challenge by bringing together Retrieval-Augmented Generation (RAG), Large Language Models (LLMs), LangGraph-based multi-agent orchestration, and Human-in-the-Loop (HITL) approval workflows.

The platform provides two separate working environments:

Customer Self-Service Portal: Allows policyholders to submit insurance-related queries and track responses from the support team.

Staff Operations Cockpit: Enables customer support employees to manage incoming tickets, retrieve policy information through AI, review generated responses, and communicate with customers.

The primary objective is simple: help customer support employees resolve customer queries in seconds without manually searching through extensive policy documentation, while maintaining privacy, transparency, and human accountability.

🌐 Live Demo

Application: https://intellidesk-ai-customer-support-gules.vercel.app


📸 Application Walkthrough

## This covers the one but the main part of this Platform highlighting how the customer interacts with the Customer support department for getting their issue resolved.The second part of this Project shows the Internal RBAC and operational processing to validate the customer query authenticity , other Financial norms verifications and for smooth handling of Monetary issue like Claim escalation and Approvals, Risk Analysis, Data Analysis, Visualizations for getting more insights....

## Part:  How the Customer get their Queries, issues Resolved Smoothly in very Short Delay..

# 1. Customer Self-Service Portal

Customers can securely access their portal using their policy email or CRM account ID and password.

![Customer Portal](src/docs/Images/CustomerPortal_Login.png)


The portal provides access to insurance-related services, allowing customers to submit enquiries, check policy-related information, and track responses from the support team.





# 2. Customer Submitting their Query or issue

After logging in, customers can describe their insurance-related issues in natural language.

For example, a customer might report vehicle damage caused by driving through a waterlogged road and ask whether the damage is covered under their insurance policy.

![Customer Submitting their Query or issue](src/docs/Images/CustomerQueryArea_in_Portal01.png)

Instead of navigating complicated insurance procedures themselves, customers simply explain their problems and submit their requests.

An important privacy feature is already active at this stage: Sensitive information such as phone numbers, tax IDs, and card numbers is automatically detected and redacted before the customer's query enters the LLM processing context.



# 3. Customer Request Tracking

Once a request is submitted, the system generates a unique request ID and creates a corresponding support ticket.

Customers can visit the My Requests section to track their enquiries and monitor their status.

![Customer Request Tracking ](src/docs/Images/Customer_SendQuery01.png)

This provides transparency into the support process without requiring customers to repeatedly contact the company's support department.



⚙️ How the AI-Powered Support Workflow Works

This is the core working mechanism of NorthBridge IntelliDesk AI.

The system connects customer enquiries with the internal support team through an AI-assisted workflow.

# Step 1: Customer Submits a Query

A policyholder describes their problem through the Customer Self-Service Portal.

The submitted request is registered as a support ticket and becomes available in the employee's operations dashboard.

# Step 2: Frontline Support Agent Receives the Ticket

A frontline customer support employee logs into the Staff Operations Cockpit.

![Frontline Agent Logging](src/docs/Images/FrontlineAgent_LoginPg.png)


The Incoming Queue displays customer requests along with relevant information, such as:

Customer details and account context.

Associated policy information.

Customer enquiry.

Request submission date.

Current ticket status.

Available actions.

![Frontline Agent Dashboard](src/docs/Images/FrontlineAgent_Dash01.png)


Employees can identify new, pending, and answered requests from a centralized interface.



# Step 3: Automatic PII Redaction

Before the customer's query is provided to the LLM, the system applies Regex-Based Personally Identifiable Information (PII) Redaction.

Predefined regular expressions identify sensitive information such as:

Phone numbers.

Email addresses.

Tax identification details.

Card numbers.

Other supported sensitive identifiers.

![Automatic PII Redaction](src/docs/Images/Automatic_PII_Redaction.png)

Detected information is replaced with appropriate placeholders.

For example:

Original Query:

"My mobile number is +1-819-905-8651x850."

Sanitized Query:

"My mobile number is [REDACTED_PHONE]x850."

This helps minimize unnecessary exposure of customer information during AI processing.

The employee interface also provides visibility into the original enquiry and its sanitized version.



## Step 4: RAG-Based AI Processing

After sanitization, the customer's query is processed through the LangGraph-based multi-agent orchestration workflow.

The RAG pipeline retrieves relevant information from the company's insurance policy documentation using PostgreSQL and pgvector.

The retrieved policy information provides contextual grounding for the LLM.

Instead of relying entirely on the model's general knowledge, the system generates responses using relevant insurance policy information.

This helps the support team understand:

Whether the reported damage may fall under the policy coverage.

Relevant exclusions and conditions.

Claim registration procedures.

Required supporting documents.

Other applicable policy-related information.

The AI-generated response is prepared for employee review.

## Step 5: Internal Information Trimming

AI-generated responses may contain internal policy references, clause numbers, technical documentation details, or other information intended for internal company operations.

These details may not be relevant or appropriate for customer-facing communication.

NorthBridge IntelliDesk AI includes a response-trimming mechanism that removes unnecessary internal references before the final response is delivered to the customer.

The objective is to maintain a clear distinction between:

Internal employee information: Policy references, internal clauses, citations, and operational details.

Customer-facing information: Clear explanations, relevant coverage information, claim procedures, and actionable instructions.

Employees can review the refined response through the Customer Preview interface before dispatching it.



## Step 6: Human-in-the-Loop Approval

NorthBridge IntelliDesk AI does not treat every AI-generated response as an automatically deliverable answer.

The generated response passes through a Human-in-the-Loop approval gate.

The frontline support employee can:

Review the original customer enquiry.

Examine the sanitized query sent to the LLM.

Review the AI-generated response.

Check the customer-facing version.

Approve and dispatch the response or reject it.

This ensures that a human employee remains accountable for the final customer communication.



## Step 7: Real-Time Response Delivery

Once an employee approves the response, it is dispatched to the customer's portal.

Server-Sent Events (SSE) support real-time updates between the employee dashboard and customer-facing interface.

The customer can receive the approved response without needing to repeatedly refresh the application.

The corresponding ticket status is also updated in the operations dashboard.


# Step 8: Customer Receives the Approved Response

Once the frontline support agent reviews and approves the AI-generated response, they can dispatch it directly to the customer's portal with a single action.

The customer does not need to call the support department again or wait for a separate email conversation.

The My Requests section automatically reflects the updated ticket status, allowing customers to identify which enquiries have been answered.



# Step 9: Viewing the Response and Conversation History

Customers can open their answered requests and access the complete conversation through the Message History & Approved Answers section.

The interface displays:

The original customer enquiry.

The human-approved support response.

Timestamps associated with the conversation.

The complete communication history for that request.

This gives customers a convenient way to revisit the answers provided by the insurance support team.

Most importantly, customers receive responses that have passed through the employee approval process rather than relying on unreviewed AI-generated messages.

---

## Two-Sided System Architecture

```
┌─────────────────────────┐          ┌───────────────────────────┐
│     Customer Portal     │          │       Staff Cockpit       │
│  (Text / Voice Intake)  │          │ (Incoming Queue / Copilot)│
└────────────┬────────────┘          └─────────────▲─────────────┘
             │                                     │
    POST /api/portal/requests          SSE /api/staff/requests/stream
  (Text / Confirmed Voice)             (Real-Time Incoming Queue)
             │                                     │
             ▼                                     │
┌─────────────────────────┐                        │
│  PII Redaction Layer    │                        │
└────────────┬────────────┘                        │
             │                                     │
             ▼                                     │
┌─────────────────────────┐            ┌───────────┴───────────┐
│ SupportRequest Database ├───────────►│ LangGraph RAG Agent   │
└─────────────────────────┘            └───────────┬───────────┘
             ▲                                     │
             │                           Generates Cited Draft
             │                                     │
             │                         ┌───────────▼───────────┐
             │                         │   HITL Approval Gate  │
             │                         │   (Staff Review/Edit) │
             │                         └───────────┬───────────┘
             │                                     │
     SSE /api/portal/stream               On Staff Approval
   (Real-time Approved Reply)                      │
             │                                     │
             └─────────────────────────────────────┘
```

---

## Key Feature Capabilities

### 1. Customer Self-Service Portal (`/portal`)
- **Dual Input Channels**: Text area query input + Voice Microphone Intake via browser WebSpeech STT.
- **Confirm-Before-Submit Step**: Transcribed speech is automatically placed into an **editable confirmation box** so customers inspect and refine their query before submitting.
- **PII Governance**: All customer queries pass through `src/pii.py` redacting emails, phone numbers, credit cards, and tax IDs before LLM context ingestion or logging.
- **My Requests Ledger**: Tracks live status (`NEW`, `IN PROGRESS`, `AWAITING APPROVAL`, `ANSWERED`) and displays staff-approved answers with grounded policy citations.
- **Demo Customer Login**: One-click showcase access path as Demo Customer `CRM-101` (Rahul Verma).

### 2. 2-Realm Authentication & Role Isolation
- **Customer Realm**: Authenticates against stored bcrypt password hashes. Scopes data strictly so customers can ONLY access their own requests.
- **Staff Realm**: Enforces 3-tier RBAC (`Support Agent`, `Technical Support Specialist / Senior CSR`, `Customer Service Manager / CSM`).

### 3. Real-Time SSE Pipeline
- **Staff SSE Stream (`/api/staff/requests/stream`)**: Pushes incoming customer inquiries to the staff queue in real time without manual refreshes.
- **Customer SSE Stream (`/api/portal/requests/stream`)**: Pushes human-approved answers back to the customer portal in real time without page reloads.

### 4. Staff Queue & Mandatory HITL Approval Gate
- **Human-in-the-Loop Gate**: Every customer-facing response is drafted by the LangGraph AI copilot and MUST be reviewed, edited (if needed), and explicitly approved by a staff member before delivery to the customer.

---

## Quickstart Guide

### 1. Run Database Seeding & Ingestion
```bash
python src/seed.py
python src/ingest_pgvector.py
```

### 2. Start FastAPI Backend Server
```bash
uvicorn src.main:app --reload --port 8000
```

### 3. Start React Frontend SPA
```bash
cd frontend
npm install
npm run dev
```

---

## PyTest Automated Test Suite
```bash
python -m pytest tests/
```
- **Status**: 13 / 13 PASSED (0 errors).

### 2. Run Database Seeding, Policy Document Ingestion & Dev Server
```bash
make seed
make ingest
make dev
```

### 3. Launch React Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## Real Backend Endpoints

- `POST /api/query`: Submits query to LangGraph multi-agent graph engine.
- `GET /api/chat/stream`: SSE streaming endpoint for token & status streaming.
- `GET /api/crm`: Fetches real customer records from database.
- `GET /api/tickets`: Returns active tickets.
- `GET /api/approvals` & `POST /api/approve-action`: Fetches & executes 2-level RBAC human approval decisions.
- `GET /api/kb/stats` & `GET /api/kb/clauses`: Returns real vector count (107 chunks) and policy text.
- `GET /api/audit-logs`: Returns append-only governance trace history.
- `GET /api/eval/metrics`: Returns stored RAGAS evaluation scores.

---

## PyTest Integration Tests
```bash
python -m pytest tests/test_real_backend.py
```
- **Status**: 4 / 4 PASSED (0 errors).
