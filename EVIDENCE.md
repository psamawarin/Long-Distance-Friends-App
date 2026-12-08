# Development evidence

## Behaviour checks

### Protected routes reject requests without login
- Behaviour being checked: Any route that needs a login returns a 401 if the user is not logged in
- Expected outcome, written before AI-generated test code: protected routes return 401 for unauthenticated requests.
- Test reference and command, or manual steps:`backend/tests/test_access.py::test_unauthenticated_request_gets_401` and `test_api_routes_require_login`.  
```bash
# run in backend/
pytest tests/test_access.py -v
```
- Actual result: both passed
```bash
test_unauthenticated_request_gets_401 PASSED 
test_api_routes_require_login PASSED
```
- Correction and rerun, if needed: None

### Session persists and logout ends it
- Behaviour being checked: A logged-in user stays logged in across requests; after logging out they get a 401.
- Expected outcome, written before AI-generated test code: Maintain persistent sessions when user is logged in, and revoke access when user logs out.
- Test reference and command, or manual steps: In `backend/tests/test_access.py`
    - `test_session_persists_across_requests`
    - `test_logout_invalidates_the_session`
    - `test_logout_only_affects_that_client`
    - `test_sessions_are_isolated_between_clients`
```bash
# run in backend/
pytest tests/test_access.py -v
```
- Actual result: 4 failures. One user's login leaked into another's requests, and logout appeared not to work.
- Correction and rerun, if needed: the cause was `current_user()` caching the user on Flask's `g`,
  which the test setup shares between requests. Removed the cache and rerun passed.

### Sign up and login rules
- Behaviour being checked: the agreed-upon sign-up and login rules
- Expected outcome, written before AI-generated test code: sign-up returns 201 with the user and does not log users in. A username is 3-30 characters and case-sensitive; it can be letters, numbers, or '_'. A wrong password or username returns a 401. 
- Test reference and command, or manual steps: In `tests/test_auth.py` and `tests/test_signup_extra.py`
```bash
# run in backend/
pytest tests/test_auth.py tests/test_signup_extra.py -v
```
- Actual result: 64 passed
- Correction and rerun, if needed: At first the time zone check accepted "utc" and "asia/bangkok", so it was switched to accept only exact matches.
- Additional correction found in review: Copilot's first `signup` caught only `ZoneInfoNotFoundError`. Odd inputs like `""` and `"../etc/passwd"` raise `ValueError` and `"Europe"` raises `IsADirectoryError`, so they would crash with a 500 instead of a 400. I added `tests/test_signup_extra.py` (14 tests, included in the 64 passed above) to cover them. The time zone check was later rewritten to accept only exact names from `zoneinfo.available_timezones()`, which also returns 400 for these inputs.

### Who can see updates
- Behaviour being checked: An accepted connection's two members can access updates and their timeline. An unrelated logged-in user cannot access the connection or its updates. Pending, declined, and removed connections deny update access.
- Expected outcome, written before AI-generated test code: Only the two users in an accepted connection can see updates. Outsiders cannot access these shared updates. A pending, declined or removed connection does not count.
- Test reference and command, or manual steps: `tests/test_access_connections.py`
    - `test_both_users_can_use_an_accepted_connection`
    - `test_outsider_cannot_use_a_connection`
    - `test_inactive_connection_is_blocked_for_both_users`
    - `test_removing_a_connection_blocks_access_but_keeps_updates`
```bash
# run in backend/
pytest tests/test_access_connections.py -v
```
- Actual result: All 23 tests passed 
- Correction and rerun, if needed: none


### Who can change updates
- Behaviour being checked: A connected user can edit or delete only updates they authored. Other users receive 403, and updates cannot be changed after their connection is no longer accepted.
- Expected outcome, written before AI-generated test code: Only the update author can edit or delete their update. A missing update returns 404, and another user's update returns 403. Users in a removed connection cannot edit or delete their updates either.
- Test reference and command, or manual steps: tests/test_access_connections.py
    - `test_author_can_change_their_update`
    - `test_friend_cannot_change_the_other_users_update`
    - `test_author_cannot_change_update_once_connection_is_inactive`
    - `test_missing_update_gets_404`
