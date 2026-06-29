let simobpsSessionToken: string | null = null;

export function setSimobpsSessionToken(token: string | null) {
  simobpsSessionToken = token;
}

export function getSimobpsSessionToken() {
  return simobpsSessionToken;
}

export function clearSimobpsSessionToken() {
  simobpsSessionToken = null;
}