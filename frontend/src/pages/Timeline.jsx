import { useEffect, useState } from "react";

import {
  deleteUpdate,
  editUpdate,
  listUpdates,
  postUpdate,
} from "../api.js";
import { formatInTimeZone, parseUtc } from "../utils/time.js";

export default function Timeline({ user, connection, onBack }) {
  const [updates, setUpdates] = useState([]);
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const friend = connection.requester.id === user.id
    ? connection.recipient
    : connection.requester;

  const authorId = (update) => update.author?.id ?? update.author_id;

  async function loadUpdates() {
    try {
      setUpdates(await listUpdates(connection.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUpdates();
  }, [connection.id]);

  async function performAction(action, onSuccess) {
    setError("");
    setActionLoading(true);
    try {
      await action();
      onSuccess?.();
      await loadUpdates();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function handlePost(event) {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (!trimmedBody) return;

    return performAction(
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
      () => editUpdate(updateId, trimmedBody),
      cancelEditing,
    );
  }

  function handleDelete(updateId) {
    if (!window.confirm("Delete this update?")) return;

    return performAction(() => deleteUpdate(updateId));
  }

  const sortedUpdates = [...updates].sort((a, b) => {
    const aDate = parseUtc(a.created_at);
    const bDate = parseUtc(b.created_at);
    const aTime = aDate ? aDate.getTime() : Number.NEGATIVE_INFINITY;
    const bTime = bDate ? bDate.getTime() : Number.NEGATIVE_INFINITY;

    if (aTime !== bTime) return bTime - aTime;

    if (typeof a.id === "number" && typeof b.id === "number") {
      return b.id - a.id;
    }
    return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  });

  return (
    <div className="timeline-page">
      <button type="button" className="link" onClick={onBack}>
        ← Back to connections
      </button>

      <h2>Timeline with {friend.username}</h2>

      <form onSubmit={handlePost}>
        <label>
          Update
          <textarea
            className="timeline-textarea"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={100}
          />
        </label>
        <div className="timeline-form-footer">
          <span className="muted update-counter">{body.length}/100</span>
          <button
            type="submit"
            disabled={!body.trim() || actionLoading}
          >
            {actionLoading ? "Posting…" : "Post update"}
          </button>
        </div>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {!loading && (
        sortedUpdates.length === 0 ? (
          <p className="muted">No updates yet.</p>
        ) : (
          <ul className="update-list">
            {sortedUpdates.map((update) => (
              <li className="update-row" key={update.id}>
                <div className="update-meta">
                  <strong>
                    {authorId(update) === user.id
                      ? "You"
                      : update.author?.username ?? friend.username}
                  </strong>
                  <span className="muted">
                    {formatInTimeZone(update.created_at, user.timezone)}
                  </span>
                </div>

                {editingId === update.id ? (
                  <div className="update-edit">
                    <textarea
                      className="timeline-textarea"
                      value={editBody}
                      onChange={(event) => setEditBody(event.target.value)}
                      maxLength={100}
                    />
                    <div className="timeline-form-footer">
                      <span className="muted update-counter">{editBody.length}/100</span>
                      <span className="actions">
                        <button
                          type="button"
                          onClick={() => saveEdit(update.id)}
                          disabled={!editBody.trim() || actionLoading}
                        >
                          Save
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
                ) : (
                  <>
                    <p className="update-body">{update.body}</p>
                    {authorId(update) === user.id && (
                      <div className="actions">
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => startEditing(update)}
                          disabled={actionLoading}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => handleDelete(update.id)}
                          disabled={actionLoading}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
