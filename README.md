# TaskFlow – MERN Task Manager

A full-stack task manager where each user signs up, logs in and manages a private list of tasks (create, edit, delete, filter, search, sort, paginate) with a live statistics bar and overdue tracking.

**Problem it solves:** a lightweight personal task board with real authentication and per-user data isolation, built to demonstrate a clean full-stack architecture.

## Features

- Register / login with JWT authentication (passwords hashed with bcrypt)
- Task CRUD with title, description, status (`todo`, `in-progress`, `done`), priority and due date
- One-click status advance, edit modal, delete with confirmation
- Search (title/description), filter by status and priority, sort (newest, oldest, due date, priority), pagination
- Dashboard statistics (total, per status, overdue) via a MongoDB aggregation
- Server-side validation (zod) and client-side error display
- Users can only access their own tasks (ownership enforced in every query)

## Tech stack

MongoDB + Mongoose · Express 5 · React 19 (Vite) + React Router + Axios · Node.js 20
Security/tooling: bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, zod, Node test runner + Supertest, Vitest + Testing Library

## Architecture

```
client (React, Vite, :5173)  --/api proxy-->  server (Express, :5000)  -->  MongoDB
```

```
server/src
  app.js            Express app factory (middleware + routes) – testable without a DB connection
  server.js         Entry point: env check, Mongo connection, listen
  models/           User, Task (Mongoose schemas, indexes)
  controllers/      Request handlers + zod schemas
  routes/           Route definitions
  middleware/       auth (JWT), validate (zod), error (central JSON errors)
  utils/ApiError.js Error class + asyncHandler
server/tests        API integration tests (real MongoDB in memory)
client/src
  api/              Axios instance, token storage, error helper
  context/          AuthContext (session restore, login, register, logout)
  pages/            AuthPage, Dashboard
  components/       TaskForm, TaskItem
```

### API

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, returns `{token, user}` |
| POST | `/api/auth/login` | Login, returns `{token, user}` |
| GET | `/api/auth/me` | Current user (auth) |
| GET | `/api/tasks?status&priority&search&sort&page&limit` | List own tasks (auth) |
| GET | `/api/tasks/stats` | Counts per status + overdue (auth) |
| POST | `/api/tasks` | Create task (auth) |
| GET/PATCH/DELETE | `/api/tasks/:id` | Read / partial update / delete (auth) |

Errors are always JSON: `{ "message": "...", "details": [{ "field", "message" }] }` with codes 400/401/404/409/500.

## Setup

Prerequisites: Node 18+, and MongoDB (local, Atlas, or Docker: `docker run -d -p 27017:27017 --name mongo mongo:7`).

```bash
git clone <your-repo-url> && cd <repo>

# backend
cd server
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install

# frontend
cd ../client
npm install
```

## Run

```bash
# terminal 1
cd server && npm run dev     # http://localhost:5000

# terminal 2
cd client && npm run dev     # http://localhost:5173
```

## Tests

```bash
cd server && npm test        # 19 API integration tests; needs MongoDB running on localhost:27017
                             # (uses a separate `taskflow_test` database and drops it afterwards;
                             #  override with TEST_MONGO_URI)
cd client && npm test        # component tests
```

## Known limitations

- JWT is stored in `localStorage` (simple, but exposed to XSS); an httpOnly cookie would be safer.
- No password reset / email verification.
- Search uses a case-insensitive regex (fine for small data; a text index would scale better).
- No refresh tokens: sessions end when the 7-day token expires.
- Tests do not cover the browser end to end (no Cypress/Playwright).

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](docs/login.png) | ![Dashboard](docs/dashboard.png) |

| Filtering by priority | New task form |
|---|---|
| ![Filtered](docs/filtered.png) | ![Task form](docs/task-form.png) |

## AI development experience – Code0

> **Fill this in yourself, honestly, after you actually use Code0.** The assessment asks for 3–5 real activities, what you independently verified, and the outcome. Only describe things you really did.

### 1. <task, e.g. "Understanding the project structure">
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

### 2. <task>
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

### 3. <task>
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

_Suggestions of real things to try with Code0: ask it to explain `middleware/validate.js`, review the auth flow for security issues, suggest additional edge-case tests, or help debug a failing test; then check each answer against the code and test run._
