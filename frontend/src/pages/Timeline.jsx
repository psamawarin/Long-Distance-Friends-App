import { useEffect, useRef, useState } from "react";

import {
  deleteUpdate,
  editUpdate,
  listUpdates,
  postUpdate,
} from "../api.js";
import AppHeader from "../components/AppHeader.jsx";
import OptionsMenu from "../components/OptionsMenu.jsx";
import Pigeon from "../components/Pigeon.jsx";
import { dayKey, dayLabel, formatClock, parseUtc, zoneCity } from "../utils/time.js";
import useNow from "../utils/useNow.js";
import usePolling, { POLL_INTERVAL_MS } from "../utils/usePolling.js";

const MAX_LENGTH = 100;

// Shown in place of the timeline when the user can no longer read it.
const ACCESS_MESSAGES = {
  401: "Your session ended. Please log in again.",
  403: "This connection was removed.",
};

export default function Timeline({
  user,
  connection,
  onBack,
  onLogout,
  loggingOut,
  logoutError,
}) {
  const [updates, setUpdates] = useState([]);
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  // Which action is in flight ("post", "edit" or "delete"), or null.
  const [pendingAction, setPendingAction] = useState(null);
  const actionLoading = pendingAction !== null;
  // Set when the timeline can't be read anymore (connection removed or
  // session ended); polling stops and the postcards are hidden.
  const [accessMessage, setAccessMessage] = useState("");
  // Refs, because the polling timer must see the current values.
  const pendingActionRef = useRef(null);
  const requestIdRef = useRef(0);
  const now = useNow();

  const friend = connection.requester.id === user.id
    ? connection.recipient
    : connection.requester;
  const myZone = user.timezone || "UTC";
  const friendZone = friend.timezone || "UTC";
  const friendCity = zoneCity(friendZone);
  const sameZone = myZone === friendZone;

  // On a 401 or 403 the user can't read this timeline anymore: hide the
  // postcards (they're private to the connection) and stop polling.
  // Returns true if the error was handled this way.
  function handleLostAccess(err) {
    const message = ACCESS_MESSAGES[err.status];
    if (!message) return false;
    // Invalidate requests still in flight so none can restore the postcards.
    requestIdRef.current += 1;
    setUpdates([]);
    setLoading(false);
    setAccessMessage(message);
    return true;
  }

  // Fetches the updates. Only the newest request may change state, so a slow
  // response can't overwrite fresher data. A silent fetch (polling) shows no
  // loading text or error banner; a failure just waits for the next poll.
  async function fetchUpdates({ silent = false } = {}) {
    const requestId = ++requestIdRef.current;
    const isLatest = () => requestId === requestIdRef.current;
    try {
      const data = await listUpdates(connection.id);
      if (isLatest()) setUpdates(data);
    } catch (err) {
      if (!isLatest()) return;
      if (!handleLostAccess(err) && !silent) {
        setError(err.message);
      }
    } finally {
      if (isLatest() && !silent) setLoading(false);
    }
  }

  // Poll only between actions; each action reloads the list itself.
  function refreshUpdates() {
    if (pendingActionRef.current) return undefined;
    return fetchUpdates({ silent: true });
  }

  useEffect(() => {
    setAccessMessage("");
    fetchUpdates();
  }, [connection.id]);

  usePolling(refreshUpdates, POLL_INTERVAL_MS, !loading && !accessMessage);

  async function performAction(kind, action, onSuccess) {
    setError("");
    pendingActionRef.current = kind;
    setPendingAction(kind);
    try {
      await action();
      onSuccess?.();
      await fetchUpdates();
    } catch (err) {
      if (!handleLostAccess(err)) setError(err.message);
    } finally {
      pendingActionRef.current = null;
      setPendingAction(null);
    }
  }

  function handlePost(event) {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (!trimmedBody) return;

    return performAction(
      "post",
      () => postUpdate(connection.id, trimmedBody),
      () => setBody(""),
    );
  }

  function startEditing(update) {
    setEditingId(update.id);
    setEditBody(update.body);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditBody("");
  }

  function saveEdit(updateId) {
    const trimmedBody = editBody.trim();
    if (!trimmedBody) return;

    return performAction(
      "edit",
      () => editUpdate(updateId, trimmedBody),
      cancelEditing,
    );
  }

  function handleDelete(updateId) {
    if (!window.confirm("Delete this postcard?")) return;

    return performAction("delete", () => deleteUpdate(updateId));
  }

  // The sender's time comes first: "Sent 2:00 AM London · 9:00 AM your time" on
  // the friend's cards, "Sent 9:00 AM your time · 2:00 AM London" on your own.
  function postmark(createdAt, isMine) {
    const yourTime = `${formatClock(createdAt, myZone)} your time`;
    if (sameZone) return `Sent ${formatClock(createdAt, myZone)}`;
    const friendTime = `${formatClock(createdAt, friendZone)} ${friendCity}`;
    return isMine ? `Sent ${yourTime} · ${friendTime}` : `Sent ${friendTime} · ${yourTime}`;
  }

  // Newest first; the higher id wins when two updates share a timestamp.
  const timeOf = (update) => parseUtc(update.created_at)?.getTime() ?? 0;
  const sortedUpdates = [...updates].sort(
    (a, b) => timeOf(b) - timeOf(a) || b.id - a.id,
  );

  // Group by calendar day in the user's own time zone.
  const days = [];
  for (const update of sortedUpdates) {
    const key = dayKey(update.created_at, myZone);
    const last = days[days.length - 1];
    if (last && last.key === key) last.updates.push(update);
    else days.push({ key, updates: [update] });
  }

  const friendTimes = sameZone
    ? `It's ${formatClock(now, myZone)} for both of you`
    : `It's ${formatClock(now, friendZone)} in ${friendCity} · ${formatClock(now, myZone)} for you`;

  function renderMenu(update) {
    return (
      <OptionsMenu
        className="postcard-menu"
        label="Postcard options"
        disabled={actionLoading || Boolean(accessMessage)}
        items={[
          { label: "Edit", onSelect: () => startEditing(update) },
          { label: "Delete", danger: true, onSelect: () => handleDelete(update.id) },
        ]}
      />
    );
  }

  function renderEditForm(update) {
    return (
      <div className="postcard-edit">
        <textarea
          className="postcard-textarea"
          aria-label="Edit postcard"
          value={editBody}
          onChange={(event) => setEditBody(event.target.value)}
          maxLength={MAX_LENGTH}
          autoFocus
        />
        <div className="postcard-edit-footer">
          <span className="muted counter">{editBody.length}/{MAX_LENGTH}</span>
          <span className="actions">
            <button
              type="button"
              className="send"
              onClick={() => saveEdit(update.id)}
              disabled={!editBody.trim() || actionLoading || Boolean(accessMessage)}
            >
              {pendingAction === "edit" ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="button-secondary"
              onClick={cancelEditing}
              disabled={actionLoading}
            >
              Cancel
            </button>
          </span>
        </div>
      </div>
    );
  }

  function renderPostcard(update) {
    const mine = update.author_id === user.id;
    const editing = editingId === update.id;
    const classes = [
      "postcard",
      mine ? "postcard-mine" : "postcard-theirs",
      editing && "editing",
    ].filter(Boolean).join(" ");

    return (
      <li key={update.id} className={`tl-item ${mine ? "mine" : "theirs"}`}>
        <article className={classes}>
          <span className="stamp" aria-hidden="true">
            {mine ? "You" : friend.username.charAt(0).toUpperCase()}
          </span>
          <span className="visually-hidden">
            {mine ? "You" : friend.username} wrote:
          </span>
          {mine && !editing && renderMenu(update)}
          {editing
            ? renderEditForm(update)
            : <p className="postcard-body">{update.body}</p>}
          <p className="postmark">{postmark(update.created_at, mine)}</p>
        </article>
      </li>
    );
  }

  return (
    <div className="app-page timeline-page">
      <AppHeader onLogout={onLogout} loggingOut={loggingOut} />

      <main className="tl-content">
        {logoutError && <p className="error" role="alert">{logoutError}</p>}

        <div className="tl-friend">
          <button type="button" className="button-secondary" onClick={onBack}>
            ← Back
          </button>
          <div className="tl-friend-name">
            <h1>{friend.username}</h1>
            <p className="tl-friend-times">{friendTimes}</p>
          </div>
        </div>

        {accessMessage && <p className="error" role="alert">{accessMessage}</p>}

        <form className="compose" onSubmit={handlePost}>
          <label className="visually-hidden" htmlFor="compose-body">
            Postcard to {friend.username}
          </label>
          <textarea
            id="compose-body"
            className="compose-textarea"
            placeholder={`Write a postcard to ${friend.username}...`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={MAX_LENGTH}
            rows={2}
            disabled={Boolean(accessMessage)}
          />
          <div className="compose-side">
            <button
              type="submit"
              className="send"
              disabled={!body.trim() || actionLoading || Boolean(accessMessage)}
            >
              {pendingAction === "post" ? "Sending…" : "Send"}
            </button>
            <span className="muted counter">{body.length}/{MAX_LENGTH}</span>
          </div>
        </form>

        {error && <p className="error" role="alert">{error}</p>}
        {loading && <p className="muted">Loading…</p>}

        {!loading && !accessMessage && days.length === 0 && (
          <div className="tl-empty">
            <div className="tl-empty-bubble">
              <p>No postcards yet. Send the first one!</p>
            </div>
            <Pigeon className="tl-empty-pigeon" upright />
          </div>
        )}

        {!loading && !accessMessage && days.length > 0 && (
          <div className="tl">
            {days.map((day) => (
              <section key={day.key}>
                <h2 className="tl-day">
                  <span>{dayLabel(day.key, myZone, now)}</span>
                </h2>
                <ol className="tl-list">
                  {day.updates.map(renderPostcard)}
                </ol>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