```bash
# run in backend/
pytest tests/test_access_connections.py -v
```
- Actual result: All 23 passed
- Correction and rerun, if needed: none

### Posting, editing and deleting updates
- Behaviour being checked: connected users can post, list, edit and delete short text updates on their connection, and the update rules are enforced on every route.
- Expected outcome, written before AI-generated test code: an update is 1–100 characters; empty, whitespace-only, non-string, too-long and non-JSON bodies return 400. Updates are listed newest first (by `created_at`, then id). Logged-out requests return 401, outsiders and inactive connections return 403, unknown ids return 404, and only the author can edit or delete.
- Test reference and command, or manual steps: `backend/tests/test_updates.py`
    - `test_connected_users_create_and_read_updates_and_list_is_newest`
    - `test_list_sorts_by_created_at_then_id`
    - `test_empty_whitespace_and_non_string_bodies_are_rejected`
    - `test_body_length_limits`
    - `test_non_json_body_is_rejected`
    - `test_logged_out_requests_get_401_on_all_routes`
    - `test_unrelated_user_gets_403_on_all_routes`
    - `test_inactive_connections_forbid_both_users_on_all_routes`
    - `test_unknown_connection_and_update_ids_return_404`
    - `test_owner_can_edit_and_delete_friend_cannot`
```bash
# run in backend/
pytest tests/test_updates.py -v
```
- Actual result: 17 passed.
- Correction and rerun, if needed: none. The 100-character limit is also enforced by the database; `tests/test_app.py` accepts the different errors SQLite and PostgreSQL raise.

### Local time display
- Behaviour being checked: update times and each friend's local time are shown in the right time zone for each user.
- Expected outcome, written before AI-generated test code: the API returns UTC timestamps, and the page shows them in the logged-in user's time zone, so the same update can fall on different days for two friends.
- Test reference and command, or manual steps: no automated frontend tests. Manual on browser on step 9: test accounts in Bangkok, London, New York and UTC posted real updates through the Vite proxy against PostgreSQL, and the times were compared in each user's view.
- Actual result: times were shown correctly in each user's zone.
- Correction and rerun, if needed: timestamps from the API were not all in UTC at first; connection `created_at` and `last_update_at` were changed to be sent as UTC (commits `d2e8019`, `9083302`).

### Sending connection invitations
- Behaviour being checked: A logged-in user can send an invitation to another user, while invalid, duplicate, pending, accepted, and self-invitations are rejected correctly.
- Expected outcome, written before AI-generated test code: A valid invitation creates a pending connection. Missing JSON or recipients return 400 or 404, self-invites return 400, and pending or accepted connections in either direction return 409. Declined or removed connections allow a new invitation.
- Test reference and command, or manual steps: `backend/tests/test_connections.py`
    - `test_send_invitation_requires_login`
    - `test_send_invitation_creates_pending_connection`
    - `test_send_invitation_rejects_invalid_request`
    - `test_send_invitation_rejects_self`
    - `test_pending_invitation_is_blocked_in_both_directions`
    - `test_accepted_connection_is_blocked_in_both_directions`
    - `test_new_invitation_is_allowed_after_decline_or_removal`
```bash
# run in backend/
pytest tests/test_connections.py -v
```
- Actual result: All 8 focused invitation tests passed. The complete backend suite also passed with 118 tests.
- Correction and rerun, if needed: none

### Listing invitations and connections
- Behaviour being checked: A logged-in user can list sent invitations, received invitations, and accepted connections without seeing unrelated, declined, or removed connections.
- Expected outcome, written before AI-generated test code: The `GET /api/connections` route returns 401 without login. Pending invitations are separated into sent and received lists, accepted connections appear in the accepted list, and unrelated, declined, or removed connections are excluded.
- Test reference and command, or manual steps: `backend/tests/test_connections.py`
    - `test_list_connections_requires_login`
    - `test_list_connections_separates_pending_and_accepted`
    - `test_list_connections_excludes_declined_and_removed`
