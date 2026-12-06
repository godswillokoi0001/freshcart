import { createClient } from "@supabase/supabase-js"

const rawUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "")
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ""

export const isSupabaseConfigured = Boolean(
  rawUrl && supabaseKey && !rawUrl.includes("placeholder") && !rawUrl.includes("supabase.co/rest")
)

// Creating a client with an empty URL throws; keep a disabled singleton so the
// API can report a clear configuration error instead of crashing at import time.
export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, supabaseKey, { auth: { persistSession: false } })
  : (null as unknown as ReturnType<typeof createClient>)

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase storage/auth is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.")
  }
  return supabase
}

export async function ensureStorageBuckets() {
  if (!isSupabaseConfigured) {
    console.warn("Supabase storage not configured — skipping bucket verification.")
    return
  }
  try {
    const { data: buckets, error } = await supabase.storage.listBuckets()
    if (error) {
      console.warn("Could not list storage buckets:", error.message)
      return
    }
    const existing = (buckets || []).map((b) => b.name)
    if (!existing.includes("products")) {
      await supabase.storage.createBucket("products", { public: true })
    }
    // Delivery signatures contain customer data and must never be public.
    if (!existing.includes("proof-of-delivery")) {
      await supabase.storage.createBucket("proof-of-delivery", { public: false })
    }
  } catch (err: any) {
    console.warn("ensureStorageBuckets error:", err.message)
  }
}

const ALLOWED_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

/**
 * Uploads a base64 data URI or raw buffer to Supabase storage.
 * Validates file type and size before uploading.
 */
export async function uploadToStorage(
  bucket: "products" | "proof-of-delivery",
  filename: string,
  dataOrBase64: string | Buffer,
  contentType: string = "image/png"
): Promise<string> {
  const client = requireSupabase()

  let fileBuffer: Buffer
  let mimeType = contentType

  if (typeof dataOrBase64 === "string") {
    if (dataOrBase64.startsWith("data:")) {
      const parts = dataOrBase64.split(",")
      const match = parts[0].match(/^data:(.*?);base64$/)
      if (!match || parts.length < 2) throw new Error("Invalid image data")
      mimeType = match[1]
      fileBuffer = Buffer.from(parts[1], "base64")
    } else {
      fileBuffer = Buffer.from(dataOrBase64, "base64")
    }
  } else {
    fileBuffer = dataOrBase64
  }

  const extension = ALLOWED_MIME[mimeType]
  if (!extension) throw new Error("Unsupported image type. Use PNG, JPEG, or WebP.")
  if (fileBuffer.length === 0) throw new Error("Image file is empty")
  if (fileBuffer.length > MAX_UPLOAD_BYTES) throw new Error("Image must be 5 MB or smaller")

  const base = filename
    .replace(/\.[a-zA-Z0-9]+$/, "")
    .replace(/[^a-zA-Z0-9.-]/g, "_")
    .slice(0, 60)
  const cleanFilename = `${Date.now()}-${base || "upload"}.${extension}`

  const { error } = await client.storage.from(bucket).upload(cleanFilename, fileBuffer, {
    contentType: mimeType,
    upsert: false,
  })

  if (error) {
    throw new Error(`Failed to upload image to Supabase Storage: ${error.message}`)
  }

  if (bucket === "products") {
    const { data: publicUrlData } = client.storage.from(bucket).getPublicUrl(cleanFilename)
    return publicUrlData.publicUrl
  }

  // Private bucket: return a time-limited signed URL for immediate display.
  return getSignedProofUrl(cleanFilename)
}

/** Creates a short-lived signed URL for a private proof-of-delivery object. */
export async function getSignedProofUrl(storedPathOrUrl: string, expiresIn = 300): Promise<string | null> {
  if (!storedPathOrUrl) return null
  if (!isSupabaseConfigured) return null

  let objectPath = storedPathOrUrl
  const marker = "/proof-of-delivery/"
  const markerIndex = objectPath.indexOf(marker)
  if (markerIndex >= 0) {
    objectPath = objectPath.slice(markerIndex + marker.length).split("?")[0]
  }

  const { data, error } = await supabase.storage.from("proof-of-delivery").createSignedUrl(objectPath, expiresIn)
  if (error) {
    console.warn("Could not sign proof-of-delivery URL:", error.message)
    return null
  }
  return data.signedUrl
}
