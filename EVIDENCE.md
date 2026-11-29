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
- Actual result: All 23 passed
- Correction and rerun, if needed: none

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

## Member contributions
### [Student name — each member writes their own entry]
- My technical contribution: [what I implemented, tested, debugged or integrated]
- References: [relevant code, tests or commits; identify your part in any shared work]
- What I inspected: [part of my work or an AI suggestion I reviewed]
- My decision and reason: [what I accepted, corrected, rejected or changed; why]
- Supporting evidence: [check or observation supporting that decision]

### Sorawich Pimsen (Jay)
- My technical contribution: Implemented sign-up (`User.set_password` and `POST /api/auth/signup`) and wrote extra sign-up tests; wrote `frontend/src/utils/time.js` (shows UTC times in each user's time zone); built the first version of the Connections page and the Timeline page; and built the updates backend (`routes/updates.py` with `tests/test_updates.py`). I used Copilot for first drafts, then reviewed, tested, fixed and integrated them.
- References: commit `e513196` "Add signup endpoint and User.set_password"; `de367e1` "Add time.js for formatting UTC times in a user's time zone"; `53aff8c` "Add Timeline page and updates API calls"; branches `signup-endpoint`, `frontend-time-util`, `frontend-connections`, `frontend-timeline` and `backend-updates`; files `backend/tests/test_signup_extra.py`, `backend/routes/updates.py`, `backend/tests/test_updates.py` and `frontend/src/utils/time.js`. Login, logout and invitations were teammates' parts, and the page styling was later reworked by the team.
- What I inspected: Copilot's sign-up validation, the loading logic on the Connections page, and the access helpers in `access.py` that the updates routes rely on, to confirm they check membership, accepted status and authorship.
- My decision and reason: I accepted most of Copilot's sign-up code, but found that its time zone check caught only `ZoneInfoNotFoundError`, so odd input like an empty string or `"../etc/passwd"` would crash with a 500 instead of returning 400. I wrote tests for those cases (the check was later replaced by an exact-name list, which they still pass). I also fixed the Connections page flashing "No connections yet" before its data loaded, by adding a loading state.
- Supporting evidence: `backend/tests/test_signup_extra.py` (odd time zone tests) and the "Local time display" check above.

## AI use
- Tools used: GitHub Copilot and Claude Code
- How they helped: [tasks they supported]
- How they helped: Copilot generated first drafts of sign-up, `time.js`, the Connections and Timeline pages, the updates routes and tests. I also used Claude to write prompts, review the output, spot the time zone bug and plan the checks.

## User feedback
- User role: [intended user or clearly identified proxy]
- Task attempted: [realistic task]
- Observation: [what happened during usage]
- Response: [change made, or reason no change was needed]

## Checkpoint update
[Pending. Complete this section using the checkpoint instructions when released.]

## Final status
- What works: [completed behaviour and links to supporting checks]
- What remains unfinished: [behaviour and limitations]
- What user feedback revealed: [brief takeaway or link to the entry above]
- What we would improve next: [priorities]


