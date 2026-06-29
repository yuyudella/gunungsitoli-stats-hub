import { createMiddleware } from "@tanstack/react-start";
import type { CustomFetch } from "@tanstack/react-start";
import { getSimobpsSessionToken } from "./simobps-session-token";

export const includeSimobpsCredentials = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = getSimobpsSessionToken();
  const customFetch: CustomFetch = (url, init) => {
    return fetch(url, { ...init, credentials: "include" });
  };
  return next({
    headers: token ? { "x-simobps-session": token } : {},
    fetch: customFetch,
  });
});
