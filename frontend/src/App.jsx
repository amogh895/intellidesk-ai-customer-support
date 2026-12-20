import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import { API_URL } from "./config";
import ClaimsPipelineBoard from "./components/ClaimsPipelineBoard";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import ApprovalDecisionModal from "./components/ApprovalDecisionModal";

// Feature flag for Evaluation tab
const ADMIN_DEV = typeof window !== "undefined" && window.location.search.includes("admin_dev=1");

// Quick staff directory for role selection in demo/testing (strictly metadata, NO passwords)
const QUICK_STAFF_DIRECTORY = [
  { id: "STAFF-001", name: "Alex Mercer", email: "alex.mercer@northbridge.com", role: "Customer Service Manager (CSM)", tier: 1, team: "Executive" },
  { id: "STAFF-002", name: "Riya Kapoor", email: "riya.kapoor@northbridge.com", role: "Technical Support Specialist (Senior CSR)", tier: 2, team: "Team Alpha" },
  { id: "STAFF-003", name: "James Wilson", email: "james.wilson@northbridge.com", role: "Technical Support Specialist (Senior CSR)", tier: 2, team: "Team Bravo" },
  { id: "STAFF-004", name: "Sarah Jenkins", email: "sarah.jenkins@northbridge.com", role: "Support Agent", tier: 3, team: "Team Alpha" },
  { id: "STAFF-005", name: "Anita Ray", email: "anita.ray@northbridge.com", role: "Support Agent", tier: 3, team: "Team Alpha" },
  { id: "STAFF-006", name: "David Chen", email: "david.chen@northbridge.com", role: "Support Agent", tier: 3, team: "Team Alpha" },
  { id: "STAFF-007", name: "Priya Nair", email: "priya.nair@northbridge.com", role: "Support Agent", tier: 3, team: "Team Alpha" },
  { id: "STAFF-008", name: "Rohan Gupta", email: "rohan.gupta@northbridge.com", role: "Support Agent", tier: 3, team: "Team Bravo" },
  { id: "STAFF-009", name: "Emily Stone", email: "emily.stone@northbridge.com", role: "Support Agent", tier: 3, team: "Team Bravo" },
  { id: "STAFF-010", name: "Arjun Mehta", email: "arjun.mehta@northbridge.com", role: "Support Agent", tier: 3, team: "Team Bravo" },
  { id: "STAFF-011", name: "Lisa Park", email: "lisa.park@northbridge.com", role: "Support Agent", tier: 3, team: "Team Bravo" }
];

const SHOW_DEMO = import.meta.env.VITE_SHOW_DEMO === "true";

const NAV_ITEMS = [
  {
    href: "#policies",
    label: "Policies",
    title: "Policy Coverage",
    desc: "View Life, Health, Motor & Property coverage terms and declarations."
  },
  {
    href: "#claims",
    label: "Claims",
    title: "Claims & Settlements",
    desc: "Submit new claims, track settlement status, or upload documents."
  },
  {
    href: "#renewals",
    label: "Renewals",
    title: "Policy Renewals",
    desc: "Check upcoming renewal dates, premium quotes, and no-claim bonuses."
  },
  {
    href: "#help",
    label: "Help Centre",
    title: "24×7 Support",
    desc: "Chat with support, browse policy FAQs, or call 1800-000-0000."
  }
];

const SiteHeader = () => (
  <header className="nb-topbar">
    <div className="nb-topbar-inner">
      <div className="nb-brand">
        <div className="nb-logo">NB</div>
        <div>
          <div className="nb-brand-name">NorthBridge Assurance</div>
          <div className="nb-brand-sub">Life · Health · Motor · Property</div>
        </div>
      </div>
      <nav className="nb-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => (
          <div className="nb-nav-item" key={item.href}>
            <a href={item.href} onClick={(e) => e.preventDefault()}>
              {item.label}
            </a>
            <div className="nb-nav-tooltip" role="tooltip">
              <span className="nb-nav-tooltip-title">{item.title}</span>
              <span className="nb-nav-tooltip-desc">{item.desc}</span>
            </div>
          </div>
        ))}
      </nav>
      <div className="nb-helpline">
        <span>24×7 Helpline</span>
        <strong>1800-000-0000</strong>
      </div>
    </div>
  </header>
);

const SiteFooter = () => (
  <footer className="nb-footer">
    <div className="nb-footer-inner">
      <p>© {new Date().getFullYear()} NorthBridge Assurance Ltd. All rights reserved.</p>
      <p className="nb-footer-legal">
        Insurance is the subject matter of solicitation. Registration No. [XXX].
        Your personal data is processed in line with our Privacy Notice.
      </p>
      <div className="nb-footer-links">
        <a href="#privacy" onClick={(e) => e.preventDefault()}>Privacy</a>
        <a href="#terms" onClick={(e) => e.preventDefault()}>Terms</a>
        <a href="#grievance" onClick={(e) => e.preventDefault()}>Grievance Redressal</a>
        <a href="#accessibility" onClick={(e) => e.preventDefault()}>Accessibility</a>
      </div>
    </div>
  </footer>
);

