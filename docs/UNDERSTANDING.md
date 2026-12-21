# Code walkthrough (study guide for the interview)

You must be able to explain everything. Read the files in this order and make sure you can answer the questions.

## Request lifecycle
`POST /api/tasks` → `app.js` (helmet, cors, json parser) → `routes/tasks.js` → `protect` (verify JWT, load user) → `validate(createSchema)` (zod) → `createTask` → Mongoose `Task.create` → JSON response. Any thrown error → `middleware/error.js`.

## Backend
- **app.js vs server.js:** the app is a factory so tests can use it with an in-memory DB. Q: why separate? (testability)
- **User model:** `pre('save')` hashes the password only if modified; `select: false` hides it by default; `toJSON` strips it. Q: why does login call `.select('+password')`?
- **Task model:** `user` ref + indexes on `{user, status}`. Q: why index?
- **auth controller:** same error message for wrong email or password (prevents user enumeration). JWT payload holds only the user id.
- **protect middleware:** reads `Authorization: Bearer <token>`, verifies, loads user, 401 otherwise.
- **validate middleware:** parses with zod; returns 400 with per-field details. Parsed query is put in `req.validatedQuery` (Express 5 makes `req.query` read-only).
- **tasks controller:** every query includes `user: req.user._id`, so other users' tasks return 404 (not 403, to avoid leaking existence). `search` input is regex-escaped (prevents ReDoS/regex injection). Priority sort uses an aggregation with `$indexOfArray` because strings sort alphabetically. `stats` uses `$group`.
- **error middleware:** maps CastError (bad ObjectId) → 400, duplicate key 11000 → 409, unknown → 500 without leaking internals.
- **asyncHandler:** forwards rejected promises to `next`.

## Frontend
- **api/client.js:** Axios instance, request interceptor adds the token; `errorMessage` normalises API errors.
- **AuthContext:** on load, if a token exists call `/auth/me` to restore the session.
- **Dashboard:** `filters` state drives `load()`; search is debounced 300 ms; page resets to 1 when a filter changes; deleting the last item of a page steps back a page.
- **Private route:** redirects to `/login` when not authenticated.
- **Vite proxy:** `/api` is proxied to port 5000, so no CORS issues in dev.

## Questions an interviewer may ask
1. How is a password stored and checked? 2. What's inside the JWT and where is it verified? 3. How do you stop user A reading user B's task? 4. What happens on invalid input? 5. Why 404 instead of 403? 6. What are the security trade-offs of localStorage tokens? 7. How would you scale search? 8. How do the tests avoid touching your real database?

Run the app, break things on purpose (wrong token, invalid payloads), and read the tests in `server/tests/api.test.js`.
