# Assignment 10 — Reading List with MongoDB, Mongoose & Docker Compose

This project is a **Node.js (ES Modules) + Express 5 + Mongoose + MongoDB** backend and **React + Vite** frontend application developed for **Assignment 10** of the **Web Programming - Fall 2026** course.

> This repository started as Assignment 9 (the same Reading List app with an in-memory store). The Assignment 9 write-up is kept in [ASSIGNMENT_9.md](ASSIGNMENT_9.md).

> **Database Setup Note:** The database runs locally via **Docker Compose** (`mongo:8`, bound to `127.0.0.1:27017:27017` with a named volume). *(If Docker cannot be run and a free MongoDB Atlas cluster is used instead, only `MONGODB_URI` in the local `.env` file changes; connection strings containing credentials are never committed, and `compose.yaml` remains in the repository.)*

## Installation & Running

### 1. Start the Database (Docker Compose)

From the repository root, start the MongoDB service in detached mode:

```bash
docker compose up -d
```

To inspect MongoDB logs:

```bash
docker compose logs -f
```

### 2. Backend Setup (Server & Seed)

Navigate to `server/`, install dependencies, create a `.env` file from `.env.example`, and populate the database with sample data:

```bash
cd server
npm install
cp .env.example .env
npm run seed
```

Start the server:

```bash
npm start
```

Or run in development mode (`node --watch`):

```bash
npm run dev
```

### 3. Frontend Setup (React + Vite)

In a separate terminal, navigate to `client/`, install dependencies, create `.env` from `.env.example`, and start the development server:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

`node_modules` and `.env` files are excluded via `.gitignore` and are never committed to the repository.

### Server (`server/.env.example`)

```env
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/readinglist
```

### Client (`client/.env.example`)

```env
VITE_API_URL=http://localhost:3000
```

## File Organization

```text
assignment9/
├── compose.yaml
├── server/
│   ├── models/
│   │   ├── Book.js
│   │   ├── Author.js
│   │   └── transform.js
│   ├── server.js
│   ├── seed.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── client/
│   ├── src/
│   │   ├── api/
│   │   │   ├── request.js
│   │   │   ├── books.js
│   │   │   └── authors.js
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── .gitignore
├── ASSIGNMENT_9.md
└── README.md
```

## Sorting & Pagination Notes (`GET /api/books`)

* **Sorting by `rating` (`sort=rating`):** *(Document here where unrated books (`rating: null`) appear when sorting ascending vs. descending and explain why—e.g., how MongoDB BSON type comparison orders `null` values relative to numbers, or how your query handles them.)*
* **Pagination & `X-Total-Count`:** The response body returns an array of books for the requested page, while the total number of matching documents (before paging) is returned in the `X-Total-Count` header. Both the page query and `countDocuments` run concurrently with `Promise.all`.

## 7. Testing Evidence (`curl --include` & `mongosh`)

Paste the full output (status line, headers, and body) of the commands executed against your running server and MongoDB container below. At least twelve `curl --include` requests must cover all required scenarios.

### A. `curl --include` Requests (At Least 12 Requests)

#### 1. `200` — List combining at least two query parameters + `X-Total-Count` header

```bash
curl --include "http://localhost:3000/api/books?genre=fiction&sort=title&order=asc&page=1&limit=5"
```

```text
[PASTE OUTPUT HERE]
```

#### 2. `200` — Single book showing the populated `author`

```bash
curl --include "http://localhost:3000/api/books/<BOOK_ID>"
```

```text
[PASTE OUTPUT HERE]
```

#### 3. `201` — Create a book + `Location` header

```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"New Test Book","author":"<AUTHOR_ID>","year":2024,"genre":"science","tags":["Test","Demo"]}'
```

```text
[PASTE OUTPUT HERE]
```

#### 4. `400` — Invalid body showing `details`

```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"","year":999}'
```

```text
[PASTE OUTPUT HERE]
```

#### 5. `400` — `rating` sent for a book that is not `read`

```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"Unread Rated Book","author":"<AUTHOR_ID>","year":2022,"read":false,"rating":4}'
```

```text
[PASTE OUTPUT HERE]
```

#### 6. `400` — Malformed `id`

```bash
curl --include "http://localhost:3000/api/books/not-a-valid-objectid"
```

```text
[PASTE OUTPUT HERE]
```

#### 7. `404` — Well-formed `id` that does not exist

```bash
curl --include "http://localhost:3000/api/books/65f1a2b3c4d5e6f7a8b9c0d1"
```

```text
[PASTE OUTPUT HERE]
```

#### 8. `400` — Book with an `author` id that does not exist

```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"Ghost Author Book","author":"65f1a2b3c4d5e6f7a8b9c0d1","year":2023}'
```

```text
[PASTE OUTPUT HERE]
```

#### 9. `409` — Duplicate book

```bash
curl --include -X POST "http://localhost:3000/api/books" \
  -H "Content-Type: application/json" \
  -d '{"title":"<EXISTING_TITLE>","author":"<AUTHOR_ID>","year":2020}'
```

```text
[PASTE OUTPUT HERE]
```

#### 10. `409` — Deleting an author who still has books

```bash
curl --include -X DELETE "http://localhost:3000/api/authors/<AUTHOR_WITH_BOOKS_ID>"
```

```text
[PASTE OUTPUT HERE]
```

#### 11. `204` — Delete a book

```bash
curl --include -X DELETE "http://localhost:3000/api/books/<BOOK_ID>"
```

