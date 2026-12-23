// Simple in-memory per-user rate limiter (avoids Redis for this demo project)
function createRateLimiter({ windowMs = 60000, maxRequests = 10 } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const key = req.user ? `user:${req.user.id}` : `ip:${req.ip}`;
    const now = Date.now();
    const record = buckets.get(key);

    if (!record || now > record.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      const retryAfterSec = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message: `Too many AI requests. Please wait ${retryAfterSec} seconds and try again.`,
      });
    }

    record.count += 1;
    return next();
  };
}

module.exports = {
  createRateLimiter,
};
