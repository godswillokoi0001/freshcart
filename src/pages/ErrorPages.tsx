import { Link } from "react-router-dom"
import type { LucideIcon } from "lucide-react"
import { AlertCircle, ServerCrash, WifiOff } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Logo } from "@components/shared/Logo"

type ErrorPageProps = { code: number; title: string; message: string; icon: LucideIcon; actionLabel?: string; actionHref?: string }

function ErrorPage({ code, title, message, icon: Icon, actionLabel = "Go home", actionHref = "/" }: ErrorPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-fc-chalk">
      <div className="container flex h-16 items-center">
        <Logo />
      </div>
      <div className="flex flex-1 items-center">
        <div className="container grid gap-10 py-16 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">Error {code === 0 ? "" : code}</p>
            <p className="display mt-3 text-fc-earth" style={{ fontSize: "clamp(3.5rem, 9vw, 7rem)", lineHeight: 0.9 }}>
              {code === 0 ? "Offline." : String(code)}
            </p>
            <h1 className="mt-5 text-[22px] font-bold tracking-tight text-fc-earth sm:text-[26px]">{title}</h1>
            <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-navy-500">{message}</p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <Button size="lg" asChild><Link to={actionHref}>{actionLabel}</Link></Button>
              <Button size="lg" variant="outline" onClick={() => window.history.back()}>Go back</Button>
            </div>
          </div>

          <div className="hidden justify-end lg:flex">
            <div className="flex h-56 w-56 items-center justify-center border border-fc-cream-200 bg-fc-cream/60">
              <Icon className="h-16 w-16 text-navy-300" strokeWidth={1} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <ErrorPage
      code={404}
      title="That page isn't on the shelf."
      message="The link may be old, or the page may have moved aisles. The shop is still open."
      icon={AlertCircle}
    />
  )
}

export function ForbiddenPage() {
  return (
    <ErrorPage
      code={403}
      title="This area is restricted."
      message="Your account doesn't have access to this page. Sign in with the right account, or head back to the shop."
      icon={AlertCircle}
    />
  )
}

export function ServerErrorPage() {
  return (
    <ErrorPage
      code={500}
      title="Something went wrong on our side."
      message="The page failed to load. Try again in a moment — the warehouse is still running."
      icon={ServerCrash}
    />
  )
}

export function OfflinePage() {
  return (
    <ErrorPage
      code={0}
      title="You're offline."
      message="We can't reach the network. Check your connection and try again."
      icon={WifiOff}
      actionLabel="Retry"
      actionHref="#"
    />
  )
}
