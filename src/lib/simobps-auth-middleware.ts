import { createMiddleware } from "@tanstack/react-start";
import type { CustomFetch } from "@tanstack/react-start";

export const includeSimobpsCredentials = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const customFetch: CustomFetch = (url, init) => {
    return fetch(url, { ...init, credentials: "include" });
  };
  return next({
    fetch: customFetch,
  });
});
