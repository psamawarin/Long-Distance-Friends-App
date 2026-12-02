# Implementation plan

## First workflow
A user signs up, then they can invite a friend. Once the friend accepts, the first
user can post a small update. The friend logs in and can see the text update in their
timeline, with the posting time shown in each user's local time zone.

## Steps
1. **Set up project and database**
    - Add the backend and frontend project structure.
    - Add Docker Compose with PostgreSQL 16 and environment templates.
    - Create `users`, `connections`, and `updates` tables.
    - Check that the backend can connect to the database.
2. **Implement authentication backend**
    - Sign up, sign in, password handling, sessions, and authenticated request checks.
    - Check by creating two test accounts and log in with right credentials, confirm that wrong passwords are rejected and password is not stored in plain text.
3. **Implement authentication frontend**: 
    - Add sign up/sign in forms and a time zone selector. Add loading states, and error messages.
    - Sign-up does not log the user in; they then log in and land on a home page showing their info and connections list.
    - Check by trying to sign up and log in through the browser
4. **Implement invitation backend**: 
    - Support sending, accepting, declining, duplicate-invite prevention.
    - Check by making an invite, should show a `pending` invitation, accepting should turn it into `accepted`, declining turns it into `declined` and an invalid case should return an error.
5. **Implement connection frontend**: 
    - Show pending invites (with accept and decline buttons) and current accepted connections.
    - Check by having one user send an invite, the other user can see and interact with the invite.
6. **Implement access control**: 
    - Verify that only connected users can view each other's updates and timeline. Removed connections lose access to the timelines.
    - Check that an unrelated logged-in user receives a 403, and both users lose access after the connection is removed.
7. **Implement updates backend**: 
    - Add create, read, edit and delete; storing timestamps in UTC.
    - Check that connected users can create and read updates. Only the update owner can edit or delete their message. Updates over the character limit are rejected.
8. **Implement timeline frontend**:
    - Add update form and timeline page. On timeline, sort updates by newest and convert timestamps to each user's local time.
    - Check that updates appear newest first and timestamps are the correct local time for each user.
9. **Test edge cases and full workflow**: 
    - Run the whole workflow from start to finish with test accounts and non sensitive data.
    - Test multiple connections, unauthorized access, declined invites, removed connections, editing or deleting another user's update, and time zone display.
10. **Sort connections by latest update (Added after checkpoint)**:
    - Backend: add `last_update_at` to each accepted connection in `GET /api/connections` and sort by it, newest first. Connections with no updates fall back to the connection's `created_at`. Edits don't move a connection; deleting the newest update does.
    - Frontend: keep the order the backend sends.
    - Check with three connections that receive updates in a mixed order.
11. **Auto-refresh the Connections and Timeline pages (Added after checkpoint)**:
    - Frontend: poll the existing list endpoints every 20 seconds, paused in background tabs.
    - Check with two browsers that new updates, edits, deletes, and invites appear without reloading, and that a removed connection or ended session stops polling.
12. **Rate-limit invites and updates (Added after checkpoint)**:
    - Backend: limit sending invites and posting/editing updates per user; return 429 as `{"error": "message"}`. Leave the polled list endpoints unlimited.
    - Frontend: show the 429 message on the invite and compose forms.
    - Check that the request after the limit returns 429 and normal use is not affected.

## Plan review
We reviewed the suggested plan and adjusted it:
- **Reduced scope:** the first release focuses on two-user connections and private text updates. Photos, real-time chat, delayed letters, achievements, group networks, and availability overlap remain outside the scope.
- **Preserved the dependency order:** authentication comes before invitations, accepted connections come before update access, and backend behaviour is implemented before the matching frontend workflow is validated.
- **Confirmed the data model:** users, connections, and updates are sufficient for the core workflow. A connection always contains exactly two users, and its status records pending, accepted, declined, or removed states.
- **Confirmed privacy rules:** only the two users in an accepted connection can view its updates, and only the update owner can edit or delete an update.
- **Confirmed update rules:** updates are limited to 100 characters, timestamps are stored in UTC, and the frontend converts them to each user's selected time zone.


