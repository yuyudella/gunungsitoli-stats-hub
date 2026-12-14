import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SessionUser } from "./auth.types";

export type { Role, SessionUser } from "./auth.types";

export const getSession = createServerFn({ method: "GET" }).handler(async (): Promise<SessionUser | null> => {
  const { resolveRequestSession } = await import("./auth.server");
  return resolveRequestSession();
});

const loginSchema = z.object({
  username: z.string().min(1, "Username atau email wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const login = createServerFn({ method: "POST" })
  .inputValidator((data) => loginSchema.parse(data))
  .handler(async ({ data }): Promise<SessionUser> => {
    const { authenticateUser } = await import("./auth.server");
    const user = await authenticateUser(data.username, data.password);
    const { createSessionToken, setSessionCookie } = await import("./session.server");
    setSessionCookie(createSessionToken(user));
    return user;
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const { clearSessionCookie } = await import("./session.server");
  clearSessionCookie();
  return { ok: true };
});
