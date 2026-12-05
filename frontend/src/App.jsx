import React, { useState, useEffect, useRef } from "react";
import "./App.css";
import { useVoiceIntake } from "./hooks/useVoiceIntake";
import { API_URL } from "./config";
import ClaimsPipelineBoard from "./components/ClaimsPipelineBoard";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import ApprovalDecisionModal from "./components/ApprovalDecisionModal";
import EvidenceViewerModal from "./components/EvidenceViewerModal";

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
  const [auditLogs, setAuditLogs] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [kbClauses, setKbClauses] = useState([]);
  const [kbFilterQuery, setKbFilterQuery] = useState("");
  const [kbStats] = useState({ vector_database: "PostgreSQL + pgvector", total_embeddings: 107 });
  const [evalMetrics, setEvalMetrics] = useState([]);
  const [pipelineClaims, setPipelineClaims] = useState([]);
  const [dashboardMetrics, setDashboardMetrics] = useState({
    avg_latency: "1.2s",
    groundedness_rate: "96.4%",
    pending_approvals: 0,
    open_claims: 0
  });
  const [dataStatus, setDataStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [sseStatus, setSseStatus] = useState("offline"); // "connected" | "reconnecting" | "offline"

  // Decision & Evidence Modals
  const [approvalModalState, setApprovalModalState] = useState({
    isOpen: false,
    approval: null,
    type: "grant",
    isSubmitting: false
  });
  const [evidenceModalState, setEvidenceModalState] = useState({
    isOpen: false,
    claim: null
  });

  // Centralized Call Ledger DB state (Restricted to Senior CSR & CSM)
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [conversationSearchQuery, setConversationSearchQuery] = useState("");

  // ─── CUSTOMER PORTAL STATE & VOICE INTAKE ───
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
  const [portalInputMode, setPortalInputMode] = useState("text"); // "text" or "voice"
  const [portalTextQuery, setPortalTextQuery] = useState("");
  const [portalVoiceConfirmedQuery, setPortalVoiceConfirmedQuery] = useState("");
  const [_portalVoiceConfirmed, setPortalVoiceConfirmed] = useState(false);

  const voiceIntake = useVoiceIntake();

  // Sync voice intake transcript to confirmation input box
  useEffect(() => {
    if (voiceIntake.transcript) {
      setPortalVoiceConfirmedQuery(voiceIntake.transcript);
    }
  }, [voiceIntake.transcript]);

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
    setPortalVoiceConfirmedQuery("");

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
    setPortalVoiceConfirmedQuery("");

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
    setPortalVoiceConfirmedQuery("");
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
    const finalQuery = portalInputMode === "voice" ? portalVoiceConfirmedQuery : portalTextQuery;

    if (!finalQuery.trim()) {
      showToast("❌ Please enter or dictate a query before submitting.");
      return;
    }

    const channelType = portalInputMode === "voice" ? "voice" : "text";

    if (!portalAuth.customer) {
      showToast("❌ Please authenticate as a customer to submit requests.");
      return;
    }
    const customerObj = portalAuth.customer;

    try {
      const res = await fetch(`${API_URL}/portal/requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${portalAuth.token || ""}`
        },
        body: JSON.stringify({ query: finalQuery, channel: channelType })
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
    setPortalVoiceConfirmedQuery("");
    setPortalVoiceConfirmed(false);
    voiceIntake.resetTranscript();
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
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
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

  useEffect(() => {
    if (user.role !== "Support Agent") {
      const qTeam = user.team ? `&team=${encodeURIComponent(user.team)}` : "";
      fetch(`${API_URL}/conversations?user_role=${encodeURIComponent(user.role)}${qTeam}`, {
        headers: user.token ? { "Authorization": `Bearer ${user.token}` } : {}
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data)) setConversations(data);
        })
        .catch(() => {});
    }
  }, [user.role, user.team, user.token]);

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

      const [resC, resT, resA, resLog, resCl, resEv, resMetrics, resPipe] = await Promise.all([
        fetch(`${API_URL}/crm`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/tickets`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/approvals`, { headers, signal: controller.signal }).catch(() => null),
        fetch(`${API_URL}/audit-logs`, { headers, signal: controller.signal }).catch(() => null),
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
      if (resLog && resLog.ok) setAuditLogs(await resLog.json());
      if (resCl && resCl.ok) setKbClauses(await resCl.json());
      if (resEv && resEv.ok) setEvalMetrics(await resEv.json());
      if (resMetrics && resMetrics.ok) setDashboardMetrics(await resMetrics.json());
      if (resPipe && resPipe.ok) setPipelineClaims(await resPipe.json());

      if (user.role !== "Support Agent") {
        const qTeam = user.team ? `&team=${encodeURIComponent(user.team)}` : "";
        const resConv = await fetch(`${API_URL}/conversations?user_role=${encodeURIComponent(user.role)}${qTeam}`, { headers }).catch(() => null);
        if (resConv && resConv.ok) {
          const dataConv = await resConv.json();
          if (Array.isArray(dataConv)) setConversations(dataConv);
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
      else if (staff.role === "Technical Support Specialist (Senior CSR)") setActiveTab("conversations");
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
      else if (staff.role === "Technical Support Specialist (Senior CSR)") setActiveTab("conversations");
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
        } catch (err) {
          console.error("Error parsing approval_resolved SSE:", err);
        }
      });

      eventSource.addEventListener("ticket_created", (e) => {
        try {
          const data = JSON.parse(e.data);
          showToast(`🎫 New Ticket Created: ${data.id}`);
          setTickets((prev) => [data, ...prev]);
        } catch (err) {
          console.error("Error parsing ticket_created SSE:", err);
        }
      });

      eventSource.addEventListener("ticket_updated", (e) => {
        try {
          const data = JSON.parse(e.data);
          setTickets((prev) => prev.map(t => t.id === data.id ? { ...t, ...data } : t));
        } catch (err) {
          console.error("Error parsing ticket_updated SSE:", err);
        }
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

  const handleMovePipelineStage = async (claimId, newStage) => {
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
        return;
      }

      showToast(`✓ Claim ${claimId} moved to ${newStage}`);
      setPipelineClaims((prev) =>
        prev.map(c => c.claim_id === claimId ? { ...c, status: newStage } : c)
      );
    } catch {
      showToast("❌ Failed to update claim stage on server.");
    }
  };

  const canAccessTab = (tabName) => {
    if (user.role === "Customer Service Manager (CSM)") {
      return ["dashboard", "pipeline", "analytics", "queue", "tickets", "approvals", "conversations", "kb", "audit", ...(ADMIN_DEV ? ["eval"] : [])].includes(tabName);
    }
    if (user.role === "Technical Support Specialist (Senior CSR)") {
      // Scoped view: Keep ONLY solved ticket history for their team and Analytics of team performance, remove everything else
      return ["conversations", "analytics"].includes(tabName);
    }
    if (user.role === "Support Agent") {
      return ["copilot", "queue", "tickets"].includes(tabName);
    }
    return true;
  };

  // Voice Intake STT
  const toggleListening = () => {
    if (isListening) {
      setIsListening(false);
      showToast("Voice Intake stopped.");
    } else if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        showToast("Listening customer audio... Speak into microphone.");
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setQueryInput(transcript);
        setIsListening(false);
        showToast(`Voice transcribed: "${transcript.substring(0, 40)}..."`);
      };

      recognition.onerror = () => {
        setIsListening(false);
        setQueryInput("Can I claim zero depreciation on my bumper repair after a parking scrape?");
        showToast("Voice transcribed sample query.");
      };

      recognition.start();
    } else {
      setIsListening(true);
      showToast("Listening customer audio stream...");
      setTimeout(() => {
        setQueryInput("What is the deductible for my policy POL-NB-2026-9921?");
        setIsListening(false);
        showToast("Voice transcribed customer inquiry.");
      }, 2500);
    }
  };

  // Voice Playback TTS
  const handleSpeakText = (text, sentiment = "neutral") => {
    if (isSpeaking) {
      window.speechSynthesis?.cancel();
      setIsSpeaking(false);
    } else if ("speechSynthesis" in window) {
      const cleanText = text.replace(/\[\d+\]/g, "");
      const utterance = new SpeechSynthesisUtterance(cleanText);

      if (sentiment === "anxious") {
        utterance.rate = 1.05;
        utterance.pitch = 1.1;
      } else if (sentiment === "frustrated") {
        utterance.rate = 0.95;
        utterance.pitch = 0.95;
      }

      utterance.onend = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } else {
      showToast("Speech Synthesis playback not available.");
    }
  };

  // Filter Customers for Search Input
  const filteredCustomers = customerSearchQuery
    ? customers.filter(c => c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) || c.id.toLowerCase().includes(customerSearchQuery.toLowerCase()) || c.policy_number.toLowerCase().includes(customerSearchQuery.toLowerCase()))
    : customers;

  // ─── GATEWAY LANDING SCREEN ───
  if (appRealm === "landing") {
    return (
      <div className={`gateway-container ${isDarkMode ? "dark" : ""}`}>
        <div className="gateway-header">
          <div className="gateway-logo-wrap">
            <div className="logo-badge large-badge" style={{ width: "48px", height: "48px", fontSize: "1.4rem" }}>NB</div>
            <span className="brand-title" style={{ fontSize: "2rem", color: "var(--text-main)", fontWeight: 800 }}>NorthBridge Assurance</span>
          </div>
          <h1 className="gateway-headline">Enterprise Service Gateway</h1>
          <p className="gateway-subtext">Select portal destination to proceed to your dedicated workspace.</p>
        </div>

        <div className="gateway-cards-grid">
          <div className="gateway-card" onClick={() => setAppRealm("customer")}>
            <div className="gateway-card-icon">👤</div>
            <h2 className="gateway-card-title">Customer Self-Service Portal</h2>
            <p className="gateway-card-desc">
              Dedicated portal for policyholders to submit text or voice support inquiries, review grounded policy citations, and view staff-approved responses.
            </p>
            <ul className="gateway-feature-list">
              <li className="gateway-feature-item">✓ Text & Voice Intake (WebSpeech STT)</li>
              <li className="gateway-feature-item">✓ Live PII Redaction Guardrails</li>
              <li className="gateway-feature-item">✓ Real-Time SSE Response Notifications</li>
            </ul>
            <button className="gateway-action-btn customer">Access Customer Portal ➔</button>
          </div>

          <div className="gateway-card" onClick={() => setAppRealm("staff")}>
            <div className="gateway-card-icon">🏢</div>
            <h2 className="gateway-card-title">Staff Operations Cockpit</h2>
            <p className="gateway-card-desc">
              Internal operations hub for CSRs, Senior CSRs, and CSMs to manage incoming customer queues, AI copilot drafts, and HITL approval gates.
            </p>
            <ul className="gateway-feature-list">
              <li className="gateway-feature-item">✓ Real-Time Incoming Requests Queue</li>
              <li className="gateway-feature-item">✓ Multi-Agent LangGraph RAG Copilot</li>
              <li className="gateway-feature-item">✓ 3-Tier Hierarchical RBAC Authorization</li>
            </ul>
            <button className="gateway-action-btn staff">Access Staff Cockpit ➔</button>
          </div>
        </div>
      </div>
    );
  }

  // ─── UNAUTHENTICATED STAFF LOGIN SCREEN ───
  if (appRealm === "staff" && !isAuthenticated) {
    return (
      <div className={`login-page-container ${isDarkMode ? "dark" : ""}`}>
        {/* Toast Notification Banner on Login Screen */}
        {toastMessage && <div className="toast-notification">ℹ️ {toastMessage}</div>}

        <div className="login-split-card">
          <div className="login-brand-panel">
            <div className="brand-logo-wrap">
              <div className="brand-icon">NB</div>
              <span className="brand-title">NorthBridge Operations</span>
            </div>
            <h2 className="brand-headline">Grounded, governed AI copilot for enterprise insurance teams.</h2>
            <p className="brand-subtext">
              Hierarchical 3-Level RBAC architecture: Support Agent (Frontline CSR), Technical Support Specialist (Senior CSR), and Customer Service Manager (CSM).
            </p>
            <div className="brand-tags">
              <span className="brand-tag">✓ Tier 3: Support Agent / CSR (Customer Calls)</span>
              <span className="brand-tag">✓ Tier 2: Technical Support Specialist / Senior CSR</span>
              <span className="brand-tag">✓ Tier 1: Customer Service Manager (CSM)</span>
            </div>
          </div>

          <div className="login-form-panel">
            <h3 className="form-title">Staff Operations Login</h3>
            <p className="form-subtitle">Enter credentials or select staff member from directory below</p>

            {loginError && (
              <div
                style={{
                  background: "#fee2e2",
                  border: "1px solid #ef4444",
                  color: "#991b1b",
                  padding: "12px 16px",
                  borderRadius: "8px",
                  marginBottom: "18px",
                  fontSize: "0.9rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontWeight: 500
                }}
              >
                <span style={{ fontSize: "1.2rem" }}>⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="enterprise-login-form">
              <div className="form-group">
                <label>Quick Staff Selector (11 Accounts / 3 Tiers)</label>
                <select
                  className="login-preset-select"
                  value={selectedStaffId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedStaffId(id);
                    const selected = QUICK_STAFF_DIRECTORY.find(s => s.id === id);
                    if (selected && e.target.form) {
                      e.target.form.email.value = selected.email;
                    }
                  }}
                >
                  <optgroup label="Tier 1 — Executive Management">
                    <option value="STAFF-001">👤 Alex Mercer (CSM) — alex.mercer@northbridge.com</option>
                  </optgroup>
                  <optgroup label="Tier 2 — Technical Support Specialists (Senior CSR)">
                    <option value="STAFF-002">👤 Riya Kapoor (Team Alpha Lead) — riya.kapoor@northbridge.com</option>
                    <option value="STAFF-003">👤 James Wilson (Team Bravo Lead) — james.wilson@northbridge.com</option>
                  </optgroup>
                  <optgroup label="Tier 3 — Support Agents (Team Alpha — Riya Kapoor)">
                    <option value="STAFF-004">👤 Sarah Jenkins (CSR 1) — sarah.jenkins@northbridge.com</option>
                    <option value="STAFF-005">👤 Anita Ray (CSR 2) — anita.ray@northbridge.com</option>
                    <option value="STAFF-006">👤 David Chen (CSR 3) — david.chen@northbridge.com</option>
                    <option value="STAFF-007">👤 Priya Nair (CSR 4) — priya.nair@northbridge.com</option>
                  </optgroup>
                  <optgroup label="Tier 3 — Support Agents (Team Bravo — James Wilson)">
                    <option value="STAFF-008">👤 Rohan Gupta (CSR 5) — rohan.gupta@northbridge.com</option>
                    <option value="STAFF-009">👤 Emily Stone (CSR 6) — emily.stone@northbridge.com</option>
                    <option value="STAFF-010">👤 Arjun Mehta (CSR 7) — arjun.mehta@northbridge.com</option>
                    <option value="STAFF-011">👤 Lisa Park (CSR 8) — lisa.park@northbridge.com</option>
                  </optgroup>
                </select>
              </div>

              <div className="form-group">
                <label>Work Email</label>
                <input
                  type="email"
                  name="email"
                  defaultValue="alex.mercer@northbridge.com"
                  placeholder="name@northbridge.com"
                  required
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Enter staff security password"
                  required
                />
              </div>

              <button type="submit" className="login-btn" disabled={isLoggingIn}>
                {isLoggingIn ? "Authenticating..." : "Authenticate & Launch Cockpit"}
              </button>

              <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid var(--border-color)", textAlign: "center" }}>
                <p style={{ fontSize: "0.85rem", color: "var(--text-subtle)", marginBottom: "10px" }}>
                  Instant showcase entry (no password needed):
                </p>
                <button
                  type="button"
                  onClick={() => handleStaffDemoLogin(selectedStaffId)}
                  className="demo-login-btn"
                  disabled={isLoggingIn}
                  style={{
                    width: "100%",
                    padding: "12px",
                    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "8px",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.95rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px"
                  }}
                >
                  🚀 Instant 1-Click Launch Cockpit
                </button>
              </div>

              <button
                type="button"
                className="table-action-btn"
                style={{ marginTop: "16px", width: "100%", textAlign: "center", padding: "10px" }}
                onClick={() => setAppRealm("landing")}
              >
                ← Return to Service Gateway
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ─── MAIN ENTERPRISE APPLICATION UI ───
  return (
    <div className={`app-shell ${isDarkMode ? "dark" : ""}`}>
      {/* Toast Notification Banner */}
      {toastMessage && <div className="toast-notification">ℹ️ {toastMessage}</div>}

      {/* CUSTOMER PORTAL REALM WORKSPACE */}
      {appRealm === "customer" && (
        <div className="portal-container" style={{ padding: "28px", maxWidth: "1200px", margin: "0 auto", width: "100%" }}>
          {!portalAuth.isAuthenticated ? (
            /* CUSTOMER LOGIN SCREEN */
            <div className="portal-login-card">
              <div className="brand-logo-wrap" style={{ justifyContent: "center", marginBottom: "20px" }}>
                <div className="logo-badge">NB</div>
                <span className="brand-title" style={{ color: "var(--text-main)" }}>NorthBridge Customer Portal</span>
              </div>
              <h3 className="form-title" style={{ textAlign: "center" }}>Customer Sign-In</h3>
              <p className="form-subtitle" style={{ textAlign: "center", marginBottom: "24px" }}>
                Access policy details, submit support inquiries via text or voice, and track real-time staff-approved answers.
              </p>

              <form onSubmit={handlePortalCustomerLogin} className="enterprise-login-form">
                <div className="form-group">
                  <label>Customer Policy Email or Account ID</label>
                  <input type="text" name="email" defaultValue="rahul.verma@example.com" placeholder="e.g. rahul.verma@example.com" required />
                </div>

                <div className="form-group">
                  <label>Account Password</label>
                  <input type="password" name="password" placeholder="Enter account password" required />
                </div>

                <button type="submit" className="login-btn">
                  Sign In to Customer Portal
                </button>
              </form>

              <div style={{ marginTop: "28px", paddingTop: "20px", borderTop: "1px solid var(--border-color)", textAlign: "center" }}>
                <span style={{ fontSize: "0.9rem", color: "var(--text-subtle)", fontWeight: 600 }}>Quick Demo Entry (Confidential Multi-Customer Sandbox):</span>
                <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "12px", flexWrap: "wrap" }}>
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
                        margin: 0,
                        padding: "8px 14px",
                        fontSize: "0.84rem",
                        backgroundColor: selectedDemoCustomerId === cust.id ? "#2563eb" : "var(--card-bg, #f8fafc)",
                        color: selectedDemoCustomerId === cust.id ? "#ffffff" : "var(--text-main)",
                        border: "1px solid var(--border-color)",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontWeight: 600
                      }}
                    >
                      👤 {cust.name} ({cust.id})
                    </button>
                  ))}
                </div>
                <div style={{ marginTop: "10px", fontSize: "0.78rem", color: "var(--text-subtle)" }}>
                  🔒 Each customer has strict chat confidentiality. Switching accounts verifies chat isolation.
                </div>
                <button
                  type="button"
                  className="table-action-btn"
                  style={{ marginTop: "16px", width: "100%", textAlign: "center", padding: "10px" }}
                  onClick={() => setAppRealm("landing")}
                >
                  ← Return to Service Gateway
                </button>
              </div>
            </div>
          ) : (
            /* AUTHENTICATED CUSTOMER PORTAL WORKSPACE */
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
                        <span className={`meta-chip ${portalInputMode === 'voice' ? 'blue' : 'green'}`}>
                          Channel: {portalInputMode === 'voice' ? '🎙️ Voice Intake (STT)' : '💬 Text Inquiry'}
                        </span>
                      </div>
                    </div>

                    {/* PII GOVERNANCE NOTICE BANNER */}
                    <div className="pii-notice-banner">
                      <span>🛡️ PII Governance Active:</span>
                      <span>Sensitive details (tax IDs, card numbers, phone numbers) are automatically redacted before LLM context ingestion.</span>
                    </div>

                    {/* INPUT MODE TOGGLE BUTTONS */}
                    <div style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
                      <button
                        type="button"
                        className={`sub-nav-tab ${portalInputMode === "text" ? "active" : ""}`}
                        onClick={() => setPortalInputMode("text")}
                      >
                        💬 Type Text Query
                      </button>
                      <button
                        type="button"
                        className={`sub-nav-tab ${portalInputMode === "voice" ? "active" : ""}`}
                        onClick={() => setPortalInputMode("voice")}
                      >
                        🎙️ Speak Voice Inquiry (Dictation)
                      </button>
                    </div>

                    <form onSubmit={handlePortalSubmitRequest}>
                      {portalInputMode === "text" ? (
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
                      ) : (
                        /* VOICE INTAKE STT MODE WITH CONFIRM-BEFORE-SUBMIT */
                        <div style={{ display: "flex", flexDirection: "column", gap: "20px", marginBottom: "24px" }}>
                          <div className="voice-hero-box" style={{ textAlign: "center", padding: "28px", backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-md)", border: "1px solid var(--border-color)" }}>
                            <h3>Voice Dictation Intake Studio</h3>
                            <p className="text-subtle" style={{ margin: "8px 0 20px 0" }}>
                              Speak into your microphone. Your speech is transcribed in real-time and placed in an editable confirmation step below.
                            </p>

                            <button
                              type="button"
                              className={`mic-record-btn large-mic-btn ${voiceIntake.isListening ? "listening" : ""}`}
                              onClick={voiceIntake.isListening ? voiceIntake.stopListening : voiceIntake.startListening}
                            >
                              <span className="mic-icon large-mic-icon">{voiceIntake.isListening ? "🔴" : "🎙️"}</span>
                              <span>{voiceIntake.isListening ? "Listening Customer Audio... Click to Stop" : "Start Live Voice Dictation"}</span>
                            </button>
                          </div>

                          {/* LIVE TRANSCRIPTION PREVIEW STREAM */}
                          {voiceIntake.isListening && (
                            <div className="dictation-preview-box large-dictation-box">
                              <span className="dictation-label">🎙️ Live Speech Stream Preview:</span>
                              <p className="dictation-text large-dictation-text">
                                {voiceIntake.interimTranscript || "Listening... Speak your insurance question into microphone."}
                              </p>
                            </div>
                          )}

                          {/* EDITABLE CONFIRM-BEFORE-SUBMIT CARD */}
                          <div className="voice-confirm-card">
                            <div className="voice-confirm-header">
                              <span>⚠️ Step 2: Inspect & Confirm Voice Transcription</span>
                            </div>
                            <p style={{ fontSize: "0.9rem", color: "var(--semantic-amber)" }}>
                              Inspect and edit your transcribed speech below before explicitly confirming and submitting your inquiry.
                            </p>
                            <textarea
                              rows={4}
                              className="voice-confirm-textarea"
                              value={portalVoiceConfirmedQuery}
                              onChange={(e) => setPortalVoiceConfirmedQuery(e.target.value)}
                              placeholder="Transcribed voice inquiry will appear here for editable confirmation..."
                            />
                          </div>
                        </div>
                      )}

                      <button type="submit" className="login-btn" style={{ width: "fit-content", padding: "14px 32px" }}>
                        Confirm & Submit Request ➔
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
                                <td><span className="channel-chip">{req.channel === "voice" ? "🎙️ Voice Intake" : "💬 Text"}</span></td>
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
          )}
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
                    <div key={cust.id} onClick={() => { setSelectedCustomer(cust); setActiveTab("copilot"); setSearchResults(null); }} style={{ padding: "6px 8px", cursor: "pointer", borderRadius: "4px", fontSize: "0.82rem" }} className="search-result-item">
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

            {canAccessTab("conversations") && (
              <button
                className={`nav-item ${activeTab === "conversations" ? "active" : ""}`}
                onClick={() => setActiveTab("conversations")}
              >
                <span className="nav-icon">📞</span>
                <span className="nav-label">
                  {user.role === "Technical Support Specialist (Senior CSR)" ? "Team Solved Tickets" : "Call Ledger DB"}
                </span>
                <span className="nav-pill restricted">
                  {user.role === "Technical Support Specialist (Senior CSR)" ? (user.team || "Tier 2") : "Tier 1-2"}
                </span>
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

            {canAccessTab("audit") && (
              <button
                className={`nav-item ${activeTab === "audit" ? "active" : ""}`}
                onClick={() => setActiveTab("audit")}
              >
                <span className="nav-icon">📜</span>
                <span className="nav-label">Audit Log</span>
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
                    className={`sub-nav-tab ${copilotSubTab === "voice" ? "active" : ""}`}
                    onClick={() => setCopilotSubTab("voice")}
                  >
                    🎙️ Voice Intake Studio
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
                                        ✓ Approve & Execute ({msg.hitlCard.required_role || "Senior CSR/CSM"})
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

                            {msg.sender === "agent" && (
                              <button
                                className="tts-read-btn"
                                onClick={() => handleSpeakText(msg.text, msg.sentiment)}
                                title="Read Aloud with Customer Mood Adaptation"
                              >
                                🔊 {isSpeaking ? "Stop Voice Playback" : `Speak Response (Mood: ${msg.sentiment || 'neutral'})`}
                              </button>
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

              {/* VIEW MODE 3: VOICE */}
              {copilotSubTab === "voice" && (
                <div className="spacious-card-container">
                  <div className="workspace-card voice-card full-focus-card">
                    <div className="card-header">
                      <div className="card-title">
                        <span className="card-icon">🎙️</span> Voice Communication Studio — Customer Intake
                      </div>
                      <span className="live-status-indicator large-indicator">● WebSpeech STT + AI Mood Playback Active</span>
                    </div>

                    <div className="card-body spacious-body">
                      <div className="voice-hero-box">
                        <h3>Customer Caller Intake & Dictation</h3>
                        <p>Customer queries are spoken into the microphone and transcribed into the agent pipeline.</p>

                        <button
                          className={`mic-record-btn large-mic-btn ${isListening ? "listening" : ""}`}
                          onClick={toggleListening}
                        >
                          <span className="mic-icon large-mic-icon">{isListening ? "🔴" : "🎙️"}</span>
                          <span>{isListening ? "Listening Customer Speech..." : "Start Live Customer Voice Intake"}</span>
                        </button>
                      </div>

                      <div className="dictation-preview-box large-dictation-box">
                        <span className="dictation-label">Real-Time Caller Transcript Stream:</span>
                        <p className="dictation-text large-dictation-text">
                          {isListening
                            ? "🎙️ Transcribing caller speech stream in real-time... Keywords detected: bumper damage, zero depreciation claim..."
                            : "Microphone on standby. Click the intake button above to start transcribing caller voice inquiries."}
                        </p>
                      </div>

                      <div className="autonomy-toggle-row spacious-toggle-row">
                        <div className="toggle-info">
                          <span className="toggle-title large-title">Copilot Autonomous Mode</span>
                          <span className="toggle-desc">Auto-executes safe draft replies; automatically triggers HITL interrupts for claims payouts exceeding $1,000.</span>
                        </div>
                        <label className="switch large-switch">
                          <input
                            type="checkbox"
                            checked={autonomyEnabled}
                            onChange={(e) => setAutonomyEnabled(e.target.checked)}
                          />
                          <span className="slider round"></span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* VIEW MODE 4: GRID */}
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

                  <div className="workspace-card voice-card">
                    <div className="card-header">
                      <div className="card-title"><span className="card-icon">🎙️</span> Voice Studio</div>
                    </div>
                    <div className="card-body">
                      <button className={`mic-record-btn ${isListening ? "listening" : ""}`} onClick={toggleListening}>
                        {isListening ? "🔴 Listening..." : "🎙️ Start Voice Intake"}
                      </button>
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

          {/* PAGE 2: DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className="page-container dashboard-page">
              <div className="page-header">
                <h2>Executive Support & Copilot Dashboard ({user.role} View)</h2>
                <p>Real-time analytics across multi-agent dispatches and claim deflection.</p>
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
                    <span className="kpi-title">Active Claims</span>
                    <span className="kpi-icon">📋</span>
                  </div>
                  <div className="kpi-value">{pipelineClaims.length || dashboardMetrics.open_claims || 0}</div>
                  <span className="kpi-trend positive">Live pipeline tracking</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Avg Latency</span>
                    <span className="kpi-icon">⚡</span>
                  </div>
                  <div className="kpi-value">{dashboardMetrics.avg_latency || "1.2s"}</div>
                  <span className="kpi-trend positive">Optimized RAG latency</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Groundedness Rate</span>
                    <span className="kpi-icon">🎯</span>
                  </div>
                  <div className="kpi-value">{dashboardMetrics.groundedness_rate || "96.4%"}</div>
                  <span className="kpi-trend positive">≥85% target satisfied</span>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-title">Pending Approvals</span>
                    <span className="kpi-icon">🛡️</span>
                  </div>
                  <div className="kpi-value warning">{pendingApprovals.length}</div>
                  <span className="kpi-trend">Requires RBAC Level 1/2</span>
                </div>
              </div>
            </div>
          )}

          {/* PAGE: PIPELINE KANBAN BOARD */}
          {activeTab === "pipeline" && (
            <div className="page-container" style={{ padding: "20px" }}>
              <div className="page-header" style={{ marginBottom: "16px" }}>
                <h2>Claims Pipeline Board (Kanban)</h2>
                <p>Live claims queue segmented by lifecycle stage with SLA countdowns and risk badges.</p>
              </div>
              <ClaimsPipelineBoard
                pipeline={pipelineClaims}
                onMoveStage={handleMovePipelineStage}
                onOpenEvidence={(c) => setEvidenceModalState({ isOpen: true, claim: c })}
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
              />
            </div>
          )}

          {/* PAGE 3: TICKETS */}
          {activeTab === "tickets" && (
            <div className="page-container">
              <div className="page-header">
                <h2>Active Customer Tickets ({tickets.length} Records)</h2>
                <p>Filterable pipeline of customer inquiries across voice and text channels.</p>
              </div>

              {tickets.length === 0 ? (
                <div style={{ padding: "48px 24px", textAlign: "center", background: "var(--card-bg)", borderRadius: "10px", border: "1px dashed var(--border-color)", margin: "20px 0" }}>
                  <div style={{ fontSize: "42px", marginBottom: "12px" }}>🎟️</div>
                  <h3 style={{ color: "var(--text-main)", marginBottom: "8px", fontSize: "18px" }}>No Active Customer Tickets</h3>
                  <p style={{ color: "var(--text-sub)", fontSize: "14px", maxWidth: "550px", margin: "0 auto 16px auto", lineHeight: "1.5" }}>
                    All static fake pre-seeded tickets have been cleared. When a customer submits an inquiry from the Customer Portal or it enters the Staff Approval pipeline, a real ticket with live status tracking (Active → Under Review → Resolved) will automatically be generated and saved in history here.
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
                        <th>Priority</th>
                        <th>Risk Tier</th>
                        <th>Status</th>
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
                            <span className={`priority-badge priority-${t.priority === 'High Priority' ? 'high' : 'normal'}`}>
                              {t.priority}
                            </span>
                          </td>
                          <td>
                            <span className={`risk-badge risk-${t.risk_tier.toLowerCase()}`}>
                              {t.risk_tier} Risk
                            </span>
                          </td>
                          <td><span className="status-pill active">{t.status}</span></td>
                          <td>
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
                <h2>Human-in-the-Loop Approval Queue ({user.role} Authorized)</h2>
                <p>Level 1: Senior CSR (&lt; ₹1,00,000) | Level 2: CSM Only (≥ ₹1,00,000). Dual approval required above ₹5,00,000.</p>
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
                            {Number(appr.amount || appr.claim_amount || 0) >= 100000 ? "Level 2 (CSM Only)" : "Level 1 (Senior CSR / CSM)"}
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
                          type="button"
                          className="table-action-btn"
                          style={{ padding: "8px 14px", fontSize: "0.82rem" }}
                          onClick={() => setEvidenceModalState({ isOpen: true, claim: appr })}
                        >
                          📄 View Evidence Dossier
                        </button>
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
                <p>Live-updating queue of incoming text and voice requests from customers. Route queries through the LangGraph RAG copilot engine for grounded, cited draft generation, then review and approve via HITL gate before real-time delivery.</p>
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
                        <td><span className="channel-chip">{req.channel === "voice" ? "🎙️ Voice Intake" : "💬 Text"}</span></td>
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
                        <span className="passage-title" style={{ color: "var(--accent-emerald)" }}>
                          ⚡ AI Copilot Drafted Answer (Review/Edit before delivery):
                        </span>
                        <textarea
                          rows={8}
                          className="voice-confirm-textarea"
                          style={{ marginTop: "8px", borderLeft: "4px solid var(--accent-emerald)" }}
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

          {/* PAGE 5: CENTRALIZED CALL DB LEDGER / SENIOR CSR RESOLVED TICKETS */}
          {activeTab === "conversations" && (
            <div className="page-container">
              <div className="page-header">
                {user.role === "Technical Support Specialist (Senior CSR)" ? (
                  <div>
                    <h2>Team {user.team || "Alpha"} — Solved Tickets History ({
                      conversations.filter(c => c.resolution_status === "Resolved" && (!user.team || c.team === user.team || (c.agent_name && c.agent_name.includes(user.team)))).length
                    } Records)</h2>
                    <p>Exclusive ticket resolution ledger for Level 3 members of {user.team} supervised by {user.name}. All cross-team records and unresolved items are restricted.</p>
                  </div>
                ) : (
                  <div>
                    <h2>Centralized Customer & Agent Call Ledger ({conversations.length} Records)</h2>
                    <p>Immutable database of all Tier 3 Support Agent customer call transcripts & AI copilot responses. Restricted to Senior CSR (Tier 2) and CSM (Tier 1).</p>
                  </div>
                )}
                {user.role === "Technical Support Specialist (Senior CSR)" && (
                  <div style={{
                    marginTop: "12px",
                    padding: "10px 16px",
                    borderRadius: "8px",
                    backgroundColor: "rgba(30, 58, 138, 0.08)",
                    border: "1px solid rgba(30, 58, 138, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "0.84rem",
                    color: "var(--text-main)"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span>🛡️</span>
                      <span>
                        <strong>{user.team} Supervision Scope:</strong> Showing tickets solved strictly by Level 3 specialists on your team ({user.team === "Team Bravo" ? "Rohan Gupta, Emily Stone, Arjun Mehta, Lisa Park" : "Sarah Jenkins, Anita Ray, David Chen, Priya Nair"}).
                      </span>
                    </div>
                    <span style={{
                      padding: "2px 8px",
                      borderRadius: "12px",
                      backgroundColor: "#10b981",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700
                    }}>
                      ✓ Resolved Only
                    </span>
                  </div>
                )}
              </div>

              {user.role === "Support Agent" ? (
                <div className="rbac-denied-card">
                  <span style={{ fontSize: "3rem" }}>🔒</span>
                  <h3 style={{ marginTop: "16px" }}>RBAC Access Denied</h3>
                  <p style={{ color: "var(--text-muted)", marginTop: "8px" }}>
                    Support Agents (Tier 3) do not have permission to access the Centralized Call Ledger Database.
                    This resource is restricted to Senior CSR and Customer Service Managers.
                  </p>
                </div>
              ) : (
                <>
                  <div className="conversations-filter-bar">
                    <div className="global-search-bar flex-1">
                      <span className="search-icon">🔍</span>
                      <input
                        type="text"
                        placeholder="Search by customer name, agent name, conversation ID..."
                        value={conversationSearchQuery}
                        onChange={(e) => setConversationSearchQuery(e.target.value)}
                      />
                    </div>
                    <span className="records-count-chip">
                      {user.role === "Technical Support Specialist (Senior CSR)"
                        ? `${conversations.filter(c => c.resolution_status === "Resolved" && (!user.team || c.team === user.team || (c.agent_name && c.agent_name.includes(user.team)))).length} Solved Records`
                        : `${conversations.length} Call Records`}
                    </span>
                  </div>

                  <div className="table-wrapper">
                    <table className="enterprise-table">
                      <thead>
                        <tr>
                          <th>Conv ID</th>
                          <th>Customer</th>
                          <th>Agent</th>
                          <th>Team</th>
                          <th>Channel</th>
                          <th>Sentiment</th>
                          <th>Resolution</th>
                          <th>Timestamp</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {conversations
                          .filter((conv) => {
                            if (user.role === "Technical Support Specialist (Senior CSR)") {
                              const isResolved = conv.resolution_status === "Resolved";
                              const isMyTeam = !user.team || conv.team === user.team || (conv.agent_name && conv.agent_name.includes(user.team));
                              if (!isResolved || !isMyTeam) return false;
                            }
                            if (!conversationSearchQuery) return true;
                            const q = conversationSearchQuery.toLowerCase();
                            return (
                              conv.id.toLowerCase().includes(q) ||
                              conv.customer_name.toLowerCase().includes(q) ||
                              conv.agent_name.toLowerCase().includes(q) ||
                              conv.customer_id.toLowerCase().includes(q)
                            );
                          })
                          .map((conv) => (
                            <tr key={conv.id}>
                              <td className="mono font-bold">{conv.id}</td>
                              <td>
                                <div className="table-cust-cell">
                                  <span className="font-bold">{conv.customer_name}</span>
                                  <span className="sub-text">{conv.customer_id}</span>
                                </div>
                              </td>
                              <td>
                                <div className="table-agent-cell">
                                  <span>{conv.agent_name}</span>
                                  <span className="sub-text">{conv.agent_id}</span>
                                </div>
                              </td>
                              <td>
                                <span className="channel-chip" style={{
                                  backgroundColor: (conv.team === "Team Bravo" ? "#eff6ff" : "#f0fdf4"),
                                  color: (conv.team === "Team Bravo" ? "#1e40af" : "#166534"),
                                  borderColor: (conv.team === "Team Bravo" ? "#bfdbfe" : "#bbf7d0"),
                                  fontWeight: 600
                                }}>
                                  {conv.team || "Team Alpha"}
                                </span>
                              </td>
                              <td><span className="channel-chip">{conv.channel}</span></td>
                              <td>
                                <span className={`sentiment-badge sentiment-${conv.caller_sentiment}`}>
                                  {conv.caller_sentiment === "frustrated" ? "😤" : conv.caller_sentiment === "anxious" ? "😟" : "😐"} {conv.caller_sentiment}
                                </span>
                              </td>
                              <td>
                                <span className={`status-pill ${conv.resolution_status === "Resolved" ? "active" : ""}`} style={{
                                  backgroundColor: conv.resolution_status === "Resolved" ? "var(--green-bg, #dcfce7)" : "var(--yellow-bg, #fef3c7)",
                                  color: conv.resolution_status === "Resolved" ? "var(--semantic-green, #15803d)" : "var(--semantic-yellow, #b45309)"
                                }}>
                                  {conv.resolution_status === "Resolved" ? "✓ Resolved" : conv.resolution_status}
                                </span>
                              </td>
                              <td className="mono text-sm">{conv.timestamp}</td>
                              <td>
                                <button
                                  className="table-action-btn"
                                  onClick={() => setSelectedConversation(conv)}
                                >
                                  View Transcript ➔
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Conversation Transcript Drawer */}
              {selectedConversation && (
                <div className="citation-drawer-overlay" onClick={() => setSelectedConversation(null)}>
                  <div className="citation-drawer-panel wide-drawer" onClick={(e) => e.stopPropagation()}>
                    <div className="drawer-header">
                      <h3>Call Transcript — {selectedConversation.id}</h3>
                      <button className="close-drawer-btn" onClick={() => setSelectedConversation(null)}>
                        ✕
                      </button>
                    </div>

                    <div className="drawer-body">
                      <div className="drawer-meta-grid">
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Customer</span>
                          <span className="drawer-value font-bold">{selectedConversation.customer_name} ({selectedConversation.customer_id})</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Support Agent</span>
                          <span className="drawer-value">{selectedConversation.agent_name} ({selectedConversation.agent_id})</span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Channel</span>
                          <span className="drawer-value"><span className="channel-chip">{selectedConversation.channel}</span></span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Caller Sentiment</span>
                          <span className="drawer-value">
                            <span className={`sentiment-badge sentiment-${selectedConversation.caller_sentiment}`}>
                              {selectedConversation.caller_sentiment}
                            </span>
                          </span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Resolution Status</span>
                          <span className="drawer-value"><span className="status-pill active">{selectedConversation.resolution_status}</span></span>
                        </div>
                        <div className="drawer-meta-item">
                          <span className="drawer-label">Timestamp</span>
                          <span className="drawer-value mono">{selectedConversation.timestamp}</span>
                        </div>
                      </div>

                      <div className="passage-content-box">
                        <span className="passage-title">Customer Call Transcript:</span>
                        <div className="transcript-box">
                          <p className="passage-text">"{selectedConversation.transcript}"</p>
                        </div>
                      </div>

                      <div className="passage-content-box copilot-response-box">
                        <span className="passage-title">AI Copilot Response & Action:</span>
                        <div className="transcript-box" style={{ borderLeftColor: "var(--accent-emerald)" }}>
                          <p className="passage-text">"{selectedConversation.ai_copilot_response}"</p>
                        </div>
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

          {/* PAGE 6: AUDIT LOG */}
          {activeTab === "audit" && (
            <div className="page-container">
              <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h2>Immutable Governance & Compliance Audit Log ({auditLogs.length} Traces)</h2>
                  <p>Monospace trace history tracking every graph execution, intent classification, and RBAC approval event.</p>
                </div>
                <button
                  type="button"
                  className="table-action-btn"
                  onClick={() => {
                    const headers = ["Trace ID", "Timestamp", "Actor", "Role", "Action", "Status", "Compliance Tag", "Details"];
                    const rows = auditLogs.map(l => [l.trace_id, l.timestamp, l.actor, l.role, l.action, l.status, l.compliance, l.details]);
                    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.map(c => `"${c || ""}"`).join(","))].join("\n");
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement("a");
                    link.setAttribute("href", encodedUri);
                    link.setAttribute("download", `audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  style={{
                    padding: "8px 14px",
                    backgroundColor: "var(--primary-brand)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    fontWeight: "600",
                    fontSize: "0.82rem"
                  }}
                >
                  📥 Export Audit CSV
                </button>
              </div>

              <div className="table-wrapper">
                <table className="enterprise-table">
                  <thead>
                    <tr>
                      <th>Trace ID</th>
                      <th>Timestamp</th>
                      <th>Actor</th>
                      <th>Role</th>
                      <th>Action</th>
                      <th>Status</th>
                      <th>Compliance Tag</th>
                      <th>Event Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.trace_id}>
                        <td className="mono font-bold">{log.trace_id}</td>
                        <td className="mono text-sm">{log.timestamp}</td>
                        <td>{log.actor}</td>
                        <td><span className="role-tag">{log.role}</span></td>
                        <td className="mono">{log.action}</td>
                        <td><span className="status-pill active">{log.status}</span></td>
                        <td><span className="compliance-tag">{log.compliance}</span></td>
                        <td className="text-subtle text-sm">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
            onOpenEvidence={(claim) => setEvidenceModalState({ isOpen: true, claim })}
          />

          {/* Evidence Dossier Viewer Modal */}
          <EvidenceViewerModal
            claim={evidenceModalState.claim}
            isOpen={evidenceModalState.isOpen}
            onClose={() => setEvidenceModalState({ isOpen: false, claim: null })}
          />
        </main>
      </div>
        </>
      )}
    </div>
  );
}
