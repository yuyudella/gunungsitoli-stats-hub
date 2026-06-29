import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";

export type Role = "admin" | "pengguna";

export interface SessionUser {
  username: string;
  nama_lengkap: string;
  role: Role;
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

const COOKIE_NAME = "simobps_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function encode(user: SessionUser): string {
  return Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
}
function decode(value: string): SessionUser | null {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (parsed && typeof parsed.username === "string" && (parsed.role === "admin" || parsed.role === "pengguna")) {
      return parsed as SessionUser;
    }
    return null;
  } catch {
    return null;
  }
}

export const getSession = createServerFn({ method: "GET" }).handler(async (): Promise<SessionUser | null> => {
  const raw = getCookie(COOKIE_NAME);
  if (!raw) return null;
  return decode(raw);
});

const loginSchema = z.object({
  username: z.string().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const login = createServerFn({ method: "POST" })
  .inputValidator((data) => loginSchema.parse(data))
  .handler(async ({ data }): Promise<SessionUser> => {
    const entry = DEMO_USERS[data.username.toLowerCase()];
    if (!entry || entry.password !== data.password) {
      throw new Error("Username atau password salah");
    }
    setCookie(COOKIE_NAME, encode(entry.user), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
      secure: true,
    });
    return entry.user;
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  setCookie(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: true,
  });
  return { ok: true };
});