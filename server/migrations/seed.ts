import { query, getClient } from "../db"
import { hashPassword } from "../auth"
import { categories, brands } from "../../src/data/categories"
import { products } from "../../src/data/products"
import { coupons } from "../../src/data/admin"

/**
 * Seeds the catalog (when empty) and, only when explicitly enabled, demo
 * accounts. No hardcoded administrator identity or default password exists.
 */
export async function seedDatabase() {
  console.log("🌱 Checking database seed status...")

  const catCount = await query("SELECT COUNT(*)::int AS count FROM categories;")
  const catalogEmpty = catCount.rows[0].count === 0

  const demoEnabled =
    process.env.SEED_DEMO_DATA === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_DATA !== "false")
  const demoPassword = process.env.SEED_DEFAULT_PASSWORD || ""

  if (!catalogEmpty && !demoEnabled && !process.env.SUPER_ADMIN_EMAIL) {
    console.log("✅ Database already has seed data.")
    return
  }

  const client = await getClient()
  try {
    await client.query("BEGIN")

    if (catalogEmpty) {
      console.log(`📦 Seeding ${categories.length} categories, ${brands.length} brands, ${products.length} products...`)

      for (const [idx, cat] of categories.entries()) {
        await client.query(
          `INSERT INTO categories (id, name, slug, description, image_url, status, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING;`,
          [cat.id, cat.name, cat.slug, cat.description, cat.imageUrl, cat.status, idx]
        )
      }

      for (const b of brands) {
        await client.query(
          `INSERT INTO brands (id, name, logo_url, status)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (name) DO NOTHING;`,
          [b.id, b.name, b.logoUrl || null, b.status]
        )
      }

      for (const p of products) {
        await client.query(
          `INSERT INTO products (
            id, name, slug, description, category_id, category_name, brand, unit,
            price, compare_at_price, sku, stock, stock_status, low_stock_threshold,
            image_url, images, rating, review_count, status, is_featured, is_deal, details
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14,
            $15, $16, $17, $18, $19, $20, $21, $22
          ) ON CONFLICT (id) DO NOTHING;`,
          [
            p.id,
            p.name,
            p.slug,
            p.description,
            p.categoryId,
            p.categoryName,
            p.brand,
            p.unit,
            p.price,
            p.compareAtPrice || null,
            p.sku,
            p.stock,
            p.stockStatus,
            5,
            p.imageUrl,
            JSON.stringify(p.images || [p.imageUrl]),
            p.rating,
            p.reviewCount,
            p.status,
            p.isFeatured || false,
            p.isDeal || false,
            JSON.stringify(p.details || []),
          ]
        )
      }

      for (const c of coupons) {
        await client.query(
          `INSERT INTO coupons (id, code, discount_type, discount_value, min_order, expires_at, usage_limit, used_count, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (code) DO NOTHING;`,
          [c.id, c.code, c.discountType, c.discountValue, c.minOrder, c.expiresAt, c.usageLimit, c.usedCount, c.status]
        )
      }
    }

    // Provision the initial super administrator only from explicit environment
    // configuration. This is how a real deployment bootstraps privileged access.
    if (process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD) {
      const email = process.env.SUPER_ADMIN_EMAIL.toLowerCase().trim()
      const exists = await client.query("SELECT id FROM users WHERE lower(email) = $1 LIMIT 1;", [email])
      if (exists.rows.length === 0) {
        const id = crypto.randomUUID()
        const passHash = await hashPassword(process.env.SUPER_ADMIN_PASSWORD)
        await client.query(
          `INSERT INTO profiles (id, email, full_name, role, status) VALUES ($1, $2, $3, 'super-admin', 'ACTIVE');`,
          [id, email, "Super Administrator"]
        )
        await client.query(
          `INSERT INTO users (id, email, password_hash, full_name, role, status)
           VALUES ($1, $2, $3, $4, 'super-admin', 'ACTIVE');`,
          [id, email, passHash, "Super Administrator"]
        )
        await client.query(
          `INSERT INTO admin_profiles (user_id, department) VALUES ($1, 'Operations') ON CONFLICT (user_id) DO NOTHING;`,
          [id]
        )
        console.log("✅ Provisioned configured super administrator.")
      }
    }

    if (demoEnabled && demoPassword) {
      const defaultPasswordHash = await hashPassword(demoPassword)
      const demoUsers = [
        { id: "a0000000-0000-0000-0000-000000000001", email: "admin@freshcart.ng", name: "Adeola Vance", phone: "+234 802 111 0001", role: "admin", staffRole: "SUPER_ADMIN" },
        { id: "a0000000-0000-0000-0000-000000000002", email: "staff@freshcart.ng", name: "Chinedu Eze", phone: "+234 803 222 0002", role: "staff", staffRole: "STAFF" },
        { id: "a0000000-0000-0000-0000-000000000003", email: "rider@freshcart.ng", name: "Babajide Sanwo", phone: "+234 805 333 0003", role: "rider", vehicle: "Honda Ace 125cc" },
        { id: "a0000000-0000-0000-0000-000000000004", email: "customer@freshcart.ng", name: "Amara Okafor", phone: "+234 803 555 1234", role: "customer" },
      ]

      for (const u of demoUsers) {
        await client.query(
          `INSERT INTO profiles (id, email, full_name, phone, role, status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
           ON CONFLICT (id) DO NOTHING;`,
          [u.id, u.email, u.name, u.phone, u.role]
        )
        await client.query(
          `INSERT INTO users (id, email, password_hash, full_name, phone, role, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
           ON CONFLICT (id) DO NOTHING;`,
          [u.id, u.email, defaultPasswordHash, u.name, u.phone, u.role]
        )

        if (u.role === "staff" || u.role === "admin") {
          await client.query(
            `INSERT INTO staff_profiles (user_id, staff_role) VALUES ($1, $2)
             ON CONFLICT (user_id) DO NOTHING;`,
            [u.id, u.staffRole || "STAFF"]
          )
        } else if (u.role === "rider") {
          await client.query(
            `INSERT INTO rider_profiles (user_id, vehicle, rider_status)
             VALUES ($1, $2, 'AVAILABLE') ON CONFLICT (user_id) DO NOTHING;`,
            [u.id, u.vehicle || "Motorcycle"]
          )
        }
      }

      const addressExists = await client.query(
        "SELECT 1 FROM addresses WHERE user_id = 'a0000000-0000-0000-0000-000000000004' LIMIT 1;"
      )
      if (addressExists.rows.length === 0) {
        await client.query(
          `INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, is_default)
           VALUES ('a0000000-0000-0000-0000-000000000004', 'Home', 'Amara Okafor', '+234 803 555 1234',
                   '14B Adeola Odeku Street', 'Apartment 7C', 'Victoria Island', 'Lagos State', true);`
        )
      }
      console.log("✅ Seeded demo accounts (SEED_DEMO_DATA enabled).")
    } else if (demoEnabled && !demoPassword) {
      console.warn("⚠️  SEED_DEMO_DATA is enabled but SEED_DEFAULT_PASSWORD is missing — demo accounts were not created.")
    }

    await client.query("COMMIT")
    console.log("🎉 Database seed process completed.")
  } catch (err) {
    await client.query("ROLLBACK")
    console.error("❌ Error seeding database:", err)
    throw err
  } finally {
    client.release()
  }
}
