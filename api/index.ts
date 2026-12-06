import { createApp } from "../dist/server.cjs"

// Cache the Express app across invocations within the same serverless instance
let cachedApp: any = null

export default async function handler(req: any, res: any) {
  try {
    if (!cachedApp) {
      cachedApp = await createApp()
    }

    // Process the request through Express
    cachedApp.handle(req, res, (err: any) => {
      if (err) {
        console.error("Express handle error:", err)
        if (!res.headersSent) {
          res.status(500).json({ error: "Internal server error", details: err?.message })
        }
      }
    })
  } catch (error: any) {
    console.error("❌ Vercel serverless function error:", error)
    console.error("Stack:", error?.stack)
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error", details: error?.message })
    }
  }
}