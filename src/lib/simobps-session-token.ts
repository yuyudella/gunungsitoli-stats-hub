let simobpsSessionToken: string | null = null;
const STORAGE_KEY = "simobps_session_token";

export function setSimobpsSessionToken(token: string | null) {
  simobpsSessionToken = token;
  if (typeof window !== "undefined") {
    if (token) window.localStorage.setItem(STORAGE_KEY, token);
    else window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function getSimobpsSessionToken() {
  if (simobpsSessionToken) return simobpsSessionToken;
  if (typeof window === "undefined") return null;
  simobpsSessionToken = window.localStorage.getItem(STORAGE_KEY);
  return simobpsSessionToken;
}

export function clearSimobpsSessionToken() {
  setSimobpsSessionToken(null);
}