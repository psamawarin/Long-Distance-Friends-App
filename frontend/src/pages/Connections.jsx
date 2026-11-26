import { useEffect, useState } from "react";

import {
  acceptInvite,
  declineInvite,
  listConnections,
  removeConnection,
  sendInvite,
} from "../api.js";
import AppHeader from "../components/AppHeader.jsx";
import OptionsMenu from "../components/OptionsMenu.jsx";
import Pigeon from "../components/Pigeon.jsx";
import { formatClock, zoneCity } from "../utils/time.js";
import useNow from "../utils/useNow.js";

// Backend invite errors -> the wording shown under the invite field.
const INVITE_MESSAGES = {
  "User not found": "User not found",
  "Already connected": "You're already connected",
  "You cannot invite yourself": "You can't invite yourself.",
  "Invitation already pending": "An invite between you is already waiting.",
};

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function Connections({
  user,
  onOpenTimeline,
  onLogout,
  loggingOut,
  logoutError,
}) {
  const [connections, setConnections] = useState({
    pending_received: [],
    pending_sent: [],
    accepted: [],
  });
  const [username, setUsername] = useState("");
  // Result of the last invite: { ok: boolean, text: string } or null.
  const [inviteResult, setInviteResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  // Which action is in flight ("invite", "accept", "decline" or "remove"), or null.
  const [pendingAction, setPendingAction] = useState(null);
  const actionLoading = pendingAction !== null;
  const now = useNow();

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

  async function performAction(kind, action, successMessage) {
    setError("");
    setNotice("");
    setPendingAction(kind);
    try {
      await action();
      // Reload first so the message and the updated list appear together.
      await loadConnections();
      if (successMessage) setNotice(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleInvite(event) {
    event.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) return;

    setInviteResult(null);
    setPendingAction("invite");
    try {
      await sendInvite(trimmedUsername);
      setUsername("");
      await loadConnections();
      setInviteResult({ ok: true, text: "Invite sent!" });
    } catch (err) {
      setInviteResult({ ok: false, text: INVITE_MESSAGES[err.message] ?? err.message });
    } finally {
      setPendingAction(null);
    }
  }

  function handleRemove(connection) {
    const name = otherPerson(connection).username;
    if (!window.confirm(`Remove ${name}? You won't see each other's updates anymore.`)) return;

    return performAction(
      "remove",
      () => removeConnection(connection.id),
      `Removed ${name}.`,
    );
  }

  // The backend already groups connections relative to the logged-in user.
  const {
    pending_received: receivedInvites,
    pending_sent: sentInvites,
    accepted: acceptedConnections,
  } = connections;

  function otherPerson(connection) {
    return connection.requester.id === user.id ? connection.recipient : connection.requester;
  }

  const myZone = user.timezone || "UTC";
  const greetingLabel = `Hi, ${user.username}!`;
  let greetingText;
  if (receivedInvites.length > 0) {
    greetingText = `You have ${plural(receivedInvites.length, "new invite")}.`;
  } else if (acceptedConnections.length > 0) {
    greetingText = `You have ${plural(acceptedConnections.length, "friend")}.`;
  } else {
    greetingText = "Invite your first friend!";
  }
  const whereYouAre = `You're in ${zoneCity(myZone)} · ${formatClock(now, myZone)}`;

  const receivedSection = receivedInvites.length > 0 ? (
    <section className="cx-card cx-received" aria-labelledby="cx-received-title">
      <h2 id="cx-received-title">Invites received</h2>
      <ul className="cx-list">
        {receivedInvites.map((connection) => (
          <li className="cx-row" key={connection.id}>
            <span className="cx-name">{connection.requester.username}</span>
            <span className="cx-actions">
              <button
                type="button"
                className="send"
                onClick={() =>
                  performAction(
                    "accept",
                    () => acceptInvite(connection.id),
                    `You're now connected with ${connection.requester.username}.`,
                  )
                }
                disabled={actionLoading}
              >
                Accept
              </button>
              <button
                type="button"
                className="soft"
                onClick={() =>
                  performAction(
                    "decline",
                    () => declineInvite(connection.id),
                    `Declined ${connection.requester.username}'s invite.`,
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
    </section>
  ) : (
    <p className="cx-received cx-empty-line">No new invites.</p>
  );

  const sentSection = sentInvites.length > 0 && (
    <section className="cx-card cx-sent" aria-labelledby="cx-sent-title">
      <h2 id="cx-sent-title">Invites sent</h2>
      <ul className="cx-list">
        {sentInvites.map((connection) => (
          <li className="cx-row" key={connection.id}>
            <span className="cx-name">{connection.recipient.username}</span>
            <span className="cx-waiting">Waiting…</span>
          </li>
        ))}
      </ul>
    </section>
  );

  const listSection = (
    <section className="cx-card cx-friends" aria-labelledby="cx-friends-title">
      <div className="cx-card-header">
        <h2 id="cx-friends-title">Connection List</h2>
        <span className="cx-chip">
          {acceptedConnections.length === 1 ? "1 person" : `${acceptedConnections.length} people`}
        </span>
      </div>
      <p className="cx-subtitle">Familiar faces, all in one place.</p>
      {acceptedConnections.length === 0 ? (
        <p className="cx-empty-line">No friends here yet. Invite someone to get started.</p>
      ) : (
        <ul className="cx-list">
          {acceptedConnections.map((connection) => {
            const friend = otherPerson(connection);
            const zone = friend.timezone || "UTC";
            return (
              <li className="cx-row" key={connection.id}>
                <span className="cx-person">
                  <span className="cx-name">{friend.username}</span>
                  <span className="cx-meta">
                    {zoneCity(zone)} · {formatClock(now, zone)}
                  </span>
                </span>
                <span className="cx-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => onOpenTimeline(connection)}
                  >
                    Timeline
                  </button>
                  <OptionsMenu
                    label={`Options for ${friend.username}`}
                    disabled={actionLoading}
                    items={[
                      {
                        label: "Remove connection",
                        danger: true,
                        onSelect: () => handleRemove(connection),
                      },
                    ]}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const inviteSection = (
    <section className="cx-card cx-invite" aria-labelledby="cx-invite-title">
      <h2 id="cx-invite-title">Invite a friend</h2>
      <form onSubmit={handleInvite}>
        <label className="visually-hidden" htmlFor="cx-invite-username">
          Friend's username
        </label>
        <div className="cx-invite-row">
          <input
            id="cx-invite-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter username"
            autoComplete="off"
            aria-describedby="cx-invite-result"
          />
          <button
            type="submit"
            className="send"
            disabled={!username.trim() || actionLoading}
          >
            {pendingAction === "invite" ? "Inviting…" : "Invite"}
          </button>
        </div>
      </form>
      <p
        id="cx-invite-result"
        className={`cx-invite-result ${inviteResult?.ok ? "ok" : "bad"}`}
        role="status"
      >
        {inviteResult?.text}
      </p>
    </section>
  );

  return (
    <div className="app-page connections-page">
      <AppHeader onLogout={onLogout} loggingOut={loggingOut} />

      <main className="cx-content">
        {/* Narrower screens only: the greeting replaces the pigeon */}
        <div className="cx-banner">
          <Pigeon className="cx-banner-pigeon" upright />
          <p className="cx-banner-text">
            <strong>{greetingLabel}</strong> {greetingText}
            <span className="cx-banner-where">{whereYouAre}</span>
          </p>
        </div>

        <div className="cx-status">
          {logoutError && <p className="error" role="alert">{logoutError}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
        </div>

        {loading ? (
          <p className="muted">Loading…</p>
        ) : (
          <div className="cx-column">
            {receivedSection}
            {inviteSection}
            {listSection}
            {sentSection}
          </div>
        )}
      </main>

      {/* Large screens only: the pigeon peeks in from the bottom-right corner */}
      <div className="cx-mascot">
        <div className="cx-bubble">
          <p className="speech-label">{greetingLabel}</p>
          <p className="cx-bubble-text">{greetingText}</p>
          <p className="cx-bubble-where">{whereYouAre}</p>
        </div>
        <Pigeon className="cx-pigeon" upright />
      </div>
    </div>
  );
}