```bash
# run in backend/
pytest tests/test_connections.py -v
```
- Actual result: All 11 tests in `test_connections.py` passed. The complete backend suite passed with 121 tests.
- Correction and rerun, if needed: none

### Accepting and declining invitations
- Behaviour being checked: Only the invited user can accept or decline a pending invitation. Missing connections return 404, unauthorized users return 403, and non-pending connections return 409.
- Expected outcome, written before AI-generated test code: The recipient can change a pending invitation to `accepted` or `declined`. The requester and unrelated users cannot perform those actions. Anonymous requests return 401, missing invitations return 404, and accepted, declined, or removed invitations cannot be accepted or declined again.
- Test reference and command, or manual steps: `backend/tests/test_connections.py`
    - `test_accept_and_decline_require_login`
    - `test_invited_user_can_accept`
    - `test_invited_user_can_decline`
    - `test_requester_cannot_accept_or_decline`
    - `test_outside_user_cannot_accept_or_decline`
    - `test_missing_connection_cannot_be_accepted_or_declined`
    - `test_non_pending_connection_cannot_be_accepted_or_declined`
```bash
# run in backend/
pytest tests/test_connections.py -v
```
- Actual result: All 20 tests in `test_connections.py` passed. The complete backend suite passed with 130 tests.
- Correction and rerun, if needed: none

### Removing connections
- Behaviour being checked: Either member of an accepted connection can remove it, but outsiders cannot remove connections and non-accepted connections cannot be removed.
- Expected outcome, written before AI-generated test code: Anonymous requests return 401, missing connections return 404, and outside users return 403. Accepted connections are changed to `removed` and remain stored, while pending, declined, or already removed connections return 409.
- Test reference and command, or manual steps: `backend/tests/test_connections.py`
    - `test_remove_connection_requires_login`
    - `test_connection_member_can_remove_accepted_connection`
    - `test_outside_user_cannot_remove_connection`
    - `test_only_accepted_connection_can_be_removed`
    - `test_missing_connection_cannot_be_removed`
```bash
# run in backend/
pytest tests/test_connections.py -v
```
- Actual result: All 28 tests in `test_connections.py` passed. The complete backend suite passed with 138 tests.
- Correction and rerun, if needed: none

### Extra sign-up edge cases
- Behaviour being checked: sign-up rejects unusual input with a 400 instead of crashing, and handles two people choosing the same name at the same moment.
- Expected outcome, written before AI-generated test code: non-string values, odd time zone strings and a body that isn't a JSON object return 400 and create no user; the stored password hash verifies only the right password; if saving hits the database's unique rule (a simultaneous duplicate), sign-up returns 409 and creates no user.
- Test reference and command, or manual steps: `backend/tests/test_signup_extra.py` (14 tests)
    - `test_non_string_values_get_400_not_a_crash` (5 cases)
    - `test_odd_timezone_strings_get_400_not_a_crash` (4 cases: empty string, `../etc/passwd`, `Europe`, `/UTC`)
    - `test_json_body_that_is_not_an_object_gets_400` (3 cases)
    - `test_stored_hash_verifies_the_right_password_only`
    - `test_simultaneous_duplicate_signup_returns_409`
```bash
# run in backend/
pytest tests/test_signup_extra.py -v
```
- Actual result: 14 passed (full backend suite: 76 passed when I added them)
- Correction and rerun, if needed: these tests were written because Copilot's first time zone check caught only `ZoneInfoNotFoundError`, so odd inputs would have crashed with a 500. The check was later rewritten to an exact-name list, and the tests still pass.

