export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const cleanString = (value) => typeof value === "string" ? value.trim() : "";
const validMobile = (value) => /^[6-9]\d{9}$/.test(cleanString(value));
const validPincode = (value) => /^\d{6}$/.test(cleanString(value));
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanString(value));

function requireNumber(value, label, minimum, maximum = 5_000_000) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new ValidationError(`${label} must be between ${minimum} and ${maximum}.`);
  }
  return number;
}

function requireText(value, label, minimum = 1, maximum = 300) {
  const text = cleanString(value);
  if (text.length < minimum || text.length > maximum) {
    throw new ValidationError(`${label} is required and must be no longer than ${maximum} characters.`);
  }
  return text;
}

function validateConsent(details) {
  if (details.consent !== true) {
    throw new ValidationError("Please agree to be contacted before submitting.");
  }
}

function validateContact(details) {
  requireText(details.fullName, "Full name", 2, 100);
  if (!validMobile(details.mobile)) throw new ValidationError("Enter a valid 10-digit Indian mobile number.");
  if (!validEmail(details.email)) throw new ValidationError("Enter a valid email address.");
  if (!validPincode(details.pincode)) throw new ValidationError("Enter a valid 6-digit pincode.");
  requireText(details.address, "Property address", 4, 300);
  requireText(details.district, "District", 2, 100);
  requireText(details.state, "State", 2, 100);
  requireNumber(details.monthlyBill, "Monthly bill", 500);
}

export function validateEstimateInput(value) {
  if (!isRecord(value)) throw new ValidationError("Estimate details are required.");
  const allowedTypes = ["Residential", "Commercial", "Industrial"];
  if (!allowedTypes.includes(value.propertyType)) {
    throw new ValidationError("Choose a valid property type.");
  }
  const systems = ["On-Grid Solar", "Off-Grid Solar", "Hybrid Solar", "Not Sure / Need Guidance"];
  if (!systems.includes(value.systemType)) {
    throw new ValidationError("Choose a valid solar system type.");
  }
  return {
    monthlyBill: requireNumber(value.monthlyBill, "Monthly bill", 500),
    roofArea: requireNumber(value.roofArea, "Roof area", 50, 1_000_000),
    propertyType: value.propertyType,
    systemType: value.systemType
  };
}

export function validateLead(value) {
  if (!isRecord(value) || !isRecord(value.details)) {
    throw new ValidationError("Lead details are required.");
  }
  const { type, details } = value;
  if (type !== "callback" && type !== "site_visit") {
    throw new ValidationError("Choose a valid enquiry type.");
  }
  validateConsent(details);

  if (type === "callback") {
    requireText(details.fullName, "Full name", 2, 100);
    if (!validMobile(details.mobile)) throw new ValidationError("Enter a valid 10-digit Indian mobile number.");
    if (!validPincode(details.pincode)) throw new ValidationError("Enter a valid 6-digit pincode.");
    requireNumber(details.monthlyBill, "Monthly bill", 500);
  } else {
    validateContact(details);
    const visitDate = cleanString(details.preferredVisitDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate) || visitDate < new Date().toISOString().slice(0, 10)) {
      throw new ValidationError("Choose a valid upcoming site visit date.");
    }
  }
  return { type, details };
}

export function validateQuote(value) {
  if (!isRecord(value) || !isRecord(value.details) || !isRecord(value.estimate)) {
    throw new ValidationError("Quotation details and estimate are required.");
  }
  const { details, estimate } = value;
  validateConsent(details);
  validateContact(details);
  validateEstimateInput({
    propertyType: details.propertyType,
    systemType: details.systemType,
    monthlyBill: details.monthlyBill,
    roofArea: details.roofArea
  });
  if (!validEmail(details.email)) throw new ValidationError("Enter a valid email address.");
  requireNumber(details.roofArea, "Roof area", 50, 1_000_000);
  if (!Number.isFinite(Number(estimate.capacityKw)) || Number(estimate.capacityKw) < 1) {
    throw new ValidationError("Calculate a valid estimate before submitting.");
  }
  if (details.whatsapp && !validMobile(details.whatsapp)) {
    throw new ValidationError("Enter a valid 10-digit WhatsApp number.");
  }
  return { details, estimate };
}
