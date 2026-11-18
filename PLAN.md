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
    - Check by trying to sign up and log in through the browser
4. **Implement invitation backend**: 
    - Support sending, accepting, declining, duplicate-invite prevention.
    - Check by making an invite, should show a `pending` invitation, accepting should turn it into `accepted`, declining turns it into `declined` and an invalid case should return an error.
5. **Implement connection frontend**: 
    - Show pending invites (with accept and decline buttons) and current accepted connections.
    - Check by having one user send an invite, the other user can see and interact with the invite.
6. **Implement access control**: 
    - Verify that only connected users can view each other's updates and timeline. Removed connections lose access to the timelines.
    - Check that an unrelated logged-in user recieves a 403, and both users lose access after the connection is removed.
7. **Implement updates backend**: 
    - Add create, read, edit and delete; storing timestamps in UTC.
    - Check that connected users can create and read updates. Only the update owner can edit or delete their message. Updates over the character limit are rejected.
8. **Implement timeline frontend**:
    - Add update form and timeline page. On timeline, sort updates by newest and convert timestamps to each user's local time.
    - Check that updates appear newest first and timestamps are the correct local time for each user.
9. **Test edge cases and full workflow**: 
    - Run the whole workflow from start to finish with test accounts and non sensitive data.
    - Test multiple connections, unautorized access, declined invites, removed connections, editing or deleting another user's update, and time zone display.

## Plan review
We reviewed the suggested plan and adjusted it:
- **Reduced scope:** the first release focuses on two-user connections and private textupdates. Photos, real-time chat, delayed letters, achievements, group networks, and availability overlap remain outside the scope.
- **Preserved the dependency order:** authentication comes before invitations, accepted connections come before update access, and backend behaviour is implemented before the matching frontend workflow is validated.
- **Confirmed the data model:** users, connections, and updates are sufficient for the core workflow. A connection always contains exactly two users, and its status records pending, accepted, declined, or removed states.
- **Confirmed privacy rules:** only the two users in an accepted connection can view its updates, and only the update owner can edit or delete an update.
- **Confirmed update rules:** updates are limited to 100 characters, timestamps are stored in UTC, and the frontend converts them to each user's selected time zone.


## Progress and revisions
- **Completed**
    - Product scope and exclusions documented.
    - Local database setup added with Docker Compose and PostgreSQL 16.
    - Initial Flask backend, environment-based config (`config.py`), environment template, and health check added.
    - `users`, `connections`, and `updates` tables created in PostgreSQL with `flask --app app init-db`.
    - `/api/health` runs a database query, confirming the backend can connect to PostgreSQL.
    - Database constraints: no self-connections, valid connection statuses, update body 1–100 characters.
    - Initial Vite/React frontend scaffold added; the Vite dev server proxies `/api` to Flask.
- **Remaining**
    - Implement backend authentication, connections, authorization, and updates.
    - Implement frontend authentication, connections, and timeline.
    - Perform workflow and edge-case validation.
- **Revisions**
    - Step 1 review fixed two setup bugs: `pytest` could not import the app (added `pytest.ini`), and the test database had no tables because models were never imported (moved `db` into `models.py`).
    - Health endpoint moved to `/api/health` so all backend routes share the `/api` prefix used by the frontend proxy.
    - Connection status values are `pending`, `accepted`, `declined`, and `removed`; removing a connection changes its status rather than deleting the row.
    - Tests run on in-memory SQLite for speed; PostgreSQL-specific behaviour is checked manually against the Docker database.
