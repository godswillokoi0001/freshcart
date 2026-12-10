import * as React from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, ShieldCheck, Truck, Leaf } from "lucide-react"
import { Logo } from "@components/shared/Logo"

interface AuthShellProps {
  title: string
  subtitle?: string
  children: React.ReactNode
  footer?: React.ReactNode
  back?: { to: string; label: string }
}

/**
 * AuthShell — the brand's front door.
 * An ink editorial panel carries the promise; the form stays quiet,
 * focused and free of decoration.
 */
export function AuthShell({ title, subtitle, children, footer, back }: AuthShellProps) {
  return (
    <div className="flex min-h-screen bg-fc-chalk">
      {/* Brand panel */}
      <aside className="relative hidden w-[44%] max-w-[620px] shrink-0 overflow-hidden bg-fc-earth lg:flex">
        <img
          src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-[0.28]"
        />
        <div className="absolute inset-0 bg-fc-earth/55" />
        <div className="relative z-10 flex w-full flex-col justify-between p-10 xl:p-14">
          <Logo dark />

          <div className="max-w-[360px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-fc-amber">
              Owerri&rsquo;s online supermarket
            </p>
            <p className="display mt-5 text-fc-cream" style={{ fontSize: "clamp(2.1rem, 3.2vw, 2.9rem)" }}>
              The weekly shop,
              <br />
              done properly.
            </p>
            <p className="mt-5 text-[13px] leading-relaxed text-fc-cream/60">
              Your basket, orders and delivery addresses stay with you —
              so the next shop takes minutes, not an evening.
            </p>

            <ul className="mt-8 space-y-3">
              {[
                { icon: Truck, text: "Same-day delivery across Owerri" },
                { icon: Leaf, text: "Produce graded before it ships" },
                { icon: ShieldCheck, text: "Secure checkout via Paystack" },
              ].map((item) => (
                <li key={item.text} className="flex items-center gap-2.5 text-[12px] text-fc-cream/70">
                  <item.icon className="h-3.5 w-3.5 shrink-0 text-fc-amber" strokeWidth={1.6} />
                  {item.text}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[10px] uppercase tracking-[0.14em] text-fc-cream/30">
            FreshCart Supermarket · Owerri, Nigeria
          </p>
        </div>
      </aside>

      {/* Form column */}
      <main className="flex w-full flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-fc-cream-200 px-5 py-4 lg:hidden">
          <Logo />
          <Link to="/shop" className="text-[11px] font-semibold text-navy-500 hover:text-fc-earth">
            Shop
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[400px]">
            {back && (
              <Link
                to={back.to}
                className="mb-6 inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy-500 transition-colors hover:text-fc-earth"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {back.label}
              </Link>
            )}

            <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-fc-earth sm:text-[30px]">
              {title}
            </h1>
            {subtitle && <p className="mt-2 text-[13px] leading-relaxed text-fc-smoke">{subtitle}</p>}

            <div className="mt-7">{children}</div>

            {footer && <div className="mt-6 border-t border-fc-cream-200 pt-5">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  )
}
