import "dotenv/config";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  appendSubmission,
  convertLeadToCustomer,
  getDashboardSummary,
  isSheetsConfigured,
  listCustomers,
  listLeads,
  updateLead
} from "./sheets.js";
import { calculateEstimate } from "./python-estimate.js";
import { ValidationError, validateEstimateInput, validateLead, validateQuote } from "./validation.js";
import { authenticate, isAuthConfigured, isConfiguredEmployee, requireAuth, requireRoles } from "./auth.js";

const app = express();
const port = Number(process.env.PORT || 3001);
if (process.env.TRUST_PROXY_HOPS !== undefined) {
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 10) {
    throw new Error("TRUST_PROXY_HOPS must be an integer from 0 to 10.");
  }
  app.set("trust proxy", proxyHops);
}
const defaultAllowedOrigins = process.env.NODE_ENV === "production" ? "" : "http://localhost:5173";
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? defaultAllowedOrigins)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const thisDirectory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(thisDirectory, "..", "frontend", "dist");

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "https:", "data:"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
      imgSrc: ["'self'", "data:", "https://images.unsplash.com"],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"]
    }
  }
}));
app.use(cors((request, callback) => {
  const origin = request.get("origin");
  if (!origin) return callback(null, { origin: false });
  const sameOrigin = origin === `${request.protocol}://${request.get("host")}`;
  if (sameOrigin || allowedOrigins.includes(origin)) return callback(null, { origin });
  return callback(null, { origin: false });
}));
app.use(express.json({ limit: "100kb" }));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

app.get("/api/health", (_request, response) => {
  response.set("Cache-Control", "no-store");
  response.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    sheetsConfigured: isSheetsConfigured(),
    crmAuthConfigured: isAuthConfigured()
  });
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again later." }
});

app.post("/api/auth/login", loginLimiter, async (request, response) => {
  if (!isAuthConfigured()) {
    return response.status(503).json({ error: "CRM login is not configured on this server." });
  }
  try {
    const result = await authenticate(request.body?.email, request.body?.password);
    if (!result) return response.status(401).json({ error: "Email or password is incorrect." });
    return response.json(result);
  } catch (error) {
    console.error("[auth] Sign-in failed:", error);
    return response.status(503).json({ error: "Sign-in is temporarily unavailable." });
  }
});

app.get("/api/auth/me", requireAuth, (request, response) => {
  response.json({ user: request.user });
});

const crmRoles = ["SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE", "OPERATIONS_EMPLOYEE", "FINANCE_EMPLOYEE"];
const leadStatuses = [
  "New", "Contacted", "Interested", "Site Visit Scheduled", "Site Visit Completed",
  "Quotation Prepared", "Quotation Sent", "Negotiation", "Won", "Lost"
];

app.get("/api/admin/dashboard", requireAuth, requireRoles(...crmRoles), async (request, response) => {
  try {
    const assignedEmployee = request.user.role === "SALES_EMPLOYEE" || request.user.role === "OPERATIONS_EMPLOYEE"
      ? request.user.email
      : "";
    return response.json(await getDashboardSummary({ assignedEmployee }));
  } catch (error) {
    console.error("[crm] Dashboard query failed:", error);
    return response.status(503).json({ error: "CRM data is unavailable. Check Google Sheets setup and access." });
  }
});

app.get("/api/admin/leads", requireAuth, requireRoles("SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE"), async (request, response) => {
  try {
    const status = typeof request.query.status === "string" ? request.query.status : "";
    const search = typeof request.query.search === "string" ? request.query.search.slice(0, 100) : "";
    const assignedEmployee = request.user.role === "SALES_EMPLOYEE" ? request.user.email : "";
    return response.json({ leads: await listLeads({ status, search, assignedEmployee }) });
  } catch (error) {
    console.error("[crm] Lead list failed:", error);
    return response.status(503).json({ error: "Lead records are unavailable. Check Google Sheets setup and access." });
  }
});

app.patch("/api/admin/leads/:id", requireAuth, requireRoles("SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE"), async (request, response) => {
  const { status, notes, assignedEmployee } = request.body || {};
  if (status !== undefined && !leadStatuses.includes(status)) {
    return response.status(400).json({ error: "Choose a valid lead status." });
  }
  if (notes !== undefined && (typeof notes !== "string" || notes.length > 2000)) {
    return response.status(400).json({ error: "Lead notes must be 2,000 characters or fewer." });
  }
  if (assignedEmployee !== undefined && request.user.role !== "SUPER_ADMIN" && request.user.role !== "ADMIN") {
    return response.status(403).json({ error: "Only administrators can assign leads." });
  }
  if (assignedEmployee !== undefined && (typeof assignedEmployee !== "string" || assignedEmployee.length > 150)) {
    return response.status(400).json({ error: "Assigned employee must be 150 characters or fewer." });
  }
  if (assignedEmployee && !isConfiguredEmployee(assignedEmployee)) {
    return response.status(400).json({ error: "That employee email is not present in the CRM user configuration." });
  }
  try {
    const lead = await updateLead(request.params.id, {
      status,
      notes,
      assignedEmployee,
      performedBy: request.user.email,
      assignedTo: request.user.role === "SALES_EMPLOYEE" ? request.user.email : ""
    });
    return lead ? response.json({ lead }) : response.status(404).json({ error: "Lead not found." });
  } catch (error) {
    console.error("[crm] Lead update failed:", error);
    return response.status(503).json({ error: "The lead could not be updated. Check Google Sheets setup and access." });
  }
});

