import { useEffect, useState } from "react";
import { adminRequest } from "./admin-api.js";

const STATUSES = [
  "New", "Contacted", "Interested", "Site Visit Scheduled", "Site Visit Completed",
  "Quotation Prepared", "Quotation Sent", "Negotiation", "Won", "Lost"
];
const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-IN") : "—";
const formatMoney = (value) => value === "" || value == null ? "—" : `₹${Number(value).toLocaleString("en-IN")}`;

function Login({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    try {
      const session = await adminRequest("/api/auth/login", "", {
        method: "POST",
        body: JSON.stringify({ email: values.email, password: values.password })
      });
      onLogin(session);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="crm-login">
      <a href="/" className="crm-login-brand"><span className="brand-mark"><span>☀</span><i /></span><span>Solar <strong>Suryaghar</strong></span></a>
      <form className="crm-login-card" onSubmit={submit}>
        <p className="eyebrow">SECURE TEAM ACCESS</p>
        <h1>Sign in to your CRM</h1>
        <p>Use your administrator-provisioned account to manage enquiries and customers.</p>
        <label className="field"><span className="field-label">Work email</span><input type="email" name="email" autoComplete="username" required maxLength="254" /></label>
        <label className="field"><span className="field-label">Password</span><input type="password" name="password" autoComplete="current-password" required maxLength="200" /></label>
        <button className="button button-green" disabled={busy}>{busy ? "Signing in…" : "Sign in"} <span aria-hidden="true">→</span></button>
        {error && <p className="feedback error" role="alert">{error}</p>}
        <a href="/" className="crm-back-link">← Back to the website</a>
      </form>
    </main>
  );
}

function Metric({ label, value, note }) {
  return <article className="crm-metric"><span>{label}</span><strong>{value ?? "—"}</strong><small>{note}</small></article>;
}

function LeadsTable({ leads, role, savingId, onStatus, onConvert, onSaveNotes, onAssign }) {
  if (!leads.length) return <div className="crm-empty"><span>⌕</span><h3>No leads found</h3><p>Try changing your search or status filter.</p></div>;
  return (
    <div className="crm-table-scroll">
      <table className="crm-table">
        <thead><tr><th>Lead</th><th>Contact</th><th>Enquiry</th><th>Bill</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td><strong>{lead.fullName || "Unnamed enquiry"}</strong><small>{formatDate(lead.submittedAt)} · {lead.source}</small>{lead.possibleDuplicate && <small className="crm-duplicate-flag">Possible duplicate · review</small>}</td>
              <td><a href={`tel:${lead.mobile}`}>{lead.mobile || "—"}</a><small>{lead.email || `PIN ${lead.pincode || "—"}`}</small></td>
              <td><span className="crm-type">{lead.type === "site_visit" ? "Site visit" : lead.type === "quotation" ? "Quotation" : "Callback"}</span><small>{lead.district || lead.details?.address || "—"}</small></td>
              <td>{formatMoney(lead.monthlyBill)}</td>
              <td>
                <select aria-label={`Status for ${lead.fullName}`} value={lead.status} disabled={savingId === lead.id || savingId === "*" || lead.status === "Won"} onChange={(event) => onStatus(lead, event.target.value)}>
                  {STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
                {lead.assignedEmployee && <small>Assigned: {lead.assignedEmployee}</small>}
              </td>
              <td>
                <div className="crm-row-actions">
                  {["SUPER_ADMIN", "ADMIN"].includes(role) && !lead.convertedCustomerId && <button className="crm-action-button" type="button" disabled={savingId === lead.id || savingId === "*"} onClick={() => onConvert(lead)}>{savingId === lead.id || savingId === "*" ? "Saving…" : "Convert"}</button>}
                  <details className="crm-details">
                    <summary>Details</summary>
                    <div className="crm-details-content">
                      <p><strong>Address:</strong> {lead.details?.address || "Not provided"}</p>
                      <p><strong>Message:</strong> {lead.details?.message || lead.details?.notes || "—"}</p>
                      {lead.type === "site_visit" && <p><strong>Requested date:</strong> {lead.details?.preferredVisitDate || "—"} <span className="crm-note">Request only; confirmation required.</span></p>}
                      {lead.activityHistory?.length > 0 && <details className="crm-history"><summary>Activity history ({lead.activityHistory.length})</summary><ul>{[...lead.activityHistory].reverse().map((activity, index) => <li key={`${activity.createdAt}-${index}`}><strong>{activity.type}</strong><span>{activity.description}</span><small>{formatDate(activity.createdAt)} · {activity.performedBy || "Website"}</small></li>)}</ul></details>}
                      <label className="field"><span className="field-label">Internal note</span><textarea rows="3" maxLength="2000" defaultValue={lead.details?.notes || ""} id={`note-${lead.id}`} /></label>
                      <button className="button button-green crm-small-button" type="button" onClick={() => onSaveNotes(lead, document.getElementById(`note-${lead.id}`)?.value || "")}>Save note</button>
                      {["SUPER_ADMIN", "ADMIN"].includes(role) && <form className="crm-assign" onSubmit={(event) => { event.preventDefault(); onAssign(lead, new FormData(event.currentTarget).get("assignedEmployee")); }}>
                        <label className="field"><span className="field-label">Assign to (employee email)</span><input name="assignedEmployee" type="email" maxLength="150" defaultValue={lead.assignedEmployee} required /></label>
                        <button className="button button-outline crm-small-button">Assign</button>
                      </form>}
                    </div>
                  </details>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomersTable({ customers }) {
  if (!customers.length) return <div className="crm-empty"><span>⌂</span><h3>No customers yet</h3><p>Convert a qualified lead to add a customer record.</p></div>;
  return (
    <div className="crm-table-scroll">
      <table className="crm-table">
        <thead><tr><th>Customer</th><th>Contact</th><th>Property</th><th>Monthly bill</th><th>Status</th></tr></thead>
        <tbody>{customers.map((customer) => (
          <tr key={customer.id}>
            <td><strong>{customer.fullName}</strong><small>{customer.customerNumber}</small></td>
            <td><a href={`tel:${customer.mobile}`}>{customer.mobile}</a><small>{customer.email || "—"}</small></td>
            <td>{customer.customerType || "—"}<small>{[customer.district, customer.state].filter(Boolean).join(", ")}</small></td>
            <td>{formatMoney(customer.monthlyBill)}</td>
            <td><span className="crm-status-pill">{customer.status}</span></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem("crm-token") || "");
  const [user, setUser] = useState(null);
  const [verifying, setVerifying] = useState(Boolean(sessionStorage.getItem("crm-token")));
  const [section, setSection] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const pageSize = 10;
  const sections = ["SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE"].includes(user?.role)
    ? [["dashboard", "▦", "Overview"], ["leads", "◉", "Leads"], ["customers", "⌂", "Customers"]]
    : [["dashboard", "▦", "Overview"], ["customers", "⌂", "Customers"]];

  function signOut() {
    sessionStorage.removeItem("crm-token");
    setToken("");
    setUser(null);
  }

  useEffect(() => {
    if (!token) {
      setVerifying(false);
      return;
    }
    let active = true;
    adminRequest("/api/auth/me", token).then((result) => {
      if (active) setUser(result.user);
    }).catch(() => {
      if (active) signOut();
    }).finally(() => {
      if (active) setVerifying(false);
    });
    return () => { active = false; };
  }, [token]);

  async function loadCurrent() {
    if (!token || !user) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (section === "dashboard") {
        const [summary, leadResult] = await Promise.all([
          adminRequest("/api/admin/dashboard", token),
          adminRequest("/api/admin/leads", token)
        ]);
        setDashboard(summary);
        setLeads(leadResult.leads);
      } else if (section === "leads") {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (status) params.set("status", status);
        const result = await adminRequest(`/api/admin/leads?${params}`, token);
        setLeads(result.leads);
      } else if (section === "customers") {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        const result = await adminRequest(`/api/admin/customers?${params}`, token);
        setCustomers(result.customers);
      }
    } catch (loadError) {
      if (loadError.status === 401) signOut();
      else setError(loadError.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadCurrent, 250);
    return () => clearTimeout(timer);
  }, [token, user, section, search, status]);

  async function mutateLead(lead, action, successMessage) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await loadCurrent();
      setMessage(successMessage);
    } catch (mutationError) {
      setError(mutationError.message);
    } finally {
      setBusy(false);
    }
  }

  function handleLogin(session) {
    sessionStorage.setItem("crm-token", session.token);
    setToken(session.token);
    setUser(session.user);
    setSection("dashboard");
  }

  if (verifying) return <main className="crm-loading"><span className="crm-spinner" /> Verifying secure session…</main>;
  if (!token || !user) return <Login onLogin={handleLogin} />;

  const visibleLeads = section === "dashboard" ? leads.slice(0, 5) : leads.slice(page * pageSize, (page + 1) * pageSize);
  const pages = Math.max(1, Math.ceil(leads.length / pageSize));
  const title = section === "dashboard" ? "Operations overview" : section === "leads" ? "Lead management" : "Customer directory";

  return (
    <div className="crm-layout">
      <aside className="crm-sidebar">
        <a href="/" className="crm-sidebar-brand"><span className="brand-mark"><span>☀</span><i /></span><span>Solar <strong>Suryaghar</strong></span></a>
        <p className="crm-side-label">WORKSPACE</p>
        <nav className="crm-side-nav" aria-label="CRM sections">
          {sections.map(([key, icon, label]) => (
            <button type="button" key={key} className={section === key ? "selected" : ""} onClick={() => { setSection(key); setPage(0); setSearch(""); setStatus(""); }}>
              <span aria-hidden="true">{icon}</span>{label}{key === "leads" && dashboard?.newLeads > 0 && <small>{dashboard.newLeads}</small>}
            </button>
          ))}
        </nav>
        <div className="crm-sidebar-bottom"><a href="/" className="crm-website-link">↗ View website</a><p>Google Sheets workspace</p></div>
      </aside>
      <main className="crm-main">
        <header className="crm-topbar">
          <div className="crm-breadcrumb"><span>CRM</span><span>/</span><strong>{title}</strong></div>
          <div className="crm-user"><span className="crm-avatar">{(user.name || user.email).slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.role.replaceAll("_", " ")}</small></div><button type="button" onClick={signOut}>Sign out</button></div>
        </header>
        <div className="crm-content">
          <div className="crm-page-heading"><div><p className="eyebrow">SOLAR SURYAGHAR · CRM</p><h1>{title}</h1><p>{section === "dashboard" ? "Live counts from your Google Sheets records." : section === "leads" ? "Review enquiries, update progress, and convert qualified leads." : "Customers created from qualified leads."}</p></div><button type="button" className="button button-outline crm-refresh" onClick={loadCurrent} disabled={busy}>{busy ? "Loading…" : "↻ Refresh"}</button></div>
          {error && <p className="feedback error" role="alert">{error}</p>}
          {message && <p className="feedback success" role="status">{message}</p>}
          {section === "dashboard" && <>
            <div className="crm-metrics">
              <Metric label="All enquiries" value={dashboard?.totalLeads} note="Website callback and site visit" />
              <Metric label="New enquiries" value={dashboard?.newLeads} note="Awaiting first contact" />
              <Metric label="Active leads" value={dashboard?.activeLeads} note="Not yet won or lost" />
              <Metric label="Customers" value={dashboard?.activeCustomers} note="Active customer records" />
              <Metric label="Quote requests" value={dashboard?.quotationRequests} note="Preliminary estimate requests" />
            </div>
            <section className="crm-panel">            <div className="crm-panel-heading"><div><h2>Recent enquiries</h2><p>Latest website submissions</p></div><button className="crm-link-button" onClick={() => setSection("leads")}>All leads →</button></div><LeadsTable leads={visibleLeads} role={user.role} savingId={busy ? "*" : ""} onStatus={(lead, nextStatus) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) }), "Lead status updated.")} onConvert={(lead) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}/convert`, token, { method: "POST", body: JSON.stringify({}) }), "Lead converted to a customer.")} onSaveNotes={(lead, notes) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ notes }) }), "Lead note saved.")} onAssign={(lead, assignedEmployee) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ assignedEmployee }) }), "Lead assignment updated.")} /></section>
          </>}
          {section === "leads" && <>
            <section className="crm-panel">
              <div className="crm-toolbar"><label className="crm-search"><span aria-hidden="true">⌕</span><input aria-label="Search leads" placeholder="Search name, phone, email or pincode" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></label><select aria-label="Filter leads by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="">All statuses</option>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></div>
              <LeadsTable leads={visibleLeads} role={user.role} savingId={busy ? "*" : ""} onStatus={(lead, nextStatus) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) }), "Lead status updated.")} onConvert={(lead) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}/convert`, token, { method: "POST", body: JSON.stringify({}) }), "Lead converted to a customer.")} onSaveNotes={(lead, notes) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ notes }) }), "Lead note saved.")} onAssign={(lead, assignedEmployee) => mutateLead(lead, () => adminRequest(`/api/admin/leads/${encodeURIComponent(lead.id)}`, token, { method: "PATCH", body: JSON.stringify({ assignedEmployee }) }), "Lead assignment updated.")} />
              <div className="crm-pagination"><span>{leads.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, leads.length)} of ${leads.length} leads` : "0 leads"}</span><div><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page + 1} of {pages}</span><button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button></div></div>
            </section>
          </>}
          {section === "customers" && <section className="crm-panel"><div className="crm-toolbar"><label className="crm-search"><span aria-hidden="true">⌕</span><input aria-label="Search customers" placeholder="Search name, phone, email or pincode" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div><CustomersTable customers={customers} /></section>}
          <p className="crm-data-note">CRM records are read from Google Sheets. Changes are saved to the configured workbook; the sheet service account must have Editor access.</p>
        </div>
      </main>
    </div>
  );
}
