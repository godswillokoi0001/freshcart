import * as React from "react"
import { useNavigate } from "react-router-dom"
import { Mail, KeyRound, Lock, Eye, EyeOff, RotateCw } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { useToast } from "@context/ToastContext"
import { AuthShell } from "@components/layout/AuthShell"
import { authApi, setToken } from "@services/api"
import { cn } from "@lib/utils"

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const { success, error: toastError } = useToast()
  const [step, setStep] = React.useState<"EMAIL" | "CODE_AND_NEW_PASSWORD">("EMAIL")
  const [email, setEmail] = React.useState("")
  const [code, setCode] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(false)
  const [resending, setResending] = React.useState(false)
  const [countdown, setCountdown] = React.useState(0)

  React.useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown((c) => c - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanEmail = email.trim()
    if (!cleanEmail) { setErrors({ email: "Email is required" }); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setErrors({ email: "Enter a valid email address" }); return }

    setLoading(true)
    setErrors({})
    try {
      const res = await authApi.sendResetCode(cleanEmail)
      success("Code sent", res.message || `A 6-digit code has been sent to ${cleanEmail}`)
      setStep("CODE_AND_NEW_PASSWORD")
      setCountdown(60)
    } catch (err: any) {
      const msg = err.message || "Failed to send the verification code."
      toastError("Error", msg)
      setErrors({ email: msg })
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (countdown > 0 || resending) return
    setResending(true)
    try {
      const res = await authApi.sendResetCode(email.trim())
      success("New code sent", res.message || "A new 6-digit code has been sent.")
      setCountdown(60)
    } catch (err: any) {
      toastError("Resend failed", err.message || "Failed to resend the code.")
    } finally {
      setResending(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const cleanCode = code.trim().replace(/\s+/g, "")
    if (!cleanCode) errs.code = "Verification code is required"
    else if (cleanCode.length !== 6) errs.code = "Code must be 6 digits"
    if (!newPassword) errs.newPassword = "New password is required"
    else if (newPassword.length < 8) errs.newPassword = "At least 8 characters"
    if (newPassword !== confirmPassword) errs.confirmPassword = "Passwords do not match"
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    setLoading(true)
    setErrors({})
    try {
      const res = await authApi.resetPasswordWithCode({ email: email.trim(), code: cleanCode, newPassword })
      if (res.token) setToken(res.token)
      success("Password reset", "Your password has been updated and you're signed in.")
      navigate("/account", { replace: true })
    } catch (err: any) {
      const msg = err.message || "Failed to reset the password. Check the code and try again."
      toastError("Reset failed", msg)
      setErrors({ form: msg })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      back={{ to: "/sign-in", label: "Back to sign in" }}
      title={step === "EMAIL" ? "Forgot your password?" : "Choose a new password"}
      subtitle={
        step === "EMAIL"
          ? "Enter your account email and we'll send a 6-digit security code."
          : `Enter the code sent to ${email}, then choose a new password.`
      }
    >
      {errors.form && (
        <div role="alert" className="mb-4 border-l-2 border-danger-500 bg-danger-50 px-3.5 py-2.5 text-[12px] text-danger-600">
          {errors.form}
        </div>
      )}

      {step === "EMAIL" && (
        <form onSubmit={handleSendCode} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">Email address</Label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: "" })) }}
                placeholder="you@example.com"
                className={cn("pl-9", errors.email && "border-danger-500")}
                autoComplete="email"
                disabled={loading}
              />
            </div>
            {errors.email && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.email}</p>}
          </div>

          <Button type="submit" size="lg" className="w-full rounded-none uppercase tracking-[0.06em]" disabled={loading}>
            {loading ? "Sending code…" : "Send security code"}
          </Button>
        </form>
      )}

      {step === "CODE_AND_NEW_PASSWORD" && (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          <div className="flex items-center justify-between border-b border-fc-cream-200 pb-3">
            <span className="truncate text-[11px] text-fc-smoke">Sending to <strong className="text-fc-earth">{email}</strong></span>
            <button
              type="button"
              onClick={() => { setStep("EMAIL"); setErrors({}); setCode("") }}
              className="shrink-0 text-[11px] font-semibold text-fc-leaf hover:underline"
            >
              Change
            </button>
          </div>

          <div>
            <Label htmlFor="code">6-digit code</Label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
              <Input
                id="code"
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => { setCode(e.target.value.replace(/[^0-9]/g, "")); setErrors((p) => ({ ...p, code: "" })) }}
                placeholder="123456"
                className={cn("pl-9 font-mono text-[15px] font-bold tracking-[0.3em]", errors.code && "border-danger-500")}
                disabled={loading}
              />
            </div>
            {errors.code && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.code}</p>}
          </div>

          <div>
            <Label htmlFor="newPassword">New password</Label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
              <Input
                id="newPassword"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setErrors((p) => ({ ...p, newPassword: "" })) }}
                placeholder="At least 8 characters"
                className={cn("pl-9 pr-10", errors.newPassword && "border-danger-500")}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-navy-400 hover:text-fc-earth"
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.newPassword && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.newPassword}</p>}
          </div>

          <div>
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setErrors((p) => ({ ...p, confirmPassword: "" })) }}
                placeholder="Repeat your new password"
                className={cn("pl-9", errors.confirmPassword && "border-danger-500")}
                disabled={loading}
              />
            </div>
            {errors.confirmPassword && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.confirmPassword}</p>}
          </div>

          <Button type="submit" size="lg" className="w-full rounded-none uppercase tracking-[0.06em]" disabled={loading}>
            {loading ? "Updating…" : "Reset password and sign in"}
          </Button>

          <div className="text-center">
            <button
              type="button"
              onClick={handleResendCode}
              disabled={countdown > 0 || resending}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy-500 hover:text-fc-earth disabled:opacity-50"
            >
              <RotateCw className={cn("h-3 w-3", resending && "animate-spin")} />
              {countdown > 0 ? `Resend code in ${countdown}s` : "Didn't get the code? Resend"}
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  )
}
