import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { authenticate, isAuthConfigured, requireRoles, verifyToken } from "./auth.js";

test("admin login issues an expiring role-bearing token", async () => {
  const original = {
    email: process.env.ADMIN_EMAIL,
    hash: process.env.ADMIN_PASSWORD_HASH,
    secret: process.env.JWT_SECRET
  };
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash("safe-test-password", 4);
  process.env.JWT_SECRET = "test-only-signing-secret-that-is-long-enough";

  try {
    assert.equal(isAuthConfigured(), true);
    assert.equal(await authenticate("admin@example.com", "wrong-password"), null);
    const result = await authenticate(" ADMIN@example.com ", "safe-test-password");
    assert.equal(result.user.role, "SUPER_ADMIN");
    assert.equal(verifyToken(result.token).email, "admin@example.com");
  } finally {
    if (original.email === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = original.email;
    if (original.hash === undefined) delete process.env.ADMIN_PASSWORD_HASH; else process.env.ADMIN_PASSWORD_HASH = original.hash;
    if (original.secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = original.secret;
  }
});

test("CRM login remains disabled without a valid password hash", () => {
  const original = {
    email: process.env.ADMIN_EMAIL,
    hash: process.env.ADMIN_PASSWORD_HASH,
    secret: process.env.JWT_SECRET,
    users: process.env.CRM_USERS_JSON
  };
  delete process.env.CRM_USERS_JSON;
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD_HASH = "not-a-password-hash";
  process.env.JWT_SECRET = "test-only-signing-secret-that-is-long-enough";
  try {
    assert.equal(isAuthConfigured(), false);
  } finally {
    if (original.email === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = original.email;
    if (original.hash === undefined) delete process.env.ADMIN_PASSWORD_HASH; else process.env.ADMIN_PASSWORD_HASH = original.hash;
    if (original.secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = original.secret;
    if (original.users === undefined) delete process.env.CRM_USERS_JSON; else process.env.CRM_USERS_JSON = original.users;
  }
});

test("role middleware rejects restricted actions and accepts permitted roles", () => {
  const middleware = requireRoles("SUPER_ADMIN", "ADMIN");
  let nextCalled = false;
  const response = {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  middleware({ user: { role: "SALES_EMPLOYEE" } }, response, () => { nextCalled = true; });
  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);

  middleware({ user: { role: "ADMIN" } }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
