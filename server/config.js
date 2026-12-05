// All server settings come from the environment (loaded with node --env-file=.env).
// server.js and the middleware import them from here, so they are read in one place.

export const PORT = Number(process.env.PORT) || 3000;
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
export const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

export const JWT_SECRET = process.env.JWT_SECRET;
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

// A missing or short secret would make every token easy to forge,
// so the server refuses to start instead of running with it.
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters.');
  console.error('Set a long random value in server/.env (see server/.env.example).');
  process.exit(1);
}
