import { useState } from "react";

import { logout } from "../api.js";
import Connections from "./Connections.jsx";
import Timeline from "./Timeline.jsx";

export default function Home({ user, onLoggedOut }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeConnection, setActiveConnection] = useState(null);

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

  if (activeConnection) {
    return (
      <Timeline
        user={user}
        connection={activeConnection}
        onBack={() => setActiveConnection(null)}
        onLogout={handleLogout}
        loggingOut={loading}
        logoutError={error}
      />
    );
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
        <Connections user={user} onOpenTimeline={setActiveConnection} />
      </section>
    </main>
  );
}
