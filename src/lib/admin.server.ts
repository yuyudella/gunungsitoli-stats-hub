import { getRequestSession } from "./session.server";

export interface AdminSession {
  username: string;
  role: "admin" | "pengguna";
}

export function getCookieSession(): AdminSession | null {
  const session = getRequestSession();
  return session ? { username: session.username, role: session.role } : null;
}

export function requireAdmin(): AdminSession {
  const s = getCookieSession();
  if (!s) throw new Error("Tidak terautentikasi");
  if (s.role !== "admin") throw new Error("Khusus administrator");
  return s;
}