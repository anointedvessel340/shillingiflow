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
export function canRestoreTrash(deletedAt: string, now: number) {
  return now - new Date(deletedAt).getTime() < TRASH_RETENTION_MS;
}