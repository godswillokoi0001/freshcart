const APP_URL = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")

function getApiKey(): string {
  return process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || ""
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL || ""
}

export interface SendEmailResult {
  success: boolean
  reason?: string
  data?: unknown
}

/** Escapes user-supplied content before it is interpolated into HTML email. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function sanitizeSubject(subject: string): string {
  return subject.replace(/[\r\n]+/g, " ").slice(0, 200)
}

async function postEmail(apiKey: string, payload: Record<string, unknown>): Promise<SendEmailResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = (await res.json().catch(() => ({}))) as any
  if (res.ok && data?.id) return { success: true, data }

  // Retry once for transient gateway/network failures.
  if (res.status >= 500) {
    await new Promise((resolve) => setTimeout(resolve, 400))
    const retry = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    const retryData = (await retry.json().catch(() => ({}))) as any
    if (retry.ok && retryData?.id) return { success: true, data: retryData }
    return { success: false, reason: retryData?.message || `Resend status ${retry.status}` }
  }

  return { success: false, reason: data?.message || data?.name || `Resend status ${res.status}` }
}

/**
 * Sends transactional email. Never reports success when no provider is
 * configured or the provider rejected the message.
 */
export async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}): Promise<SendEmailResult> {
  const apiKey = getApiKey()
  const from = getFromAddress()
  const cleanTo = (to || "").trim()

  if (!cleanTo || !cleanTo.includes("@")) {
    console.warn(`[Email Skipped] Invalid or missing recipient email: "${cleanTo}"`)
    return { success: false, reason: "invalid_recipient" }
  }

  if (!apiKey || !from) {
    console.warn(
      `[Email Not Configured] RESEND_API_KEY/EMAIL_FROM missing — not sending "${sanitizeSubject(subject)}" to ${cleanTo}`
    )
    return { success: false, reason: "email_not_configured" }
  }

  const isProduction = process.env.NODE_ENV === "production"
  const isSandboxSender = from.includes("@resend.dev")

  if (isProduction && isSandboxSender) {
    console.error(
      "[Email Misconfigured] The onboarding@resend.dev sender must not be used in production. Configure EMAIL_FROM with a verified domain."
    )
    return { success: false, reason: "unverified_sender" }
  }

  let targetRecipient = cleanTo
  let emailSubject = sanitizeSubject(subject)
  let emailHtml = html

  // Development convenience: Resend's sandbox sender can only deliver to the
  // verified developer inbox. Production never takes this path.
  if (!isProduction && isSandboxSender) {
    const verifiedInbox = process.env.RESEND_TO_EMAIL || process.env.ADMIN_EMAIL
    if (verifiedInbox && cleanTo.toLowerCase() !== verifiedInbox.toLowerCase()) {
      targetRecipient = verifiedInbox
      emailSubject = `[FreshCart Sandbox - For: ${cleanTo}] ${emailSubject}`
      emailHtml = `
        <div style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-family:sans-serif;font-size:13px;color:#065f46;">
          <strong>Sandbox delivery:</strong> originally addressed to <code>${escapeHtml(cleanTo)}</code>.
        </div>
        ${html}
      `
    }
  }

  try {
    const result = await postEmail(apiKey, {
      from,
      to: targetRecipient,
      subject: emailSubject,
      html: emailHtml,
    })

    if (result.success) {
      console.log(`[Email Sent] To: ${targetRecipient} (intended: ${cleanTo})`)
    } else {
      console.warn(`[Email Failed] ${cleanTo}: ${result.reason}`)
    }
    return result
  } catch (error: any) {
    console.warn(`[Email Warning] Dispatch error to ${targetRecipient}: ${error?.message || error}`)
    return { success: false, reason: error?.message || "Network error" }
  }
}