app.post("/api/admin/leads/:id/convert", requireAuth, requireRoles("SUPER_ADMIN", "ADMIN"), async (request, response) => {
  try {
    const result = await convertLeadToCustomer(request.params.id, request.user.email);
    if (result.error) return response.status(404).json({ error: result.error });
    return response.json({ customer: result.customer, existing: result.existing });
  } catch (error) {
    console.error("[crm] Lead conversion failed:", error);
    return response.status(503).json({ error: "The customer could not be saved. Check Google Sheets setup and access." });
  }
});

app.get("/api/admin/customers", requireAuth, requireRoles("SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE", "OPERATIONS_EMPLOYEE", "FINANCE_EMPLOYEE"), async (request, response) => {
  try {
    const search = typeof request.query.search === "string" ? request.query.search.slice(0, 100) : "";
    const assignedEmployee = request.user.role === "SALES_EMPLOYEE" || request.user.role === "OPERATIONS_EMPLOYEE"
      ? request.user.email
      : "";
    return response.json({ customers: await listCustomers({ search, assignedEmployee }) });
  } catch (error) {
    console.error("[crm] Customer list failed:", error);
    return response.status(503).json({ error: "Customer records are unavailable. Check Google Sheets setup and access." });
  }
});

app.post("/api/estimate", async (request, response) => {
  try {
    const input = validateEstimateInput(request.body);
    const estimate = await calculateEstimate(input);
    response.json({ estimate });
  } catch (error) {
    if (error instanceof ValidationError) {
      return response.status(400).json({ error: error.message });
    }
    console.error("[estimate] Calculation failed:", error);
    return response.status(500).json({ error: "The estimate could not be calculated. Please try again." });
  }
});

app.post("/api/leads", async (request, response) => {
  let submission;
  try {
    submission = validateLead(request.body);
  } catch (error) {
    if (error instanceof ValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
  if (process.env.DEFAULT_LEAD_ASSIGNEE && !isConfiguredEmployee(process.env.DEFAULT_LEAD_ASSIGNEE)) {
    return response.status(503).json({ error: "The configured lead assignee is not a configured CRM user." });
  }
  try {
    const saved = await appendSubmission(submission.type, submission.details);
    return response.status(201).json({ saved: true, range: saved.range });
  } catch (error) {
    console.error("[lead] Google Sheets write failed:", error);
    return response.status(503).json({ error: "Your request could not be saved right now. Please try again later." });
  }
});

app.post("/api/quotes", async (request, response) => {
  let submission;
  try {
    submission = validateQuote(request.body);
  } catch (error) {
    if (error instanceof ValidationError) return response.status(400).json({ error: error.message });
    throw error;
  }
  if (process.env.DEFAULT_LEAD_ASSIGNEE && !isConfiguredEmployee(process.env.DEFAULT_LEAD_ASSIGNEE)) {
    return response.status(503).json({ error: "The configured lead assignee is not a configured CRM user." });
  }
  try {
    const estimate = await calculateEstimate({
      monthlyBill: submission.details.monthlyBill,
      roofArea: submission.details.roofArea,
      propertyType: submission.details.propertyType,
      systemType: submission.details.systemType
    });
    const saved = await appendSubmission("quotation", submission.details, estimate);
    return response.status(201).json({ saved: true, estimate, range: saved.range });
  } catch (error) {
    console.error("[quotation] Submission failed:", error);
    return response.status(503).json({ error: "Your quotation could not be saved right now. Please try again later." });
  }
});

app.use("/api", (_request, response) => response.status(404).json({ error: "API endpoint not found." }));

app.use(express.static(frontendDirectory));
app.get(/.*/, (_request, response, next) => {
  response.sendFile(path.join(frontendDirectory, "index.html"), (error) => {
    if (error) next();
  });
});

app.use((error, _request, response, _next) => {
  console.error("[server] Request failed:", error);
  if (response.headersSent) return;
  const status = error instanceof SyntaxError ? 400 : 500;
  return response.status(status).json({ error: status === 400 ? "Invalid JSON request body." : "An unexpected server error occurred." });
});

export { app };
export default app;

const isMainModule = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  app.listen(port, () => {
    console.log(`Solar Suryaghar API listening on http://localhost:${port}`);
    if (!isSheetsConfigured()) {
      console.warn("Google Sheets is not configured. Add server-side credentials before accepting real enquiries.");
    }
    if (process.env.DEFAULT_LEAD_ASSIGNEE && !isConfiguredEmployee(process.env.DEFAULT_LEAD_ASSIGNEE)) {
      console.warn("DEFAULT_LEAD_ASSIGNEE must match an active account in the CRM user configuration.");
    }
  });
}
