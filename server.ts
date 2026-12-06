import express from "express"
import path from "path"
import { createServer as createViteServer } from "vite"
import { runMigrations } from "./server/migrations/migrate"
import { query } from "./server/db"
import { authRouter } from "./server/routes/authRoutes"
import { productRouter } from "./server/routes/productRoutes"
import { categoryRouter } from "./server/routes/categoryRoutes"
import { brandRouter } from "./server/routes/brandRoutes"
import { cartRouter } from "./server/routes/cartRoutes"
import { wishlistRouter } from "./server/routes/wishlistRoutes"
import { addressRouter } from "./server/routes/addressRoutes"
import { couponRouter } from "./server/routes/couponRoutes"
import { orderRouter } from "./server/routes/orderRoutes"
import { paymentRouter } from "./server/routes/paymentRoutes"
import { inventoryRouter } from "./server/routes/inventoryRoutes"
import { warehouseRouter } from "./server/routes/warehouseRoutes"
import { riderRouter } from "./server/routes/riderRoutes"
import { reviewRouter } from "./server/routes/reviewRoutes"
import { notificationRouter } from "./server/routes/notificationRoutes"
import { adminRouter } from "./server/routes/adminRoutes"

const PORT = Number(process.env.PORT) || 3000
const HOST = process.env.HOST || "127.0.0.1"

// Exported for Vercel serverless entry point
// Creates an Express app configured with all API routes
// Static file serving is handled by Vercel CDN, not Express
export async function createApp() {
  const app = express()

  // Database initialization is a hard prerequisite. Never report readiness if
  // migrations failed.
  // Validate DATABASE_URL before attempting migrations.
  if (!process.env.DATABASE_URL) {
    const err = new Error(
      "DATABASE_URL is not configured. Set the PostgreSQL connection string in the environment."
    )
    console.error("❌ Database initialization failed. Server will not start.", err)
    throw err
  }

  try {
    await runMigrations()
  } catch (err) {
    console.error("❌ Database initialization failed. Server will not start.", err)
    throw err
  }

  app.disable("x-powered-by")

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("X-Frame-Options", "DENY")
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    next()
  })

  // Raw body is required for Paystack webhook signature validation.
  app.use(
    express.json({
      limit: "10mb",
      verify: (req, _res, buf) => {
        ;(req as any).rawBody = buf
      },
    })
  )
  app.use(express.urlencoded({ extended: true, limit: "10mb" }))

  app.get("/api/health", async (_req, res) => {
    try {
      await query("SELECT 1;")
      res.json({ status: "ok", database: "up", timestamp: new Date().toISOString(), service: "FreshCart Backend API" })
    } catch {
      res.status(503).json({ status: "degraded", database: "down", timestamp: new Date().toISOString() })
    }
  })

  app.use("/api/auth", authRouter)
  app.use("/api/products", productRouter)
  app.use("/api/categories", categoryRouter)
  app.use("/api/brands", brandRouter)
  app.use("/api/cart", cartRouter)
  app.use("/api/wishlist", wishlistRouter)
  app.use("/api/addresses", addressRouter)
  app.use("/api/coupons", couponRouter)
  app.use("/api/orders", orderRouter)
  app.use("/api/payments", paymentRouter)
  app.use("/api/inventory", inventoryRouter)
  app.use("/api/warehouse", warehouseRouter)
  app.use("/api/rider", riderRouter)
  app.use("/api/reviews", reviewRouter)
  app.use("/api/notifications", notificationRouter)
  app.use("/api/admin", adminRouter)

  // Unknown API routes must not fall through to the SPA shell.
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" })
  })

  // NOTE: Static file serving is handled by Vercel CDN, NOT Express.
  // The vercel.json routes catch-all to dist/index.html for the frontend.
  // This prevents conflicts and lets Vercel optimize file delivery.

  // Central error handler: never leak internals, never crash silently.
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled request error:", err)
    if (res.headersSent) return
    res.status(err?.status || 500).json({ error: "Internal server error" })
  })

  return app
}

async function startServer() {
  const app = await createApp()
  const server = app.listen(PORT, HOST, () => {
    console.log(`🛒 FreshCart server running on http://${HOST}:${PORT}`)
  })

  const shutdown = () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(1), 10_000).unref()
  }
  process.on("SIGTERM", shutdown)
  process.on("SIGINT", shutdown)
}

// When run directly with `node server.ts` or `tsx server.ts`, start the server
try {
  if (import.meta.url === `file://${process.argv[1]}`) {
    startServer().catch((err) => {
      console.error("❌ Failed to start server:", err)
      process.exit(1)
    })
  }
} catch {
  // import.meta may be unavailable in some bundled environments (e.g., Vercel).
  // This is expected and safe to ignore.
}