### Connections page
- Behaviour being checked: the page shows an invite form and lists invites received, invites sent and current connections, with Accept, Decline and Remove (Remove asks for confirmation).
- Expected outcome, written before AI-generated test code: invites split into the three lists; buttons are disabled while an action runs; errors appear in an alert; while the first load is running the page shows "Loading…" and not the empty-state messages.
- Test reference and command, or manual steps: no automated frontend tests (the frontend has no test runner). Manual: `npm run build` in `frontend/`, code review of `Connections.jsx`, and a two-account run in the browser on step 9.
- Actual result: build passed (39 modules). In the browser run, invite, accept and remove worked for both users and each list updated.
- Correction and rerun, if needed: review found the page briefly showed "No pending invites" and "No connections yet" before the data arrived, and that `loading` was reset on every reload. Fixed by removing the extra `setLoading(true)` and hiding the lists while loading; rebuilt and passed.

### Timeline page
- Behaviour being checked: the page has an update form with a 100-character counter, lists updates newest first with times in the logged-in user's time zone, and shows Edit and Delete only on your own updates.
- Expected outcome, written before AI-generated test code: the counter shows `n/100` and the box stops at 100; updates are sorted by `created_at` (newest first) in the page whatever order the backend sends; the author shows as "You" for your own updates; Edit and Delete are hidden on a friend's updates; Delete asks for confirmation.
- Test reference and command, or manual steps: no automated frontend tests. Manual: `npm run build` in `frontend/`, code review of `Timeline.jsx`, and a two-account run in the browser on step 9. The backend rules behind it are covered by `test_updates.py` and `test_access_connections.py`.
- Actual result: build passed (41 modules once the page was wired into `Home.jsx`). In the browser run, post, edit and delete worked, and the friend's view showed the updates without Edit or Delete.
- Correction and rerun, if needed: the page originally assumed `update.author` always exists. Added an `authorId` helper (`update.author?.id ?? update.author_id`) so it can't crash if the backend sends `author_id` instead, then rebuilt and passed.

## Member contributions

