export function isOfflineError(error: unknown) {
  const code =
    typeof error === "object" && error && "code" in error ? String(error.code) : "";
  return [
    "unavailable",
    "firestore/unavailable",
    "auth/network-request-failed",
    "network-request-failed",
  ].includes(code);
}
