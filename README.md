# Long-Distance Friends App (name pending)

## Team and purpose
- Members: [names, student IDs and GitHub usernames]
1. Rarinthorn Sirivallop 6580229 (reneesirivallop)
2. Sorawich Pimsen 6681297 (JayPS16)
3. Samawarin Phakdeewanit 6681338 (psamawarin)
- Intended users and problem: This app is designed for friends or family who live in different cities or countries for work or study, that want to stay part of each other's life.


## Core workflow and scope
- Feature 1: A user can sign up, log in, send private invite to another user via username or invite code. Another user can accept or decline the invitation and either users can end the connection.
- Feature 2: Once connected, users can send small text messages that only their partner can see. User updates apear in timeline sorted by newest first showing in each users local time. (build on feature 1 since users can only see updates once they are connected). A user can have multiple separate connections.
- Important behaviour rules: 
    - Only two users can see each other's updates, other logged-in users cannot.
    - A connection is created when the invited user accepts it.
    - If a user removes the connection, neither users can see updates anymore.
    - Each connection is between two users only.
    - Users can have multiple separate two-user connections.
    - Users can only add to, edit, or deleted their own updates.
    - Updates are expected to be limited to about 100 characters; the final limit is still to be decided.
    - Times are stored consistently (e.g. in UTC) and shown in each user's local time zone.
- Simulations and exclusions:
    - During development use test accounts and non-sensitive content only.
    - Simulate users in different time zones by setting time zones on test accounts.
    - The availability-overlap view is an optional feature, only add if our first user discussion shows it is useful
    - Sending photos, real-time chat, delayed letters, achievements and group networks are outside of the scope.

## Setup, run and test
- Runtime versions and dependencies: [what is needed]
- Install: [commands and any configuration steps]
- Run: [commands and how to open/use the application]
- Test: [commands]
- Sample data/test accounts: [how to load or use them, if applicable]

## Reused work and limitations
- Libraries, starter templates, code and assets: [sources and what you changed]
- Known limitations: [what users should know]