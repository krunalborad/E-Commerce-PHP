// Generate or retrieve a UUID session ID for the cart
export function getSessionId(): string {
  const STORAGE_KEY = "luxe_market_session_id";
  let sessionId = localStorage.getItem(STORAGE_KEY);
  
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, sessionId);
  }
  
  return sessionId;
}
