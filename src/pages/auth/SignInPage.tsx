import * as React from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { Eye, EyeOff, Mail, Lock } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { useAuth } from "@context/AuthContext"
import { useToast } from "@context/ToastContext"
import { AuthShell } from "@components/layout/AuthShell"
import { cn } from "@lib/utils"

const demoAccounts = [
  { label: "Customer", email: "customer@freshcart.ng" },
  { label: "Staff", email: "staff@freshcart.ng" },
  { label: "Rider", email: "rider@freshcart.ng" },
  { label: "Admin", email: "admin@freshcart.ng" },
  { label: "Super admin", email: "superadmin@freshcart.ng" },
]

export function SignInPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const { error: toastError, success: toastSuccess } = useToast()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(false)

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!email.trim()) errs.email = "Email is required"
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter a valid email address"
    if (!password) errs.password = "Password is required"
    else if (password.length < 6) errs.password = "At least 6 characters"
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const user = await login(email, password)
      toastSuccess("Welcome back", `Signed in as ${user.name}`)

      const fromPath = (location.state as any)?.from?.pathname
      if (fromPath && fromPath !== "/sign-in" && fromPath !== "/sign-up") {
        navigate(fromPath, { replace: true })
        return
      }

      switch (user.role) {
        case "super-admin": navigate("/super-admin", { replace: true }); break
        case "admin": navigate("/admin", { replace: true }); break
        case "staff": navigate("/staff", { replace: true }); break
        case "rider": navigate("/rider", { replace: true }); break
        default: navigate("/account", { replace: true }); break
      }
    } catch (err: any) {
      const msg = err.message || "Invalid email or password"
      setErrors({ form: msg })
      toastError("Sign-in failed", msg)
    } finally {
      setLoading(false)
    }
  }

  const quickFill = (emailVal: string) => {
    setEmail(emailVal)
    setPassword("FreshCart2026!")
    setErrors({})
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Access your basket, orders and saved addresses."
      footer={
        <p className="text-[12px] text-navy-500">
          New to FreshCart?{" "}
          <Link to="/sign-up" className="font-semibold text-fc-earth underline decoration-navy-300 underline-offset-2 hover:decoration-fc-earth">
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && (
          <div role="alert" className="border-l-2 border-danger-500 bg-danger-50 px-3.5 py-2.5 text-[12px] text-danger-600">
            {errors.form}
          </div>
        )}

        <div>
          <Label htmlFor="email">Email address</Label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: "", form: "" })) }}
              placeholder="you@example.com"
              className={cn("pl-9", errors.email && "border-danger-500 focus:border-danger-500")}
              autoComplete="email"
              disabled={loading}
              aria-invalid={!!errors.email}
            />
          </div>
          {errors.email && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.email}</p>}
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-[11px] font-semibold text-fc-leaf hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-navy-400" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrors((p) => ({ ...p, password: "", form: "" })) }}
              placeholder="••••••••"
              className={cn("pl-9 pr-10", errors.password && "border-danger-500 focus:border-danger-500")}
              autoComplete="current-password"
              disabled={loading}
              aria-invalid={!!errors.password}
            />
            <button
              type="button"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-navy-400 transition-colors hover:text-fc-earth"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={loading}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors.password}</p>}
        </div>

        <Button type="submit" size="lg" className="mt-2 w-full rounded-none uppercase tracking-[0.06em]" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>

        <div className="border-t border-fc-cream-200 pt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-navy-400">Demo access</p>
            <p className="text-[10px] text-navy-400">FreshCart2026!</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {demoAccounts.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => quickFill(a.email)}
                className="border border-fc-cream-200 px-2 py-1 text-[10px] font-semibold text-navy-600 transition-colors hover:border-fc-earth hover:text-fc-earth"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </AuthShell>
  )
}
