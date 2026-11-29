import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const authorData = [
  { name: 'George Orwell', born: 1903 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Ursula K. Le Guin', born: 1929 },
  { name: 'Carl Sagan', born: 1934 },
  { name: 'Yuval Noah Harari', born: 1976 },
];

function buildBooks(id) {
  return [
    { title: 'Nineteen Eighty-Four', author: id['George Orwell'], year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['dystopia', 'classic'] },
    { title: 'Animal Farm', author: id['George Orwell'], year: 1945, genre: 'fiction', read: true, rating: 4, tags: ['satire', 'classic'] },
    { title: 'Dune', author: id['Frank Herbert'], year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['sci-fi', 'classic'] },
    { title: 'A Wizard of Earthsea', author: id['Ursula K. Le Guin'], year: 1968, genre: 'fantasy', read: false, tags: ['magic'] },
    { title: 'The Left Hand of Darkness', author: id['Ursula K. Le Guin'], year: 1969, genre: 'fiction', read: true, rating: 4 },
    { title: 'Cosmos', author: id['Carl Sagan'], year: 1980, genre: 'science', read: false },
    { title: 'Pale Blue Dot', author: id['Carl Sagan'], year: 1994, genre: 'science', read: true, rating: 3 },
    { title: 'Sapiens', author: id['Yuval Noah Harari'], year: 2011, genre: 'history', read: false },
    { title: 'Homo Deus', author: id['Yuval Noah Harari'], year: 2015, genre: 'non-fiction', read: true, rating: 3 },
  ];
}

async function seed() {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  // make sure the indexes exist before inserting
  await Promise.all([Author.init(), Book.init()]);

  await Book.deleteMany({});
  await Author.deleteMany({});

  const authors = await Author.insertMany(authorData);
  const idByName = Object.fromEntries(authors.map((a) => [a.name, a._id]));

  const books = await Book.insertMany(buildBooks(idByName));

  console.log(`Seeded ${authors.length} authors and ${books.length} books.`);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());