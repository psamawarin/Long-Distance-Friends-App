import { useState } from "react";

import { logout } from "../api.js";

export default function Home({ user, onLoggedOut }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setError("");
    setLoading(true);
    try {
      await logout();
      onLoggedOut();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <main className="card">
      <header className="home-header">
        <h1>Hi, {user.username}</h1>
        <button type="button" onClick={handleLogout} disabled={loading}>
          {loading ? "Logging out…" : "Log out"}
        </button>
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      <section>
        <h2>Your info</h2>
        <dl>
          <dt>Username</dt>
          <dd>{user.username}</dd>
          <dt>Time zone</dt>
          <dd>{user.timezone}</dd>
        </dl>
      </section>

      <section>
        <h2>Connections</h2>
        {/* Filled in once the connections API exists (PLAN.md steps 4–5). */}
        <p className="muted">No connections yet.</p>
      </section>
    </main>
  );
}
