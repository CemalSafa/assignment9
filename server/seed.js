import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';
import { BCRYPT_COST, passwordProblem } from './passwords.js';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

// The seed accounts' password comes from the environment, never from the source code.
const SEED_PASSWORD = process.env.SEED_PASSWORD;

const userData = [
  { email: 'alice@example.com', role: 'user' },
  { email: 'bob@example.com', role: 'user' },
  { email: 'admin@example.com', role: 'admin' },
];

const authorData = [
  { name: 'George Orwell', born: 1903 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Ursula K. Le Guin', born: 1929 },
  { name: 'Carl Sagan', born: 1934 },
  { name: 'Yuval Noah Harari', born: 1976 },
];

// Books are spread between alice and bob. Both own "Dune": the unique rule is per owner.
function buildBooks(author, user) {
  const alice = user['alice@example.com'];
  const bob = user['bob@example.com'];
  return [
    { owner: alice, title: 'Nineteen Eighty-Four', author: author['George Orwell'], year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['dystopia', 'classic'] },
    { owner: alice, title: 'Dune', author: author['Frank Herbert'], year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['sci-fi', 'classic'] },
    { owner: alice, title: 'A Wizard of Earthsea', author: author['Ursula K. Le Guin'], year: 1968, genre: 'fantasy', read: false, tags: ['magic'] },
    { owner: alice, title: 'Cosmos', author: author['Carl Sagan'], year: 1980, genre: 'science', read: false },
    { owner: alice, title: 'Sapiens', author: author['Yuval Noah Harari'], year: 2011, genre: 'history', read: false },
    { owner: bob, title: 'Animal Farm', author: author['George Orwell'], year: 1945, genre: 'fiction', read: true, rating: 4, tags: ['satire', 'classic'] },
    { owner: bob, title: 'Dune', author: author['Frank Herbert'], year: 1965, genre: 'fiction', read: false },
    { owner: bob, title: 'The Left Hand of Darkness', author: author['Ursula K. Le Guin'], year: 1969, genre: 'fiction', read: true, rating: 4 },
    { owner: bob, title: 'Pale Blue Dot', author: author['Carl Sagan'], year: 1994, genre: 'science', read: true, rating: 3 },
    { owner: bob, title: 'Homo Deus', author: author['Yuval Noah Harari'], year: 2015, genre: 'non-fiction', read: true, rating: 3 },
  ];
}

async function seed() {
  if (!SEED_PASSWORD) {
    throw new Error('SEED_PASSWORD is not set. Add it to server/.env (see .env.example).');
  }
  const problem = passwordProblem(SEED_PASSWORD);
  if (problem) throw new Error(`SEED_PASSWORD is not valid: ${problem}`);

  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  // Make the indexes in the database match the schemas. This also drops indexes
  // that are no longer in a schema, such as the old title+author index of books.
  await Promise.all([Author.syncIndexes(), Book.syncIndexes(), User.syncIndexes()]);

  // empty everything first, so running the seed again gives the same result
  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  // one hash per account: bcrypt adds a different salt each time
  const users = await User.insertMany(
    await Promise.all(
      userData.map(async (u) => ({
        ...u,
        passwordHash: await bcrypt.hash(SEED_PASSWORD, BCRYPT_COST),
      }))
    )
  );
  const userId = Object.fromEntries(users.map((u) => [u.email, u._id]));

  const authors = await Author.insertMany(authorData);
  const authorId = Object.fromEntries(authors.map((a) => [a.name, a._id]));

  const books = await Book.insertMany(buildBooks(authorId, userId));

  console.log(`Seeded ${users.length} users, ${authors.length} authors and ${books.length} books.`);
  console.log(`Accounts: ${userData.map((u) => `${u.email} (${u.role})`).join(', ')}`);
  console.log('Their password is the value of SEED_PASSWORD in server/.env.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
