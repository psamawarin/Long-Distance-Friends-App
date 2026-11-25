import { useState } from "react";

import { logout } from "../api.js";
import Connections from "./Connections.jsx";
import Timeline from "./Timeline.jsx";

// The logged-in area: the Connections page, or one connection's Timeline.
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

  const logoutProps = { onLogout: handleLogout, loggingOut: loading, logoutError: error };

  if (activeConnection) {
    return (
      <Timeline
        user={user}
        connection={activeConnection}
        onBack={() => setActiveConnection(null)}
        {...logoutProps}
      />
    );
  }

  return (
    <Connections user={user} onOpenTimeline={setActiveConnection} {...logoutProps} />
  );
}
