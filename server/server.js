import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { PORT, CLIENT_ORIGIN, MONGODB_URI } from './config.js';
import { signToken } from './tokens.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import Author from './models/Author.js';
import Book, { GENRES } from './models/Book.js';
import User from './models/User.js';

const app = express();

app.use(requestLogger);
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
app.use(express.json());

// Malformed JSON in the request body -> JSON error instead of HTML
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  return next(err);
});

// ---------- helpers ----------

// Translates database errors into HTTP responses.
// Returns true if it handled the error, false if it is a real server error.
function translateDbError(err, res) {
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => e.message),
    });
    return true;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: `Invalid value for ${err.path}` });
    return true;
  }
  if (err.code === 11000) {
    const key = err.keyPattern ?? {};
    let message = 'A document with the same unique value already exists';
    if ('email' in key) message = 'An account with this email already exists';
    else if ('owner' in key) message = 'You already have a book with this title and author';
    res.status(409).json({ error: message });
    return true;
  }
  return false;
}

// Wraps an async route handler: every database error goes through translateDbError
const route = (handler) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (err) {
    if (!translateDbError(err, res)) next(err);
  }
};

const isValidId = (id) => mongoose.isObjectIdOrHexString(id);

// ---------- authentication ----------

const BCRYPT_COST = 12;
const PASSWORD_MIN_CHARS = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after the first 72 bytes

function passwordProblem(password) {
  if (password.length < PASSWORD_MIN_CHARS) {
    return `password must be at least ${PASSWORD_MIN_CHARS} characters`;
  }
  // count bytes, not characters: "ş" or an emoji takes more than one byte in UTF-8
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    return `password must be at most ${PASSWORD_MAX_BYTES} bytes`;
  }
  return null;
}

app.post('/api/auth/register', route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password are required and must be strings' });
  }
  const problem = passwordProblem(password);
  if (problem) return res.status(400).json({ error: problem });

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  // Only email and the hash are used: a "role" (or any other field) in the body is ignored,
  // so every registration creates a normal user. A duplicate email is caught by the
  // unique index (error 11000) and turned into a 409 by translateDbError.
  const user = await User.create({ email, passwordHash });
  res.status(201).json(user);
}));

// A real bcrypt hash of a random value that nobody knows. When the email is unknown,
// the password is still compared against it, so an unknown email and a wrong password
// take about the same time and cannot be told apart by measuring the response.
const DUMMY_HASH = await bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_COST);
const INVALID_LOGIN = 'Invalid email or password';

app.post('/api/auth/login', route(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password are required and must be strings' });
  }

  // emails are stored in lower case, so the lookup ignores case
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // the same status, message and header for an unknown email and a wrong password
  if (!user || !passwordMatches) {
    return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: INVALID_LOGIN });
  }

  res.status(200).json({ token: signToken(user), user });
}));

// ---------- protected routes start here ----------
// The public routes above are registered first. From here on, requireAuth is applied
// to whole path prefixes, so any route added later under these paths is protected
// automatically.

app.use('/api/me', requireAuth);
app.use('/api/authors', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/stats', requireAuth);

app.get('/api/me', (req, res) => {
  res.status(200).json(req.user);
});

// ---------- authors ----------
// Authors are shared: every logged-in user may list and add them,
// but only an administrator may change or delete them.

const adminOnly = requireRole('admin');

app.get('/api/authors', route(async (req, res) => {
  const authors = await Author.find().sort({ name: 1 });
  res.status(200).json(authors);
}));

app.get('/api/authors/:id', validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  res.status(200).json(author);
}));

app.post('/api/authors', route(async (req, res) => {
  const { name, born } = req.body ?? {};
  const author = await Author.create({ name, born });
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}));

app.patch('/api/authors/:id', adminOnly, validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });

  const body = req.body ?? {};
  if ('name' in body) author.name = body.name;
  if ('born' in body) author.born = body.born;

  await author.save();
  res.status(200).json(author);
}));

app.delete('/api/authors/:id', adminOnly, validateId, route(async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });

  const hasBooks = await Book.exists({ author: author._id });
  if (hasBooks) {
    return res.status(409).json({ error: 'Cannot delete an author who still has books' });
  }

  await author.deleteOne();
  res.status(204).end();
}));
// ---------- books ----------

const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const bookDefaults = () => ({ genre: 'other', read: false, rating: null, tags: [] });

// Returns an error message if the value is not the id of an existing author.
// A missing author is left to the schema's "required" rule.
async function authorProblem(value) {
  if (value === undefined || value === null) return null;
  if (!isValidId(value) || !(await Author.exists({ _id: value }))) {
    return 'author must be the id of an existing author';
  }
  return null;
}
// ---------- book list with query options ----------

