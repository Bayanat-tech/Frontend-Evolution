// Verification tokens remain in this tab only until submission or expiry.
// Passwords are never stored. The server still validates token expiry and use.
const storageKey = "bayanat.registration.verification";
const maxAge = 24 * 60 * 60 * 1000;
type VerificationStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const validToken = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

export function clearRegistrationVerification(storage?: VerificationStorage): void {
  try { storage?.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
}

export function registrationVerificationToken(hash: string, storage?: VerificationStorage, now = Date.now()): string {
  if (hash) {
    const token = hash.replace(/^#/, "").trim();
    if (!validToken(token)) { clearRegistrationVerification(storage); return ""; }
    try { storage?.setItem(storageKey, JSON.stringify({ token, expiresAt: now + maxAge })); } catch { /* The current link still works without storage. */ }
    return token;
  }
  try {
    const saved = JSON.parse(storage?.getItem(storageKey) || "null");
    if (validToken(saved?.token) && Number.isFinite(saved.expiresAt) && saved.expiresAt > now && saved.expiresAt <= now + maxAge) return saved.token;
  } catch { /* An invalid cache must not prevent requesting a new link. */ }
  clearRegistrationVerification(storage);
  return "";
}
