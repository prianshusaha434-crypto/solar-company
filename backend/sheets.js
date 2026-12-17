import { randomUUID } from "node:crypto";
import { google } from "googleapis";

const leadHeaders = [
  "Submitted at", "Submission type", "Customer name", "Mobile", "Email", "Pincode",
  "District", "Property type", "Monthly bill (INR)", "Estimated capacity (kW)",
  "Estimated cost (INR)", "All submitted details (JSON)", "Record ID", "Lead status",
  "Assigned employee", "Updated at", "Enquiry source", "Converted customer ID", "Possible duplicate"
];
const customerHeaders = [
  "Customer ID", "Customer number", "Created at", "Lead ID", "Full name", "Mobile",
  "Email", "Customer type", "Address", "City / District", "State", "Pincode",
  "Monthly bill (INR)", "Customer status", "Assigned employee", "Details (JSON)"
];
const headerPromises = new Map();
const leadsTab = () => process.env.GOOGLE_SHEETS_TAB || "Leads";
const quoteTab = (name) => `'${name.replace(/'/g, "''")}'`;
const spreadsheetId = () => process.env.GOOGLE_SHEETS_SPREADSHEET_ID;

export class SheetsNotConfiguredError extends Error {
  constructor(message = "Google Sheets is not configured.") {
    super(message);
    this.name = "SheetsNotConfiguredError";
  }
}

export function isSheetsConfigured() {
  return Boolean(spreadsheetId() && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
}

function sheetsClient() {
  if (!isSheetsConfigured()) throw new SheetsNotConfiguredError();
  let credentials;
  try {
    credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  } catch (error) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.", { cause: error });
  }
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });
  return google.sheets({ version: "v4", auth });
}

async function ensureTab(sheets, name, headers) {
  const existing = headerPromises.get(name);
  if (existing) return existing;

  const pending = (async () => {
    const metadata = await sheets.spreadsheets.get({
      spreadsheetId: spreadsheetId(),
      fields: "sheets.properties.title"
    });
    const exists = metadata.data.sheets?.some((sheet) => sheet.properties?.title === name);
    if (!exists) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: spreadsheetId(),
        requestBody: { requests: [{ addSheet: { properties: { title: name } } }] }
      });
    }

    const current = await sheets.spreadsheets.values.get({
      spreadsheetId: spreadsheetId(),
      range: `${quoteTab(name)}!A1`
    });
    if (!current.data.values?.length) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: spreadsheetId(),
        range: `${quoteTab(name)}!A1`,
        valueInputOption: "RAW",
        requestBody: { values: [headers] }
      });
    } else if (name === leadsTab()) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: spreadsheetId(),
        range: `${quoteTab(name)}!M1:S1`,
        valueInputOption: "RAW",
        requestBody: { values: [headers.slice(12)] }
      });
    }
  })();
  headerPromises.set(name, pending);
  try {
    await pending;
  } catch (error) {
    headerPromises.delete(name);
    throw error;
  }
}

async function appendRow(name, headers, row, range = "A:Z") {
  const sheets = sheetsClient();
  await ensureTab(sheets, name, headers);
  const result = await sheets.spreadsheets.values.append({
    spreadsheetId: spreadsheetId(),
    range: `${quoteTab(name)}!${range}`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] }
  });
  return { range: result.data.updates?.updatedRange || "" };
}

function serializedDetails(details, estimate, activityHistory = [], possibleDuplicate = false) {
  const json = JSON.stringify({ details, estimate: estimate || null, activityHistory, possibleDuplicate });
  if (json.length > 40_000) throw new Error("Submission details exceed the Google Sheets cell size limit.");
  return json;
}

export async function appendSubmission(type, details, estimate, metadata = {}) {
  const id = metadata.id || randomUUID();
  const createdAt = new Date().toISOString();
  const normalizedPhone = String(details.mobile || "").replace(/\D/g, "").slice(-10);
  const existingLeads = normalizedPhone ? await listLeads() : [];
  const possibleDuplicate = normalizedPhone
    ? existingLeads.some((lead) => String(lead.mobile || "").replace(/\D/g, "").slice(-10) === normalizedPhone)
    : false;
  const defaultAssignee = process.env.DEFAULT_LEAD_ASSIGNEE || "";
  const row = [
    createdAt,
    type,
    details.fullName || "",
    details.mobile || "",
    details.email || "",
    details.pincode || "",
    details.district || "",
    details.propertyType || details.customerType || "",
    details.monthlyBill ?? "",
    estimate?.capacityKw ?? "",
    estimate?.totalCost ?? "",
    serializedDetails(details, estimate, [{
      type: "Enquiry submitted",
      description: `${type === "site_visit" ? "Site visit" : type === "quotation" ? "Quotation" : "Callback"} enquiry received`,
      performedBy: "Website",
      createdAt
    }], possibleDuplicate),
    id,
    type === "quotation" ? "Quotation Prepared" : type === "site_visit" ? "Site Visit Scheduled" : "New",
    defaultAssignee,
    createdAt,
    metadata.source || "Website",
    "",
    possibleDuplicate ? "Review" : ""
  ];
  const result = await appendRow(leadsTab(), leadHeaders, row, "A:S");
  return { ...result, id, possibleDuplicate };
}

