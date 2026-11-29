import mongoose from 'mongoose';
import { toJSONTransform } from './transform.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [1, 'name must be at least 1 character'],
      maxlength: [100, 'name must be at most 100 characters'],
      unique: true,
    },
    born: {
      type: Number,
      min: [1000, 'born must be 1000 or later'],
      validate: {
        validator: (v) => v == null || (Number.isInteger(v) && v <= new Date().getFullYear()),
        message: 'born must be an integer not later than the current year',
      },
    },
  },
  {
    timestamps: true,
    toJSON: { transform: toJSONTransform },
  }
);

export default mongoose.model('Author', authorSchema);