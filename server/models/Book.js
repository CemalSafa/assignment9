import mongoose from 'mongoose';
import { toJSONTransform } from './transform.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must be at least 1 character'],
      maxlength: [100, 'title must be at most 100 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    // set by the server from the logged-in user, never from the request body
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be 1000 or later'],
      validate: {
        validator: (v) => Number.isInteger(v) && v <= new Date().getFullYear(),
        message: 'year must be an integer not later than the current year',
      },
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: 'genre must be one of: ' + GENRES.join(', ') },
      default: 'other',
    },
    read: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: null,
      validate: [
        {
          validator: (v) => v == null || (Number.isInteger(v) && v >= 1 && v <= 5),
          message: 'rating must be an integer from 1 to 5, or null',
        },
        {
          validator: function (v) {
            return v == null || this.read === true;
          },
          message: 'rating is allowed only when the book is read',
        },
      ],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minlength: [1, 'each tag must be at least 1 character'],
          maxlength: [20, 'each tag must be at most 20 characters'],
        },
      ],
      default: [],
      validate: {
        validator: (v) => v.length <= 5,
        message: 'a book can have at most 5 tags',
      },
    },
  },
  {
    timestamps: true,
    toJSON: { transform: toJSONTransform },
  }
);

// Same title (case-insensitive) + same author is not allowed twice for the same owner,
// but two different users may both have the same book. owner comes first in the index,
// so it also speeds up every "books of this user" query.
bookSchema.index(
  { owner: 1, title: 1, author: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export default mongoose.model('Book', bookSchema);