function decodeLead(row, rowNumber) {
  let saved = {};
  try {
    saved = JSON.parse(row[11] || "{}");
  } catch (error) {
    console.error(`[sheets] Could not parse submission JSON at row ${rowNumber}:`, error);
  }
  const details = saved.details || {};
  return {
    id: row[12] || `legacy:${rowNumber}`,
    rowNumber,
    submittedAt: row[0] || "",
    type: row[1] || "",
    fullName: row[2] || details.fullName || "",
    mobile: row[3] || details.mobile || "",
    email: row[4] || details.email || "",
    pincode: row[5] || details.pincode || "",
    district: row[6] || details.district || "",
    propertyType: row[7] || details.propertyType || details.customerType || "",
    monthlyBill: row[8] || details.monthlyBill || "",
    estimatedCapacityKw: row[9] || saved.estimate?.capacityKw || "",
    estimatedCost: row[10] || saved.estimate?.totalCost || "",
    details,
    estimate: saved.estimate || null,
    activityHistory: Array.isArray(saved.activityHistory) ? saved.activityHistory : [],
    possibleDuplicate: saved.possibleDuplicate === true || row[18] === "Review",
    status: row[13] || (row[1] === "quotation" ? "Quotation Prepared" : "New"),
    assignedEmployee: row[14] || "",
    updatedAt: row[15] || row[0] || "",
    source: row[16] || "Website",
    convertedCustomerId: row[17] || ""
  };
}

export async function listLeads({ status = "", search = "", assignedEmployee = "" } = {}) {
  const sheets = sheetsClient();
  await ensureTab(sheets, leadsTab(), leadHeaders);
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: spreadsheetId(),
    range: `${quoteTab(leadsTab())}!A2:R`
  });
  const query = search.trim().toLocaleLowerCase();
  return (result.data.values || [])
    .map((row, index) => decodeLead(row, index + 2))
    .filter((lead) => !assignedEmployee || lead.assignedEmployee.toLowerCase() === assignedEmployee.toLowerCase())
    .filter((lead) => !status || lead.status === status)
    .filter((lead) => !query || [lead.fullName, lead.mobile, lead.email, lead.pincode, lead.district]
      .some((value) => String(value).toLocaleLowerCase().includes(query)))
    .reverse();
}

export async function listCustomers({ search = "", assignedEmployee = "" } = {}) {
  const sheets = sheetsClient();
  await ensureTab(sheets, "Customers", customerHeaders);
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: spreadsheetId(),
    range: "'Customers'!A2:O"
  });
  const query = search.trim().toLocaleLowerCase();
  return (result.data.values || []).map((row, index) => ({
    id: row[0] || "",
    customerNumber: row[1] || "",
    createdAt: row[2] || "",
    leadId: row[3] || "",
    fullName: row[4] || "",
    mobile: row[5] || "",
    email: row[6] || "",
    customerType: row[7] || "",
    address: row[8] || "",
    district: row[9] || "",
    state: row[10] || "",
    pincode: row[11] || "",
    monthlyBill: row[12] || "",
    status: row[13] || "Active",
    assignedEmployee: row[14] || "",
    rowNumber: index + 2
  })).filter((customer) => !assignedEmployee || customer.assignedEmployee.toLowerCase() === assignedEmployee.toLowerCase())
    .filter((customer) => !query || [
    customer.fullName, customer.mobile, customer.email, customer.pincode, customer.district
  ].some((value) => String(value).toLocaleLowerCase().includes(query))).reverse();
}

