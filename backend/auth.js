import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const roles = new Set(["SUPER_ADMIN", "ADMIN", "SALES_EMPLOYEE", "OPERATIONS_EMPLOYEE", "FINANCE_EMPLOYEE"]);
const issuer = "solar-suryaghar";

function signingSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters.");
  }
  return secret;
}

function configuredUsers() {
  if (process.env.CRM_USERS_JSON) {
    let users;
    try {
      users = JSON.parse(process.env.CRM_USERS_JSON);
    } catch (error) {
      throw new Error("CRM_USERS_JSON is not valid JSON.", { cause: error });
    }
    if (!Array.isArray(users)) throw new Error("CRM_USERS_JSON must be a JSON array.");
    return users.map((user) => ({
      email: String(user.email || "").trim().toLowerCase(),
      name: String(user.name || "").trim(),
      passwordHash: String(user.passwordHash || ""),
      role: String(user.role || ""),
      active: user.active !== false
    }));
  }
  return [{
    email: String(process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
    name: "Administrator",
    passwordHash: String(process.env.ADMIN_PASSWORD_HASH || ""),
    role: "SUPER_ADMIN",
    active: true
  }];
}

export function isAuthConfigured() {
  try {
    signingSecret();
    return configuredUsers().some((user) =>
      user.email && /^\$2[aby]\$/.test(user.passwordHash) && roles.has(user.role)
    );
  } catch {
    return false;
  }
}

export function isConfiguredEmployee(email) {
  if (!isAuthConfigured()) return false;
  return configuredUsers().some((user) => user.active && user.email === String(email || "").trim().toLowerCase());
}

export async function authenticate(email, password) {
  if (!isAuthConfigured()) throw new Error("CRM login is not configured.");
  if (typeof email !== "string" || typeof password !== "string") return null;

  const normalizedEmail = email.trim().toLowerCase();
  const user = configuredUsers().find((candidate) =>
    candidate.email === normalizedEmail && candidate.active && roles.has(candidate.role)
  );
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;

  const profile = { email: user.email, name: user.name || user.email, role: user.role };
  const token = jwt.sign(profile, signingSecret(), {
    algorithm: "HS256",
    expiresIn: "8h",
    issuer
  });
  return { token, user: profile };
}

export function verifyToken(token) {
  return jwt.verify(token, signingSecret(), {
    algorithms: ["HS256"],
    issuer
  });
}

export function requireAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
  if (!match) return response.status(401).json({ error: "Please sign in to access the CRM." });
  try {
    request.user = verifyToken(match[1]);
    return next();
  } catch {
    return response.status(401).json({ error: "Your session is invalid or expired. Please sign in again." });
  }
}

export function requireRoles(...allowedRoles) {
  return (request, response, next) => {
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      return response.status(403).json({ error: "You do not have permission to perform this action." });
    }
    return next();
  };
}
