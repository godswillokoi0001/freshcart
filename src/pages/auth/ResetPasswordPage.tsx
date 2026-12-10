import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { Lock, Eye, EyeOff, AlertCircle } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { useToast } from "@context/ToastContext"
import { AuthShell } from "@components/layout/AuthShell"
import { authApi } from "@services/api"
import { cn } from "@lib/utils"

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const { success, error } = useToast()
  const params = new URLSearchParams(window.location.search)
  const token = params.get("token")
  const email = params.get("email") || ""
  const [form, setForm] = React.useState({ password: "", confirm: "" })
  const [showPassword, setShowPassword] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(false)

  if (!token || !email) {
    return (
      <AuthShell title="This link has expired" subtitle="Password reset links are single-use and time limited.">
        <div className="border border-fc-cream-200 bg-white p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-danger-50 text-danger-600">
            <AlertCircle className="h-5 w-5" />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-navy-500">
            Request a fresh reset code and we'll email it to you right away.
          </p>
          <Button className="mt-5 w-full rounded-none" asChild>
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.password) errs.password = "Password is required"
    else if (form.password.length < 8) errs.password = "At least 8 characters"
    if (form.password !== form.confirm) errs.confirm = "Passwords do not match"
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      await authApi.resetPasswordWithCode({ email, code: token, newPassword: form.password })
      success("Password reset", "You can now sign in with your new password.")
      navigate("/sign-in")
    } catch (err: any) {
      error("Reset failed", err.message || "This reset link is invalid or has expired.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      back={{ to: "/sign-in", label: "Back to sign in" }}
      title="Set a new password"
      subtitle="Choose something you haven't used on FreshCart before."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="password">New password</Label>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => { setForm({ ...form, password: e.target.value }); setErrors((p) => ({ ...p, password: "" })) }}
              placeholder="••••••••"
              className={cn("pl-9 pr-10", errors.password && "border-danger-500")}
              autoComplete="new-password"
              disabled={loading}
            />
            <button
              type="button"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-navy-400 hover:text-fc-earth"
              onClick={() => setShowPassword(!showPassword)}
              disabled={loading}
              aria-label={showPassword ? "Hide password" : "Show password"}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.password}</p>}
        </div>

        <div>
          <Label htmlFor="confirm">Confirm new password</Label>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input
              id="confirm"
              type={showPassword ? "text" : "password"}
              value={form.confirm}
              onChange={(e) => { setForm({ ...form, confirm: e.target.value }); setErrors((p) => ({ ...p, confirm: "" })) }}
              placeholder="••••••••"
              className={cn("pl-9", errors.confirm && "border-danger-500")}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>
          {errors.confirm && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.confirm}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full rounded-none uppercase tracking-[0.06em]" disabled={loading}>
          {loading ? "Resetting…" : "Reset password"}
        </Button>
      </form>
    </AuthShell>
  )
}