export async function updateLead(id, { status, notes, assignedEmployee, performedBy, assignedTo = "" }) {
  const leads = await listLeads({ assignedEmployee: assignedTo });
  const lead = leads.find((item) => item.id === id);
  if (!lead) return null;
  const sheets = sheetsClient();
  const updatedAt = new Date().toISOString();
  const updatedDetails = { ...lead.details };
  if (typeof notes === "string") updatedDetails.notes = notes;
  const activityHistory = [...lead.activityHistory];
  const addActivity = (type, description, metadata = {}) => activityHistory.push({
    type,
    description,
    metadata,
    performedBy: performedBy || "",
    createdAt: updatedAt
  });
  if (status && status !== lead.status) addActivity("Status changed", `${lead.status} → ${status}`, { oldStatus: lead.status, newStatus: status });
  if (typeof notes === "string") addActivity("Note updated", notes);
  if (assignedEmployee && assignedEmployee !== lead.assignedEmployee) addActivity("Lead assigned", `Assigned to ${assignedEmployee}`);
  const updates = [{
    range: `${quoteTab(leadsTab())}!L${lead.rowNumber}`,
    values: [[serializedDetails(updatedDetails, lead.estimate, activityHistory)]]
  }, {
    range: `${quoteTab(leadsTab())}!M${lead.rowNumber}:R${lead.rowNumber}`,
    values: [[lead.id, status || lead.status, assignedEmployee ?? lead.assignedEmployee, updatedAt, lead.source, lead.convertedCustomerId]]
  }];
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: spreadsheetId(),
    requestBody: { valueInputOption: "RAW", data: updates }
  });
  return {
    ...lead,
    status: status || lead.status,
    details: updatedDetails,
    activityHistory,
    assignedEmployee: assignedEmployee ?? lead.assignedEmployee,
    updatedAt
  };
}

export async function convertLeadToCustomer(id, performedBy) {
  const leads = await listLeads();
  const lead = leads.find((item) => item.id === id);
  if (!lead) return { error: "Lead not found." };
  if (lead.convertedCustomerId) {
    const customers = await listCustomers();
    const linked = customers.find((customer) => customer.id === lead.convertedCustomerId);
    if (linked) return { customer: linked, existing: true };
  }

  const customers = await listCustomers();
  const normalizedPhone = (value) => String(value || "").replace(/\D/g, "").slice(-10);
  const existing = customers.find((customer) => normalizedPhone(customer.mobile) === normalizedPhone(lead.mobile));
  const customerId = existing?.id || randomUUID();
  let customer = existing;

  if (!existing) {
    const createdAt = new Date().toISOString();
    const details = lead.details;
    const customerNumber = `SS-${createdAt.slice(0, 10).replace(/-/g, "")}-${customerId.slice(0, 6).toUpperCase()}`;
    const row = [
      customerId, customerNumber, createdAt, lead.id, lead.fullName, lead.mobile, lead.email,
      lead.propertyType, details.address || "", lead.district, details.state || "",
      lead.pincode, lead.monthlyBill, "Active", lead.assignedEmployee, JSON.stringify(details)
    ];
    await appendRow("Customers", customerHeaders, row);
    customer = {
      id: customerId, customerNumber, createdAt, leadId: lead.id, fullName: lead.fullName,
      mobile: lead.mobile, email: lead.email, customerType: lead.propertyType,
      address: details.address || "", district: lead.district, state: details.state || "",
      pincode: lead.pincode, monthlyBill: lead.monthlyBill, status: "Active",
      assignedEmployee: lead.assignedEmployee
    };
  }

  const updatedAt = new Date().toISOString();
  const activityHistory = [...lead.activityHistory, {
    type: "Converted to customer",
    description: `Linked to ${customer.customerNumber || customer.id}`,
    metadata: { customerId },
    performedBy: performedBy || "",
    createdAt: updatedAt
  }];
  const sheets = sheetsClient();
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: spreadsheetId(),
    requestBody: {
      valueInputOption: "RAW",
      data: [{
        range: `${quoteTab(leadsTab())}!L${lead.rowNumber}`,
        values: [[serializedDetails(lead.details, lead.estimate, activityHistory)]]
      }, {
        range: `${quoteTab(leadsTab())}!M${lead.rowNumber}:R${lead.rowNumber}`,
        values: [[lead.id, "Won", lead.assignedEmployee, updatedAt, lead.source, customerId]]
      }]
    }
  });
  return { customer, existing: Boolean(existing) };
}

export async function getDashboardSummary({ assignedEmployee = "" } = {}) {
  const [leads, customers] = await Promise.all([
    listLeads({ assignedEmployee }),
    listCustomers({ assignedEmployee })
  ]);
  return {
    totalLeads: leads.length,
    newLeads: leads.filter((lead) => lead.status === "New").length,
    activeLeads: leads.filter((lead) => !["Won", "Lost"].includes(lead.status)).length,
    activeCustomers: customers.filter((customer) => customer.status === "Active").length,
    siteVisitRequests: leads.filter((lead) => lead.type === "site_visit" && lead.status === "Site Visit Scheduled").length,
    quotationRequests: (await readQuotationCount())
  };
}

async function readQuotationCount() {
  const sheets = sheetsClient();
  await ensureTab(sheets, leadsTab(), leadHeaders);
  const result = await sheets.spreadsheets.values.get({
    spreadsheetId: spreadsheetId(),
    range: `${quoteTab(leadsTab())}!B2:B`
  });
  return (result.data.values || []).filter((row) => row[0] === "quotation").length;
}
