// Password rules shared by the register route and the seed scripts.

export const BCRYPT_COST = 12;

const MIN_CHARS = 8;
const MAX_BYTES = 72; // bcrypt ignores everything after the first 72 bytes

// Returns an error message, or null when the password is acceptable.
export function passwordProblem(password) {
  if (password.length < MIN_CHARS) {
    return `password must be at least ${MIN_CHARS} characters`;
  }
  // count bytes, not characters: "ş" or an emoji takes more than one byte in UTF-8
  if (Buffer.byteLength(password, 'utf8') > MAX_BYTES) {
    return `password must be at most ${MAX_BYTES} bytes`;
  }
  return null;
}
