// Logs one line per request when the response has been sent:
// method, URL, status code and how long it took.
// It never logs the request body (it may contain a password) or the
// Authorization header (it contains the token).
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)} ms`);
  });

  next();
}
