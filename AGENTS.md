# Repository instructions

## Project context
A web app that helps long-distance friends stay in touch. A user can invite another
user, and once the invite is accepted, both users can post, edit, or delete short
text updates that only their connected friend can see. Updates are sorted newest
first and shown in each user's local time. Refer to `README.md` for product details.

## Relevant files
- **README.md**: product description, feature scope, setup requirements, and known limitations.
- **PLAN.md**: implementation phases, and project progress.
- **.gitignore**: files and local configuration that must not be committed.
- **docker-compose.yml**: local PostgreSQL.
- **Backend**
    - `backend/README.md`: backend setup, configuration, auth helpers, and testing notes.
    - `backend/app.py`: creates the Flask app, loads configuration and registers routes.
    - `backend/config.py`: environment-based application and database configuration.
    - `backend/models.py`: database models and relationships for users, connections, and updates.
    - `backend/access.py`: authentication and connection-based authorization checks.
    - `backend/routes/auth.py`: sign-up, login, logout, and user endpoints.
    - `backend/routes/connections.py`: invite, accept, delicine, list and remove connections.
    - `backend/routes/updates.py`: post, edit, delete and list updates.
    - `backend/tests/`: pytest tests for authentication, access control, connections, and updates.
    - `backend/requirements.txt`: Python dependencies.
    - `backend/.env.example`: template for environment variables without secrets.
- **Frontend**
    - `frontend/vite.config.js`: Vite settings.
    - `frontend/src/main.jsx`: frontend entry point and routes.
    - `frontend/src/api.js`: helper functions for calling backend.
    - `frontend/src/pages/Landing.jsx`: logged-out home page (first page for visitors) with Sign up and Log in buttons and an example postcard
    - `frontend/src/pages/Login.jsx`: login page
    - `frontend/src/pages/Signup.jsx`: sign-up page; after sign-up the user is sent to log in
    - `frontend/src/pages/Home.jsx`: shown after login; switches between the Connections page and one connection's Timeline, and handles logout
    - `frontend/src/pages/Connections.jsx`: greeting, invite form, invites received/sent, accept/decline, and the connection list with each friend's local time.
    - `frontend/src/pages/Timeline.jsx`: postcard-style update form and timeline for one connection.
    - `frontend/src/components/AppHeader.jsx`: logo and Log out header shared by the logged-in pages; `OptionsMenu.jsx` is the shared "⋯" actions menu
    - `frontend/src/components/AuthLayout.jsx`: shared sign-up/login layout: purple header with a way back to the landing page, then the form and the pigeon; `Pigeon.jsx` is the SVG mascot and `Envelope.jsx` the envelope icon
    - `frontend/src/components/ErrorScreen.jsx`: animated ASCII error pages (404, 403, 500, 503, and crashes via `ErrorBoundary.jsx`); preview with `/error/<code>` in development
    - `frontend/src/utils/time.js`: conversion and formatting of UTC timestamps in the user's local timezone.
    - `frontend/src/utils/usePolling.js`: re-runs a fetch every 20 seconds while the tab is visible; used by the Connections and Timeline pages to refresh on their own.

## Change boundaries
- Preserve the two-user connection model and private updates.
- Preserve authorization rules: only connected users can view each other's updates, and users can modify only their own updates.
- Keep updates at or below 100 characters unless the product requirements are explicitly changed.
- Keep excluded features out of the initial implementation.
- Ask before making changes that expand scope, alter the data model substantially, or add third-party services.

## Commands
- Database: `docker compose up -d` (repository root), then `flask --app app init-db` in `backend/`
- Run backend: `flask --app app run --debug --port 5001` in `backend/` (http://localhost:5001)
- Run frontend: `npm run dev` in `frontend/` (http://localhost:5173, proxies `/api` to the backend)
- Test: `pytest` in `backend/`; `npm run build` in `frontend/`
- Health check: `GET /api/health` returns `{"status": "ok", "database": "ok"}` when PostgreSQL is reachable

## Working and review expectations
- Read `README.md` and `PLAN.md` before changing scope or architecture.
- Keep changes focused and update directly related documentation.
- Use non-sensitive test accounts and content during development.
- Report validation commands, failures, and known limitations clearly.
