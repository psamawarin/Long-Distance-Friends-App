# Long-Distance Friends App (name pending)

## Team and purpose
- Members:
    1. Rarinthorn Sirivallop 6580229 (reneesirivallop)
    2. Sorawich Pimsen 6681297 (JayPS16)
    3. Samawarin Phakdeewanit 6681338 (psamawarin)
- Intended users and problem: This app is designed for friends or family who live in different cities or countries for work or study and want to stay part of each other's lives.

## Core workflow and scope
- Feature 1: A user can sign up, log in, send private invite to another user by their username. Another user can accept or decline the invitation and either users can end the connection.
- Feature 2: Once connected, users can send small text messages that only their partner can see. User updates appear in a timeline sorted by newest first, showing in each user's local time. (Build on feature 1 since users can only see updates once they are connected.) A user can have multiple separate connections.
- Important behaviour rules: 
    - Only two users can see each other's updates, other logged-in users cannot.
    - A connection is created when the invited user accepts it.
    - If a user removes the connection, neither user can see the other's updates anymore.
    - Each connection is between exactly two users.
    - Users can have multiple separate two-user connections.
    - Users can add, edit, and delete only their own updates.
    - Updates must be 100 characters or fewer.
    - Times are stored consistently in UTC and displayed in each user's local time zone.
- Simulations and exclusions:
    - During development use test accounts and non-sensitive content only.
    - Simulate users in different time zones by setting time zones on test accounts.
    - The availability-overlap view is an optional feature, only add if our first user discussion shows it is useful
    - Sending photos, real-time chat, delayed letters, achievements and group networks are outside of the scope.
    - Invites are sent by username only, and invite codes were dropped from the scope.

## Setup, run and test
- Runtime versions and dependencies: 
    - Python 3.11 or newer, with pip
    - Node.js 20 LTS or newer, with npm
    - Docker Desktop with Docker Compose
    - PostgreSQL 16
    - Backend packages: listed in `backend/requirements.txt`
    - Frontend packages: listed in `frontend/package.json`
- Install:
    1. Clone the repository
    ```powershell
    git clone https://github.com/psamawarin/Long-Distance-Friends-App.git
    cd Long-Distance-Friends-App
    ```
    2. Start PostgreSQL with Docker Compose from the repository root:
    ```powershell
    docker compose up -d
    ```
    3. Backend virtual environment and dependencies:

    **Windows PowerShell**
    ```powershell
    py -3 -m venv .venv
    .\.venv\Scripts\Activate.ps1
    cd backend
    python -m pip install -r requirements.txt
    Copy-Item .env.example .env
    flask --app app init-db
    ```

    **macOS/Linux**
    ```bash
    python3 -m venv .venv
    source .venv/bin/activate
    cd backend
    python -m pip install -r requirements.txt
    cp .env.example .env
    flask --app app init-db
    ```

    4. Frontend dependencies:

    **Windows PowerShell**
    ```powershell
    cd ..\frontend
    npm install
    ```

    **macOS/Linux**
    ```bash
    cd ../frontend
    npm install
    ```

- Run:
    1. In one terminal, start the backend (runs on http://localhost:5001):

    **Windows PowerShell**
    ```powershell
    .\.venv\Scripts\Activate.ps1
    cd backend
    flask --app app run --debug --port 5001
    ```

    **macOS/Linux**
    ```bash
    source .venv/bin/activate
    cd backend
    flask --app app run --debug --port 5001
    ```

    2. In a second terminal, start the frontend (runs on http://localhost:5173):
    ```powershell
    cd frontend
    npm run dev
    ```

    The macOS/Linux equivalent is `cd frontend`.

    3. Open in your browser, `http://localhost:5173`.
- Test:
    - Backend tests (access rules, invites, updates):

    **Windows PowerShell**
    ```powershell
    .\.venv\Scripts\Activate.ps1
    cd backend
    pytest
    ```

    **macOS/Linux**
    ```bash
    source .venv/bin/activate
    cd backend
    pytest
    ```
- Sample data/test accounts: Use non-sensitive test accounts and text only. Create test accounts through the sign-up page; do not commit passwords, tokens, local environment files, or other secrets.


## Reused work and limitations
- Libraries, starter templates, code and assets:
    - No external starter template or copyrighted asset is currently included.
    - Backend and frontend dependencies will be documented in `backend/requirements.txt` and `frontend/package.json`.
    - Design inspiration: the animated ASCII error pages (`frontend/src/components/ErrorScreen.jsx`) were inspired by [Lost In Space 404](https://www.ascii-magic.com/ascii/page-404) by Kailash on ASCII Magic. No art or code was copied.
- Known limitations:
    - The initial version supports text updates only. Photos, real-time chat, delayed letters, achievements, group networks, and availability overlap are not included in the scope.
    - The Connections and Timeline pages refresh every 20 seconds (paused in background tabs), so new updates and invites can take up to 20 seconds to appear. There are no push notifications.
    - A sent invite cannot be cancelled, it stays pending until the other user accepts or declines it.
    - There are no unread markers for updates.
    - Rate limits use in-memory storage: they reset when the backend restarts
      and are not shared between worker processes.
    - PostgreSQL and Docker Desktop are required for local development.
    - Time zone display depends on the time zone selected by each user.