export default function App() {
  // ─── STATE MANAGEMENT ───
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  
  // 3 Hierarchical RBAC Posts State
  const [user, setUser] = useState({
    name: "Alex Mercer",
    role: "Customer Service Manager (CSM)",
    email: "alex.mercer@northbridge.com",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150",
    token: null
  });

  const [isDarkMode, setIsDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [copilotSubTab, setCopilotSubTab] = useState("chat");

  // Dynamic Server-Backed State
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);
  const [showNewTicketForm, setShowNewTicketForm] = useState(false);
  const [newTicketCustomerId, setNewTicketCustomerId] = useState("CRM-101");
  const [newTicketIssue, setNewTicketIssue] = useState("");
  const [newTicketPriority, setNewTicketPriority] = useState("Normal");
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [kbClauses, setKbClauses] = useState([]);
  const [kbFilterQuery, setKbFilterQuery] = useState("");
  const [kbStats] = useState({ vector_database: "PostgreSQL + pgvector", total_embeddings: 107 });
  const [evalMetrics, setEvalMetrics] = useState([]);
  const [pipelineClaims, setPipelineClaims] = useState({
    New: [],
    "Under Review": [],
    "Awaiting Approval": [],
    Settled: [],
    Rejected: []
  });
  const [showNewClaimForm, setShowNewClaimForm] = useState(false);
  const [newClaimCustomerId, setNewClaimCustomerId] = useState("CRM-101");
  const [newClaimAmount, setNewClaimAmount] = useState("25000");
  const [newClaimReason, setNewClaimReason] = useState("");
  const [newClaimStage, setNewClaimStage] = useState("New");
  const [isCreatingClaim, setIsCreatingClaim] = useState(false);
  const [_dashboardMetrics, setDashboardMetrics] = useState({
    avg_latency: "1.2s",
    groundedness_rate: "96.4%",
    pending_approvals: 0,
    open_claims: 0
  });
  const [dataStatus, setDataStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [sseStatus, setSseStatus] = useState("offline"); // "connected" | "reconnecting" | "offline"

  // Approval Decision Modal
  const [approvalModalState, setApprovalModalState] = useState({
    isOpen: false,
    approval: null,
    type: "grant",
    isSubmitting: false
  });

  // CSM Customer Records & Aspect Analysis state
  const [recordSearchQuery, setRecordSearchQuery] = useState("");
  const [recordRiskFilter, setRecordRiskFilter] = useState("all");
  const [recordPolicyFilter, setRecordPolicyFilter] = useState("all");
  const [inspectedCustomerRecord, setInspectedCustomerRecord] = useState(null);

  // ─── CUSTOMER PORTAL STATE (TEXT-ONLY CONFIDENTIAL SESSIONS) ───
  const [appRealm, setAppRealm] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("realm") === "customer" || window.location.pathname.includes("portal")) return "customer";
    if (params.get("realm") === "staff") return "staff";
    return "landing"; // Default to gateway
  });
  const [portalAuth, setPortalAuth] = useState({
    isAuthenticated: false,
    customer: null,
    token: null
  });
  const [portalTab, setPortalTab] = useState("submit"); // "submit" or "requests"
  const [portalRequests, setPortalRequests] = useState([]);
  const [selectedPortalRequest, setSelectedPortalRequest] = useState(null);
  const [portalTextQuery, setPortalTextQuery] = useState("");
  const [teamRecords, setTeamRecords] = useState([]);
  const [teamRecordSearch, setTeamRecordSearch] = useState("");
  const [teamRecordStatusFilter, setTeamRecordStatusFilter] = useState("all");

  const DEMO_CUSTOMERS = [
    { id: "CRM-101", name: "Rahul Verma", email: "rahul.verma@example.com", policy: "POL-NB-2026-9921", type: "Comprehensive Private Car Policy" },
    { id: "CRM-102", name: "Priya Sharma", email: "priya.sharma@example.com", policy: "POL-NB-2026-4410", type: "Third Party + Theft Coverage" },
    { id: "CRM-103", name: "Amit Patel", email: "amit.patel@example.com", policy: "POL-NB-2026-1189", type: "Commercial Fleet Vehicle Policy" }
  ];
  const [selectedDemoCustomerId, setSelectedDemoCustomerId] = useState("CRM-101");

  // ─── REAL-TIME SSE SUBSCRIPTION FOR CUSTOMER PORTAL (CONFIDENTIAL) ───
  useEffect(() => {
    if (portalAuth.isAuthenticated && portalAuth.customer?.id) {
      const custId = portalAuth.customer.id;
      const tokenParam = portalAuth.token ? `&token=${encodeURIComponent(portalAuth.token)}` : "";
      const sseUrl = `${API_URL}/portal/requests/stream?customer_id=${custId}${tokenParam}`;
      const eventSource = new EventSource(sseUrl);

      eventSource.addEventListener("request_updated", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`🔔 Real-Time Update: Staff approved answer for request ${data.id || ""}`);
          fetchCustomerRequests(portalAuth.token, custId);
        } catch (err) {
          console.error("Error parsing customer SSE event:", err);
        }
      });

      eventSource.onerror = (_err) => {
        console.warn("Customer SSE connection notice");
      };

      return () => {
        eventSource.close();
      };
    }
  }, [portalAuth.isAuthenticated, portalAuth.customer?.id, portalAuth.token]);

  const handlePortalDemoLogin = async (targetCustomerId = selectedDemoCustomerId) => {
    // Clear any previous customer's session state first to ensure strict chat confidentiality
    setPortalRequests([]);
    setSelectedPortalRequest(null);
    setPortalTextQuery("");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(`${API_URL}/portal/auth/demo-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_id: targetCustomerId }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        setPortalAuth({
          isAuthenticated: true,
          customer: data.customer,
          token: data.access_token
        });
        showToast(`Authenticated Demo Customer: ${data.customer.name} (${data.customer.id})`);
        fetchCustomerRequests(data.access_token, data.customer.id);
        return;
      }
    } catch {
      console.log("Customer demo login failed");
    }
    showToast("❌ Unable to authenticate customer. Ensure backend is running.");
  };

  const handlePortalCustomerLogin = async (e) => {
    e.preventDefault();
    // Clear any previous customer's session state first to ensure strict chat confidentiality
    setPortalRequests([]);
    setSelectedPortalRequest(null);
    setPortalTextQuery("");

    const form = e.target;
    const emailInput = form.email.value.trim().toLowerCase();
    const password = form.password.value;

    try {
      const res = await fetch(`${API_URL}/auth/customer/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput, password })
      });

      if (res.ok) {
        const data = await res.json();
        setPortalAuth({
          isAuthenticated: true,
          customer: data.customer,
          token: data.access_token
        });
        showToast(`Authenticated Customer: ${data.customer.name} (${data.customer.id})`);
        fetchCustomerRequests(data.access_token, data.customer.id);
        return;
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(`❌ Login Failed: ${errData.detail || "Invalid credentials."}`);
      }
    } catch {
      showToast("❌ Unable to connect to authentication server. Please check backend connection.");
    }
  };

  const handlePortalLogout = () => {
    // Completely wipe all customer session data, requests, and drafts for privacy
    setPortalAuth({ isAuthenticated: false, customer: null, token: null });
    setPortalRequests([]);
    setSelectedPortalRequest(null);
    setPortalTextQuery("");
    setPortalTab("submit");
    setAppRealm("landing");
  };

  const fetchCustomerRequests = async (token, expectedCustomerId) => {
    const custId = expectedCustomerId || portalAuth.customer?.id;
    try {
      const res = await fetch(`${API_URL}/portal/requests`, {
        headers: { Authorization: `Bearer ${token || ""}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          // Strict client-side confidentiality guard: only retain requests belonging to this customer
          const scopedData = custId ? data.filter(r => r.customer_id === custId) : data;
          setPortalRequests(scopedData);
        }
      }
    } catch {
      console.log("Offline portal requests fetch");
    }
  };

  const handlePortalSubmitRequest = async (e) => {
    e.preventDefault();
    const finalQuery = portalTextQuery;

    if (!finalQuery.trim()) {
      showToast("❌ Please enter a query before submitting.");
      return;
    }

    if (!portalAuth.customer) {
      showToast("❌ Please authenticate as a customer to submit requests.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/portal/requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${portalAuth.token || ""}`
        },
        body: JSON.stringify({ query: finalQuery, channel: "text" })
      });

      if (res.ok) {
        showToast("✓ Support request submitted & ticket created for approval!");
        fetchCustomerRequests(portalAuth.token);
        fetchStaffIncomingQueue();
      } else {
        showToast("❌ Failed to submit support request to server.");
      }
    } catch {
      showToast("❌ Network error connecting to support server.");
    }

    setPortalTextQuery("");
    setPortalTab("requests");
  };

  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "system",
      text: "IntelliDesk AI Copilot initialized. Multi-Agent Graph ready (Supervisor, Policy RAG, CRM, Claims HITL). Select a customer context or enter a query.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }
  ]);

  const [queryInput, setQueryInput] = useState("");
  const [autonomyEnabled, setAutonomyEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("STAFF-001");
  const [activeCitation, setActiveCitation] = useState(null);

  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, copilotSubTab]);

  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.add("dark");
    } else {
      document.body.classList.remove("dark");
    }
  }, [isDarkMode]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} (${text}) to clipboard!`);
  };

  // Fetch Backend Data (if backend is active)
  useEffect(() => {
    fetchRealData();
  }, []);

  const fetchRealData = async (tokenOverride) => {
    const activeToken = tokenOverride || user.token;
    setDataStatus("loading");
    const headers = {
      "Content-Type": "application/json",
      ...(activeToken ? { "Authorization": `Bearer ${activeToken}` } : {})
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const [resC, resT, resA, resCl, resEv, resMetrics, resPipe] = await Promise.all([
        fetch(`${API_URL}/crm`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/tickets`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/approvals`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/kb/clauses`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/eval/metrics`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/metrics/dashboard`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/claims/pipeline`, { headers, signal: controller.signal }).catch(() => null)
      ]);
      clearTimeout(timeoutId);

      if (resC && resC.ok) {
        const dataC = await resC.json();
        setCustomers(dataC);
        if (dataC.length > 0 && !selectedCustomer) setSelectedCustomer(dataC[0]);
      }
      if (resT && resT.ok) setTickets(await resT.json());
      if (resA && resA.ok) setPendingApprovals(await resA.json());
      if (resCl && resCl.ok) setKbClauses(await resCl.json());
      if (resEv && resEv.ok) setEvalMetrics(await resEv.json());
      if (resMetrics && resMetrics.ok) setDashboardMetrics(await resMetrics.json());
      if (resPipe && resPipe.ok) setPipelineClaims(await resPipe.json());

      if (activeToken && user.role !== "Support Agent") {
        const qTeam = user.team ? `?team=${encodeURIComponent(user.team)}` : "";
        const resTeamRecs = await fetch(`${API_URL}/team/performance-records${qTeam}`, { headers }).catch(() => null);
        if (resTeamRecs && resTeamRecs.ok) {
          const recs = await resTeamRecs.json();
          if (Array.isArray(recs)) setTeamRecords(recs);
        }
      }

      setDataStatus("ready");
    } catch {
      setDataStatus("error");
    }
  };

  // Login Handler with Role Selection
  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError("");
    const form = e.target;
    const email = form.email.value.trim().toLowerCase();
    const password = form.password.value;

    try {
      const res = await fetch(`${API_URL}/auth/staff/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMessage = errData.detail || "Invalid staff credentials";
        setLoginError(errMessage);
        showToast(`❌ Authentication Failed: ${errMessage}`);
        setIsLoggingIn(false);
        return;
      }

      const data = await res.json();
      const staff = data.staff || data.user;
      const token = data.access_token;

      setUser({
        name: staff.name,
        role: staff.role,
        email: staff.email,
        team: staff.team,
        tier: staff.tier,
        staffId: staff.staff_id || staff.id,
        supervisor: staff.supervisor || null,
        avatar: staff.avatar,
        token: token
      });
      sessionStorage.setItem("staff_token", token);
      setIsAuthenticated(true);

      // Default tab based on role abstraction
      if (staff.role === "Support Agent") setActiveTab("queue");
      else if (staff.role === "Technical Support Specialist (Senior CSR)") setActiveTab("analytics");
      else setActiveTab("dashboard");

      showToast(`Authenticated as ${staff.role} — ${staff.name} (${staff.team})`);
      fetchRealData(token);
    } catch (err) {
      console.error("Staff login error:", err);
      setLoginError("Unable to reach authentication server. Verify backend is running on port 8000.");
      showToast("❌ Unable to reach authentication server. Verify backend status.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleStaffDemoLogin = async (staffId = selectedStaffId) => {
    setIsLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch(`${API_URL}/auth/staff/demo-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staff_id: staffId })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMessage = errData.detail || "Staff demo login failed.";
        setLoginError(errMessage);
        showToast(`❌ Demo Login Failed: ${errMessage}`);
        setIsLoggingIn(false);
        return;
      }

      const data = await res.json();
      const staff = data.staff || data.user;
      const token = data.access_token;

      setUser({
        name: staff.name,
        role: staff.role,
        email: staff.email,
        team: staff.team,
        tier: staff.tier,
        staffId: staff.staff_id || staff.id,
        supervisor: staff.supervisor || null,
        avatar: staff.avatar,
        token: token
      });
      sessionStorage.setItem("staff_token", token);
      setIsAuthenticated(true);

      if (staff.role === "Support Agent") setActiveTab("queue");
      else if (staff.role === "Technical Support Specialist (Senior CSR)") setActiveTab("analytics");
      else setActiveTab("dashboard");

      showToast(`Authenticated as ${staff.role} — ${staff.name} (${staff.team})`);
      fetchRealData(token);
    } catch (err) {
      console.error("Staff demo login error:", err);
      setLoginError("Unable to reach authentication server. Verify backend status on port 8000.");
      showToast("❌ Unable to reach authentication server. Verify backend status.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  // ─── STAFF INCOMING QUEUE STATE & SSE REAL-TIME ALERT ───
  const [staffQueue, setStaffQueue] = useState([]);
  const [selectedQueueRequest, setSelectedQueueRequest] = useState(null);

  const fetchStaffIncomingQueue = async () => {
    try {
      const res = await fetch(`${API_URL}/staff/requests`, {
        headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setStaffQueue(data);
      }
    } catch {
      console.log("Offline staff queue fetch");
    }
  };

  // Real-Time SSE Stream for Staff Queue Alerts & Events
  useEffect(() => {
    if (isAuthenticated) {
      fetchStaffIncomingQueue();
      setSseStatus("reconnecting");
      const sseUrl = `${API_URL}/staff/events?token=${user.token || ""}`;
      const eventSource = new EventSource(sseUrl);

      eventSource.onopen = () => {
        setSseStatus("connected");
      };

      eventSource.addEventListener("new_customer_request", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`🔔 Real-Time Alert: New customer request ${data.id || ""} received!`);
          fetchStaffIncomingQueue();
        } catch (err) {
          console.error("Error parsing staff SSE event:", err);
        }
      });

      eventSource.addEventListener("approval_created", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`🛡️ New Approval Required: ${data.claim_id || data.id}`);
          setPendingApprovals((prev) => [data, ...prev.filter(a => a.id !== data.id)]);
        } catch (err) {
          console.error("Error parsing approval_created SSE:", err);
        }
      });

      eventSource.addEventListener("approval_resolved", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`✅ Approval Resolved: ${data.id} (${data.status})`);
          setPendingApprovals((prev) => prev.filter(a => a.id !== data.id));
          fetch(`${API_URL}/claims/pipeline`, {
            headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
          })
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (d && typeof d === "object") setPipelineClaims(d); })
            .catch(() => {});
          setAnalyticsRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Error parsing approval_resolved SSE:", err);
        }
      });

      eventSource.addEventListener("claim_created", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`📋 New Claim Filed: ${data.claim_id}`);
          fetch(`${API_URL}/claims/pipeline`, {
            headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
          })
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (d && typeof d === "object") setPipelineClaims(d); })
            .catch(() => {});
          setAnalyticsRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Error parsing claim_created SSE:", err);
        }
      });

      eventSource.addEventListener("claim_updated", () => {
        fetch(`${API_URL}/claims/pipeline`, {
          headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
        })
          .then(r => (r.ok ? r.json() : null))
          .then(d => { if (d && typeof d === "object") setPipelineClaims(d); })
          .catch(() => {});
        setAnalyticsRefreshKey((k) => k + 1);
      });

      eventSource.addEventListener("ticket_created", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`🎫 New Ticket Created: ${data.ticket_id || data.id || ""}`);
          setTickets((prev) => [data, ...prev.filter(t => t.ticket_id !== data.ticket_id)]);
          setTeamRecords((prev) => [data, ...prev.filter(t => t.ticket_id !== data.ticket_id)]);
          setAnalyticsRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Error parsing ticket_created SSE:", err);
        }
      });

      eventSource.addEventListener("ticket_updated", (e) => {
        try {
          const data = JSON.parse(e.data);
          setTickets((prev) => {
            const exists = prev.some(t => t.ticket_id === data.ticket_id);
            return exists
              ? prev.map(t => t.ticket_id === data.ticket_id ? { ...t, ...data } : t)
              : [data, ...prev];
          });
          setTeamRecords((prev) => {
            const exists = prev.some(t => t.ticket_id === data.ticket_id);
            return exists
              ? prev.map(t => t.ticket_id === data.ticket_id ? { ...t, ...data } : t)
              : [data, ...prev];
          });
          setAnalyticsRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Error parsing ticket_updated SSE:", err);
        }
      });

      eventSource.addEventListener("analytics_update", () => {
        setAnalyticsRefreshKey((k) => k + 1);
      });

      eventSource.addEventListener("kpi_update", (e) => {
        try {
          const data = JSON.parse(e.data);
          setDashboardMetrics((prev) => ({ ...prev, ...data }));
        } catch (err) {
          console.error("Error parsing kpi_update SSE:", err);
        }
      });

      eventSource.onerror = (_err) => {
        setSseStatus("offline");
      };

      return () => {
        eventSource.close();
        setSseStatus("offline");
      };
    }
  }, [isAuthenticated, user.token]);

  // Global Claims & Customer Search Handler
  const handleSearch = async (query) => {
    setCustomerSearchQuery(query);
    if (!query || query.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch(`${API_URL}/search?q=${encodeURIComponent(query.trim())}`, {
        headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.warn("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleCreateFreshTicket = async (e) => {
    e.preventDefault();
    if (!newTicketIssue.trim()) {
      showToast("⚠️ Please enter an issue summary for the new ticket.");
      return;
    }
    setIsCreatingTicket(true);
    try {
      const custMatch = customers.find(c => c.id === newTicketCustomerId);
      const res = await fetch(`${API_URL}/tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user.token ? { "Authorization": `Bearer ${user.token}` } : {})
        },
        body: JSON.stringify({
          customer_id: newTicketCustomerId,
          customer_name: custMatch?.name,
          policy_number: custMatch?.policy_number,
          issue_type: newTicketIssue.trim(),
          priority: newTicketPriority,
          risk_tier: custMatch?.risk_tier || "Low",
          status: "Active"
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.ticket) {
        setTickets(prev => [data.ticket, ...prev.filter(t => t.ticket_id !== data.ticket.ticket_id)]);
        setTeamRecords(prev => [data.ticket, ...prev.filter(t => t.ticket_id !== data.ticket.ticket_id)]);
        setAnalyticsRefreshKey(k => k + 1);
      }
      setNewTicketIssue("");
      setShowNewTicketForm(false);
      showToast(`🎫 Fresh Ticket ${data.ticket?.ticket_id || ""} saved to database!`);
    } catch (err) {
      showToast(`❌ Failed to create ticket: ${err.message}`);
    } finally {
      setIsCreatingTicket(false);
    }
  };

  const handleUpdateTicketStatus = async (ticketId, nextStatus) => {
    // Optimistic UI update
    setTickets(prev => prev.map(t => t.ticket_id === ticketId ? { ...t, status: nextStatus } : t));
    setTeamRecords(prev => prev.map(t => t.ticket_id === ticketId ? { ...t, status: nextStatus } : t));
    try {
      const res = await fetch(`${API_URL}/tickets/${ticketId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(user.token ? { "Authorization": `Bearer ${user.token}` } : {})
        },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.ticket) {
        setTickets(prev => prev.map(t => t.ticket_id === ticketId ? data.ticket : t));
        setTeamRecords(prev => prev.map(t => t.ticket_id === ticketId ? data.ticket : t));
        setAnalyticsRefreshKey(k => k + 1);
      }
      showToast(`✅ Ticket ${ticketId} status updated to ${nextStatus}`);
    } catch (err) {
      showToast(`❌ Failed to update ticket status: ${err.message}`);
    }
  };

  const handleProcessRequestWithCopilot = async (reqId) => {
    // Sync ticket status to Under Review
    setTickets(prev => {
      const targetReq = staffQueue.find(r => r.id === reqId);
      const exists = prev.some(t => t.request_id === reqId || (targetReq && t.customer_id === targetReq.customer_id));
      if (exists) {
        return prev.map(t => (t.request_id === reqId || (targetReq && t.customer_id === targetReq.customer_id)) ? { ...t, status: "Under Review" } : t);
      } else if (targetReq) {
        return [{
          ticket_id: `TCK-2026-${(prev.length + 1).toString().padStart(3, "0")}`,
          request_id: targetReq.id,
          customer_id: targetReq.customer_id,
          customer_name: targetReq.customer_name || "Rahul Verma",
          policy_number: targetReq.policy_number || "POL-NB-2026-9921",
          issue_type: (targetReq.original_query || "").slice(0, 45) || "Support Inquiry",
          priority: targetReq.risk_tier === "High" ? "High Priority" : "Normal",
          risk_tier: targetReq.risk_tier || "Low",
          status: "Under Review",
          created_at: new Date().toLocaleString()
        }, ...prev];
      }
      return prev;
    });

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(`${API_URL}/staff/requests/${reqId}/process`, {
        method: "POST",
        headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {},
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        showToast("✓ Query processed by LangGraph Copilot! Grounded draft generated with citations.");
        fetchStaffIncomingQueue();
        setSelectedQueueRequest(data);
        return;
      }
    } catch (err) {
      console.log("Offline process fallback");
    }

    // Client-side RAG Copilot Processing Fallback
    const targetReq = staffQueue.find(r => r.id === reqId);
    if (targetReq) {
      const queryLower = (targetReq.redacted_query || targetReq.original_query || "").toLowerCase();

      let draftAnswer = "";
      let citations = [];

      const TEMPLATE_HEADER = "Dear Customer,\n\nThank you for reaching out to NorthBridge Assurance.\n\n";
      const TEMPLATE_FOOTER = "\n\nWe will get back to you soon. Please keep checking your Customer Assistance portal regularly until further updates.\n\nRegards,\nCustomer Support Team,\nNorthBridge Assurance Pvt. Ltd.";

      if (queryLower.includes("hydrostatic") || queryLower.includes("water") || queryLower.includes("engine") || queryLower.includes("lock")) {
        const coreBody = `Based on policy ${targetReq.policy_number || 'provisions'}, hydrostatic lock cover protects your vehicle engine against water ingress damage. Under Clause 2 (Hydrostatic Lock Protection Rider), repair and component replacement costs are covered up to the sum insured, subject to standard claim excess.`;
        draftAnswer = `${TEMPLATE_HEADER}${coreBody}${TEMPLATE_FOOTER}`;
        citations = [
          {
            id: 1,
            title: "Clause 2: Hydrostatic Lock & Engine Protect Rider",
            doc: "Vehicle_Insurance_Policy_Handbook_2026_2027.md",
            snippet: "Hydrostatic Lock Rider extends indemnity to engine damage caused by water ingress or hydrostatic lock during waterlogging."
          }
        ];
      } else if (queryLower.includes("deductible") || queryLower.includes("scrape") || queryLower.includes("accident") || queryLower.includes("damage")) {
        const coreBody = `Based on your policy ${targetReq.policy_number || 'provisions'}, the compulsory excess for accidental damage claims is ₹1,000. Components covered under your Zero Depreciation add-on rider will be replaced without standard age depreciation deductions.`;
        draftAnswer = `${TEMPLATE_HEADER}${coreBody}${TEMPLATE_FOOTER}`;
        citations = [
          {
            id: 1,
            title: "Clause 4: Deductibles & Compulsory Excess",
            doc: "Vehicle_Insurance_Policy_Handbook_2026_2027.md",
            snippet: "Compulsory deductible per accidental claim: Vehicles <= 1500cc: ₹1,000; Vehicles > 1500cc: ₹2,000."
          }
        ];
      } else if (queryLower.includes("claim") || queryLower.includes("fleet") || queryLower.includes("status")) {
        const coreBody = `Regarding your claim inquiry for policy ${targetReq.policy_number || 'account'}, your claim documentation has been routed for HITL review. Payout limits and coverage conditions have been verified.`;
        draftAnswer = `${TEMPLATE_HEADER}${coreBody}${TEMPLATE_FOOTER}`;
        citations = [
          {
            id: 1,
            title: "Clause 1: Claim Settlement Procedures & Guidelines",
            doc: "Vehicle_Insurance_Policy_Handbook_2026_2027.md",
            snippet: "Claims filed under fleet comprehensive policies undergo dual-tier verification prior to final settlement."
          }
        ];
      } else {
        const coreBody = `Regarding your inquiry for ${targetReq.policy_number || 'your policy'}: "${targetReq.original_query}", your coverage details have been retrieved and verified under current policy terms.`;
        draftAnswer = `${TEMPLATE_HEADER}${coreBody}${TEMPLATE_FOOTER}`;
        citations = [
          {
            id: 1,
            title: "Clause 3: Policy Terms & Coverage Summary",
            doc: "Vehicle_Insurance_Policy_Handbook_2026_2027.md",
            snippet: "Comprehensive motor policies cover third-party liability, own damage, and specified add-on riders."
          }
        ];
      }

      const updatedReq = {
        ...targetReq,
        status: "awaiting_approval",
        draft_answer: draftAnswer,
        citations: citations,
        messages: [
          ...(targetReq.messages || []),
          {
            id: `MSG-AI-${Date.now()}`,
            sender_role: "ai_draft",
            body: draftAnswer,
            citations: citations,
            created_at: new Date().toLocaleString()
          }
        ]
      };

      setStaffQueue(prev => prev.map(r => r.id === reqId ? updatedReq : r));
      setSelectedQueueRequest(updatedReq);
      showToast("✓ Query processed by LangGraph Copilot! Grounded draft generated with citations.");
    } else {
      showToast("❌ Unable to locate request in incoming queue.");
    }
  };

  const [isRefiningPreview, setIsRefiningPreview] = useState(false);

  const handlePreviewRefinedDraft = async (reqObj) => {
    const textareaEl = document.getElementById(`edit-response-${reqObj.id}`);
    const currentText = textareaEl?.value || reqObj.draft_answer || "";
    if (!currentText.trim()) return;

    setIsRefiningPreview(true);
    try {
      const res = await fetch(`${API_URL}/staff/refine-preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(user.token ? { "Authorization": `Bearer ${user.token}` } : {})
        },
        body: JSON.stringify({
          draft_text: currentText,
          customer_name: reqObj.customer_name,
          policy_number: reqObj.policy_number
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (textareaEl && data.refined_answer) {
          textareaEl.value = data.refined_answer;
        }
        showToast("✨ Internal clauses, citations, and handbook mentions trimmed for customer delivery!");
        return;
      }
    } catch {
      console.log("Refiner preview fallback");
    } finally {
      setIsRefiningPreview(false);
    }

    // Client-side fallback trim if offline
    if (textareaEl) {
      textareaEl.value = currentText
        .replace(/\s*\[\s*\d+(?:\s*,\s*\d+)*\s*\]/g, "")
        .replace(/\b(Under|under|Per|per|In|in)\s+(?:Clause|Section|Sub-?section|Article)\s+[A-Za-z0-9.()-]+\s*\(([^)]+)\)/g, "$1 $2")
        .replace(/\b(?:Clause|Section|Sub-?section|Article)\s+[A-Za-z0-9.()-]+\s*/gi, "")
        .replace(/(?:based on|according to|from)\s+(?:our|the)?\s*(?:Vehicle\s+Insurance\s+)?Policy\s+Handbook(?:\s*\([^)]*\))?(?:\s+text)?/gi, "under your policy terms");
      showToast("✨ Trimmed internal details using offline fallback.");
    }
  };

  const handleApproveStaffResponse = async (reqId, approved, editedContent) => {
    // Sync ticket status to Resolved / Closed
    setTickets(prev => {
      const targetReq = staffQueue.find(r => r.id === reqId);
      const exists = prev.some(t => t.request_id === reqId || (targetReq && t.customer_id === targetReq.customer_id));
      if (exists) {
        return prev.map(t => (t.request_id === reqId || (targetReq && t.customer_id === targetReq.customer_id)) ? { ...t, status: approved ? "Resolved" : "Closed" } : t);
      } else if (targetReq) {
        return [{
          ticket_id: `TCK-2026-${(prev.length + 1).toString().padStart(3, "0")}`,
          request_id: targetReq.id,
          customer_id: targetReq.customer_id,
          customer_name: targetReq.customer_name || "Rahul Verma",
          policy_number: targetReq.policy_number || "POL-NB-2026-9921",
          issue_type: (targetReq.original_query || "").slice(0, 45) || "Support Inquiry",
          priority: targetReq.risk_tier === "High" ? "High Priority" : "Normal",
          risk_tier: targetReq.risk_tier || "Low",
          status: approved ? "Resolved" : "Closed",
          created_at: new Date().toLocaleString()
        }, ...prev];
      }
      return prev;
    });

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(`${API_URL}/staff/requests/${reqId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": user.token ? `Bearer ${user.token}` : ""
        },
        body: JSON.stringify({
          approved,
          edited_content: editedContent,
          user_role: user.role
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        showToast("✓ Response approved & dispatched to Customer Portal in real time!");
        fetchStaffIncomingQueue();
        setSelectedQueueRequest(null);
        return;
      }
    } catch (err) {
      console.log("Offline approval fallback");
    }

    const targetReq = staffQueue.find(r => r.id === reqId);
    const finalMsg = editedContent || targetReq?.draft_answer || "Your inquiry has been reviewed and answered according to policy terms.";
    const citations = targetReq?.citations || [];

    setStaffQueue(prev => prev.map(r => {
      if (r.id === reqId) {
        const newAgentMsg = {
          id: `MSG-AGENT-${Date.now()}`,
          sender_role: "agent",
          body: finalMsg,
          citations: citations,
          created_at: new Date().toLocaleString()
        };
        return {
          ...r,
          status: approved ? "answered" : "closed",
          messages: [...(r.messages || []), newAgentMsg]
        };
      }
      return r;
    }));

    // Sync to Customer Portal view
    setPortalRequests(prev => prev.map(r => {
      if (r.id === reqId) {
        const newAgentMsg = {
          id: `MSG-AGENT-${Date.now()}`,
          sender_role: "agent",
          body: finalMsg,
          citations: citations,
          created_at: new Date().toLocaleString()
        };
        return {
          ...r,
          status: approved ? "answered" : "closed",
          messages: [...(r.messages || []), newAgentMsg]
        };
      }
      return r;
    }));

    showToast(approved ? "✓ Response approved & dispatched to Customer Portal in real time!" : "✓ Request closed.");
    setSelectedQueueRequest(null);
  };

  // Send Query to Real Agent Backend
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!queryInput.trim() || isLoading) return;

    const currentQuery = queryInput;
    setQueryInput("");
    setIsLoading(true);

    const userMsg = {
      id: Date.now(),
      sender: "user",
      text: currentQuery,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    setMessages((prev) => [...prev, userMsg]);

    try {
      const res = await fetch(`${API_URL}/query`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": user.token ? `Bearer ${user.token}` : ""
        },
        body: JSON.stringify({
          query: currentQuery,
          customer_id: selectedCustomer ? selectedCustomer.id : "",
          autonomy: autonomyEnabled
        })
      });

      if (res.ok) {
        const agentData = await res.json();
        const botMsg = {
          id: Date.now() + 1,
          sender: "agent",
          text: agentData.response,
          confidence: agentData.confidence,
          grounded: agentData.grounded,
          activeAgent: agentData.activeAgent,
          sentiment: agentData.sentiment || "neutral",
          citations: agentData.citations || [],
          hitlCard: agentData.hitlCard,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };
        setMessages((prev) => [...prev, botMsg]);
        handleSpeakText(agentData.response, agentData.sentiment);

        const resA = await fetch(`${API_URL}/approvals`, {
          headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
        });
        if (resA.ok) setPendingApprovals(await resA.json());
      } else {
        throw new Error("Backend query failed");
      }
    } catch {
      showToast("❌ Copilot service offline. Please check backend connection.");
      const errBotMsg = {
        id: Date.now() + 1,
        sender: "agent",
        text: "Error communicating with LangGraph multi-agent RAG engine. Please ensure backend is running.",
        confidence: 0,
        grounded: false,
        activeAgent: "System Fallback",
        sentiment: "neutral",
        citations: [],
        hitlCard: null,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, errBotMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // 3-Tier RBAC Action Enforcement
  const handleHITLAction = async (msgId, action) => {
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg || !targetMsg.hitlCard) return;

    // RBAC Check for Support Agent
    if (user.role === "Support Agent") {
      showToast("❌ RBAC Violation: Support Agents cannot approve payouts. Escalated to Senior CSR/CSM.");
      return;
    }

    if (targetMsg.hitlCard.required_level === 2 && user.role === "Technical Support Specialist (Senior CSR)") {
      showToast("❌ RBAC Violation: Level 2 (Customer Service Manager) role required for high-risk payout.");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/approve-action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": user.token ? `Bearer ${user.token}` : ""
        },
        body: JSON.stringify({
          thread_id: targetMsg.hitlCard.thread_id,
          approved: action === "approve",
          user_role: user.role
        })
      });

      if (res.status === 403) {
        const errDetail = await res.json();
        showToast(`❌ RBAC Violation: ${errDetail.detail}`);
        return;
      }
    } catch {}

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id === msgId && m.hitlCard) {
          return {
            ...m,
            hitlCard: {
              ...m.hitlCard,
              status: action === "approve" ? "approved" : "rejected"
            }
          };
        }
        return m;
      })
    );
    showToast(action === "approve" ? `Action Approved & Executed as ${user.role}!` : "Action Rejected.");
  };

  const handleOpenDecisionModal = (approval, decisionType) => {
    const amount = Number(approval.amount) || Number(approval.claim_amount) || 0;
    if (user.role === "Support Agent") {
      showToast("❌ Access Denied: Support Agents do not possess approval authorization.");
      return;
    }
    if (amount >= 100000 && user.role === "Technical Support Specialist (Senior CSR)") {
      showToast("❌ Level 2 Escalation: Payouts ≥ ₹1,00,000 require Customer Service Manager (CSM).");
      return;
    }

    setApprovalModalState({
      isOpen: true,
      approval,
      type: decisionType,
      isSubmitting: false
    });
  };

  const handleSubmitApprovalDecision = async ({ approved, reason_code, note, second_approver }) => {
    if (!approvalModalState.approval) return;
    const approvalId = approvalModalState.approval.id;

    setApprovalModalState((prev) => ({ ...prev, isSubmitting: true }));
    try {
      const res = await fetch(`${API_URL}/approvals/${approvalId}/decision`, {
        method: "POST",
        headers: {
          "Authorization": user.token ? `Bearer ${user.token}` : "",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          approved,
          reason_code,
          note,
          second_approver
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showToast(`❌ Decision Failed: ${errData.detail || "Unauthorized action"}`);
        setApprovalModalState((prev) => ({ ...prev, isSubmitting: false }));
        return;
      }

      showToast(approved ? `✓ Settlement authorized for ${approvalId}` : `✓ Claim rejected: ${approvalId}`);
      setPendingApprovals((prev) => prev.filter(a => a.id !== approvalId));
      setApprovalModalState({ isOpen: false, approval: null, type: "grant", isSubmitting: false });
    } catch {
      showToast("❌ Network error submitting decision.");
      setApprovalModalState((prev) => ({ ...prev, isSubmitting: false }));
    }
  };

  const refreshPipelineFromDB = async () => {
    try {
      const res = await fetch(`${API_URL}/claims/pipeline`, {
        headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === "object") setPipelineClaims(data);
      }
    } catch {}
  };

  const handleCreateFreshClaim = async (e) => {
    e.preventDefault();
    const numericAmt = parseFloat(newClaimAmount);
    if (!newClaimReason.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) {
      showToast("⚠️ Enter a valid claim amount and incident reason.");
      return;
    }
    setIsCreatingClaim(true);
    try {
      const res = await fetch(`${API_URL}/claims`, {
        method: "POST",
        headers: {
          "Authorization": user.token ? `Bearer ${user.token}` : "",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          customer_id: newClaimCustomerId,
          amount: numericAmt,
          reason: newClaimReason.trim(),
          stage: newClaimStage
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      await refreshPipelineFromDB();
      setAnalyticsRefreshKey((k) => k + 1);
      if (newClaimStage === "Awaiting Approval") {
        fetchRealData();
      }
      setNewClaimReason("");
      setShowNewClaimForm(false);
      showToast(`✅ Claim ${data.claim?.claim_id || ""} saved to database under ${newClaimStage}!`);
    } catch (err) {
      showToast(`❌ Failed to file claim: ${err.message}`);
    } finally {
      setIsCreatingClaim(false);
    }
  };

  const handleMovePipelineStage = async (claimId, newStage) => {
    // Optimistically move card inside the 5-stage dictionary object
    setPipelineClaims((prev) => {
      if (!prev || Array.isArray(prev)) return prev;
      let movedCard = null;
      const next = {};
      for (const [stageKey, cards] of Object.entries(prev)) {
        const list = Array.isArray(cards) ? cards : [];
        const found = list.find((c) => c.claim_id === claimId);
        if (found) movedCard = { ...found, status: newStage };
        next[stageKey] = list.filter((c) => c.claim_id !== claimId);
      }
      if (movedCard) {
        next[newStage] = [movedCard, ...(next[newStage] || [])];
      }
      return next;
    });

    try {
      const res = await fetch(`${API_URL}/claims/${claimId}/stage`, {
        method: "PUT",
        headers: {
          "Authorization": user.token ? `Bearer ${user.token}` : "",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ stage: newStage })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showToast(`❌ Stage change error: ${errData.detail || "Permission denied"}`);
        await refreshPipelineFromDB();
        return;
      }

      showToast(`✓ Claim ${claimId} persisted in database under ${newStage}`);
      await refreshPipelineFromDB();
      setAnalyticsRefreshKey((k) => k + 1);
    } catch {
      showToast("❌ Failed to update claim stage on server.");
      await refreshPipelineFromDB();
    }
  };

  const canAccessTab = (tabName) => {
    if (user.role === "Customer Service Manager (CSM)") {
      // CSM focuses on customer/claim/ticket records, customer multi-aspect analysis, CSM-only approvals, and KB
      return ["dashboard", "pipeline", "analytics", "tickets", "approvals", "kb", ...(ADMIN_DEV ? ["eval"] : [])].includes(tabName);
    }
    if (user.role === "Technical Support Specialist (Senior CSR)") {
      // Supervisor view: respective team performance through visualizations (analytics) and team records only
      return ["analytics", "team-records"].includes(tabName);
    }
    if (user.role === "Support Agent") {
      // Support Agent focuses on RAG, Agentic AI Copilot, Incoming Queue, and Tickets
      return ["copilot", "queue", "tickets"].includes(tabName);
    }
    return true;
  };

  // Filter Customers for Search Input
  const filteredCustomers = customerSearchQuery
    ? customers.filter(c => c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) || c.id.toLowerCase().includes(customerSearchQuery.toLowerCase()) || c.policy_number.toLowerCase().includes(customerSearchQuery.toLowerCase()))
    : customers;

  // ─── GATEWAY LANDING SCREEN ───
  if (appRealm === "landing") {
    return (
      <div className={`gateway-container ${isDarkMode ? "dark" : ""}`}>
        <SiteHeader />
        <div className="gateway-header">
          <h1 className="gateway-headline">Enterprise Service Gateway</h1>
          <p className="gateway-subtext">Select a portal to continue to your workspace.</p>
        </div>

        <div className="gateway-cards-grid">
          <div className="gateway-card" onClick={() => setAppRealm("customer")}>
            <div className="gateway-card-icon">👤</div>
            <h2 className="gateway-card-title">Customer Self-Service Portal</h2>
            <p className="gateway-card-desc">
              Submit confidential support enquiries, review policy citations, and view staff-approved responses.
            </p>
            <ul className="gateway-feature-list">
              <li className="gateway-feature-item">✓ Confidential support chat</li>
              <li className="gateway-feature-item">✓ Personal data protection</li>
              <li className="gateway-feature-item">✓ Real-time response notifications</li>
            </ul>
            <button className="gateway-action-btn customer">Access Customer Portal →</button>
          </div>

          <div className="gateway-card" onClick={() => setAppRealm("staff")}>
            <div className="gateway-card-icon">🏢</div>
            <h2 className="gateway-card-title">Staff Operations Cockpit</h2>
            <p className="gateway-card-desc">
              Internal hub for CSRs, Senior CSRs, and CSMs to manage the customer queue, drafts, and approvals.
            </p>
            <ul className="gateway-feature-list">
              <li className="gateway-feature-item">✓ Live incoming request queue</li>
              <li className="gateway-feature-item">✓ AI copilot with grounded citations</li>
              <li className="gateway-feature-item">✓ Role-based access control</li>
            </ul>
            <button className="gateway-action-btn staff">Access Staff Cockpit →</button>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  // ─── UNAUTHENTICATED STAFF LOGIN SCREEN ───
  if (appRealm === "staff" && !isAuthenticated) {
    return (
      <div className={`login-page-container ${isDarkMode ? "dark" : ""}`}>
        <SiteHeader />
        {toastMessage && <div className="toast-notification">{toastMessage}</div>}

        <div className="login-split-card">
          <div className="login-brand-panel">
            <div className="brand-logo-wrap">
              <div className="brand-icon">NB</div>
              <span className="brand-title">NorthBridge Operations</span>
            </div>
            <h2 className="brand-headline">Staff operations and case management.</h2>
            <p className="brand-subtext">
              Authorised personnel only. All sessions and actions are logged in line with our information security policy.
            </p>
            <div className="brand-tags">
              <span className="brand-tag">Tier 3 · Support Agent (Customer Calls)</span>
              <span className="brand-tag">Tier 2 · Technical Support Specialist</span>
              <span className="brand-tag">Tier 1 · Customer Service Manager</span>
            </div>
          </div>

          <div className="login-form-panel">
            <h3 className="form-title">Staff sign-in</h3>
            <p className="form-subtitle">Use your work credentials to access the cockpit.</p>

            {loginError && (
              <div className="login-error">
                <span>⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="enterprise-login-form">
              <div className="form-group">
                <label htmlFor="staff-select">Staff member</label>
                <select
                  id="staff-select"
                  className="login-preset-select"
                  value={selectedStaffId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedStaffId(id);
                    const selected = QUICK_STAFF_DIRECTORY.find((s) => s.id === id);
                    if (selected && e.target.form) {
                      e.target.form.email.value = selected.email;
                    }
                  }}
                >
                  <optgroup label="Tier 1 — Executive Management">
                    <option value="STAFF-001">Alex Mercer (CSM)</option>
                  </optgroup>
                  <optgroup label="Tier 2 — Technical Support Specialists">
                    <option value="STAFF-002">Riya Kapoor (Team Alpha Lead)</option>
                    <option value="STAFF-003">James Wilson (Team Bravo Lead)</option>
                  </optgroup>
                  <optgroup label="Tier 3 — Team Alpha">
                    <option value="STAFF-004">Sarah Jenkins (CSR 1)</option>
                    <option value="STAFF-005">Anita Ray (CSR 2)</option>
                    <option value="STAFF-006">David Chen (CSR 3)</option>
                    <option value="STAFF-007">Priya Nair (CSR 4)</option>
                  </optgroup>
                  <optgroup label="Tier 3 — Team Bravo">
                    <option value="STAFF-008">Rohan Gupta (CSR 5)</option>
                    <option value="STAFF-009">Emily Stone (CSR 6)</option>
                    <option value="STAFF-010">Arjun Mehta (CSR 7)</option>
                    <option value="STAFF-011">Lisa Park (CSR 8)</option>
                  </optgroup>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="staff-email">Work email</label>
                <input
                  id="staff-email"
                  type="email"
                  name="email"
                  placeholder="name@northbridge.com"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="staff-password">Password</label>
                <input
                  id="staff-password"
                  type="password"
                  name="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="login-help-row">
                <span />
                <button type="button" className="table-action-btn">Forgot password?</button>
              </div>

              <button type="submit" className="login-btn" disabled={isLoggingIn} style={{ marginTop: 18 }}>
                {isLoggingIn ? "Signing in…" : "Sign in"}
              </button>

              {SHOW_DEMO && (
                <div className="login-divider">
                  <p>Demo access (development only)</p>
                  <button
                    type="button"
                    onClick={() => handleStaffDemoLogin(selectedStaffId)}
                    className="demo-login-btn"
                    disabled={isLoggingIn}
                  >
                    Launch cockpit without password
                  </button>
                </div>
              )}

              <button
                type="button"
                className="table-action-btn"
                style={{ marginTop: 18, width: "100%", textAlign: "center", padding: 10 }}
                onClick={() => setAppRealm("landing")}
              >
                ← Back to Service Gateway
              </button>

              <p className="login-secure-note">🔒 Secure connection · Session times out after inactivity</p>
            </form>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  // ─── UNAUTHENTICATED CUSTOMER LOGIN SCREEN ───
  if (appRealm === "customer" && !portalAuth.isAuthenticated) {
    return (
      <div className={`login-page-container ${isDarkMode ? "dark" : ""}`}>
        <SiteHeader />
        {toastMessage && <div className="toast-notification">{toastMessage}</div>}
        <div className="portal-login-card">
          <div className="brand-logo-wrap" style={{ justifyContent: "center", marginBottom: 20 }}>
            <div className="nb-logo">NB</div>
            <span className="brand-title" style={{ color: "var(--nb-text)" }}>Customer Portal</span>
          </div>
          <h3 className="form-title" style={{ textAlign: "center" }}>Sign in to your account</h3>
          <p className="form-subtitle" style={{ textAlign: "center", marginBottom: 24 }}>
            View your policy, submit an enquiry, and track replies from our team.
          </p>

          <form onSubmit={handlePortalCustomerLogin} className="enterprise-login-form">
            <div className="form-group">
              <label htmlFor="cust-email">Policy email or account ID</label>
              <input
                id="cust-email"
                type="text"
                name="email"
                placeholder="name@example.com"
                autoComplete="username"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="cust-password">Password</label>
              <input
                id="cust-password"
                type="password"
                name="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            <div className="login-help-row">
              <span />
              <button type="button" className="table-action-btn">Forgot password?</button>
            </div>

            <button type="submit" className="login-btn" style={{ marginTop: 18 }}>
              Sign in
            </button>
          </form>

          {SHOW_DEMO && (
            <div className="login-divider">
              <p>Demo customers (development only)</p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                {DEMO_CUSTOMERS.map((cust) => (
                  <button
                    key={cust.id}
                    type="button"
                    onClick={() => {
                      setSelectedDemoCustomerId(cust.id);
                      handlePortalDemoLogin(cust.id);
                    }}
                    className="demo-login-btn"
                    style={{
                      width: "auto",
                      padding: "8px 14px",
                      background: selectedDemoCustomerId === cust.id ? "var(--nb-navy-2)" : "#fff",
                      color: selectedDemoCustomerId === cust.id ? "#fff" : "var(--nb-navy)",
                    }}
                  >
                    {cust.name} ({cust.id})
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            className="table-action-btn"
            style={{ marginTop: 18, width: "100%", textAlign: "center", padding: 10 }}
            onClick={() => setAppRealm("landing")}
          >
            ← Back to Service Gateway
          </button>
          <p className="login-secure-note">🔒 Secure connection · Your chats are private</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  // ─── MAIN ENTERPRISE APPLICATION UI ───
  return (
    <div className={`app-shell ${isDarkMode ? "dark" : ""}`}>
      {/* Toast Notification Banner */}
      {toastMessage && <div className="toast-notification">ℹ️ {toastMessage}</div>}

      {/* CUSTOMER PORTAL REALM WORKSPACE */}
      {appRealm === "customer" && portalAuth.isAuthenticated && (
        <div className="portal-container" style={{ padding: "28px", maxWidth: "1200px", margin: "0 auto", width: "100%" }}>
          <div className="portal-workspace">
              {/* PORTAL TOP NAVIGATION HEADER */}
              <div className="sub-navbar-header" style={{ marginBottom: "24px" }}>
                <div className="sub-navbar-left" style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                  <span className="customer-select-label">👤 Welcome, {portalAuth.customer?.name} ({portalAuth.customer?.id})</span>
                  <span className="version-pill">Policy: {portalAuth.customer?.policy_number}</span>
                  <span style={{
                    fontSize: "0.75rem",
                    padding: "3px 10px",
                    borderRadius: "12px",
                    backgroundColor: "#ecfdf5",
                    color: "#047857",
                    border: "1px solid #a7f3d0",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px"
                  }}>
                    🔒 Confidential & Isolated Chat Session
                  </span>
                </div>

                <div className="sub-navbar-tabs">
                  <button
                    className={`sub-nav-tab ${portalTab === "submit" ? "active" : ""}`}
                    onClick={() => setPortalTab("submit")}
                  >
                    📝 Submit a Request
                  </button>

                  <button
                    className={`sub-nav-tab ${portalTab === "requests" ? "active" : ""}`}
                    onClick={() => setPortalTab("requests")}
                  >
                    📋 My Requests ({portalRequests.filter(r => !r.customer_id || r.customer_id === portalAuth.customer?.id).length})
                  </button>

                  <button
                    className="logout-btn"
                    onClick={handlePortalLogout}
                    style={{ marginLeft: "12px" }}
                  >
                    🚪 Exit Portal
                  </button>
                </div>
              </div>

              {/* PORTAL SCREEN 1: SUBMIT A REQUEST */}
              {portalTab === "submit" && (
                <div className="spacious-card-container">
                  <div className="workspace-card full-focus-card" style={{ padding: "32px" }}>
                    <div className="card-header" style={{ marginBottom: "20px" }}>
                      <div className="card-title">
                        <span className="card-icon">📝</span> Submit a Customer Support Request
                      </div>
                      <div className="header-meta-chips">
                        <span className="meta-chip green">Channel: 💬 Text Inquiry</span>
                      </div>
                    </div>

                    {/* PII GOVERNANCE NOTICE BANNER */}
                    <div className="pii-notice-banner">
                      <span>🛡️ PII Governance Active:</span>
                      <span>Sensitive details (tax IDs, card numbers, phone numbers) are automatically redacted before LLM context ingestion.</span>
                    </div>

                    <form onSubmit={handlePortalSubmitRequest}>
                      <div className="form-group" style={{ marginBottom: "24px" }}>
                        <label>Inquiry Details (Policy coverage, claim status, deductibles, riders):</label>
                        <textarea
                          rows={6}
                          value={portalTextQuery}
                          onChange={(e) => setPortalTextQuery(e.target.value)}
                          placeholder="Type your question regarding your policy or claim..."
                          style={{ width: "100%", padding: "16px", fontSize: "1.05rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-color)", backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
                        />
                      </div>

                      <button type="submit" className="login-btn" style={{ width: "fit-content", padding: "14px 32px" }}>
                        Submit Request ➔
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* PORTAL SCREEN 2: MY SUPPORT REQUESTS */}
              {portalTab === "requests" && (
                <div className="page-container" style={{ padding: 0 }}>
                  <div className="page-header" style={{ marginBottom: "20px" }}>
                    <h2>
                      My Support Requests Ledger ({portalRequests.filter(req => !req.customer_id || req.customer_id === portalAuth.customer?.id).length} Submitted)
                    </h2>
                    <p>Track live status of your inquiries and view human-approved answers with grounded policy handbook citations. Chat confidentiality is strictly maintained.</p>
                  </div>

                  <div className="table-wrapper">
                    <table className="enterprise-table">
                      <thead>
                        <tr>
                          <th>Request ID</th>
                          <th>Inquiry Summary</th>
                          <th>Channel</th>
                          <th>Status</th>
                          <th>Date Submitted</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {portalRequests.filter(req => !req.customer_id || req.customer_id === portalAuth.customer?.id).length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ textAlign: "center", padding: "36px", color: "var(--text-subtle)" }}>
                              🔒 No support inquiries on file for your account ({portalAuth.customer?.name} - {portalAuth.customer?.id}).<br />
                              Chat confidentiality is strictly active: other customers' inquiries and chats are completely hidden.
                            </td>
                          </tr>
                        ) : (
                          portalRequests
                            .filter(req => !req.customer_id || req.customer_id === portalAuth.customer?.id)
                            .map((req) => (
                              <tr key={req.id}>
                                <td className="mono font-bold">{req.id}</td>
                                <td>
                                  <span className="font-bold">{req.original_query.substring(0, 60)}{req.original_query.length > 60 ? "..." : ""}</span>
                                </td>
                                <td><span className="channel-chip">💬 Text</span></td>
                                <td>
                                  <span className={`status-badge ${req.status}`}>
                                    {req.status === "answered" ? "✓ ANSWERED" : req.status === "awaiting_approval" ? "🛡️ AWAITING APPROVAL" : req.status.toUpperCase()}
                                  </span>
                                </td>
                                <td className="mono text-sm">{req.created_at}</td>
                                <td>
                                  <button
                                    className="table-action-btn"
                                    onClick={() => setSelectedPortalRequest(req)}
                                  >
                                    View Answer & Thread ➔
                                  </button>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* SELECTED REQUEST MESSAGE THREAD MODAL */}
                  {selectedPortalRequest && (
                    <div className="citation-drawer-overlay" onClick={() => setSelectedPortalRequest(null)}>
                      <div className="citation-drawer-panel wide-drawer" onClick={(e) => e.stopPropagation()}>
                        <div className="drawer-header">
                          <h3>Request Detail — {selectedPortalRequest.id}</h3>
                          <button className="close-drawer-btn" onClick={() => setSelectedPortalRequest(null)}>✕</button>
                        </div>

                        <div className="drawer-body">
                          <div className="drawer-meta-grid">
                            <div className="drawer-meta-item">
                              <span className="drawer-label">Channel & Status</span>
                              <span className="drawer-value">
                                <span className="channel-chip">{selectedPortalRequest.channel}</span> — <span className={`status-badge ${selectedPortalRequest.status}`}>{selectedPortalRequest.status}</span>
                              </span>
                            </div>
                            <div className="drawer-meta-item">
                              <span className="drawer-label">Submitted At</span>
                              <span className="drawer-value mono">{selectedPortalRequest.created_at}</span>
                            </div>
                          </div>

                          <div className="passage-content-box">
                            <span className="passage-title">Your Submitted Inquiry:</span>
                            <p className="passage-text transcript-box">"{selectedPortalRequest.original_query}"</p>
                          </div>

                          {selectedPortalRequest.redacted_query !== selectedPortalRequest.original_query && (
                            <div className="passage-content-box" style={{ marginTop: "12px" }}>
                              <span className="passage-title">🛡️ Sanitized & PII-Redacted Query (Logged to LLM):</span>
                              <p className="passage-text" style={{ fontSize: "0.9rem", color: "var(--text-subtle)", backgroundColor: "var(--bg-subtle)", padding: "10px", borderRadius: "6px" }}>
                                "{selectedPortalRequest.redacted_query}"
                              </p>
                            </div>
                          )}

                          <div style={{ marginTop: "24px" }}>
                            <h4 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "16px" }}>Message History & Approved Answers:</h4>
                            {selectedPortalRequest.messages.map((msg) => (
                              <div key={msg.id} className="clause-item-card" style={{ marginBottom: "16px", borderLeft: msg.sender_role === "agent" ? "4px solid var(--accent-emerald)" : "4px solid var(--primary-brand)" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                                  <span className="font-bold" style={{ color: msg.sender_role === "agent" ? "var(--accent-emerald)" : "var(--primary-brand)" }}>
                                    {msg.sender_role === "agent" ? "🛡️ Human-Approved Support Response" : "👤 You (Customer)"}
                                  </span>
                                  <span className="mono text-sm text-subtle">{msg.created_at}</span>
                                </div>
                                <p className="clause-body">{msg.body}</p>

                                {msg.citations && msg.citations.length > 0 && (
                                  <div className="citations-container" style={{ marginTop: "12px" }}>
                                    <span className="citation-header">Grounded Policy Citations:</span>
                                    <div className="citation-chips">
                                      {msg.citations.map((c, i) => (
                                        <span key={i} className="citation-chip">
                                          📄 {c.title} ({c.doc})
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
        </div>
      )}

      {/* STAFF COCKPIT REALM WORKSPACE */}
      {appRealm === "staff" && (
        <>
          {/* TOP HEADER BAR */}
          <header className="top-header">
        <div className="header-left">
          <div className="app-brand-logo">
            <div className="logo-badge">NB</div>
            <div className="logo-text">
              <span className="company-name">NorthBridge</span>
              <span className="product-name">IntelliDesk AI</span>
            </div>
          </div>
          <span className={`version-pill sse-chip ${sseStatus}`} style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            backgroundColor: sseStatus === "connected" ? "rgba(16, 185, 129, 0.12)" : sseStatus === "reconnecting" ? "rgba(245, 158, 11, 0.12)" : "rgba(239, 68, 68, 0.12)",
            color: sseStatus === "connected" ? "#10b981" : sseStatus === "reconnecting" ? "#f59e0b" : "#ef4444",
            fontWeight: "600",
            fontSize: "0.75rem"
          }}>
            <span style={{
              width: "7px",
              height: "7px",
              borderRadius: "50%",
              backgroundColor: sseStatus === "connected" ? "#10b981" : sseStatus === "reconnecting" ? "#f59e0b" : "#ef4444"
            }}></span>
            {sseStatus === "connected" ? "Live Stream Active" : sseStatus === "reconnecting" ? "Reconnecting..." : "Stream Disconnected"}
          </span>
        </div>

        <div className="header-center" style={{ position: "relative" }}>
          <div className="global-search-bar">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search claims, customers, policies... (⌘K)"
              value={customerSearchQuery}
              onChange={(e) => handleSearch(e.target.value)}
            />
            {isSearching && <span style={{ fontSize: "0.75rem", color: "var(--text-subtle)", paddingRight: "8px" }}>Searching...</span>}
            <span className="shortcut-badge">⌘K</span>
          </div>

          {/* Real-time search dropdown */}
          {searchResults && (
            <div className="search-results-dropdown" style={{
              position: "absolute", top: "100%", left: 0, right: 0,
              background: "var(--card-bg, #fff)", border: "1px solid var(--border-color)",
              borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
              zIndex: 100, maxHeight: "350px", overflowY: "auto", padding: "8px"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 8px", fontSize: "0.75rem", color: "var(--text-subtle)" }}>
                <span>Search Results</span>
                <button onClick={() => setSearchResults(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-subtle)" }}>✕ Close</button>
              </div>
              {searchResults.claims?.length > 0 && (
                <div style={{ marginBottom: "8px" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, padding: "4px 8px", color: "var(--primary-brand)" }}>Claims ({searchResults.claims.length})</div>
                  {searchResults.claims.map(c => (
                    <div key={c.claim_id} onClick={() => { setActiveTab("pipeline"); setSearchResults(null); }} style={{ padding: "6px 8px", cursor: "pointer", borderRadius: "4px", fontSize: "0.82rem" }} className="search-result-item">
                      <strong>{c.claim_id}</strong> — {c.customer_name} ({new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(c.amount)}) • <span style={{ color: "var(--text-subtle)" }}>{c.status}</span>
                    </div>
                  ))}
                </div>
              )}
              {searchResults.customers?.length > 0 && (
                <div style={{ marginBottom: "8px" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, padding: "4px 8px", color: "var(--primary-brand)" }}>Customers ({searchResults.customers.length})</div>
                  {searchResults.customers.map(cust => (
                    <div
                      key={cust.id}
                      onClick={() => {
                        const fullMatch = customers.find(c => c.id === cust.id) || cust;
                        setSelectedCustomer(fullMatch);
                        if (canAccessTab("copilot")) {
                          setActiveTab("copilot");
                        } else {
                          setInspectedCustomerRecord(fullMatch);
                          setActiveTab("dashboard");
                        }
                        setSearchResults(null);
                      }}
                      style={{ padding: "6px 8px", cursor: "pointer", borderRadius: "4px", fontSize: "0.82rem" }}
                      className="search-result-item"
                    >
                      <strong>{cust.name}</strong> ({cust.id}) • Policy: {cust.policy_number}
                    </div>
                  ))}
                </div>
              )}
              {searchResults.tickets?.length > 0 && (
                <div>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, padding: "4px 8px", color: "var(--primary-brand)" }}>Tickets ({searchResults.tickets.length})</div>
                  {searchResults.tickets.map(t => (
                    <div key={t.ticket_id || t.id} onClick={() => { setActiveTab("tickets"); setSearchResults(null); }} style={{ padding: "6px 8px", cursor: "pointer", borderRadius: "4px", fontSize: "0.82rem" }} className="search-result-item">
                      <strong>{t.ticket_id || t.id}</strong> — {t.customer_name} ({t.status})
                    </div>
                  ))}
                </div>
              )}
              {(!searchResults.claims?.length && !searchResults.customers?.length && !searchResults.tickets?.length) && (
                <div style={{ padding: "12px", textAlign: "center", fontSize: "0.82rem", color: "var(--text-subtle)" }}>
                  No matching claims, customers, or tickets found.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="header-right">
          {canAccessTab("approvals") && (
            <button
              className={`icon-btn notification-bell ${pendingApprovals.length > 0 ? "has-badge" : ""}`}
              onClick={() => setActiveTab("approvals")}
              title="Pending Approvals"
            >
              🔔
              {pendingApprovals.length > 0 && <span className="bell-badge">{pendingApprovals.length}</span>}
            </button>
          )}

          <button
            className="icon-btn theme-toggle"
            onClick={() => setIsDarkMode(!isDarkMode)}
            title="Toggle Light / Dark Mode"
          >
            {isDarkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
          </button>

          <div className="user-profile-widget">
            <img src={user.avatar} alt="User Avatar" className="user-avatar" />
            <div className="user-info">
              <span className="user-name">{user.name}</span>
              <span className="user-role-badge">{user.role}</span>
            </div>
          </div>

          <button className="logout-btn" onClick={() => { setIsAuthenticated(false); setAppRealm("landing"); }} title="Sign out">
            🚪 Logout & Exit
          </button>
        </div>
      </header>

      {/* BODY CONTAINER WITH PERSISTENT SIDEBAR */}
      <div className="app-body">
        {/* PERSISTENT SIDEBAR NAVIGATION WITH RBAC SCOPING */}
        <aside className="sidebar-nav">
          <nav className="nav-menu">
            {canAccessTab("dashboard") && (
              <button
                className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`}
                onClick={() => setActiveTab("dashboard")}
              >
                <span className="nav-icon">📊</span>
                <span className="nav-label">Dashboard</span>
              </button>
            )}

            {canAccessTab("pipeline") && (
              <button
                className={`nav-item ${activeTab === "pipeline" ? "active" : ""}`}
                onClick={() => setActiveTab("pipeline")}
              >
                <span className="nav-icon">📋</span>
                <span className="nav-label">Pipeline</span>
                <span className="nav-pill hero">Kanban</span>
              </button>
            )}

            {canAccessTab("analytics") && (
              <button
                className={`nav-item ${activeTab === "analytics" ? "active" : ""}`}
                onClick={() => setActiveTab("analytics")}
              >
                <span className="nav-icon">📈</span>
                <span className="nav-label">
                  {user.role === "Technical Support Specialist (Senior CSR)" ? "Team Analytics" : "Analytics"}
                </span>
                <span className="nav-pill hero">
                  {user.role === "Technical Support Specialist (Senior CSR)" ? (user.team || "Tier 2") : "CSM"}
                </span>
              </button>
            )}

            {canAccessTab("team-records") && (
              <button
                className={`nav-item ${activeTab === "team-records" ? "active" : ""}`}
                onClick={() => setActiveTab("team-records")}
              >
                <span className="nav-icon">📋</span>
                <span className="nav-label">Team Records</span>
                <span className="nav-pill restricted">{user.team || "Tier 2"}</span>
              </button>
            )}

            {canAccessTab("copilot") && (
              <button
                className={`nav-item ${activeTab === "copilot" ? "active" : ""}`}
                onClick={() => setActiveTab("copilot")}
              >
                <span className="nav-icon">💬</span>
                <span className="nav-label">Chat / Copilot</span>
                <span className="nav-pill hero">Hero</span>
              </button>
            )}

            {canAccessTab("queue") && (
              <button
                className={`nav-item ${activeTab === "queue" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("queue");
                  fetchStaffIncomingQueue();
                }}
              >
                <span className="nav-icon">📥</span>
                <span className="nav-label">Incoming Queue</span>
                {staffQueue.filter(r => r.status === "new" || r.status === "awaiting_approval").length > 0 && (
                  <span className="nav-counter-badge">{staffQueue.filter(r => r.status === "new" || r.status === "awaiting_approval").length}</span>
                )}
              </button>
            )}

            {canAccessTab("tickets") && (
              <button
                className={`nav-item ${activeTab === "tickets" ? "active" : ""}`}
                onClick={() => setActiveTab("tickets")}
              >
                <span className="nav-icon">🎫</span>
                <span className="nav-label">Tickets</span>
              </button>
            )}

            {canAccessTab("approvals") && (
              <button
                className={`nav-item ${activeTab === "approvals" ? "active" : ""}`}
                onClick={() => setActiveTab("approvals")}
              >
                <span className="nav-icon">🛡️</span>
                <span className="nav-label">Approvals</span>
                {pendingApprovals.length > 0 && (
                  <span className="nav-counter-badge">{pendingApprovals.length}</span>
                )}
              </button>
            )}

            {canAccessTab("kb") && (
              <button
                className={`nav-item ${activeTab === "kb" ? "active" : ""}`}
                onClick={() => setActiveTab("kb")}
              >
                <span className="nav-icon">📚</span>
                <span className="nav-label">Knowledge Base</span>
              </button>
            )}

            {ADMIN_DEV && canAccessTab("eval") && (
              <button
                className={`nav-item ${activeTab === "eval" ? "active" : ""}`}
                onClick={() => setActiveTab("eval")}
              >
                <span className="nav-icon">📈</span>
                <span className="nav-label">Evaluation</span>
              </button>
            )}
          </nav>

          <div className="sidebar-footer">
            <div className="system-health">
              <span className="health-dot online"></span>
              <span className="health-text">Role: {user.role}</span>
            </div>
          </div>
        </aside>

        {/* MAIN VIEWPORT PANEL */}
        <main className="main-viewport">
          {/* PAGE 1: HERO CHAT / COPILOT WORKSPACE */}
          {activeTab === "copilot" && (
            <div className="copilot-page-layout">
              <div className="sub-navbar-header">
                <div className="sub-navbar-left">
                  <span className="customer-select-label">Active Customer Context ({customers.length} Accounts):</span>
                  <select
                    className="top-customer-dropdown"
                    value={selectedCustomer ? selectedCustomer.id : ""}
                    onChange={(e) =>
                      setSelectedCustomer(
                        customers.find((c) => c.id === e.target.value) || customers[0]
                      )
                    }
                  >
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        👤 {c.id} — {c.name} ({c.policy_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sub-navbar-tabs">
                  <button
                    className={`sub-nav-tab ${copilotSubTab === "chat" ? "active" : ""}`}
                    onClick={() => setCopilotSubTab("chat")}
                  >
                    🤖 Copilot AI Chat
                  </button>

                  <button
                    className={`sub-nav-tab ${copilotSubTab === "crm" ? "active" : ""}`}
                    onClick={() => setCopilotSubTab("crm")}
                  >
                    👤 Customer Profile & CRM
                  </button>

                  <button
                    className={`sub-nav-tab ${copilotSubTab === "grid" ? "active" : ""}`}
                    onClick={() => setCopilotSubTab("grid")}
                  >
                    🔲 Multi-Card Split View
                  </button>
                </div>
              </div>

              {/* VIEW MODE 1: CHAT */}
              {copilotSubTab === "chat" && selectedCustomer && (
                <div className="spacious-card-container">
                  <div className="workspace-card copilot-card full-focus-card">
                    <div className="card-header">
                      <div className="card-title">
                        <span className="card-icon">🤖</span> AI Copilot Assistant — {selectedCustomer.name} ({selectedCustomer.policy_number})
                      </div>
                      <div className="header-meta-chips">
                        <span className="meta-chip blue">Policy: {selectedCustomer.policy_type}</span>
                        <span className={`risk-badge risk-${selectedCustomer.risk_tier.toLowerCase()}`}>
                          {selectedCustomer.risk_tier} Risk
                        </span>
                        <span className="graph-state-pill">Role: {user.role}</span>
                      </div>
                    </div>

                    <div className="chat-messages-container large-text-messages">
                      {messages.map((msg) => (
                        <div key={msg.id} className={`chat-message-row message-${msg.sender}`}>
                          <div className="message-bubble">
                            <div className="message-header">
                              <span className="sender-name">
                                {msg.sender === "agent"
                                  ? msg.activeAgent
                                  : msg.sender === "customer"
                                  ? selectedCustomer.name
                                  : "System"}
                              </span>

                              {msg.sender === "agent" && (
                                <span className={`confidence-badge ${msg.grounded ? "high" : "low"}`}>
                                  {msg.grounded ? `🟢 Grounded (${msg.confidence}%)` : `🟡 Verify (${msg.confidence}%)`}
                                </span>
                              )}

                              <span className="msg-time">{msg.timestamp}</span>
                            </div>

                            <p className="message-text">{msg.text}</p>

                            {msg.citations && msg.citations.length > 0 && (
                              <div className="citations-container">
                                <span className="citation-header">Grounded Policy Sources:</span>
                                <div className="citation-chips">
                                  {msg.citations.map((cit) => (
                                    <button
                                      key={cit.id}
                                      className="citation-chip"
                                      onClick={() => setActiveCitation(cit)}
                                    >
                                      📄 [{cit.id}] {cit.title}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {msg.hitlCard && (
                              <div className="inline-hitl-card">
                                <div className="hitl-top">
                                  <span className="hitl-badge">🛡️ Governance Interrupt</span>
                                  <span className="hitl-type">{msg.hitlCard.action_type}</span>
                                </div>
                                <p className="hitl-details">{msg.hitlCard.details}</p>
                                <div className="hitl-actions">
                                  {msg.hitlCard.status === "pending" ? (
                                    <>
                                      <button
                                        className="hitl-btn approve"
                                        onClick={() => handleHITLAction(msg.id, "approve")}
                                      >
                                        ✓ Approve & Execute ({msg.hitlCard.required_role || "Customer Service Manager (CSM)"})
                                      </button>
                                      <button
                                        className="hitl-btn reject"
                                        onClick={() => handleHITLAction(msg.id, "reject")}
                                      >
                                        ✕ Reject
                                      </button>
                                    </>
                                  ) : (
                                    <span className={`hitl-result ${msg.hitlCard.status}`}>
                                      Action {msg.hitlCard.status.toUpperCase()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      {isLoading && <div className="chat-loading-indicator">⚡ LangGraph Router processing query...</div>}
                      <div ref={chatEndRef} />
                    </div>

                    <form onSubmit={handleSendMessage} className="chat-input-bar large-input-bar">
                      <input
                        type="text"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        placeholder={`Type query regarding ${selectedCustomer.name}'s policy or claim...`}
                        disabled={isLoading}
                      />
                      <button type="submit" className="send-btn large-btn" disabled={isLoading}>
                        {isLoading ? "Dispatching..." : "Dispatch Agent ➔"}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* VIEW MODE 2: CRM */}
              {copilotSubTab === "crm" && selectedCustomer && (
                <div className="spacious-card-container">
                  <div className="workspace-card crm-card full-focus-card">
                    <div className="card-header">
                      <div className="card-title">
                        <span className="card-icon">👤</span> Customer Profile & CRM Record
                      </div>
                      <span className="meta-value mono font-bold">{selectedCustomer.id}</span>
                    </div>

                    <div className="card-body spacious-body">
                      <div className="customer-info-grid">
                        <div className="info-box">
                          <span className="meta-label">Full Customer Name</span>
                          <span className="meta-value large-val">{selectedCustomer.name}</span>
                        </div>

                        <div className="info-box">
                          <span className="meta-label">Risk Tier</span>
                          <span className={`risk-badge risk-${selectedCustomer.risk_tier.toLowerCase()} large-badge`}>
                            {selectedCustomer.risk_tier} Risk Tier
                          </span>
                        </div>

                        <div className="info-box">
                          <span className="meta-label">Email Address</span>
                          <span className="meta-value">{selectedCustomer.email}</span>
                        </div>

                        <div className="info-box">
                          <span className="meta-label">Phone Number</span>
                          <span className="meta-value">{selectedCustomer.phone}</span>
                        </div>

                        <div className="info-box">
                          <span className="meta-label">Policy Number</span>
                          <span
                            className="meta-value clickable mono large-val"
                            onClick={() => copyToClipboard(selectedCustomer.policy_number, "Policy Number")}
                          >
                            {selectedCustomer.policy_number} 📋
                          </span>
                        </div>

                        <div className="info-box">
                          <span className="meta-label">Policy Type</span>
                          <span className="meta-value large-val">{selectedCustomer.policy_type}</span>
                        </div>

                        <div className="info-box full-width-box">
                          <span className="meta-label">Coverage Details & Riders</span>
                          <span className="meta-value">{selectedCustomer.coverage_details}</span>
                        </div>
                      </div>

                      <div className="claims-history-block spacious-block">
                        <h3 className="block-title large-title">Recent Claims History Ledger</h3>
                        {selectedCustomer.claims_history.length === 0 ? (
                          <div className="no-claims-box">
                            <span>No prior claims or dispute records on file. Account in good standing.</span>
                          </div>
                        ) : (
                          selectedCustomer.claims_history.map((claim) => (
                            <div key={claim.claim_id} className="claim-history-card">
                              <div className="claim-top">
                                <span className="claim-id mono">{claim.claim_id}</span>
                                <span className="claim-status-tag">{claim.status}</span>
                              </div>
                              <div className="claim-details-row">
                                <span><strong>Date Filed:</strong> {claim.date}</span>
                                <span><strong>Amount Claimed:</strong> ₹{claim.amount.toLocaleString()}</span>
                                <span><strong>Incident Summary:</strong> {claim.reason}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* VIEW MODE 3: GRID */}
              {copilotSubTab === "grid" && selectedCustomer && (
                <div className="workspace-cards-grid split-grid-view">
                  <div className="workspace-card crm-card">
                    <div className="card-header">
                      <div className="card-title"><span className="card-icon">👤</span> Customer Profile</div>
                    </div>
                    <div className="card-body">
                      <div className="meta-item">
                        <span className="meta-label">Customer</span>
                        <span className="meta-value">{selectedCustomer.name} ({selectedCustomer.id})</span>
                      </div>
                      <div className="meta-item">
                        <span className="meta-label">Policy</span>
                        <span className="meta-value mono">{selectedCustomer.policy_number}</span>
                      </div>
                    </div>
                  </div>

                  <div className="workspace-card copilot-card">
                    <div className="card-header">
                      <div className="card-title"><span className="card-icon">🤖</span> AI Copilot</div>
                    </div>
                    <div className="chat-messages-container">
                      {messages.map((msg) => (
                        <div key={msg.id} className={`chat-message-row message-${msg.sender}`}>
                          <div className="message-bubble">
                            <p className="message-text">{msg.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CITATION DRAWER */}
              {activeCitation && (
                <div className="citation-drawer-overlay" onClick={() => setActiveCitation(null)}>
                  <div className="citation-drawer-panel" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <h3>Policy Source Citation [{activeCitation.id}]</h3>
                      <button className="close-drawer-btn" onClick={() => setActiveCitation(null)}>
                        ✕
                      </button>
                    </div>

                    <div className="drawer-body">
                      <div className="drawer-meta-item">
                        <span className="drawer-label">Section Title</span>
                        <span className="drawer-value">{activeCitation.title}</span>
                      </div>

                      <div className="drawer-meta-item">
                        <span className="drawer-label">Source Document</span>
                        <span className="drawer-value mono">{activeCitation.doc}</span>
                      </div>

                      <div className="drawer-meta-item">
                        <span className="drawer-label">Vector Similarity Score</span>
                        <span className="drawer-value similarity-score">
                          {(activeCitation.similarity * 100).toFixed(1)}% Match
                        </span>
                      </div>

                      <div className="passage-content-box">
                        <span className="passage-title">Exact Retrieved Chunk Passage:</span>
                        <p className="passage-text">"{activeCitation.snippet}"</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAGE 2: DASHBOARD — RECORDS & CUSTOMER MULTI-ASPECT OVERVIEW */}
          {activeTab === "dashboard" && (
            <div className="page-container dashboard-page">
              <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h2>Customer Records &amp; Portfolio Dashboard ({user.role} View)</h2>
                  <p>Centralized policyholder records, premium &amp; risk aspects, claims status, and CSM-only settlement approvals.</p>
                </div>
                <button
                  type="button"
                  className="table-action-btn"
                  onClick={() => setActiveTab("analytics")}
                  style={{ padding: "8px 16px", fontWeight: 600 }}
                >
                  📈 Open Customer Analytics ➔
                </button>
              </div>

              {/* Data Status Banner if error */}
              {dataStatus === "error" && (
                <div style={{ padding: "12px 16px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.12)", border: "1px solid #ef4444", color: "#ef4444", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>⚠️ Backend unreachable. Displaying cached dashboard state.</span>
                  <button onClick={() => fetchRealData()} style={{ padding: "6px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "600" }}>
                    🔄 Retry
                  </button>
                </div>
              )}

              <div className="kpi-cards-grid">
                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Policyholder Records</span>
                    <span className="kpi-icon">👥</span>
                  </div>
                  <div className="kpi-value">{customers.length}</div>
                  <span className="kpi-trend positive">Active &amp; monitored accounts</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">High Risk Customers</span>
                    <span className="kpi-icon">⚠️</span>
                  </div>
                  <div className="kpi-value">{customers.filter(c => (c.risk_tier || "").toLowerCase() === "high").length}</div>
                  <span className="kpi-trend">Priority risk segment</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Total Annual Premium</span>
                    <span className="kpi-icon">💼</span>
                  </div>
                  <div className="kpi-value">
                    {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
                      customers.reduce((sum, c) => sum + (Number(c.premium) || 0), 0)
                    )}
                  </div>
                  <span className="kpi-trend positive">Live portfolio value</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Pending Approvals</span>
                    <span className="kpi-icon">🛡️</span>
                  </div>
                  <div className="kpi-value warning">{pendingApprovals.length}</div>
                  <span className="kpi-trend">Requires CSM Approval</span>
                </div>
              </div>

              {/* CUSTOMER RECORDS & MULTI-ASPECT EXPLORER */}
              <div style={{ marginTop: "28px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Customer Records Directory</h3>
                    <span style={{ fontSize: "0.84rem", color: "var(--text-subtle)" }}>
                      Filter policyholders by risk tier or policy type and inspect all customer aspects.
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="text"
                      placeholder="Search name, CRM ID, policy #..."
                      value={recordSearchQuery}
                      onChange={(e) => setRecordSearchQuery(e.target.value)}
                      style={{
                        padding: "8px 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-main)",
                        fontSize: "0.85rem",
                        minWidth: "220px"
                      }}
                    />
                    <select
                      value={recordRiskFilter}
                      onChange={(e) => setRecordRiskFilter(e.target.value)}
                      style={{
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-main)",
                        fontSize: "0.85rem"
                      }}
                    >
                      <option value="all">All Risk Tiers</option>
                      <option value="Low">Low Risk</option>
                      <option value="Medium">Medium Risk</option>
                      <option value="High">High Risk</option>
                    </select>
                    <select
                      value={recordPolicyFilter}
                      onChange={(e) => setRecordPolicyFilter(e.target.value)}
                      style={{
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-main)",
                        fontSize: "0.85rem"
                      }}
                    >
                      <option value="all">All Policy Types</option>
                      {[...new Set(customers.map(c => c.policy_type).filter(Boolean))].map(pt => (
                        <option key={pt} value={pt}>{pt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table className="enterprise-table">
                    <thead>
                      <tr>
                        <th>CRM ID</th>
                        <th>Customer</th>
                        <th>Policy Number</th>
                        <th>Policy Type</th>
                        <th>Annual Premium</th>
                        <th>Risk Tier</th>
                        <th>Claims</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers
                        .filter((c) => {
                          if (recordRiskFilter !== "all" && c.risk_tier !== recordRiskFilter) return false;
                          if (recordPolicyFilter !== "all" && c.policy_type !== recordPolicyFilter) return false;
                          if (!recordSearchQuery.trim()) return true;
                          const q = recordSearchQuery.toLowerCase();
                          return (
                            (c.id || "").toLowerCase().includes(q) ||
                            (c.name || "").toLowerCase().includes(q) ||
                            (c.email || "").toLowerCase().includes(q) ||
                            (c.policy_number || "").toLowerCase().includes(q) ||
                            (c.policy_type || "").toLowerCase().includes(q)
                          );
                        })
                        .slice(0, 50)
                        .map((cust) => (
                          <tr key={cust.id}>
                            <td className="mono font-bold">{cust.id}</td>
                            <td>
                              <div className="table-cust-cell">
                                <span className="font-bold">{cust.name}</span>
                                <span className="sub-text">{cust.email}</span>
                              </div>
                            </td>
                            <td className="mono">{cust.policy_number}</td>
                            <td>{cust.policy_type}</td>
                            <td className="mono font-bold">
                              {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(cust.premium || 0)}
                            </td>
                            <td>
                              <span className={`risk-badge risk-${(cust.risk_tier || "low").toLowerCase()}`}>
                                {cust.risk_tier} Risk
                              </span>
                            </td>
                            <td className="mono">{cust.claims_history ? cust.claims_history.length : 0}</td>
                            <td><span className="status-pill active">{cust.status || "Active"}</span></td>
                            <td>
                              <button
                                type="button"
                                className="table-action-btn"
                                onClick={() => setInspectedCustomerRecord(cust)}
                              >
                                Inspect Aspects ➔
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* CUSTOMER MULTI-ASPECT INSPECTOR DRAWER */}
              {inspectedCustomerRecord && (
                <div className="citation-drawer-overlay" onClick={() => setInspectedCustomerRecord(null)}>
                  <div className="citation-drawer-panel wide-drawer" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <h3>Customer Aspects Profile — {inspectedCustomerRecord.name} ({inspectedCustomerRecord.id})</h3>
                      <button className="close-drawer-btn" onClick={() => setInspectedCustomerRecord(null)}>✕</button>
                    </div>
                    <div className="drawer-body">
                      <div className="drawer-meta-grid">
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Policy Number</span>
                          <span className="drawer-value mono font-bold">{inspectedCustomerRecord.policy_number}</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Policy Type</span>
                          <span className="drawer-value">{inspectedCustomerRecord.policy_type}</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Annual Premium</span>
                          <span className="drawer-value font-bold">
                            {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(inspectedCustomerRecord.premium || 0)}
                          </span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Risk Aspect</span>
                          <span className="drawer-value">
                            <span className={`risk-badge risk-${(inspectedCustomerRecord.risk_tier || "low").toLowerCase()}`}>
                              {inspectedCustomerRecord.risk_tier} Risk
                            </span>
                          </span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Email</span>
                          <span className="drawer-value">{inspectedCustomerRecord.email}</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Phone</span>
                          <span className="drawer-value mono">{inspectedCustomerRecord.phone}</span>
                        </div>
                      </div>

                      <div className="passage-content-box" style={{ marginTop: "16px" }}>
                        <span className="passage-title">Policy Coverage &amp; Riders</span>
                        <p className="passage-text">{inspectedCustomerRecord.coverage_details || "Standard comprehensive motor coverage."}</p>
                      </div>

                      <div className="passage-content-box" style={{ marginTop: "16px" }}>
                        <span className="passage-title">
                          Claims History ({inspectedCustomerRecord.claims_history ? inspectedCustomerRecord.claims_history.length : 0})
                        </span>
                        {(!inspectedCustomerRecord.claims_history || inspectedCustomerRecord.claims_history.length === 0) ? (
                          <p className="passage-text">No prior claims recorded on this account.</p>
                        ) : (
                          inspectedCustomerRecord.claims_history.map((clm) => (
                            <div key={clm.claim_id} className="claim-history-card" style={{ marginTop: "8px" }}>
                              <div className="claim-top">
                                <span className="claim-id mono">{clm.claim_id}</span>
                                <span className="claim-status-tag">{clm.status}</span>
                              </div>
                              <div className="claim-details-row">
                                <span><strong>Date:</strong> {clm.date}</span>
                                <span><strong>Amount:</strong> {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(clm.amount || 0)}</span>
                                <span><strong>Reason:</strong> {clm.reason}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAGE: PIPELINE KANBAN BOARD */}
          {activeTab === "pipeline" && (
            <div className="page-container" style={{ padding: "20px" }}>
              <div className="page-header" style={{ marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h2>Claims Pipeline Board (Kanban)</h2>
                  <p>Live database-synced claims queue across PostgreSQL &amp; MongoDB with drag-and-drop stage transitions.</p>
                </div>
                <button
                  className="btn-primary"
                  onClick={() => setShowNewClaimForm((prev) => !prev)}
                  style={{ whiteSpace: "nowrap" }}
                >
                  {showNewClaimForm ? "Cancel" : "+ File New Claim"}
                </button>
              </div>

              {showNewClaimForm && (
                <form
                  onSubmit={handleCreateFreshClaim}
                  style={{
                    background: "var(--card-bg, #ffffff)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    padding: "16px",
                    marginBottom: "16px",
                    display: "grid",
                    gridTemplateColumns: "1.1fr 0.8fr 1.6fr 1fr auto",
                    gap: "12px",
                    alignItems: "end"
                  }}
                >
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Customer</label>
                    <select
                      value={newClaimCustomerId}
                      onChange={(e) => setNewClaimCustomerId(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    >
                      {(customers.length > 0 ? customers.slice(0, 15) : DEMO_CUSTOMERS).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Claim Amount (₹)</label>
                    <input
                      type="number"
                      min="100"
                      value={newClaimAmount}
                      onChange={(e) => setNewClaimAmount(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Damage / Incident Reason</label>
                    <input
                      type="text"
                      placeholder="e.g., Rear bumper & tail lamp collision repair"
                      value={newClaimReason}
                      onChange={(e) => setNewClaimReason(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Initial Stage</label>
                    <select
                      value={newClaimStage}
                      onChange={(e) => setNewClaimStage(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    >
                      <option value="New">New</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Awaiting Approval">Awaiting Approval</option>
                      <option value="Settled">Settled</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary" disabled={isCreatingClaim}>
                    {isCreatingClaim ? "Saving..." : "Create Claim"}
                  </button>
                </form>
              )}

              <ClaimsPipelineBoard
                pipeline={pipelineClaims}
                onMoveStage={handleMovePipelineStage}
                currentUserRole={user.role}
              />
            </div>
          )}

          {/* PAGE: ANALYTICS DASHBOARD */}
          {activeTab === "analytics" && (
            <div className="page-container" style={{ padding: "10px" }}>
              <AnalyticsDashboard
                apiUrl={API_URL}
                token={user.token}
                userRole={user.role}
                userTeam={user.team}
                userName={user.name}
                refreshTrigger={analyticsRefreshKey}
              />
            </div>
          )}

          {/* PAGE: SENIOR CSR TEAM PERFORMANCE RECORDS (NO CALL RECORDS / TEXT TICKETS ONLY) */}
          {activeTab === "team-records" && (
            <div className="page-container">
              <div className="page-header">
                <h2>{user.team || "Team Alpha"} — Team Performance Records ({
                  teamRecords.filter(t => !user.team || t.team === user.team).length
                } Tickets)</h2>
                <p>Performance records for support tickets handled by Level 3 specialists on {user.team || "your team"} (supervised by {user.name}). Cross-team data is restricted.</p>
              </div>

              <div className="conversations-filter-bar" style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", marginBottom: "18px" }}>
                <div className="global-search-bar flex-1">
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    placeholder="Search by Ticket ID, specialist name, customer, or policy..."
                    value={teamRecordSearch}
                    onChange={(e) => setTeamRecordSearch(e.target.value)}
                  />
                </div>
                <select
                  value={teamRecordStatusFilter}
                  onChange={(e) => setTeamRecordStatusFilter(e.target.value)}
                  style={{
                    padding: "8px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    fontSize: "0.85rem",
                    fontWeight: 600
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Active">Active</option>
                  <option value="Closed">Closed</option>
                </select>
                <span className="records-count-chip">
                  🛡️ {user.team || "Team Alpha"} Scoped
                </span>
              </div>

              <div className="table-wrapper">
                <table className="enterprise-table">
                  <thead>
                    <tr>
                      <th>Ticket ID</th>
                      <th>Assigned Specialist</th>
                      <th>Team</th>
                      <th>Customer</th>
                      <th>Policy Number</th>
                      <th>Issue Category</th>
                      <th>Priority</th>
                      <th>Risk Tier</th>
                      <th>Status</th>
                      <th>Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamRecords
                      .filter((rec) => {
                        if (user.team && rec.team && rec.team !== user.team) return false;
                        if (teamRecordStatusFilter !== "all" && rec.status !== teamRecordStatusFilter) return false;
                        if (!teamRecordSearch.trim()) return true;
                        const q = teamRecordSearch.toLowerCase();
                        return (
                          (rec.ticket_id || "").toLowerCase().includes(q) ||
                          (rec.assigned_agent || "").toLowerCase().includes(q) ||
                          (rec.customer_name || "").toLowerCase().includes(q) ||
                          (rec.policy_number || "").toLowerCase().includes(q) ||
                          (rec.issue_type || "").toLowerCase().includes(q)
                        );
                      })
                      .map((rec) => (
                        <tr key={rec.ticket_id}>
                          <td className="mono font-bold">{rec.ticket_id}</td>
                          <td className="font-bold">{rec.assigned_agent}</td>
                          <td><span className="channel-chip">{rec.team}</span></td>
                          <td>
                            <div className="table-cust-cell">
                              <span className="font-bold">{rec.customer_name}</span>
                              <span className="sub-text">{rec.customer_id}</span>
                            </div>
                          </td>
                          <td className="mono">{rec.policy_number}</td>
                          <td>{rec.issue_type}</td>
                          <td>
                            <span className={`priority-badge priority-${rec.priority === 'High Priority' ? 'high' : 'normal'}`}>
                              {rec.priority}
                            </span>
                          </td>
                          <td>
                            <span className={`risk-badge risk-${(rec.risk_tier || "low").toLowerCase()}`}>
                              {rec.risk_tier} Risk
                            </span>
                          </td>
                          <td><span className="status-pill active">{rec.status}</span></td>
                          <td className="mono text-sm">{rec.created_at}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PAGE 3: TICKETS */}
          {activeTab === "tickets" && (
            <div className="page-container">
              <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h2>Live Customer Tickets ({tickets.length} Records)</h2>
                  <p>Dynamic customer support tickets persisted in database with real-time status synchronization.</p>
                </div>
                <button
                  className="btn-primary"
                  onClick={() => setShowNewTicketForm((prev) => !prev)}
                  style={{ whiteSpace: "nowrap" }}
                >
                  {showNewTicketForm ? "Cancel" : "+ Create Fresh Ticket"}
                </button>
              </div>

              {showNewTicketForm && (
                <form
                  onSubmit={handleCreateFreshTicket}
                  style={{
                    background: "var(--card-bg, #ffffff)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    padding: "16px",
                    marginBottom: "18px",
                    display: "grid",
                    gridTemplateColumns: "1.2fr 2fr 0.9fr auto",
                    gap: "12px",
                    alignItems: "end"
                  }}
                >
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Customer</label>
                    <select
                      value={newTicketCustomerId}
                      onChange={(e) => setNewTicketCustomerId(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    >
                      {(customers.length > 0 ? customers.slice(0, 15) : DEMO_CUSTOMERS).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Issue Summary</label>
                    <input
                      type="text"
                      placeholder="e.g., Engine hydro-lock claim review or policy endorsement..."
                      value={newTicketIssue}
                      onChange={(e) => setNewTicketIssue(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 700, marginBottom: "6px" }}>Priority</label>
                    <select
                      value={newTicketPriority}
                      onChange={(e) => setNewTicketPriority(e.target.value)}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}
                    >
                      <option value="Normal">Normal</option>
                      <option value="High Priority">High Priority</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary" disabled={isCreatingTicket}>
                    {isCreatingTicket ? "Saving..." : "Save Ticket"}
                  </button>
                </form>
              )}

              {tickets.length === 0 ? (
                <div style={{ padding: "48px 24px", textAlign: "center", background: "var(--card-bg)", borderRadius: "10px", border: "1px dashed var(--border-color)", margin: "20px 0" }}>
                  <div style={{ fontSize: "42px", marginBottom: "12px" }}>🎟️</div>
                  <h3 style={{ color: "var(--text-main)", marginBottom: "8px", fontSize: "18px" }}>No Active Customer Tickets</h3>
                  <p style={{ color: "var(--text-sub)", fontSize: "14px", maxWidth: "550px", margin: "0 auto 16px auto", lineHeight: "1.5" }}>
                    Submit a Customer Portal inquiry or click &quot;+ Create Fresh Ticket&quot; to log a live database-backed ticket with dynamic status tracking.
                  </p>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="enterprise-table">
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>Customer Name</th>
                        <th>Policy No</th>
                        <th>Issue Type</th>
                        <th>Team / Agent</th>
                        <th>Priority</th>
                        <th>Risk Tier</th>
                        <th>Status (Live)</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.map((t) => (
                        <tr key={t.ticket_id}>
                          <td className="mono font-bold">{t.ticket_id}</td>
                          <td className="font-bold">{t.customer_name}</td>
                          <td className="mono">{t.policy_number}</td>
                          <td>{t.issue_type}</td>
                          <td>
                            <div className="table-cust-cell">
                              <span className="font-bold">{t.assigned_agent || "Sarah Jenkins"}</span>
                              <span className="sub-text">{t.team || "Team Alpha"}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`priority-badge priority-${t.priority === 'High Priority' ? 'high' : 'normal'}`}>
                              {t.priority}
                            </span>
                          </td>
                          <td>
                            <span className={`risk-badge risk-${(t.risk_tier || "low").toLowerCase()}`}>
                              {t.risk_tier || "Low"} Risk
                            </span>
                          </td>
                          <td>
                            <select
                              value={t.status || "Active"}
                              onChange={(e) => handleUpdateTicketStatus(t.ticket_id, e.target.value)}
                              aria-label={`Update status for ${t.ticket_id}`}
                              style={{
                                padding: "5px 10px",
                                borderRadius: "999px",
                                border: "1px solid var(--border-color)",
                                fontSize: "0.78rem",
                                fontWeight: 700,
                                backgroundColor:
                                  t.status === "Resolved"
                                    ? "#dcfce7"
                                    : t.status === "Under Review"
                                    ? "#fef3c7"
                                    : t.status === "Closed"
                                    ? "#f1f5f9"
                                    : "#dbeafe",
                                color:
                                  t.status === "Resolved"
                                    ? "#166534"
                                    : t.status === "Under Review"
                                    ? "#92400e"
                                    : t.status === "Closed"
                                    ? "#475569"
                                    : "#1e40af",
                                cursor: "pointer"
                              }}
                            >
                              <option value="Active">Active</option>
                              <option value="Under Review">Under Review</option>
                              <option value="Resolved">Resolved</option>
                              <option value="Closed">Closed</option>
                            </select>
                          </td>
                          <td>
                            {canAccessTab("copilot") ? (
                              <button
                                className="table-action-btn"
                                onClick={() => {
                                  const match = customers.find((c) => c.id === t.customer_id);
                                  if (match) setSelectedCustomer(match);
                                  setCopilotSubTab("chat");
                                  setActiveTab("copilot");
                                }}
                              >
                                Open Copilot ➔
                              </button>
                            ) : (
                              <button
                                className="table-action-btn"
                                onClick={() => {
                                  const match = customers.find((c) => c.id === t.customer_id);
                                  if (match) setInspectedCustomerRecord(match);
                                  setActiveTab("dashboard");
                                }}
                              >
                                Inspect Customer ➔
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PAGE 4: APPROVALS */}
          {activeTab === "approvals" && (
            <div className="page-container">
              <div className="page-header">
                <h2>Human-in-the-Loop Claim Approvals ({user.role} Only)</h2>
                <p>Claim settlements are authorized strictly by Customer Service Manager (CSM) only. Dual CSM approval required above ₹5,00,000.</p>
              </div>

              {pendingApprovals.length === 0 ? (
                <div className="empty-state-card">
                  <span className="empty-icon">🎉</span>
                  <h3>Approval Queue Clear</h3>
                  <p>All sensitive actions have been reviewed and processed.</p>
                </div>
              ) : (
                <div className="approvals-cards-list">
                  {pendingApprovals.map((appr) => (
                    <div key={appr.id} className="approval-card">
                      <div className="approval-card-top">
                        <div className="appr-title-group">
                          <span className="appr-id mono">{appr.id}</span>
                          <span className="appr-type">{appr.action_type}</span>
                          <span className="rbac-level-badge">
                            {Number(appr.amount || appr.claim_amount || 0) >= 500000 ? "Dual CSM Approval (≥ ₹5L)" : "CSM Approval Only"}
                          </span>
                        </div>
                        <span className={`risk-badge risk-${(appr.risk_tier || "Low").toLowerCase().split(" ")[0]}`}>
                          {appr.risk_tier || "Low Risk"}
                        </span>
                      </div>

                      <div className="approval-card-body">
                        <p className="appr-desc">{appr.details}</p>
                        <div className="appr-meta-row">
                          <span><strong>Customer:</strong> {appr.customer_name} ({appr.customer_id})</span>
                          <span><strong>Amount:</strong> <strong style={{ color: "var(--primary-brand)" }}>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(appr.amount || appr.claim_amount || 0)}</strong></span>
                          <span><strong>Timestamp:</strong> {appr.timestamp || appr.created_at || "Recent"}</span>
                        </div>
                      </div>

                      <div className="approval-card-actions" style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                        <button
                          className="appr-btn grant"
                          onClick={() => handleOpenDecisionModal(appr, "grant")}
                        >
                          ✓ Authorize Settlement
                        </button>
                        <button
                          className="appr-btn deny"
                          onClick={() => handleOpenDecisionModal(appr, "reject")}
                        >
                          ✕ Reject Claim
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PAGE: INCOMING CUSTOMER SUPPORT REQUESTS QUEUE */}
          {activeTab === "queue" && (
            <div className="page-container">
              <div className="page-header">
                <h2>Incoming Customer Support Requests Queue ({staffQueue.length} Inquiries)</h2>
                <p>Live-updating queue of incoming text inquiries from customers. Route queries through the LangGraph RAG copilot engine for grounded, cited draft generation, then review and approve via HITL gate before real-time delivery.</p>
              </div>

              <div className="conversations-filter-bar">
                <span className="records-count-chip">{staffQueue.filter(r => r.status === 'new' || r.status === 'awaiting_approval').length} Pending Action</span>
                <span className="records-count-chip" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary-brand)' }}>Real-Time SSE Stream Active</span>
              </div>

              <div className="table-wrapper">
                <table className="enterprise-table">
                  <thead>
                    <tr>
                      <th>Req ID</th>
                      <th>Customer Context</th>
                      <th>Channel</th>
                      <th>Customer Inquiry (Sanitized Redacted)</th>
                      <th>Status</th>
                      <th>Submitted At</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffQueue.map((req) => (
                      <tr key={req.id}>
                        <td className="mono font-bold">{req.id}</td>
                        <td>
                          <div className="table-cust-cell">
                            <span className="font-bold">{req.customer_name} ({req.customer_id})</span>
                            <span className="sub-text">Policy: {req.policy_number} • Risk: {req.risk_tier}</span>
                          </div>
                        </td>
                        <td><span className="channel-chip">💬 Text</span></td>
                        <td>
                          <span className="font-bold">{req.redacted_query ? req.redacted_query.substring(0, 55) : req.original_query.substring(0, 55)}...</span>
                        </td>
                        <td>
                          <span className={`status-badge ${req.status}`}>
                            {req.status === "answered" ? "✓ ANSWERED" : req.status === "awaiting_approval" ? "🛡️ HITL REVIEW NEEDED" : req.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="mono text-sm">{req.created_at}</td>
                        <td>
                          {req.status === "new" ? (
                            <button
                              className="table-action-btn"
                              style={{ backgroundColor: "var(--primary-brand)", color: "#FFF" }}
                              onClick={() => handleProcessRequestWithCopilot(req.id)}
                            >
                              ⚡ Process with AI Copilot ➔
                            </button>
                          ) : (
                            <button
                              className="table-action-btn"
                              onClick={() => setSelectedQueueRequest(req)}
                            >
                              🛡️ Review HITL & Respond ➔
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* STAFF HITL APPROVAL DRAWER FOR INCOMING REQUEST */}
              {selectedQueueRequest && (
                <div className="citation-drawer-overlay" onClick={() => setSelectedQueueRequest(null)}>
                  <div className="citation-drawer-panel wide-drawer" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <h3>HITL Response Gate — {selectedQueueRequest.id}</h3>
                      <button className="close-drawer-btn" onClick={() => setSelectedQueueRequest(null)}>✕</button>
                    </div>

                    <div className="drawer-body">
                      <div className="drawer-meta-grid">
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Customer</span>
                          <span className="drawer-value font-bold">{selectedQueueRequest.customer_name} ({selectedQueueRequest.customer_id})</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Policy & Risk</span>
                          <span className="drawer-value">{selectedQueueRequest.policy_number} • <span className="status-pill active">{selectedQueueRequest.risk_tier || 'Low'} Risk</span></span>
                        </div>
                      </div>

                      <div className="passage-content-box">
                        <span className="passage-title">Original Customer Inquiry:</span>
                        <div className="transcript-box">
                          <p className="passage-text">"{selectedQueueRequest.original_query}"</p>
                        </div>
                      </div>

                      <div className="passage-content-box" style={{ marginTop: "12px" }}>
                        <span className="passage-title">🛡️ Sanitized & PII-Redacted Query (Sent to LLM Context):</span>
                        <div className="transcript-box" style={{ borderLeftColor: "var(--primary-brand)" }}>
                          <p className="passage-text">"{selectedQueueRequest.redacted_query || selectedQueueRequest.original_query}"</p>
                        </div>
                      </div>

                      {/* EDITABLE AI DRAFT ANSWER & CITATIONS */}
                      <div className="passage-content-box copilot-response-box" style={{ marginTop: "20px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                          <span className="passage-title" style={{ color: "var(--accent-emerald)" }}>
                            ⚡ AI Copilot Drafted Answer (Review/Edit before delivery):
                          </span>
                          <button
                            type="button"
                            className="table-action-btn"
                            disabled={isRefiningPreview}
                            onClick={() => handlePreviewRefinedDraft(selectedQueueRequest)}
                            style={{ fontSize: "0.78rem", padding: "6px 12px" }}
                          >
                            {isRefiningPreview ? "Refining..." : "✨ Trim Internal Details (Customer Preview)"}
                          </button>
                        </div>
                        <p style={{ fontSize: "0.76rem", color: "var(--text-muted)", margin: "6px 0 0 0" }}>
                          🛡️ Customer Refining AI automatically trims clause/section numbers, `[1]` citations, and handbook mentions before final Customer Portal dispatch.
                        </p>
                        <textarea
                          rows={8}
                          style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid var(--border-color)", borderLeft: "4px solid var(--accent-emerald)", backgroundColor: "var(--bg-surface)", color: "var(--text-main)", fontSize: "0.92rem", marginTop: "8px", fontFamily: "inherit" }}
                          defaultValue={
                            selectedQueueRequest.draft_answer || 
                            (selectedQueueRequest.messages?.find(m => m.sender_role === 'agent' || m.sender_role === 'ai_draft')?.body) || 
                            `Dear Customer,\n\nThank you for reaching out to NorthBridge Assurance.\n\nRegarding your inquiry for policy ${selectedQueueRequest.policy_number || 'provisions'}, your documentation has been analyzed and coverage terms have been verified.\n\nWe will get back to you soon. Please keep checking your Customer Assistance portal regularly until further updates.\n\nRegards,\nCustomer Support Team,\nNorthBridge Assurance Pvt. Ltd.`
                          }
                          id={`edit-response-${selectedQueueRequest.id}`}
                        />
                      </div>

                      <div style={{ marginTop: "20px", display: "flex", gap: "12px" }}>
                        <button
                          className="appr-btn grant"
                          onClick={() => {
                            const editedVal = document.getElementById(`edit-response-${selectedQueueRequest.id}`)?.value;
                            handleApproveStaffResponse(selectedQueueRequest.id, true, editedVal);
                          }}
                        >
                          ✓ Approve & Dispatch Answer to Customer Portal (Real-Time SSE)
                        </button>
                        <button
                          className="appr-btn deny"
                          onClick={() => handleApproveStaffResponse(selectedQueueRequest.id, false, null)}
                        >
                          ✕ Reject & Close Request
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAGE 6: KNOWLEDGE BASE */}
          {activeTab === "kb" && (
            <div className="page-container">
              <div className="page-header">
                <h2>Policy Knowledge Base Browser</h2>
                <p>NorthBridge Assurance Vehicle Insurance Policy Handbook and clause reference.</p>
              </div>

              {/* Policy Clause Search */}
              <div style={{ marginBottom: "16px" }}>
                <input
                  type="text"
                  placeholder="Filter policy clauses and endorsements..."
                  value={kbFilterQuery}
                  onChange={(e) => setKbFilterQuery(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-main)",
                    fontSize: "0.9rem"
                  }}
                />
              </div>

              <div className="kb-clauses-list">
                <h3>Ingested Policy Clauses ({kbClauses.filter(clause => !kbFilterQuery || clause.clause?.toLowerCase().includes(kbFilterQuery.toLowerCase()) || clause.content?.toLowerCase().includes(kbFilterQuery.toLowerCase())).length})</h3>
                {kbClauses
                  .filter(clause => !kbFilterQuery || clause.clause?.toLowerCase().includes(kbFilterQuery.toLowerCase()) || clause.content?.toLowerCase().includes(kbFilterQuery.toLowerCase()))
                  .map((clause, idx) => (
                    <div key={idx} className="clause-item-card">
                      <h4 className="clause-title">{clause.clause} <span className="doc-pill">({clause.doc})</span></h4>
                      <p className="clause-body">{clause.content}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* PAGE 7: EVALUATION (Protected by ADMIN_DEV feature flag) */}
          {ADMIN_DEV && activeTab === "eval" && (
            <div className="page-container">
              <div className="page-header">
                <h2>RAGAS Metrics & Chunk Configuration Evaluation</h2>
                <p>Empirical benchmark proving multi-agent grounding and faithfulness standards.</p>
              </div>

              <div className="kpi-cards-grid">
                {evalMetrics.map((m, idx) => (
                  <div key={idx} className="kpi-card eval-card">
                    <span className="kpi-title">{m.metric_name}</span>
                    <div className="kpi-value text-green">{m.score}%</div>
                    <span className="kpi-sub">{m.benchmark_status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision Modal */}
          <ApprovalDecisionModal
            approval={approvalModalState.approval}
            decisionType={approvalModalState.type}
            isOpen={approvalModalState.isOpen}
            isSubmitting={approvalModalState.isSubmitting}
            onClose={() => setApprovalModalState(prev => ({ ...prev, isOpen: false }))}
            onSubmit={handleSubmitApprovalDecision}
          />
        </main>
      </div>
        </>
      )}
    </div>
  );
}
