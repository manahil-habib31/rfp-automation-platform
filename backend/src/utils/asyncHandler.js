// Wraps an async Express handler so a thrown error / rejected promise is
// forwarded to next(err) instead of becoming an unhandled rejection.
// Express 4 (used in this project) does not do this automatically —
// Express 5 does, but upgrading is out of scope here.
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}
