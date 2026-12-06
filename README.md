# Lab 11 — Reading List with Users, Passwords, Tokens and Roles

The Reading List app (Node.js ES modules, Express 5, Mongoose 9, MongoDB 8, React 19 + Vite) is now multi-user:

- people register and log in; passwords are stored as **bcrypt** hashes;
- the server hands out a signed **JWT** that the client sends as `Authorization: Bearer <token>`;
- every book belongs to the user who created it, and statistics are computed per user;
- any logged-in user may list and add authors, but only an **admin** may edit or delete them.

Earlier write-ups: [ASSIGNMENT_10.md](ASSIGNMENT_10.md) (MongoDB version) and [ASSIGNMENT_9.md](ASSIGNMENT_9.md) (in-memory version).

## Installation and running

You need Node.js 20.6 or later (the server uses `node --env-file`) and Docker.

### 1. Database

From the repository root:

```bash
docker compose up -d
```

MongoDB 8 listens on `127.0.0.1:27017` and keeps its data in the named volume `mongo-data`.

### 2. Server (port 3000)

```bash
cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Fill in `server/.env`:

| Variable | Meaning |
|---|---|
| `PORT` | API port, default `3000` |
| `CLIENT_ORIGIN` | The only origin CORS allows, default `http://localhost:5173` |
| `MONGODB_URI` | Default `mongodb://127.0.0.1:27017/readinglist` |
| `JWT_SECRET` | Signing secret, **at least 32 characters** or the server refuses to start. Generate one with `node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Token lifetime in jsonwebtoken format, default `1h` (a plain number means seconds) |
| `SEED_PASSWORD` | Password of every seeded account (8 characters to 72 bytes) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrator created by `npm run seed-admin` |

`.env` is git-ignored; only `.env.example` (without real values) is committed.

```bash
npm run seed         # 3 users, 5 authors, 10 books (removes existing data)
npm run seed-admin   # creates ADMIN_EMAIL as an admin, or resets its password and makes it admin
npm run dev          # node --watch --env-file=.env server.js
```

Run `seed-admin` after `seed`, because the seed script deletes all users.

Seeded accounts (password: `SEED_PASSWORD`):

| Email | Role | Books |
|---|---|---|
| `alice@example.com` | user | 5 |
| `bob@example.com` | user | 5 |
| `admin@example.com` | admin | 0 |

### 3. Client (port 5173)

```bash
cd client
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm run dev
```

Open <http://localhost:5173>. Without a session the app shows the login page; the "Register" button switches the form to registration.

## API

New routes in this lab (the book, author and statistics routes from Assignment 10 remain):

| Method and path | Auth | Success | Errors |
|---|---|---|---|
| `POST /api/auth/register` | none | `201` the new user (never the hash) | `400` invalid email or password, `409` email taken |
| `POST /api/auth/login` | none | `200 { token, user }` | `400` missing fields, `401` wrong email or password (same answer for both) |
| `GET /api/me` | token | `200` the current user | `401` |
| `/api/books…`, `/api/stats` | token | only the caller's own books | `401`; another user's book is `404` |
| `GET`/`POST /api/authors` | token | as before | `401` |
| `PATCH`/`DELETE /api/authors/:id` | token, admin | `200` / `204` | `401`, `403` for non-admins, `409` when the author still has books |

The token is HS256, carries `{ role }` with the user id as `sub`, and expires after `JWT_EXPIRES_IN`. The server still loads the user from the database on every request, so a deleted user's token stops working at once.

## File organization

```
compose.yaml                MongoDB 8 for development
server/
  config.js                 reads the environment, stops if JWT_SECRET is missing or short
  tokens.js                 signToken / verifyToken (HS256 only)
  passwords.js              bcrypt cost and the password rules (8 characters, 72 bytes)
  middleware/
    logger.js               method, URL, status and duration of every request
    auth.js                 requireAuth (401) and requireRole (403)
    validateId.js           400 for an :id that is not an ObjectId
  models/
    User.js                 email, passwordHash (select: false), role, timestamps
    Book.js                 now with a required owner; unique per owner + title + author
    Author.js
    transform.js            shared toJSON: id instead of _id, never passwordHash
  server.js                 middleware order, routes, error handling
  seed.js / seed-admin.js   sample data / administrator from the environment
