export const STEP_UP_MS = 5 * 60_000;
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60_000;
export const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60_000;
export const LOGIN_RATE_LIMIT_MAX_FAIL = 5;
export function proofIsValid(proof: { userId: string; sessionId: string; expiresAt: number }, userId: string, sessionId: string, now: number) {
  return proof.userId === userId && proof.sessionId === sessionId && proof.expiresAt > now;
}
export function isLoginRateLimited(failedAttempts: number, sourceIp: string | null | undefined) {
  return Boolean(sourceIp) && failedAttempts >= LOGIN_RATE_LIMIT_MAX_FAIL;
}
export function recoverySessionAllowed(methods: { method: string }[]) {
  return methods.some((entry) => entry.method === "recovery");
}
export function recoveryTokenHash(search: string) {
  const params = new URLSearchParams(search);
  const tokenHash = params.get("token_hash");
  return params.get("type") === "recovery" && tokenHash?.trim() ? tokenHash : null;
}
export type RecoveryCallback =
  | { kind: "token_hash"; tokenHash: string }
  | { kind: "pkce"; code: string }
  | { kind: "session"; accessToken: string; refreshToken: string }
  | { kind: "error" }
  | null;
export function parseRecoveryCallback(search: string, hash: string): RecoveryCallback {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  if (query.has("error") || query.has("error_description") || fragment.has("error") || fragment.has("error_description")) {
    return { kind: "error" };
  }
  const tokenHash = recoveryTokenHash(search);
  if (tokenHash) return { kind: "token_hash", tokenHash };
  const code = query.get("code")?.trim();
  if (code) return { kind: "pkce", code };
  if (fragment.get("type") === "recovery") {
    const accessToken = fragment.get("access_token")?.trim();
    const refreshToken = fragment.get("refresh_token")?.trim();
    if (accessToken && refreshToken) return { kind: "session", accessToken, refreshToken };
  }
  return null;
}
export function accessTokenHasRecoveryMethod(accessToken: string) {
  const payload = accessToken.split(".")[1];
  if (!payload) return false;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const parsed: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    if (!parsed || typeof parsed !== "object" || !("amr" in parsed) || !Array.isArray(parsed.amr)) return false;
    const methods = parsed.amr.filter((entry): entry is { method: string } =>
      Boolean(entry) && typeof entry === "object" && "method" in entry && typeof entry.method === "string",
    );
    return recoverySessionAllowed(methods);
  } catch {
    return false;
  }
}
export function canRestoreTrash(deletedAt: string, now: number) {
  return now - new Date(deletedAt).getTime() < TRASH_RETENTION_MS;
}