export async function sendWelcomeEmail(to: string, name: string) {
  const safeName = escapeHtml(name)
  return sendEmail({
    to,
    subject: "Welcome to FreshCart Nigeria!",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0;">
        <h1 style="color: #047857; margin-bottom: 8px;">Welcome to FreshCart, ${safeName}!</h1>
        <p style="font-size: 16px; line-height: 1.6; color: #475569;">
          We are thrilled to have you! Nigeria's premier online supermarket is ready for you with farm-fresh groceries, household essentials, and same-day delivery right to your doorstep.
        </p>
        <div style="margin: 24px 0;">
          <a href="${escapeHtml(APP_URL)}/shop" style="background-color: #047857; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Start Shopping</a>
        </div>
        <p style="font-size: 14px; color: #94a3b8;">Use coupon code <strong>FRESH500</strong> for ₦500 off your first order above ₦5,000!</p>
      </div>
    `,
  })
}

export async function sendOrderConfirmationEmail(
  to: string,
  customerName: string,
  orderNumber: string,
  total: number,
  itemsCount: number
) {
  return sendEmail({
    to,
    subject: `FreshCart Order Confirmed — #${orderNumber}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #047857;">Order Confirmed! #${escapeHtml(orderNumber)}</h2>
        <p style="font-size: 15px; color: #334155;">Hello ${escapeHtml(customerName)},</p>
        <p style="font-size: 15px; color: #334155;">
          Thank you for shopping with FreshCart. We have received your order for <strong>${itemsCount} items</strong> with a total of <strong>₦${total.toLocaleString()}</strong>.
        </p>
        <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0; font-size: 14px; color: #64748b;">Our warehouse fulfillment team is already preparing your fresh groceries for dispatch.</p>
        </div>
        <a href="${escapeHtml(APP_URL)}/orders/${encodeURIComponent(orderNumber)}" style="background-color: #047857; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">Track Your Order</a>
      </div>
    `,
  })
}

export async function sendPaymentReceivedEmail(
  to: string,
  customerName: string,
  orderNumber: string,
  amount: number,
  reference: string
) {
  return sendEmail({
    to,
    subject: `Payment Successful for Order #${orderNumber}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #047857;">Payment Received!</h2>
        <p style="font-size: 15px; color: #334155;">Hello ${escapeHtml(customerName)},</p>
        <p style="font-size: 15px; color: #334155;">
          Your payment of <strong>₦${amount.toLocaleString()}</strong> for order <strong>#${escapeHtml(orderNumber)}</strong> was verified successfully via Paystack (Ref: ${escapeHtml(reference)}).
        </p>
      </div>
    `,
  })
}

export async function sendOrderDispatchedEmail(
  to: string,
  customerName: string,
  orderNumber: string,
  riderName: string
) {
  return sendEmail({
    to,
    subject: `Your FreshCart Order #${orderNumber} is on the way!`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #047857;">Out for Delivery 🛵</h2>
        <p style="font-size: 15px; color: #334155;">Hello ${escapeHtml(customerName)},</p>
        <p style="font-size: 15px; color: #334155;">
          Great news! Your FreshCart order <strong>#${escapeHtml(orderNumber)}</strong> has been handed over to our dispatch rider <strong>${escapeHtml(riderName)}</strong>.
        </p>
        <a href="${escapeHtml(APP_URL)}/orders/${encodeURIComponent(orderNumber)}" style="background-color: #047857; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">Track Delivery Live</a>
      </div>
    `,
  })
}

export async function sendOrderDeliveredEmail(
  to: string,
  customerName: string,
  orderNumber: string
) {
  return sendEmail({
    to,
    subject: `Your FreshCart Order #${orderNumber} has been delivered!`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #047857;">Order Delivered 🎉</h2>
        <p style="font-size: 15px; color: #334155;">Hello ${escapeHtml(customerName)},</p>
        <p style="font-size: 15px; color: #334155;">
          Your order <strong>#${escapeHtml(orderNumber)}</strong> was completed and delivered. Enjoy your fresh groceries!
        </p>
        <p style="font-size: 14px; color: #64748b;">We'd love to hear how we did. Please leave a review on the products you received.</p>
      </div>
    `,
  })
}

export async function sendVerificationCodeEmail(
  to: string,
  code: string,
  type: "RESET_PASSWORD" | "LOGIN_OTP" | "SIGNUP_VERIFY" = "RESET_PASSWORD",
  name?: string
) {
  let title = "Your Verification Code"
  let lead = "Use the following 6-digit code to complete your verification:"
  let subject = `FreshCart Security Code: ${code}`

  if (type === "RESET_PASSWORD") {
    title = "Reset Your Password"
    lead = "We received a request to reset your FreshCart password. Enter this verification code to proceed:"
    subject = `Your FreshCart Password Reset Code: ${code}`
  } else if (type === "LOGIN_OTP") {
    title = "Sign In to FreshCart"
    lead = "Use this one-time code to sign in to your FreshCart account:"
    subject = `Your FreshCart Login Code: ${code}`
  } else if (type === "SIGNUP_VERIFY") {
    title = "Verify Your Account"
    lead = "Welcome to FreshCart! Enter this verification code to activate your account:"
    subject = `Verify Your FreshCart Account: ${code}`
  }

  const greeting = name ? `Hello ${escapeHtml(name)},` : "Hello,"

  return sendEmail({
    to,
    subject,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; background-color: #ffffff; border: 1px solid #ede5d3; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="background-color: #1A1208; padding: 24px; text-align: center; border-bottom: 3px solid #E8521A;">
          <h1 style="color: #F7F2E8; margin: 0; font-size: 24px; font-weight: 700;">
            <span style="color: #F7F2E8; font-style: italic; font-family: Georgia, serif;">Fresh</span><span style="color: #E8521A;">Cart</span>
          </h1>
          <p style="color: #EDE5D3; margin: 6px 0 0 0; font-size: 13px; opacity: 0.85;">Nigeria's Online Supermarket</p>
        </div>

        <div style="padding: 32px 28px;">
          <h2 style="color: #1A1208; font-size: 20px; font-weight: 700; margin: 0 0 12px 0;">${title}</h2>
          <p style="font-size: 15px; color: #4b3e34; margin: 0 0 16px 0; line-height: 1.6;">${greeting}</p>
          <p style="font-size: 15px; color: #4b3e34; margin: 0 0 24px 0; line-height: 1.6;">${lead}</p>

          <div style="background-color: #F7F2E8; border: 2px dashed #E8521A; border-radius: 6px; padding: 20px; text-align: center; margin: 24px 0;">
            <span style="font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #1A1208; display: inline-block;">
              ${escapeHtml(code)}
            </span>
          </div>

          <p style="font-size: 13px; color: #73675c; line-height: 1.6; margin: 0 0 12px 0;">
            ⏳ This code is valid for <strong>15 minutes</strong>. For your security, never share this code with anyone.
          </p>
          <p style="font-size: 13px; color: #a19588; line-height: 1.5; margin: 20px 0 0 0; border-top: 1px solid #ede5d3; padding-top: 16px;">
            If you did not request this code, you can safely ignore this email — your account remains secure.
          </p>
        </div>

        <div style="background-color: #1A1208; padding: 18px 24px; text-align: center;">
          <p style="color: #EDE5D3; font-size: 12px; margin: 0; opacity: 0.7;">
            © 2026 FreshCart Supermarket. All rights reserved. Owerri, Imo State, Nigeria.
          </p>
        </div>
      </div>
    `,
  })
}