```text
[PASTE OUTPUT HERE]
```

#### 12. `404` — Repeat the same delete request

```bash
curl --include -X DELETE "http://localhost:3000/api/books/<BOOK_ID>"
```

```text
[PASTE OUTPUT HERE]
```

#### 13. `200` — `GET /api/stats` before and after a change

```bash
curl --include "http://localhost:3000/api/stats"
# (Perform a POST/PATCH/DELETE request in between)
curl --include "http://localhost:3000/api/stats"
```

```text
[PASTE BEFORE-CHANGE OUTPUT HERE]

[PASTE AFTER-CHANGE OUTPUT HERE]
```

### B. `mongosh` Commands (Run Inside the Container)

#### 1. `db.books.findOne()`

```text
[PASTE OUTPUT HERE]
```

*Explanation:* Explain how the `author` field is stored as an `ObjectId` reference inside the book document and describe the structure of the embedded `tags` array.

#### 2. `db.authors.findOne()`

```text
[PASTE OUTPUT HERE]
```

*Explanation:* Briefly describe the fields and timestamps stored in the author document.

#### 3. `db.books.getIndexes()`

```text
[PASTE OUTPUT HERE]
```

*Explanation:* Point out the compound unique index (and any additional indexes) created on the `books` collection.

## 8. README: Reasoning Questions

*(Note: Review each 2–4 sentence draft below, run the required experiments, and rewrite them in your own words based on your actual observations.)*

### 1. Persistence (Experiment)

Restarting the Node server does not affect stored books or authors because the data resides in MongoDB rather than server memory. Running `docker compose down` followed by `docker compose up -d` recreates the container while preserving all data because the named volume defined in `compose.yaml` persists on the host. However, running `docker compose down -v` also removes that named volume, so starting the container afterward with `docker compose up -d` results in a completely empty database.

### 2. `unique` (Experiment)

Attempting to insert the same book twice causes MongoDB to throw a `MongoServerError` (or `MongoBulkWriteError`) with error code `11000` (`E11000 duplicate key error`). In Mongoose, `unique` is not a validation rule—it is a schema option that instructs MongoDB to build a unique index in the database. My centralized error-translation helper checks for `err.code === 11000` and translates it into a `409 Conflict` JSON response.

### 3. Update Validators (Experiment)

When `findByIdAndUpdate` is called with default options (`runValidators: false`), updating a book's `year` to a future value succeeds without running schema validators. Passing `{ runValidators: true }` enables update validators and rejects the invalid year with a `ValidationError`. Using `find -> change -> save()` for `PATCH` and `PUT` ensures the entire document is validated as a whole—including cross-field rules like `rating` depending on `read`—and keeps document middleware consistent.

### 4. Not Found vs. Invalid

A malformed `id` does not match MongoDB's 24-character hex `ObjectId` format, so Mongoose fails to cast it and throws a `CastError`, which the API translates to `400 Bad Request`. A well-formed `id` that matches no document is a valid query that simply returns `null` from Mongoose, which the API handles as `404 Not Found`.

### 5. Embedding vs. Referencing

`tags` are embedded because each book has a small, bounded list (at most 5 strings) that belongs exclusively to that book and is always loaded with it. `author` is referenced because authors are independent entities shared across multiple books and require their own CRUD endpoints and referential checks. If tags later needed their own descriptions, colors, or global renaming across all books, referencing a separate `Tag` collection would make more sense.

### 6. Integrity and `populate` (Experiment)

When the deletion guard is temporarily removed and an author with existing books is deleted, requesting one of those books via `GET /api/books/:id` returns `null` for the populated `author` field because the referenced document no longer exists. When requesting a list of ten books, `populate('author')` collects the distinct author IDs from those ten books and executes a batched query (using `$in`) against the `authors` collection to attach the matching author documents.

### 7. Secrets and Configuration

The MongoDB connection string (`MONGODB_URI`) is loaded from environment variables at runtime, with a safe placeholder documented in `server/.env.example` and the actual value stored in `server/.env`. Because `.env` is listed in `.gitignore`, no secrets or connection strings are committed to Git. A classmate or hosted deployment can point to a different database simply by setting their own `MONGODB_URI` in `.env` or the host environment without editing any source code.

## Self-Study Notes

* **Case-insensitive `title` + `author` uniqueness:** *(Explain the approach you chose—e.g., a compound unique index with a case-insensitive collation or a normalized lowercase field—and how you tested it.)*
* **Computing statistics (`GET /api/stats` — Aggregation Pipeline vs. JS):** *(Explain whether you used MongoDB's aggregation pipeline with `$group` or computed stats in JavaScript, and why.)*
* **`mongoose.isValidObjectId` vs. `mongoose.isObjectIdOrHexString`:** *(Summarize the difference between the two helpers and why certain inputs can behave unexpectedly.)*
* **Mongoose query logging and `populate` behavior:** *(Describe what `mongoose.set('debug', true)` revealed about the queries executed during `populate`.)*
* **Effect of `lean()` on `toJSON` transforms:** *(Explain how `lean()` returns plain JavaScript objects, bypassing Mongoose document hydration and the `toJSON` transform—which would leak `_id` and `__v` to the client.)*
* **Inspecting MongoDB logs with `docker compose logs`:** *(Note what connection, index creation, or query details you observed in the container logs.)*

## Challenges Faced & Solutions

* *(Briefly describe any technical challenges encountered while migrating from in-memory storage to MongoDB/Mongoose or updating the React client, along with how you resolved them.)*
