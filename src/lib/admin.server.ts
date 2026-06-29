import { getCookie } from "@tanstack/react-start/server";

const COOKIE_NAME = "simobps_session";

export interface AdminSession {
  username: string;
  role: "admin" | "pengguna";
}

function decode(value: string): AdminSession | null {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (parsed && (parsed.role === "admin" || parsed.role === "pengguna")) {
      return { username: parsed.username, role: parsed.role };
    }
    return null;
  } catch {
    return null;
  }
}

export function getCookieSession(): AdminSession | null {
  const raw = getCookie(COOKIE_NAME);
  if (!raw) return null;
  return decode(raw);
}

export function requireAdmin(): AdminSession {
  const s = getCookieSession();
  if (!s) throw new Error("Tidak terautentikasi");
  if (s.role !== "admin") throw new Error("Khusus administrator");
  return s;
}