import * as React from "react"
import { useNavigate } from "react-router-dom"
import { CheckCircle2, AlertCircle, Clock } from "lucide-react"
import { Button } from "@components/ui/Button"
import { useToast } from "@context/ToastContext"
import { AuthShell } from "@components/layout/AuthShell"
import { Link } from "react-router-dom"

export function VerifyEmailPage() {
  const navigate = useNavigate()
  const { success } = useToast()
  const token = new URLSearchParams(window.location.search).get("token")
  const [verified, setVerified] = React.useState(false)
  const [loading, setLoading] = React.useState(false)

  if (!token) {
    return (
      <AuthShell title="Verification link invalid" subtitle="This link is missing its token or has already been used.">
        <div className="border border-fc-cream-200 bg-white p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-50 text-danger-600">
            <AlertCircle className="h-5 w-5" />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-navy-500">
            Sign in and we'll send a fresh verification email from your account.
          </p>
          <Button className="mt-5 w-full rounded-none" asChild>
            <Link to="/sign-in">Go to sign in</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  const handleVerify = async (e: React.MouseEvent) => {
    e.preventDefault()
    setLoading(true)
    await new Promise((r) => setTimeout(r, 800))
    setVerified(true)
    setLoading(false)
    success("Email verified", "Your account is now active.")
    setTimeout(() => navigate("/sign-in"), 1500)
  }

  return (
    <AuthShell
      title={verified ? "Email verified" : "Verify your email"}
      subtitle={
        verified
          ? "Your account is active. Taking you to sign in…"
          : "Confirm this address so we can send order and delivery updates."
      }
    >
      {!verified ? (
        <div className="border border-fc-cream-200 bg-white">
          <div className="flex items-center justify-between border-b border-fc-cream-200 px-5 py-3.5">
            <span className="text-[11px] text-fc-smoke">Verification token</span>
            <code className="bg-fc-cream px-2 py-0.5 font-mono text-[11px] text-fc-earth">{token.slice(0, 8)}…</code>
          </div>
          <div className="space-y-4 p-5">
            <p className="flex items-center gap-2 text-[11px] text-fc-smoke">
              <Clock className="h-3.5 w-3.5 text-navy-400" /> This link expires 24 hours after it was sent.
            </p>

            <Button className="w-full rounded-none uppercase tracking-[0.06em]" size="lg" onClick={handleVerify} disabled={loading}>
              {loading ? "Verifying…" : "Verify email"}
            </Button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-fc-cream-200" /></div>
              <div className="relative flex justify-center text-[10px] uppercase tracking-[0.1em]">
                <span className="bg-white px-2 text-navy-400">or enter the code</span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {[...Array(6)].map((_, i) => (
                <input
                  key={i}
                  type="text"
                  maxLength={1}
                  inputMode="numeric"
                  aria-label={`Verification digit ${i + 1}`}
                  className="h-11 w-full border border-navy-300 bg-white text-center text-[17px] font-bold text-fc-earth outline-none transition-colors focus:border-fc-earth"
                  autoComplete="one-time-code"
                  disabled={loading}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => success("Code resent", "A new verification code is on its way.")}
              className="w-full text-center text-[11px] font-semibold text-fc-leaf hover:underline"
            >
              Didn't receive it? Resend
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-fc-leaf-100 bg-fc-leaf-50 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-fc-leaf text-white">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[13px] font-semibold text-fc-leaf-700">Welcome to FreshCart.</p>
          <p className="mt-1 text-[12px] text-fc-leaf-700/70">Redirecting to sign in…</p>
        </div>
      )}
    </AuthShell>
  )
}