client/src/
  api/request.js            the only place that calls fetch; adds the Bearer header, reports 401s
  api/auth.js               registerApi, loginApi, fetchMe
  api/books.js, authors.js  book and author requests
  AuthContext.jsx           AuthProvider: session in localStorage, login, register, logout
  useAuth.js                the context object and the useAuth() hook
  ProtectedRoute.jsx        sends logged-out users to /login and back afterwards
  pages/LoginPage.jsx       log in or register, server errors, disabled while pending
  pages/BooksPage.jsx       the Reading List page with the current user and a logout button
  components/               filters, list, form, pagination, stats, author manager
```

## Middleware order

| # | Middleware | Why it is here |
|---|---|---|
| 1 | `requestLogger` | First, so it times every request, also the ones rejected later. It logs only method, URL, status and duration, never bodies or the `Authorization` header. |
| 2 | `cors({ origin: CLIENT_ORIGIN })` | Before any authentication: a browser preflight (`OPTIONS`) never carries the token and must get CORS headers, not a 401. |
| 3 | `express.json()` | Parses JSON bodies before the routes read `req.body`. |
| 4 | Malformed-JSON handler (4 parameters) | Right after the parser, so a broken body becomes a JSON `400` instead of an HTML error page. |
| 5 | `POST /api/auth/register`, `POST /api/auth/login` | Public routes, registered before the protection below. |
| 6 | `requireAuth` on `/api/me`, `/api/authors`, `/api/books`, `/api/stats` | Protects whole path prefixes, so a new route under them cannot be left unprotected by mistake. |
| 7 | Per route: `requireRole('admin')`, then `validateId` | The role check needs `req.user` from step 6; checking the role first gives non-admins a 403 even for a malformed id. Every `:id` route has `validateId`. |
| 8 | `/api` 404 fallback | Unknown API paths get a JSON 404. |
| 9 | Error handler (4 parameters) | Last: logs the error on the server and answers a generic 500. |

`requireAuth` answers `401` with `WWW-Authenticate: Bearer` for client problems (no token, bad signature, expired, unknown user) and passes anything else, such as a database error, to `next(err)`.

## Client

- `request.js` keeps the token outside React; every API module sends it without passing it around. A `401` on a request that carried a token calls the handler registered by `AuthProvider` (a `401` without a token, such as a wrong password, does not).
- `AuthProvider` reads the session from `localStorage` when its module loads, before any component renders, so the first request already has the token. Only the token and the public user object are stored, never the password.
- When the handler runs, the session is removed, `ProtectedRoute` redirects to `/login`, and the login page says "Your session has expired". After logging in again the user returns to the page they wanted.
- The books page shows the email, the role and a logout button. Only admins see the author Edit and Delete buttons; if the server still refuses (`403`), its message is shown. All changes wait for the server's answer (no optimistic updates), and server text is rendered as text, never as HTML.

## Testing evidence

The tokens were taken from `POST /api/auth/login` (`$ALICE_TOKEN`, `$BOB_TOKEN`, `$ADMIN_TOKEN`). All outputs below were produced against the running server on 2026-12-06.

- **Tampered token (11):** Alice's token with the payload decoded, `role` changed to `admin`, re-encoded as base64url, header and signature kept as they were.
- **Expired token (12):** signed with the real `JWT_SECRET` and `expiresIn: 1` (one second) using `jsonwebtoken`, then sent two seconds later. Setting `JWT_EXPIRES_IN=10s` in `.env` and waiting has the same effect.

### 1. Register: 201, the response has no password hash

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"Evidence-User@Example.com","password":"evidence-pass-123"}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 161
ETag: W/"a1-rRF22bGUk7CH8tXPM0kvvbeHstA"
Date: Sun, 06 Dec 2026 11:50:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"evidence-user@example.com","role":"user","createdAt":"2026-12-06T11:50:43.255Z","updatedAt":"2026-12-06T11:50:43.255Z","id":"6b154c13b3dbe2aec84603e6"}
```

### 2. Register with "role":"admin" in the body: still a normal user

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"evidence-role@example.com","password":"evidence-pass-123","role":"admin"}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 161
ETag: W/"a1-5suVSpJH414Dm75XyhAzaNMPt8E"
Date: Sun, 06 Dec 2026 11:50:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"evidence-role@example.com","role":"user","createdAt":"2026-12-06T11:50:43.495Z","updatedAt":"2026-12-06T11:50:43.495Z","id":"6b154c13b3dbe2aec84603e7"}
```

### 3. Register the same email again: 409

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"evidence-user@example.com","password":"evidence-pass-123"}'
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NOQPYJ3cv7c3StACFp1g1xDrMhw"
Date: Sun, 06 Dec 2026 11:50:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An account with this email already exists"}
```

