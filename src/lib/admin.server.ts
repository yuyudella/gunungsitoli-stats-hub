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
  // Phase 3A: Admin & Viewer (pengguna) keduanya boleh menjalankan sinkronisasi
  // dan membaca diagnostik. Pembatasan konfigurasi diatur di lapisan UI.
  if (s.role !== "admin" && s.role !== "pengguna") {
    throw new Error("Khusus administrator");
  }
  return s;
}

export function requireStrictAdmin(): AdminSession {
  const s = getCookieSession();
  if (!s) throw new Error("Tidak terautentikasi");
  if (s.role !== "admin") {
    throw new Error("Anda tidak memiliki izin untuk mengakses halaman ini.");
  }
  return s;
}