import { Link } from "react-router-dom"
import { AlertCircle } from "lucide-react"
import { Button } from "@components/ui/Button"
import { AuthShell } from "@components/layout/AuthShell"

/**
 * Legacy reset link.
 *
 * FreshCart resets passwords with a 6-digit code emailed to the account, not
 * with a bearer token in the URL. This route now sends shoppers to the flow
 * that actually works instead of faking a session.
 */
export function ResetPasswordPage() {
  return (
    <AuthShell title="Reset your password" subtitle="FreshCart resets passwords with a short security code.">
      <div className="border border-fc-cream-200 bg-white p-6 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-warning-50 text-warning-700">
          <AlertCircle className="h-5 w-5" />
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-navy-500">
          Enter your account email and we&rsquo;ll send a six-digit code, then you can
          choose a new password. Reset codes are single-use and expire after a short while.
        </p>
        <Button className="mt-5 w-full rounded-none" asChild>
          <Link to="/forgot-password">Get a reset code</Link>
        </Button>
        <Link
          to="/sign-in"
          className="mt-3 inline-block text-[11px] font-semibold text-fc-leaf underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  )
}
