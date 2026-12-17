import test from "node:test";
import assert from "node:assert/strict";
import { ValidationError, validateEstimateInput, validateLead, validateQuote } from "./validation.js";

test("estimate input rejects unsupported property types and invalid dimensions", () => {
  assert.throws(() => validateEstimateInput({
    monthlyBill: 4500,
    roofArea: 500,
    propertyType: "Other",
    systemType: "On-Grid Solar"
  }), ValidationError);
  assert.throws(() => validateEstimateInput({
    monthlyBill: 4500,
    roofArea: 40,
    propertyType: "Residential",
    systemType: "On-Grid Solar"
  }), /Roof area/);
});

test("callback leads require consent and a valid Indian mobile number", () => {
  const details = { fullName: "A Customer", mobile: "5123456789", pincode: "712405", monthlyBill: 3500, consent: true };
  assert.throws(() => validateLead({ type: "callback", details }), /mobile number/);
  assert.throws(() => validateLead({ type: "callback", details: { ...details, mobile: "9876543210", consent: false } }), /agree to be contacted/);
  assert.equal(validateLead({ type: "callback", details: { ...details, mobile: "9876543210" } }).type, "callback");
});

test("quotation requires matching customer details, estimate, and consent", () => {
  const details = {
    fullName: "A Customer",
    mobile: "9876543210",
    email: "customer@example.com",
    pincode: "712405",
    address: "10 Green Road",
    district: "Hooghly",
    state: "West Bengal",
    monthlyBill: 4500,
    roofArea: 500,
    propertyType: "Residential",
    systemType: "On-Grid Solar",
    consent: true
  };
  assert.equal(validateQuote({ details, estimate: { capacityKw: 4 } }).details.fullName, "A Customer");
  assert.throws(() => validateQuote({ details: { ...details, consent: false }, estimate: { capacityKw: 4 } }), /agree to be contacted/);
});
