# Implementation plan

## First workflow
A user signs up, then they can invite a friend. Once the friend accepts, the first user can post a small update. The friend logs in and can see the text update in their timeline, the posting time is shown in both users' local time zones.

## Steps [Specific change, relevant component and how you will check it]
1. **Set up project and database**: 
    - Create the share Github repository. Create `users`, `connections` and `updates` tables in PostgreSQL
    - Check if backend can connect to database, and the three tables are visible.
2. **Implement authentication backend**: 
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
[What you changed or confirmed in the suggested plan, and why]

## Progress and revisions
[Completed steps, remaining work and important changes to the approach]