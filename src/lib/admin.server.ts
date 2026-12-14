import type { SessionUser } from "./auth.types";
import { resolveRequestSession } from "./auth.server";

export type AdminSession = SessionUser;

export function getCookieSession(): Promise<AdminSession | null> {
  return resolveRequestSession();
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getCookieSession();
  if (!session) throw new Error("Sesi berakhir atau akun nonaktif. Silakan masuk kembali.");
  if (session.role !== "admin" && session.role !== "pengguna") {
    throw new Error("Anda tidak memiliki hak akses.");
  }
  return session;
}

export async function requireStrictAdmin(): Promise<AdminSession> {
  const session = await getCookieSession();
  if (!session) throw new Error("Sesi berakhir atau akun nonaktif. Silakan masuk kembali.");
  if (session.role !== "admin") {
    throw new Error("Anda tidak memiliki izin untuk mengakses fitur ini.");
  }
  return session;
}
