import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import { BCRYPT_COST, passwordProblem } from './passwords.js';

// The only way to get an administrator account: the API never lets anyone choose a role.
// Creates the account in ADMIN_EMAIL, or, if that email already has an account,
// replaces its password and makes it an administrator.

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

async function seedAdmin() {
  if (!ADMIN_EMAIL) {
    throw new Error('ADMIN_EMAIL is not set. Add it to server/.env (see .env.example).');
  }
  if (!ADMIN_PASSWORD) {
    throw new Error('ADMIN_PASSWORD is not set. Add it to server/.env (see .env.example).');
  }
  const problem = passwordProblem(ADMIN_PASSWORD);
  if (problem) throw new Error(`ADMIN_PASSWORD is not valid: ${problem}`);

  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init(); // the unique email index must exist before saving

  const email = ADMIN_EMAIL.trim().toLowerCase();
  let admin = await User.findOne({ email });
  const existed = admin !== null;
  if (!existed) admin = new User({ email });

  admin.passwordHash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_COST);
  admin.role = 'admin';
  await admin.save(); // save() runs the schema validation, e.g. the email format

  console.log(`${existed ? 'Updated' : 'Created'} the administrator ${admin.email}.`);
}

seedAdmin()
  .catch((err) => {
    console.error('seed-admin failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
