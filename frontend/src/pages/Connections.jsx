import { useEffect, useState } from "react";

import {
  acceptInvite,
  declineInvite,
  listConnections,
  removeConnection,
  sendInvite,
} from "../api.js";

export default function Connections({ user }) {
  const [connections, setConnections] = useState([]);
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function loadConnections() {
    try {
      setConnections(await listConnections());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadConnections();
  }, []);

  async function performAction(action, successMessage, onSuccess) {
    setError("");
    setNotice("");
    setActionLoading(true);
    try {
      await action();
      onSuccess?.();
      setNotice(successMessage);
      await loadConnections();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function handleInvite(event) {
    event.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) return;

    return performAction(
      () => sendInvite(trimmedUsername),
      "Invite sent.",
      () => setUsername(""),
    );
  }

  function handleRemove(connection) {
    if (!window.confirm("Remove this connection?")) return;

    return performAction(
      () => removeConnection(connection.id),
      "Connection removed.",
    );
  }

  const receivedInvites = connections.filter(
    (connection) => connection.status === "pending" && connection.recipient.id === user.id,
  );
  const sentInvites = connections.filter(
    (connection) => connection.status === "pending" && connection.requester.id === user.id,
  );
  const acceptedConnections = connections.filter((connection) => connection.status === "accepted");

  function otherPerson(connection) {
    return connection.requester.id === user.id ? connection.recipient : connection.requester;
  }

  return (
    <div className="connections-page">
      <form onSubmit={handleInvite}>
        <label>
          Invite a friend
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Username"
            required
          />
        </label>
        <button type="submit" disabled={loading || actionLoading}>
          {actionLoading ? "Sending…" : "Send invite"}
        </button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      {loading && <p className="muted">Loading…</p>}

      {!loading && (
        <>
      <section>
        <h3>Invites received</h3>
        {receivedInvites.length === 0 ? (
          <p className="muted">No pending invites received.</p>
        ) : (
          <ul className="connection-list">
            {receivedInvites.map((connection) => (
              <li className="connection-row" key={connection.id}>
                <span>{connection.requester.username}</span>
                <span>
                  <button
                    type="button"
                    onClick={() =>
                      performAction(
                        () => acceptInvite(connection.id),
                        "Invite accepted.",
                      )
                    }
                    disabled={actionLoading}
                  >
                    Accept
                  </button>{" "}
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      performAction(
                        () => declineInvite(connection.id),
                        "Invite declined.",
                      )
                    }
                    disabled={actionLoading}
                  >
                    Decline
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Invites sent</h3>
        {sentInvites.length === 0 ? (
          <p className="muted">No pending invites sent.</p>
        ) : (
          <ul className="connection-list">
            {sentInvites.map((connection) => (
              <li className="connection-row" key={connection.id}>
                <span>{connection.recipient.username}</span>
                <span className="muted">Waiting for a reply</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Your connections</h3>
        {acceptedConnections.length === 0 ? (
          <p className="muted">No connections yet.</p>
        ) : (
          <ul className="connection-list">
            {acceptedConnections.map((connection) => (
              <li className="connection-row" key={connection.id}>
                <span>{otherPerson(connection).username}</span>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => handleRemove(connection)}
                  disabled={actionLoading}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
        </>
      )}
    </div>
  );
}
