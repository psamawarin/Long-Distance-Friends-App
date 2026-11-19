# Development evidence

## Behaviour checks

### Protected routes rejects request without login
- Behaviour being checked: Any routes that needs a login returns a 401 if user is not logged in
- Expected outcome, written before AI-generated test code: protected routes return 401 for unauthenticated requests.
- Test reference and command, or manual steps:`backend/tests/test_access.py::test_unauthenticated_request_gets_401` and `test_api_routes_require_login`.  
```bash
# run in `backend/`
pytest tests/test_access.py -v
```
- Actual result: both passed
```bash
test_unauthenticated_request_gets_401 PASSED 
test_api_routes_require_login PASSED
```
- Correction and rerun, if needed: None

### Session persists and logout ends it
- Behaviour being checked: A logged in user stays logged in across requests, after loging out they get a 401.
- Expected outcome, written before AI-generated test code: Maintain persistent sessions when user is logged in, and revoke access when user logs out.
- Test reference and command, or manual steps: In `backend/tests/test_access.py 
    - `test_session_persists_across_requests`
    - `test_logout_invalidates_the_session`
    - `test_logout_only_affects_that_client`
    - `test_logout_invalidates_the_session`
    - `test_logout_only_affects_that_client`
    - `test_sessions_are_isolated_between_clients`
```bash
# run in `backend/`
pytest tests/test_access.py -v
```
- Actual result: 4 failures. One user's login leaked into another's requests, and logout appeared not to work.
- Correction and rerun, if needed: the cause was `current_user()` caching the user on Flask's `g`,
  which the test setup shares between requests. Removed the cache and rerun passed.

### Sign up and login rules (currently pending teammates implementation)
- Behaviour being checked: the agreed upon sign up and login rules
- Expected outcome, written before AI-generated test code: sign up returns 201 with user and does not log users in. A username is 3-30 characters and case sensitive, it can be letters, numbers, or '_'. A wrong password or username returns a 401. 
- Test reference and command, or manual steps: In `tests/test_auth.py`
```bash
# run in `backend/`
pytest tests/test_auth.py -v
```
- Actual result: Pending 
- Correction and rerun, if needed: Pending

## Member contributions
### [Student name — each member writes their own entry]
- My technical contribution: [what I implemented, tested, debugged or integrated]
- References: [relevant code, tests or commits; identify your part in any shared work]
- What I inspected: [part of my work or an AI suggestion I reviewed]
- My decision and reason: [what I accepted, corrected, rejected or changed; why]
- Supporting evidence: [check or observation supporting that decision]

## AI use
- Tools used: Github Copilot and Claude
- How they helped: [tasks they supported]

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