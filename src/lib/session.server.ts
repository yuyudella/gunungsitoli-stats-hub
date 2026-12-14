import { createHmac, timingSafeEqual } from "crypto";
import { getCookie, getRequestHeader, setCookie } from "@tanstack/react-start/server";
import type { SessionUser } from "./auth.types";

const COOKIE_NAME = "simobps_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

export type SimobpsSessionUser = SessionUser;

interface SessionPayload extends SimobpsSessionUser {
  iat: number;
  exp: number;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function fromBase64Url(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

function getSessionSecret(): string {
  return process.env.SIMOBPS_SESSION_SECRET || process.env.SESSION_SECRET || "simobps-dev-session-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function normalizeUser(value: unknown): SimobpsSessionUser | null {
  if (!value || typeof value !== "object") return null;
  const parsed = value as Partial<SimobpsSessionUser>;
  if (
    typeof parsed.id === "string" &&
    typeof parsed.username === "string" &&
    typeof parsed.email === "string" &&
    typeof parsed.nama_lengkap === "string" &&
    (parsed.role === "admin" || parsed.role === "pengguna")
  ) {
    return {
      id: parsed.id,
      username: parsed.username,
      email: parsed.email,
      nama_lengkap: parsed.nama_lengkap,
      role: parsed.role,
    };
  }
  return null;
}

export function createSessionToken(user: SimobpsSessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = base64Url(JSON.stringify({ ...user, iat: now, exp: now + COOKIE_MAX_AGE } satisfies SessionPayload));
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string): SimobpsSessionUser | null {
  try {
    const [payload, signature] = token.split(".");
    if (payload && signature) {
      if (!safeEqual(signature, sign(payload))) return null;
      const parsed = JSON.parse(fromBase64Url(payload)) as Partial<SessionPayload>;
      if (typeof parsed.exp === "number" && parsed.exp < Math.floor(Date.now() / 1000)) return null;
      return normalizeUser(parsed);
    }

    // Backward compatibility for sessions created before signed tokens were added.
    return normalizeUser(JSON.parse(fromBase64Url(token)));
  } catch {
    return null;
  }
}

export function setSessionCookie(token: string): void {
  setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "none",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    secure: true,
  });
}

export function clearSessionCookie(): void {
  setCookie(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "none",
    path: "/",
    maxAge: 0,
    secure: true,
  });
}

export function getRequestSession(): SimobpsSessionUser | null {
  const cookieToken = getCookie(COOKIE_NAME);
  const headerToken = getRequestHeader("x-simobps-session") ?? "";
  const rawCookieHeader = getRequestHeader("cookie") ?? "";
  const headerCookieToken = rawCookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
  const token = cookieToken || headerCookieToken || headerToken;
  return token ? verifySessionToken(token) : null;
}