## Progress and revisions
- **Completed**
    - Product scope and exclusions documented.
    - PostgreSQL 16 runs locally with Docker Compose.
    - Flask backend with environment-based config and a `/api/health` check that queries the database.
    - `users`, `connections`, and `updates` tables, created with `flask --app app init-db`.
    - Database rules: no self-connections, valid connection statuses, update body 1–100 characters.
    - React/Vite frontend scaffold; Vite proxies `/api` to Flask.
    - Step 2: shared login helpers in `access.py` (`@login_required` returns 401), sign-up with hashed passwords, and login, logout, and `/me` endpoints in `routes/auth.py`. Tested in `tests/test_access.py`, `tests/test_auth.py`, and `tests/test_signup_extra.py`.
    - Step 3: `api.js`, sign-up, login, and home pages, and custom error pages (404, 403, 500, 503).
    - Step 4: invitation backend in `routes/connections.py`: send by username, list (grouped into received, sent, and accepted), accept, decline, and remove. Tested in `tests/test_connections.py`.
    - Step 5: Connections page (`Connections.jsx`): greeting, invite form, invites received with accept/decline, invites sent, and the connection list with each friend's city and local time.
    - Step 6: `get_connection_for_member` and `get_own_update` in `access.py`, and JSON error responses in `app.py`. Tested in `tests/test_access_connections.py` and `tests/test_app.py`.
    - Step 7: updates backend in `routes/updates.py`: list, post, edit, and delete, with UTC timestamps. Tested in `tests/test_updates.py`.
    - Step 8: Timeline page (`Timeline.jsx`): updates are grouped by day, newest first, with send times in both users' time zones.
    - Step 9: full workflow and edge cases checked against PostgreSQL through the Vite proxy, with test accounts in Bangkok, London, New York, and UTC:
        - API run: multiple connections per user, declined and re-sent invites, duplicate and self invites, private updates per connection, owner-only edit and delete, the 100-character limit, removed connections, and logout.
        - Time zones: real update timestamps shown correctly in each user's zone, including a moment that falls on different days in Bangkok and New York.
        - Browser walkthrough (headless Chrome, two users in different time zones, plus a phone-width view): landing, sign-up, login, invite, accept, timeline post/edit/delete, the other user's view, remove connection, and logout.
    - Step 10: sort connections by latest update. Tested in `tests/test_connections.py`.
        - `GET /api/connections` adds `created_at` and `last_update_at` (UTC) to every list item, and sorts `accepted` by the newest update, newest first.
        - A connection with no updates falls back to its `created_at`. Editing an update doesn't move a connection; deleting the newest update moves it back.
        - The Connections page keeps the order the backend sends.
    - Step 11: auto-refresh with `utils/usePolling.js` in `Connections.jsx` and `Timeline.jsx`. Checked with `npm run build`.
        - Both pages poll every 20 seconds. Polling pauses in background tabs.
        - Background refreshes show no loading text or error banner; a failed poll is retried on the next one.
        - The Connections page shows a message when an invite is accepted or declined, or a new invite arrives. A friend removing the connection is not announced.
        - If the friend removes the connection, the Timeline hides its postcards, shows "This connection was removed." and stops polling. If the session ends, both pages clear their data, show "Your session ended. Please log in again." and stop polling.
        - Requests still in flight when access is lost or the session ends are ignored, so a late response can't bring old data back.
- **Remaining**
    - Step 12: rate limits on sending invites and posting or editing updates
- **Revisions**
    - Fixed step 1 test setup: added `pytest.ini` and moved `db` into `models.py`.
    - All backend routes use the `/api` prefix.
    - Connection statuses are `pending`, `accepted`, `declined`, and `removed`; removing a connection changes its status instead of deleting it.
    - Tests use in-memory SQLite; PostgreSQL behaviour is checked manually.
        - An update over 100 characters is rejected by both databases, but with different errors: SQLite fails the CHECK constraint (`IntegrityError`), while PostgreSQL fails the `VARCHAR(100)` column first (`DataError`). `tests/test_app.py` accepts either.
    - All timestamps the API returns are converted to UTC before they're sent, including connection `created_at` and `last_update_at`.
    - The app is named Avian Express; the header and `README.md` use the new name.
    - Agreed auth rules (checked by `tests/test_auth.py`):
        - Usernames: 3–30 letters, numbers, or `_` and are case-sensitive, so `Alice` and `alice` are different users.
        - Passwords: 8–64 characters, stored only as a salted hash.
        - Time zones: required, and must be an exact IANA name (e.g. `Asia/Bangkok`; `utc` or `asia/bangkok` is rejected).
        - Sign-up returns 201 with the user but does not log them in. They log in next and land on the home page.
        - Logout is public, so it works even after a session has expired.
        - Wrong password and unknown username return the same 401 message, and take the same time (an unknown username is checked against a dummy hash).
        - A login lasts until the browser is closed.
    - Agreed access rules (checked by `tests/test_access_connections.py`):
        - Only the two users in an accepted connection can use it. Pending, declined, and removed connections return 403.
        - A user outside the connection gets 403, not 404, and gets the same message whatever the connection's status.
        - Only an update's author can edit or delete it, and only while the connection is accepted.
        - Removing a connection keeps its updates, but neither user can read or change them.
        - Missing connections and updates return 404.
    - All API errors return JSON: `{"error": "message"}`.
    - Agreed frontend scope decisions:
        - Invite codes were dropped, invites are sent by username only.
        - Sent invites cannot be cancelled yet.
        - The greeting counts friends and invites from the connections list rather than who posted today.
    - Steps 10–12 were added after the first plan was finished. Auto-refresh uses polling rather than real-time push, since real-time chat stays out of scope.
- **Known limitations**
    - Logout clears the browser's cookie, but a copied session cookie stays valid until `SECRET_KEY` changes.
    - A 403 for someone else's connection or update reveals that the id exists.
    - Pages refresh by polling every 20 seconds, not in real time, so new updates and invites can take up to 20 seconds to appear.
