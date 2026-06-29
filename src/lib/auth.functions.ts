import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type Role = "admin" | "pengguna";

export interface SessionUser {
  username: string;
  nama_lengkap: string;
  role: Role;
}

export interface LoginResult extends SessionUser {
  sessionToken: string;
}

const DEMO_USERS: Record<string, { password: string; user: SessionUser }> = {
  admin: {
    password: "admin123",
    user: { username: "admin", nama_lengkap: "Administrator SIMOBPS", role: "admin" },
  },
  pengguna: {
    password: "pengguna123",
    user: { username: "pengguna", nama_lengkap: "Pegawai BPS", role: "pengguna" },
  },
};

export const getSession = createServerFn({ method: "GET" }).handler(async (): Promise<SessionUser | null> => {
  const { getRequestSession } = await import("./session.server");
  return getRequestSession();
});

const loginSchema = z.object({
  username: z.string().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const login = createServerFn({ method: "POST" })
  .inputValidator((data) => loginSchema.parse(data))
  .handler(async ({ data }): Promise<LoginResult> => {
    const entry = DEMO_USERS[data.username.toLowerCase()];
    if (!entry || entry.password !== data.password) {
      throw new Error("Username atau password salah");
    }
    const { createSessionToken, setSessionCookie } = await import("./session.server");
    const sessionToken = createSessionToken(entry.user);
    setSessionCookie(sessionToken);
    return { ...entry.user, sessionToken };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const { clearSessionCookie } = await import("./session.server");
  clearSessionCookie();
  return { ok: true };
});