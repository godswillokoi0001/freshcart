import { Request, Response, NextFunction } from "express"

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

// Periodic cleanup so the map cannot grow without bound.
const cleanup = setInterval(() => {
  const now = Date.now()
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}, 60_000)
cleanup.unref?.()

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"]
  const ip =
    (typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : "") ||
    req.socket.remoteAddress ||
    "unknown"
  return ip
}

/**
 * Simple, dependency-free fixed-window limiter.
 * Returns 429 with Retry-After once the window is exhausted.
 */
export function rateLimit(options: { windowMs: number; max: number; bucket: string }) {
  const { windowMs, max, bucket } = options
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${bucket}:${clientKey(req)}`
    const now = Date.now()
    const existing = buckets.get(key)

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    if (existing.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
      res.setHeader("Retry-After", String(retryAfter))
      res.status(429).json({ error: "Too many requests. Please try again shortly." })
      return
    }

    existing.count += 1
    next()
  }
}
