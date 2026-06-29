import { createMiddleware } from "@tanstack/react-start";

const STORAGE_KEY = "simobps_session_token";

export const attachSimobpsSession = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
  return next({
    headers: token ? { "x-simobps-session": token } : {},
  });
});
