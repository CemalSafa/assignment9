// Shared by every model: expose id instead of _id, and never send internal
// fields to the client. passwordHash is removed here as a second safety net,
// even though the User schema already leaves it out of queries.
export function toJSONTransform(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}