### 4. Register with an invalid email: 400

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"evidence-pass-123"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 79
ETag: W/"4f-eZqF39T4o8KHu4Lh3r8Zw1nvHKw"
Date: Sun, 06 Dec 2026 11:50:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["email must be a valid email address"]}
```

### 5. Register with a short password: 400

```bash
curl --include -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"someone@example.com","password":"short"}'
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 50
ETag: W/"32-y9k1mIJNpTXmeqLFYmQC47P58VE"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"password must be at least 8 characters"}
```

### 6. Login: 200 with a token and the user

```bash
curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"<SEED_PASSWORD>"}'
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 364
ETag: W/"16c-UFsctVVBHqHEHEsk/nMnMyJRnqM"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoidXNlciIsImlhdCI6MTc5NjU1Nzg0NCwiZXhwIjoxNzk2NTYxNDQ0LCJzdWIiOiI2YjE0NTdiMDAyMjFiODEzNDI0NzJhY2EifQ.ATMaIbmUmoVgSXf9iXmiUYXOzL22A0b_l1knJ9NdGSY","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-05T18:28:00.710Z","updatedAt":"2026-12-05T18:28:00.710Z","id":"6b1457b00221b81342472aca"}}
```

### 7. Login with a wrong password: 401

```bash
curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"wrong-password-123"}'
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### 8. Login with an unknown email: the same 401

```bash
curl --include -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password-123"}'
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### 9. GET /api/me with a token: 200

```bash
curl --include http://localhost:3000/api/me -H "Authorization: Bearer $ALICE_TOKEN"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-2+y0OR8MagzwmbTsufBrgBwdRxM"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-05T18:28:00.710Z","updatedAt":"2026-12-05T18:28:00.710Z","id":"6b1457b00221b81342472aca"}
```

### 10. GET /api/me without a token: 401

```bash
curl --include http://localhost:3000/api/me
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Sun, 06 Dec 2026 11:50:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 11. Tampered token (role changed to admin, signature kept): 401

```bash
curl --include http://localhost:3000/api/me -H "Authorization: Bearer $TAMPERED_TOKEN"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Sun, 06 Dec 2026 11:50:45 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 12. Expired token: 401

```bash
curl --include http://localhost:3000/api/me -H "Authorization: Bearer $EXPIRED_TOKEN"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Sun, 06 Dec 2026 11:50:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 13. Bob asks for one of Alice's books: 404

```bash
curl --include http://localhost:3000/api/books/6b1457b00221b81342472ad2 -H "Authorization: Bearer $BOB_TOKEN"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Sun, 06 Dec 2026 11:50:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 14. Alice creates a book with Bob's id as owner: the owner is Alice

```bash
curl --include -X POST http://localhost:3000/api/books -H "Authorization: Bearer $ALICE_TOKEN" -H 'Content-Type: application/json' -d '{"title":"Evidence Book","author":"6b1457b00221b81342472ad0","year":2020,"genre":"other","owner":"6b1457b00221b81342472acb"}'
```

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b154c17b3dbe2aec84603ea
Content-Type: application/json; charset=utf-8
Content-Length: 298
ETag: W/"12a-Gqh6jSTX60VwQnKK07TkgPSPNrY"
Date: Sun, 06 Dec 2026 11:50:47 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Evidence Book","author":{"name":"Carl Sagan","id":"6b1457b00221b81342472ad0"},"owner":"6b1457b00221b81342472aca","year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-06T11:50:47.883Z","updatedAt":"2026-12-06T11:50:47.883Z","id":"6b154c17b3dbe2aec84603ea"}
```

Bob's id is `6b1457b00221b81342472acb`; Alice's is `6b1457b00221b81342472aca`.

### 15. A normal user deletes an author: 403

```bash
curl --include -X DELETE http://localhost:3000/api/authors/6b1457b00221b81342472ad0 -H "Authorization: Bearer $ALICE_TOKEN"
```

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 49
ETag: W/"31-tOIbbMEhPTFcjU/BM6gto+l5irk"
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"You do not have permission to do this"}
```

### 16. The admin deletes an author who still has books: 409

```bash
curl --include -X DELETE http://localhost:3000/api/authors/6b1457b00221b81342472ad0 -H "Authorization: Bearer $ADMIN_TOKEN"
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

### 17. The admin deletes an author without books: 204

```bash
curl --include -X DELETE http://localhost:3000/api/authors/6b154c18b3dbe2aec84603eb -H "Authorization: Bearer $ADMIN_TOKEN"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5


```

### 18. GET /api/stats as Alice

