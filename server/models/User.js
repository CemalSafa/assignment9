import mongoose from 'mongoose';
import { toJSONTransform } from './transform.js';

export const ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      // stored in lower case, so the unique index and the login lookup ignore case
      lowercase: true,
      maxlength: [254, 'email must be at most 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email must be a valid email address'],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      // left out of every query unless asked for with .select('+passwordHash')
      select: false,
    },
    role: {
      type: String,
      enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
      default: 'user',
    },
  },
  {
    timestamps: true,
    toJSON: { transform: toJSONTransform },
  }
);

export default mongoose.model('User', userSchema);
