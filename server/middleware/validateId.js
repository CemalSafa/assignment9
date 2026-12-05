import mongoose from 'mongoose';

// Used on every route with an :id. A malformed id is the client's mistake (400),
// and checking it here means the handlers never see an id that would make
// Mongoose throw a CastError.
export function validateId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id: it must be a 24-character hexadecimal ObjectId' });
  }
  return next();
}