```bash
curl --include http://localhost:3000/api/stats -H "Authorization: Bearer $ALICE_TOKEN"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 109
ETag: W/"6d-EXuM3qZug7ejnSB4vv/pQhSKhfw"
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":2,"unread":3,"averageRating":5,"byGenre":{"history":1,"fiction":2,"fantasy":1,"science":1}}
```

### 19. GET /api/stats as Bob

```bash
curl --include http://localhost:3000/api/stats -H "Authorization: Bearer $BOB_TOKEN"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 103
ETag: W/"67-ZRwrR3eGxaYOu69MGmKtXz7oYIU"
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":4,"unread":1,"averageRating":3.5,"byGenre":{"science":1,"fiction":3,"non-fiction":1}}
```

### 20. CORS preflight for a request with an Authorization header: 204

```bash
curl --include -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count
Content-Length: 0
Date: Sun, 06 Dec 2026 11:50:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5


```

### mongosh: db.users.findOne()

```bash
docker exec assignment9-mongo-1 mongosh readinglist --quiet --eval "db.users.findOne({ email: 'evidence-user@example.com' })"
```

```js
{
  _id: ObjectId('6b154c13b3dbe2aec84603e6'),
  email: 'evidence-user@example.com',
  passwordHash: '$2b$12$vM18H4DrYwa2iTOkpgCmIOi9FQHIXjdHfnBiDUTFhQtq6zDLWujHy',
  role: 'user',
  createdAt: ISODate('2026-12-06T11:50:43.255Z'),
  updatedAt: ISODate('2026-12-06T11:50:43.255Z'),
  __v: 0
}
```

### mongosh: db.books.findOne()

```bash
docker exec assignment9-mongo-1 mongosh readinglist --quiet --eval "db.books.findOne()"
```

```js
{
  _id: ObjectId('6b1457b00221b81342472ad2'),
  title: 'Nineteen Eighty-Four',
  author: ObjectId('6b1457b00221b81342472acd'),
  owner: ObjectId('6b1457b00221b81342472aca'),
  year: 1949,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'dystopia', 'classic' ],
  __v: 0,
  createdAt: ISODate('2026-12-05T18:28:00.719Z'),
  updatedAt: ISODate('2026-12-05T18:28:00.719Z')
}
```

In `db.users.findOne()` the email is stored lowercase, and there is no password, only `passwordHash`. It is a bcrypt string: `$2b$` is the algorithm version, `12` the cost, then 22 characters of random salt followed by the hash. The API never returns this field (`select: false` and the shared `toJSON` transform).

In `db.books.findOne()` both `author` and `owner` are ObjectId references. The API fills in the author's name when it sends a book, and it always takes `owner` from the token, never from the request body (see test 14).

### Preflight in the browser

With the client running, the browser's Network tab shows an `OPTIONS` request (`204 No Content`) before the first `GET /api/books`, `/api/authors` and `/api/stats`, because the `Authorization` header is not a "simple" header. The preflight response allows the origin `http://localhost:5173` and the header `authorization` (test 20); after it the real `GET` requests return `200`.

## Reasoning questions

<!-- Written by the student in their own words. -->

### 1. Order: `cors` after `requireAuth`

With `cors` moved below the `requireAuth` lines, the page showed "Failed to fetch" and the console said the request was "blocked by CORS policy: Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin' header is present". The first requests to fail were the `OPTIONS` preflights: `requireAuth` answered them with 401 (the server log showed only `OPTIONS /api/books 401` and similar lines). Because that 401 had no CORS headers, the browser blocked the request and never sent the real `GET`.

### 2. Hashing: bcrypt instead of SHA-256

SHA-256 is designed to be fast (about 0.7 µs per hash on my machine), while bcrypt is deliberately slow, so an attacker who steals the database can try far fewer password guesses per second. In my measurements cost 10 took about 45 ms and cost 14 about 695 ms per hash, so raising the cost makes every guess roughly 16 times more expensive for the attacker. But my login route pays the same price on every login: logins get slower, and when many users log in at once the server is strained and requests have to wait in a queue.

### 3. Tampering with the token

The server rejected the token with 401 because the signature is computed with the secret key over the header and payload, so once the payload changes the old signature no longer matches, and without the secret an attacker cannot make a new one. `jwt.decode` does not check the signature at all and would simply return `role: "admin"` for the forged token. If the server made its authorization decisions from `jwt.decode`, the fake token would count as an admin and anyone could become an admin.

### 4. 401, 403 and 404

`GET /api/me` without a token (test 10) is 401 because the server does not know who is asking. Alice deleting an author (test 15) is 403 because the server knows who she is but she does not have permission; 401 would be wrong because she is already logged in. Bob asking for one of Alice's books (test 13) is 404 rather than 403, because a 403 would tell Bob that a book with that id exists.

