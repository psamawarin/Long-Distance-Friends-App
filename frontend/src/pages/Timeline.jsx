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
  // Which action is in flight ("post", "edit" or "delete"), or null.
  const [pendingAction, setPendingAction] = useState(null);
  const actionLoading = pendingAction !== null;

  const friend = connection.requester.id === user.id
    ? connection.recipient
    : connection.requester;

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

  async function performAction(kind, action, onSuccess) {
    setError("");
    setPendingAction(kind);
    try {
      await action();
      onSuccess?.();
      await loadUpdates();
    } catch (err) {
      setError(err.message);
    } finally {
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
    if (!window.confirm("Delete this update?")) return;

    return performAction("delete", () => deleteUpdate(updateId));
  }

  // Newest first; the higher id wins when two updates share a timestamp.
  const timeOf = (update) => parseUtc(update.created_at)?.getTime() ?? 0;
  const sortedUpdates = [...updates].sort(
    (a, b) => timeOf(b) - timeOf(a) || b.id - a.id,
  );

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
            {pendingAction === "post" ? "Posting…" : "Post update"}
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
                    {update.author_id === user.id ? "You" : friend.username}
                  </strong>
                  <span className="muted">
                    {formatInTimeZone(update.created_at, user.timezone)}
                  </span>
                </div>

                {editingId === update.id ? (
                  <div className="update-edit">
                    <textarea
                      className="timeline-textarea"
                      aria-label="Edit update"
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
                ) : (
                  <>
                    <p className="update-body">{update.body}</p>
                    {update.author_id === user.id && (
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
