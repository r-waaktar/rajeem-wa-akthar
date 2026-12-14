import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";
import type { StaffRole } from "@/types/database";

export const STAFF_COOKIE_NAME = "rajeem_staff_session";
export const CUSTOMER_COOKIE_NAME = "rajeem_customer_session";

const STAFF_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const CUSTOMER_TTL_SECONDS = 24 * 60 * 60; // 24 hours

export interface StaffSession {
  staffId: string;
  role: StaffRole;
  fullName: string;
  exp: number;
}

export interface CustomerSession {
  customerId: string;
  exp: number;
}

// --- Secret Management ---
const globalForAuth = globalThis as unknown as {
  __rajeemAuthSecret?: string;
  __rajeemRateLimits?: Map<string, { count: number; resetAt: number; lockedUntil?: number }>;
};

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  if (globalForAuth.__rajeemAuthSecret) {
    return globalForAuth.__rajeemAuthSecret;
  }

  // Derive deterministic server secret if env var is set, otherwise persist a generated secret in writable data dir
  const envSeed =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";
  if (envSeed) {
    const derived = crypto
      .createHmac("sha256", "rajeem-wa-akthar-session-v1")
      .update(envSeed)
      .digest("hex");
    globalForAuth.__rajeemAuthSecret = derived;
    return derived;
  }

  const dirs = [path.join(process.cwd(), "data"), path.join(os.tmpdir(), "rajeem-wa-akthar-data")];
  for (const dir of dirs) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const secretFile = path.join(dir, ".auth-secret");
      if (fs.existsSync(secretFile)) {
        const existing = fs.readFileSync(secretFile, "utf8").trim();
        if (existing.length >= 32) {
          globalForAuth.__rajeemAuthSecret = existing;
          return existing;
        }
      }
      const generated = crypto.randomBytes(32).toString("hex");
      fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 0o600 });
      globalForAuth.__rajeemAuthSecret = generated;
      return generated;
    } catch {
      // try next directory
    }
  }

  const fallback = crypto.randomBytes(32).toString("hex");
  globalForAuth.__rajeemAuthSecret = fallback;
  return fallback;
}

// --- Password / PIN / OTP Hashing ---
export function isHashedSecret(value: string): boolean {
  return value.startsWith("scrypt$") && value.split("$").length === 3;
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain.trim(), salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(
  plain: string,
  stored: string
): { ok: boolean; needsUpgrade: boolean } {
  const candidate = plain.trim();
  if (!candidate || !stored) return { ok: false, needsUpgrade: false };

  if (isHashedSecret(stored)) {
    const [, salt, hashHex] = stored.split("$");
    try {
      const derived = crypto.scryptSync(candidate, salt, 32);
      const expected = Buffer.from(hashHex, "hex");
      if (derived.length !== expected.length) return { ok: false, needsUpgrade: false };
      return { ok: crypto.timingSafeEqual(derived, expected), needsUpgrade: false };
    } catch {
      return { ok: false, needsUpgrade: false };
    }
  }

  // Legacy plaintext transition (auto-upgraded on first verify / write)
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(stored.trim(), "utf8");
  if (a.length !== b.length) return { ok: false, needsUpgrade: false };
  const ok = crypto.timingSafeEqual(a, b);
  return { ok, needsUpgrade: ok };
}

// --- HMAC Token Signing & Verification ---
function signToken(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken<T extends { exp?: number }>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
    if (typeof data.exp !== "number" || Date.now() / 1000 > data.exp) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const map: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      map[key] = decodeURIComponent(val);
    } catch {
      map[key] = val;
    }
  }
  return map;
}

export function getStaffSessionFromRequest(request: Request): StaffSession | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const session = verifyToken<StaffSession>(cookies[STAFF_COOKIE_NAME]);
  if (!session || !session.staffId || !session.role) return null;
  return session;
}

export function getCustomerSessionFromRequest(request: Request): CustomerSession | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const session = verifyToken<CustomerSession>(cookies[CUSTOMER_COOKIE_NAME]);
  if (!session || !session.customerId) return null;
  return session;
}

function isSecureCookie(request?: Request): boolean {
  if (process.env.NODE_ENV === "production") {
    if (request) {
      const proto = request.headers.get("x-forwarded-proto") || new URL(request.url).protocol;
      return proto.startsWith("https");
    }
    return true;
  }
  return false;
}

export function attachStaffCookie(
  res: NextResponse,
  staff: { id: string; role: StaffRole; fullName: string },
  request?: Request
): void {
  const exp = Math.floor(Date.now() / 1000) + STAFF_TTL_SECONDS;
  const token = signToken({
    staffId: staff.id,
    role: staff.role,
    fullName: staff.fullName,
    exp,
  } satisfies StaffSession);

  res.cookies.set(STAFF_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(request),
    path: "/",
    maxAge: STAFF_TTL_SECONDS,
  });
}

export function attachCustomerCookie(
  res: NextResponse,
  customerId: string,
  request?: Request
): void {
  const exp = Math.floor(Date.now() / 1000) + CUSTOMER_TTL_SECONDS;
  const token = signToken({
    customerId,
    exp,
  } satisfies CustomerSession);

  res.cookies.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(request),
    path: "/",
    maxAge: CUSTOMER_TTL_SECONDS,
  });
}

export function clearAuthCookies(res: NextResponse, scope: "staff" | "customer" | "all"): void {
  if (scope === "staff" || scope === "all") {
    res.cookies.set(STAFF_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  }
  if (scope === "customer" || scope === "all") {
    res.cookies.set(CUSTOMER_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  }
}

// --- Server-Side Rate Limiting ---
function getRateLimitStore() {
  if (!globalForAuth.__rajeemRateLimits) {
    globalForAuth.__rajeemRateLimits = new Map();
  }
  return globalForAuth.__rajeemRateLimits;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "local";
}

export function checkRateLimit(
  key: string,
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
  const store = getRateLimitStore();
  const now = Date.now();
  const entry = store.get(key);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (entry.resetAt < now) {
    store.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = now + windowMs;
    return { allowed: false, retryAfterSec: Math.ceil(windowMs / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAttempt(
  key: string,
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000
): void {
  const store = getRateLimitStore();
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = now + windowMs;
  }
}

export function resetRateLimit(key: string): void {
  getRateLimitStore().delete(key);
}