### Sorawich Pimsen (Jay)
- My technical contribution: Implemented sign-up (`User.set_password` and `POST /api/auth/signup`) and wrote extra sign-up tests; wrote `frontend/src/utils/time.js` (shows UTC times in each user's time zone); built the first version of the Connections page and the Timeline page; and built the updates backend (`routes/updates.py` with `tests/test_updates.py`). I used Copilot for first drafts, then reviewed, tested, fixed and integrated them.
- References: commit `e513196` "Add signup endpoint and User.set_password"; `de367e1` "Add time.js for formatting UTC times in a user's time zone"; `53aff8c` "Add Timeline page and updates API calls"; branches `signup-endpoint`, `frontend-time-util`, `frontend-connections`, `frontend-timeline` and `backend-updates`; files `backend/tests/test_signup_extra.py`, `backend/routes/updates.py`, `backend/tests/test_updates.py` and `frontend/src/utils/time.js`. Login, logout and invitations were teammates' parts, and the page styling was later reworked by the team.
- What I inspected: Copilot's sign-up validation, the loading logic on the Connections page, and the access helpers in `access.py` that the updates routes rely on, to confirm they check membership, accepted status and authorship.
- My decision and reason: I accepted most of Copilot's sign-up code, but found that its time zone check caught only `ZoneInfoNotFoundError`, so odd input like an empty string or `"../etc/passwd"` would crash with a 500 instead of returning 400. I wrote tests for those cases (the check was later replaced by an exact-name list, which they still pass). I also fixed the Connections page flashing "No connections yet" before its data loaded, by adding a loading state.
- Supporting evidence: `backend/tests/test_signup_extra.py` (odd time zone tests) and the "Local time display" check above.

### Rarinthorn Sirivallop (Renee)
- My technical contribution: Implemented backend connection routes for sending/listing invites, accepting/declining, and removing accepted connections. Invites reject self-invites, existing connections, and pending invites in either direction. Listing returns only the user's connections; a grouped `max(Update.created_at)` subquery and outer join provide nullable UTC ISO `last_update_at`. Accepted connections sort by this timestamp, falling back to `Connection.created_at`, then descending ID; pending order is unchanged.

- References: 

**From `connections.py`**

**line 54 : `list_connections`**  
  Lists the logged-in user’s received and sent pending invitations, plus accepted connections. Accepted connections are ordered by their most recent update.

**line 119 : `accept_invitation`**  
  Lets the invited user accept a pending invitation, changing its status to `accepted`.

**line 128 : `decline_invitation`**  
  Lets the invited user decline a pending invitation, changing its status to `declined`.

**line 137 : `remove_connection`**  
  Lets either member remove an accepted connection by changing its status to `removed`, while retaining the record.

**line 153 : `send_invitation`**  
  Creates a pending invitation and rejects self-invites, duplicate pending invitations in either direction, and invites to users who are already connected.

**line 30 : `_connection_list_item`**
  serializes last_update_at as a UTC ISO timestamp or null.

**line 280 : `test_list_connections_sorts_accepted_by_latest_update`** 
  covers latest-update ordering, the no-update fallback, and ties.

**line 255 : `test_list_connections_order_ignores_edits_and_recalculates_after_delete`**
  covers editing an older update and deleting the newest one.

**Tests from `test_connections.py`**  
  Covers the invitation and connection routes, including authorization, status changes, listing and ordering, and duplicate prevention.

- What I inspected: The connection statuses and relationships in `models.py`, authentication and access rules, and the backend test fixtures and error-response conventions. For latest-update sorting, I also checked the `Update.created_at` and `Connection.created_at` fields, the update edit/delete behavior, and the existing connection-list query and tests.

- My decision and reason: I kept removed connections with status `removed` instead of deleting them, so their history remains while access is blocked. Users can send a new invite after a decline or removal, but not while an invite is pending or they are already connected. Only the invited person can accept or decline, and either member can remove an accepted connection. For sorting, I used `created_at`, not `updated_at`, so editing an old update won't move a friend to the top. The latest update is recalculated for each request, so deleting the newest one makes the next-newest count. Connections with no updates use `Connection.created_at`. I did not add `accepted_at` or change the data model, and pending invite order stays the same.

- Supporting evidence: Connection tests cover authentication, duplicate prevention, access rules, filtering, and sorting, including fallbacks, ties, edits, and deletes. After correcting a test fixture, all 30 connection tests and 157 backend tests passed.

### Samawarin Phakdeewanit (Patchy)
- My technical contribution: Set up the project. Wrote the login, logout and session endpoints and the access-control helpers in access.py, with their tests. Built the frontend skeleton, error pages, landing page, auth layout and the final designs for all pages. Gathered users for testing and added auto-refresh polling after user feedback. Reviewed and merged teammates' branches.
- References:
    - commit `98078fe`: project set up
    - commit `17c81bb`: add frontend skeleton
    - commit `805592c`: add custom error page
    - commit `5bbf30b`: sign up and login page
    - commits `c0bba07` / `d515496`: add landing page
    - commit `4247548`: add timeline design
    - commit `922b3d8` : add connections page
    - commit `dcb55b6`: add auto-refresh on connection and timeline pages
    - files: `frontend/src/components/` (`ErrorScreen.jsx`, `ErrorBoundary.jsx`, `AuthLayout.jsx`, `AppHeader.jsx`, `OptionsMenu.jsx`, `Pigeon.jsx`, `Envelope.jsx`), `frontend/src/pages/Landing.jsx`, `frontend/src/utils/usePolling.js`, `frontend/src/utils/useNow.js`, `frontend/src/styles.css`
    Jay built the first versions of the Connections and Timeline pages and time.js, and I redesigned both pages. The backend connection and update routes are teammates' work, and I reviewed and merged them
- What I inspected: The generated auto-refresh (`usePolling.js` and how Connections and Timeline uses it). I checked what happens when the user loses access while the page keeps polling, and when the session ends during an action.
- My decision and reason: I kept the polling design (every 20 seconds, only when tab is visible) and fixed 2 bugs. When a friend removed the connection, a poll request that has already started could finish afterwards and bring the timeline back. Now any request still running is canceled when access is lost. Also when user logs out, a 401 from Accept, Decline, Remove or Invite only showed "session ended" message. I added a shared endSession() so every 401 clears the lists the same way and stops any running requests
- Supporting evidence: Manual checks on 2 browsers, remove a connection from one and check that the other timeline clears and doesn't come back.

## AI use
- Tools used: GitHub Copilot and Claude Code
- How they helped:
    - Jay: Copilot generated first drafts of sign-up, `time.js`, the Connections and Timeline pages, the updates routes and tests. I also used Claude to write prompts, review the output, spot the time zone bug and plan the checks.
    - Patchy: Claude Code helped set up the project, login and drafted the auto-refresh (`usePolling.js`), helped with the frontend page designs.
    - Renee: Copilot helped implement the connection endpoints (sending, listing, accepting, declining, removing), validation checks (duplicates, authorization, status), latest-update sorting for accepted connections, expose last_update_at, and add test reviews.
- How we checked AI output:
    - For each behaviour, we wrote the expected outcome before asking AI to write tests, so the tests checked our rules and behaviours.
    - We ran `pytest` in `backend/` and `npm run build` in `frontend/` after AI changes, and frontend behaviour was checked by hand.
    - We read and reviewed each AI-generated change before merging it.
- What AI got wrong, and how we fixed it:
    - Copilot's first sign-up time zone check caught only `ZoneInfoNotFoundError`, so inputs like `""` or `"../etc/passwd"` would crash with a 500. We added `tests/test_signup_extra.py`, then switched to an exact list of time zone names.
    - The first Connections page showed "No connections yet" before its data had loaded. We added a loading state.
    - The generated auto-refresh had two bugs. A poll that had already started could bring back a removed connection's timeline. A 401 from an action didn't clear the page. We now ignore requests still in progress when access is lost, and handle every 401 with a shared `endSession()`.
- What stayed with us: the product scope, the data model, the authorization rules (who can see and change updates) and the 100-character limit were decided by the team. AI was told not to change them.

## User feedback
### User1
- User role: intended user
- Task attempted: sign up, login, send an invite and send an update
- Observation: the sign-up and login process was very simple and it was easy to navigate.
- Response: No change was needed based on this feedback.
### User2
- User role: intended user
- Task attempted: sign up, login, accept an invite, send an update and edit their update.
- Observation: update does not immediately apear when sent or edited.
- Response: implement auto-refresher by having the page poll every 20 seconds.
### User3
- User role: intended user
- Task attempted: sign up, login, accept an invite and remove connection
- Observation: removing connection does not immediately stop user from accessing the removed connection timeline. 
- Response: implement auto-refresher by having the page poll every 20 seconds.

## Checkpoint update
After the Project Checkpoint session, we decided to add 3 more steps to our plan:
- Step 10: Sort connections by latest update (Completed)
- Step 11: Auto-refresh the Connections and Timeline pages (Completed)
- Step 12: Rate-limit invites and updates (Not Completed)

## Final status
- What works:
    - Sign-up, login and logout with sessions.
    - Invites by username: send, accept, decline and remove, with connections sorted by latest update.
    - Private updates: post, edit and delete, up to 100 characters, visible only to the two connected users and only author can edit.
    - Times shown in each user's own time zone.
    - Connections and Timeline pages refresh every 20 seconds while the tab is visible.
    - All 157 backend tests pass (`pytest` in `backend/`) and the frontend builds (`npm run build` in `frontend/`).
- What remains unfinished:
    - Rate limits on sending invites and posting or editing updates (PLAN.md step 12).
    - The frontend has no automated tests; it was checked by build, code review and manual browser runs.
    - Updates can take up to 20 seconds to appear, there are no notifications or unread markers, and a sent invite cannot be cancelled.
- What user feedback revealed: sign-up and login were easy, but users wanted updates to show up without reloading the page, so we added auto-refresh.
- What we would improve next: rate limits, cancelling sent invites, automated tests for frontend and other features that wasn't in this scope (snail mail).


