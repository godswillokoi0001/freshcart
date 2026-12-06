import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { Mail, Lock, User, Eye, EyeOff, Phone } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { useAuth } from "@context/AuthContext"
import { useToast } from "@context/ToastContext"
import { AuthShell } from "@components/layout/AuthShell"
import { cn } from "@lib/utils"

export function SignUpPage() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const { success, error: toastError } = useToast()
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", password: "", confirm: "" })
  const [showPassword, setShowPassword] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [loading, setLoading] = React.useState(false)

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.name.trim()) errs.name = "Full name is required"
    if (!form.email.trim()) errs.email = "Email is required"
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Enter a valid email address"
    if (!form.phone.trim()) errs.phone = "Phone number is required"
    else if (!/^\+?[\d\s-]{10,}$/.test(form.phone)) errs.phone = "Enter a valid Nigerian phone number"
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
      await register({ name: form.name, email: form.email, phone: form.phone, password: form.password })
      success("Account created", "Welcome to FreshCart.")
      navigate("/account")
    } catch (err: any) {
      const msg = err.message || "Failed to create account"
      toastError("Registration failed", msg)
      setErrors({ form: msg })
    } finally {
      setLoading(false)
    }
  }

  const field = (
    key: keyof typeof form,
    label: string,
    opts: { icon: React.ReactNode; type?: string; placeholder: string; autoComplete?: string; className?: string; trailing?: React.ReactNode }
  ) => (
    <div>
      <Label htmlFor={key}>{label}</Label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-400">{opts.icon}</span>
        <Input
          id={key}
          type={opts.type ?? "text"}
          value={form[key]}
          onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors((p) => ({ ...p, [key]: "", form: "" })) }}
          placeholder={opts.placeholder}
          className={cn("pl-9", opts.trailing && "pr-10", opts.className, errors[key] && "border-danger-500 focus:border-danger-500")}
          autoComplete={opts.autoComplete}
          disabled={loading}
          aria-invalid={!!errors[key]}
        />
        {opts.trailing}
      </div>
      {errors[key] && <p className="mt-1 text-[11px] font-medium text-danger-600">{errors[key]}</p>}
    </div>
  )

  return (
    <AuthShell
      title="Create an account"
      subtitle="Save addresses, track deliveries and reorder in a tap."
      footer={
        <p className="text-[12px] text-navy-500">
          Already have an account?{" "}
          <Link to="/sign-in" className="font-semibold text-fc-earth underline decoration-navy-300 underline-offset-2 hover:decoration-fc-earth">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {errors.form && (
          <div role="alert" className="border-l-2 border-danger-500 bg-danger-50 px-3.5 py-2.5 text-[12px] text-danger-600">
            {errors.form}
          </div>
        )}

        {field("name", "Full name", { icon: <User className="h-3.5 w-3.5" />, placeholder: "Amaka Obi", autoComplete: "name" })}
        {field("email", "Email address", { icon: <Mail className="h-3.5 w-3.5" />, type: "email", placeholder: "you@example.com", autoComplete: "email" })}
        {field("phone", "Phone number", { icon: <Phone className="h-3.5 w-3.5" />, type: "tel", placeholder: "+234 803 555 1234", autoComplete: "tel" })}
        {field("password", "Password", {
          icon: <Lock className="h-3.5 w-3.5" />,
          type: showPassword ? "text" : "password",
          placeholder: "At least 8 characters",
          autoComplete: "new-password",
          trailing: (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-navy-400 transition-colors hover:text-fc-earth"
              aria-label={showPassword ? "Hide password" : "Show password"}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          ),
        })}
        {field("confirm", "Confirm password", {
          icon: <Lock className="h-3.5 w-3.5" />,
          type: showPassword ? "text" : "password",
          placeholder: "Repeat your password",
          autoComplete: "new-password",
        })}

        <Button type="submit" size="lg" className="mt-2 w-full rounded-none uppercase tracking-[0.06em]" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </Button>

        <p className="text-center text-[10px] leading-relaxed text-navy-400">
          By creating an account you agree to FreshCart&rsquo;s terms of service and privacy policy.
        </p>
      </form>
    </AuthShell>
  )
}
