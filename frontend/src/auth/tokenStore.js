let accessToken = null;
const listeners = new Set();

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
  listeners.forEach(fn => {
    try { fn(accessToken); } catch {}
  });
}

export function clearAccessToken() {
  setAccessToken(null);
}

export function onTokenChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