### 5. Login messages

For a wrong password (test 7) and an unknown email (test 8) everything is the same: the status 401, the `WWW-Authenticate: Bearer` header, the message "Invalid email or password", and the time, about 175–220 ms in five tries each. What still reveals that an email is registered is the register route: trying to register an existing email answers 409 "An account with this email already exists" (test 3).

### 6. Logout

After logging out in the client I sent the old token with `curl --include http://localhost:3000/api/me` and it still worked (200 with Alice's data). Logging out only deleted the session saved in the browser; the server checks just the token's signature, its expiry and whether the user still exists, and all of these were still fine. To really invalidate the token, the server would have to remember the logged-out tokens, for example in a blacklist, and reject them.

### 7. Where to keep the token

The client keeps the token in `localStorage`, so if an attacker can run their own script on the page (XSS), the token can be stolen. With an httpOnly cookie, JavaScript could not read the token, so XSS could not steal it. But the browser would send the cookie automatically with every request to the API, which makes CSRF attacks possible.

## Self-study notes

### bcrypt and the 72-byte limit

bcrypt only uses the first 72 bytes of a password, so for a longer password a different one with the same first 72 bytes would also log in. The limit is counted in bytes, not characters, because a character like "ş" takes two bytes in UTF-8. In this project `server/passwords.js` measures the password with `Buffer.byteLength(password, 'utf8')` and registration fails with an error (400) above 72 bytes instead of cutting the password silently.

### Removing the timing difference with a dummy hash

For security, a failed login must take about the same number of milliseconds whether or not the email exists; otherwise an attacker could measure the time and learn which emails are registered. The server hashes a random password once at start-up (`DUMMY_HASH` in `server/server.js`) and, when the email is not found, compares the submitted password with that hash, so both cases run one bcrypt comparison. This is the approach recommended by the OWASP Authentication Cheat Sheet, and it works well: in my tests both cases took about 175–220 ms.

### Generating a strong secret with `node:crypto`

If someone can guess `JWT_SECRET`, they can sign their own tokens, for example a fake token with the admin role. So the secret is generated with `randomBytes` from `node:crypto` (the command is in `server/.env.example`: 48 random bytes printed as 96 hex characters). If the secret is missing or shorter than 32 characters, `server/config.js` does not let the server start.

### `jwt.verify` options and error classes

With `algorithms: ['HS256']` (`server/tokens.js`) only HS256 tokens are accepted; without it, a token whose header says `"alg": "none"` could be accepted as a fake token with no signature. When verification fails, `jsonwebtoken` throws `TokenExpiredError` (the token has expired) or `JsonWebTokenError` (bad signature, malformed token, algorithm not allowed); `TokenExpiredError` is a subclass of `JsonWebTokenError`. For these errors `server/middleware/auth.js` returns 401; anything unexpected goes to `next(err)`.

### The `WWW-Authenticate` header

In a 401 response, `WWW-Authenticate` tells the client which method to use to authenticate; here the value is `Bearer`, so the client should send a Bearer token. In this project `unauthorized()` in `server/middleware/auth.js` and the login route add `WWW-Authenticate: Bearer` to every 401 (tests 7, 8 and 10).

### Producing an expired token for tests

An expired token is tested by signing a token with a very short lifetime and waiting until it runs out. For test 12 I signed a token with the real `JWT_SECRET` and `expiresIn: 1` (one second) using `jsonwebtoken` and sent it two seconds later: the server answered `401`, and because the signature is valid the only reason is the expiry. Setting `JWT_EXPIRES_IN=10s` in `server/.env` and waiting after logging in has the same effect.

### Refresh tokens

With refresh tokens the user gets two tokens at login: a short-lived access token for every request and a long-lived refresh token that is only used to get a new access token. The server keeps the refresh tokens in its database, so on logout (or when a token is stolen) it deletes the refresh token from that list and the attacker can no longer get a new access token. The point is to make a stolen token useless quickly and to be able to really block the attacker. This project does not implement refresh tokens; it issues one access token that lives for `JWT_EXPIRES_IN` (1 hour), which is why logging out does not stop an old token (question 6). Refresh tokens are described in RFC 6749, section 1.5.

## Challenges

It was hard for me to understand why the measures against attackers are built the way they are. The experiments in the reasoning questions and self-study notes above (bcrypt timings, the tampered and expired tokens, the dummy hash, the `cors` order) are where I worked through them.