export async function sendPasswordResetSuccessEmail(to: string, name?: string) {
  const greeting = name ? `Hello ${escapeHtml(name)},` : "Hello,"
  return sendEmail({
    to,
    subject: "Your FreshCart Password Has Been Changed",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; background-color: #ffffff; border: 1px solid #ede5d3; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #1A1208; padding: 24px; text-align: center; border-bottom: 3px solid #2D6A2F;">
          <h1 style="color: #F7F2E8; margin: 0; font-size: 24px; font-weight: 700;">
            <span style="color: #F7F2E8; font-style: italic; font-family: Georgia, serif;">Fresh</span><span style="color: #E8521A;">Cart</span>
          </h1>
        </div>
        <div style="padding: 32px 28px;">
          <h2 style="color: #1A1208; font-size: 20px; font-weight: 700; margin: 0 0 12px 0;">Password Successfully Updated</h2>
          <p style="font-size: 15px; color: #4b3e34; margin: 0 0 16px 0; line-height: 1.6;">${greeting}</p>
          <p style="font-size: 15px; color: #4b3e34; margin: 0 0 24px 0; line-height: 1.6;">
            Your password was recently updated. If you made this change, you do not need to do anything.
          </p>
          <p style="font-size: 13px; color: #dc2626; margin: 16px 0 0 0;">
            If you did not make this change, please reset your password immediately or contact our support team.
          </p>
        </div>
      </div>
    `,
  })
}