const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const QUERY_KEYS = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function parseInteger(value, min, max) {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

// Returns { filter, sort, limit, page } or { error }
function parseBooksQuery(query) {
  for (const key of QUERY_KEYS) {
    if (key in query && typeof query[key] !== 'string') {
      return { error: `${key} must be given once, as a single value` };
    }
  }

  const filter = {};

  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) {
      return { error: `genre must be one of: ${GENRES.join(', ')}` };
    }
    filter.genre = query.genre;
  }
  if (query.read !== undefined) {
    if (!['true', 'false'].includes(query.read)) {
      return { error: 'read must be true or false' };
    }
    filter.read = query.read === 'true';
  }
  if (query.author !== undefined) {
    if (!isValidId(query.author)) return { error: 'author must be a valid author id' };
    filter.author = query.author;
  }
  if (query.tag !== undefined) {
    const tag = query.tag.trim().toLowerCase();
    if (!tag) return { error: 'tag must not be empty' };
    filter.tags = tag; // matches books whose tags array contains it
  }
  if (query.q !== undefined && query.q.trim() !== '') {
    filter.title = { $regex: escapeRegex(query.q.trim()), $options: 'i' };
  }

  const sortField = query.sort ?? 'createdAt';
  if (!SORT_FIELDS.includes(sortField)) {
    return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
  }
  const order = query.order ?? 'asc';
  if (!['asc', 'desc'].includes(order)) {
    return { error: 'order must be asc or desc' };
  }

  const limit = query.limit === undefined ? 10 : parseInteger(query.limit, 1, 50);
  if (limit === null) return { error: 'limit must be an integer from 1 to 50' };
  const page = query.page === undefined ? 1 : parseInteger(query.page, 1, Number.MAX_SAFE_INTEGER);
  if (page === null) return { error: 'page must be an integer of 1 or more' };

  // _id as a tie-breaker keeps the page order stable
  const sort = { [sortField]: order === 'asc' ? 1 : -1, _id: 1 };
  return { filter, sort, limit, page };
}

app.get('/api/books', route(async (req, res) => {
  const parsed = parseBooksQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const { sort, limit, page } = parsed;
  // every book query includes the owner: a user only ever sees their own books
  const filter = { ...parsed.filter, owner: req.user._id };
  const [books, total] = await Promise.all([
    Book.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('author', 'name'),
    Book.countDocuments(filter),
  ]);

  res.set('X-Total-Count', String(total));
  res.status(200).json(books);
}));
app.get('/api/books/:id', validateId, route(async (req, res) => {
  // another user's book is "not found" too, so the client cannot tell the two cases apart
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id })
    .populate('author', 'name');
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.status(200).json(book);
}));

app.post('/api/books', route(async (req, res) => {
  const body = req.body ?? {};
  const problem = await authorProblem(body.author);
  if (problem) return res.status(400).json({ error: problem });

  const data = {};
  for (const field of BOOK_FIELDS) {
    if (field in body) data[field] = body[field];
  }
  // the owner is always the logged-in user; an "owner" in the body is not in BOOK_FIELDS
  data.owner = req.user._id;
  const book = await Book.create(data);
  await book.populate('author', 'name');
  res.status(201).location(`/api/books/${book.id}`).json(book);
}));
app.put('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });

  const body = req.body ?? {};
  const problem = await authorProblem(body.author);
  if (problem) return res.status(400).json({ error: problem });

  // full replacement: omitted optional fields go back to their defaults
  const defaults = bookDefaults();
  for (const field of BOOK_FIELDS) {
    if (field in body) book[field] = body[field];
    else if (field in defaults) book[field] = defaults[field];
    else book[field] = undefined; // required field missing -> schema reports it
  }

  await book.save();
  await book.populate('author', 'name');
  res.status(200).json(book);
}));

app.patch('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });

  const body = req.body ?? {};
  if ('author' in body) {
    const problem = await authorProblem(body.author);
    if (problem) return res.status(400).json({ error: problem });
  }

  for (const field of BOOK_FIELDS) {
    if (field in body) book[field] = body[field];
  }

  await book.save();
  await book.populate('author', 'name');
  res.status(200).json(book);
}));

app.delete('/api/books/:id', validateId, route(async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.status(204).end();
}));
// ---------- statistics ----------

app.get('/api/stats', route(async (req, res) => {
  // computed only from the caller's own books
  // (aggregate does not cast types, but req.user._id is already an ObjectId)
  const own = { owner: req.user._id };
  const [total, read, ratingResult, genreResult] = await Promise.all([
    Book.countDocuments(own),
    Book.countDocuments({ ...own, read: true }),
    Book.aggregate([{ $match: own }, { $group: { _id: null, avg: { $avg: '$rating' } } }]),
    Book.aggregate([{ $match: own }, { $group: { _id: '$genre', count: { $sum: 1 } } }]),
  ]);

  const avg = ratingResult[0]?.avg ?? null;
  const byGenre = {};
  for (const item of genreResult) byGenre[item._id] = item.count;

  res.status(200).json({
    total,
    read,
    unread: total - read,
    averageRating: avg === null ? null : Number(avg.toFixed(1)),
    byGenre,
  });
}));
// ---------- fallbacks ----------

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

// ---------- start: connect first, then listen ----------

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  console.error('Is the database running? Try: docker compose up -d');
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});