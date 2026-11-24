// Helpers for calling the Flask API through the Vite /api proxy.
// The session lives in an HttpOnly cookie, so requests stay same-origin and
// never handle tokens directly.

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Could not reach the server. Is the backend running?", 0);
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error || `Request failed (${response.status})`, response.status);
  }
  return data;
}

// Resolves when the backend and its database are reachable; throws otherwise.
export const checkHealth = () => request("/health");

// Auth endpoints (implemented by the backend auth routes).
export const signup = (username, password, timezone) =>
  request("/auth/signup", { method: "POST", body: { username, password, timezone } });

export const login = (username, password) =>
  request("/auth/login", { method: "POST", body: { username, password } });

export const logout = () => request("/auth/logout", { method: "POST" });

// Returns the logged-in user, or null when nobody is logged in.
export async function getCurrentUser() {
  try {
    return await request("/auth/me");
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

// Returns { pending_received, pending_sent, accepted }, each a list of
// { id, status, created_at, requester: {id, username}, recipient: {id, username} }.
export const listConnections = () => request("/connections");

export const sendInvite = (username) =>
  request("/connections", { method: "POST", body: { username } });

export const acceptInvite = (id) => request(`/connections/${id}/accept`, { method: "POST" });

export const declineInvite = (id) => request(`/connections/${id}/decline`, { method: "POST" });

export const removeConnection = (id) => request(`/connections/${id}`, { method: "DELETE" });

export const listUpdates = (connectionId) =>
  request(`/connections/${connectionId}/updates`);

export const postUpdate = (connectionId, body) =>
  request(`/connections/${connectionId}/updates`, { method: "POST", body: { body } });

export const editUpdate = (id, body) =>
  request(`/updates/${id}`, { method: "PUT", body: { body } });

export const deleteUpdate = (id) => request(`/updates/${id}`, { method: "DELETE" });
