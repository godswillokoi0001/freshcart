import * as React from "react"
import { useToast } from "@context/ToastContext"
import { Globe, Shield, Database, Server, Save, Mail, CreditCard } from "lucide-react"
import { Button } from "@components/ui/Button"
import { Input } from "@components/ui/Input"
import { Label } from "@components/ui/Label"
import { Switch } from "@components/ui/Switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@components/ui/Select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@components/ui/Tabs"
import { InkPanel } from "@components/shared/InkPanel"
import { cn } from "@lib/utils"

const tabs = [
  { id: "general", label: "General", icon: Globe },
  { id: "database", label: "Database", icon: Database },
  { id: "api", label: "API", icon: Server },
  { id: "email", label: "Email", icon: Mail },
  { id: "storage", label: "Storage", icon: CreditCard },
  { id: "security", label: "Security", icon: Shield },
]

const fieldClass = "mt-1.5 border-navy-700 bg-navy-950 text-white"
const labelClass = "text-navy-300"

export function SuperAdminSystemSettingsPage() {
  const { success } = useToast()
  const [general, setGeneral] = React.useState({
    platformName: "FreshCart",
    supportEmail: "support@freshcart.ng",
    defaultLanguage: "en",
    maintenanceMode: false,
    debugMode: false,
  })
  const [database, setDatabase] = React.useState({ host: "localhost", port: 5432, name: "freshcart", ssl: true, poolSize: 20 })
  const [api, setApi] = React.useState({
    rateLimit: 100,
    corsOrigins: "https://freshcart.ng, https://admin.freshcart.ng",
    webhookSecret: "whsec_...",
    version: "v1",
  })
  const [email, setEmail] = React.useState({ provider: "resend", fromEmail: "noreply@freshcart.ng", apiKey: "re_...", templatesPath: "/templates" })
  const [storage, setStorage] = React.useState({ provider: "supabase", bucket: "freshcart-assets", cdnUrl: "https://cdn.freshcart.ng", maxFileSize: 10 })
  const [security, setSecurity] = React.useState({ jwtSecret: "jwt_secret_...", jwtExpiry: "24h", passwordMinLength: 8, sessionTimeout: 30, maxLoginAttempts: 5 })

  const flash = (message: string) => success("Settings saved", message)

  const ToggleRow = ({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <div className="flex items-center justify-between gap-4 border border-navy-800 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-[11px] text-navy-500">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  )

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fc-amber">Platform</p>
        <h1 className="mt-2 text-[20px] font-bold tracking-tight text-white sm:text-[24px]">System settings</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-navy-400">Platform-wide configuration for the storefront and every portal.</p>
      </div>

      <Tabs defaultValue="general" className="space-y-5">
        <TabsList className="grid w-full grid-cols-3 gap-1 border border-navy-800 bg-navy-900 p-1 lg:grid-cols-6">
          {tabs.map((t) => (
            <TabsTrigger
              key={t.id}
              value={t.id}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold text-navy-400 transition-colors",
                "data-[state=active]:bg-white/10 data-[state=active]:text-white"
              )}
            >
              <t.icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="general">
          <InkPanel title="Platform settings" hint="Identity and availability of the storefront">
            <div className="space-y-4">
              <div>
                <Label htmlFor="platformName" className={labelClass}>Platform name</Label>
                <Input id="platformName" value={general.platformName} onChange={(e) => setGeneral({ ...general, platformName: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <Label htmlFor="supportEmail" className={labelClass}>Support email</Label>
                <Input id="supportEmail" type="email" value={general.supportEmail} onChange={(e) => setGeneral({ ...general, supportEmail: e.target.value })} className={fieldClass} />
              </div>
              <div className="sm:max-w-xs">
                <Label className={labelClass}>Default language</Label>
                <Select value={general.defaultLanguage} onValueChange={(v) => setGeneral({ ...general, defaultLanguage: v })}>
                  <SelectTrigger className={`${fieldClass} w-full`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="yo">Yoruba</SelectItem>
                    <SelectItem value="ig">Igbo</SelectItem>
                    <SelectItem value="ha">Hausa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <ToggleRow
                title="Maintenance mode"
                hint="Take the customer-facing shop offline while keeping the portals reachable"
                checked={general.maintenanceMode}
                onChange={(v) => setGeneral({ ...general, maintenanceMode: v })}
              />
              <ToggleRow
                title="Verbose logging"
                hint="Record request-level detail in the server logs"
                checked={general.debugMode}
                onChange={(v) => setGeneral({ ...general, debugMode: v })}
              />
              <Button onClick={() => flash("General settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save general
              </Button>
            </div>
          </InkPanel>
        </TabsContent>

        <TabsContent value="database">
          <InkPanel title="Database" hint="Connection pool used by the API">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="dbHost" className={labelClass}>Host</Label>
                  <Input id="dbHost" value={database.host} onChange={(e) => setDatabase({ ...database, host: e.target.value })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="dbPort" className={labelClass}>Port</Label>
                  <Input id="dbPort" type="number" value={database.port} onChange={(e) => setDatabase({ ...database, port: Number(e.target.value) })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="dbName" className={labelClass}>Database name</Label>
                  <Input id="dbName" value={database.name} onChange={(e) => setDatabase({ ...database, name: e.target.value })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="dbPool" className={labelClass}>Pool size</Label>
                  <Input id="dbPool" type="number" value={database.poolSize} onChange={(e) => setDatabase({ ...database, poolSize: Number(e.target.value) })} className={fieldClass} />
                </div>
              </div>
              <ToggleRow
                title="Require SSL"
                hint="Refuse any connection that is not encrypted"
                checked={database.ssl}
                onChange={(v) => setDatabase({ ...database, ssl: v })}
              />
              <Button onClick={() => flash("Database settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save database
              </Button>
            </div>
          </InkPanel>
        </TabsContent>

        <TabsContent value="api">
          <InkPanel title="API" hint="Rate limits, origins and webhook signing">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="rateLimit" className={labelClass}>Rate limit (requests / minute)</Label>
                  <Input id="rateLimit" type="number" value={api.rateLimit} onChange={(e) => setApi({ ...api, rateLimit: Number(e.target.value) })} className={fieldClass} />
                </div>
                <div>
                  <Label className={labelClass}>API version</Label>
                  <Select value={api.version} onValueChange={(v) => setApi({ ...api, version: v })}>
                    <SelectTrigger className={`${fieldClass} w-full`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="v1">v1</SelectItem>
                      <SelectItem value="v2">v2 (beta)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="corsOrigins" className={labelClass}>Allowed origins</Label>
                <Input id="corsOrigins" value={api.corsOrigins} onChange={(e) => setApi({ ...api, corsOrigins: e.target.value })} className={fieldClass} />
                <p className="mt-1 text-[11px] text-navy-500">Comma-separated. Requests from any other origin are refused.</p>
              </div>
              <div>
                <Label htmlFor="webhookSecret" className={labelClass}>Webhook secret</Label>
                <Input id="webhookSecret" type="password" value={api.webhookSecret} onChange={(e) => setApi({ ...api, webhookSecret: e.target.value })} className={fieldClass} />
              </div>
              <Button onClick={() => flash("API settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save API
              </Button>
            </div>
          </InkPanel>
        </TabsContent>

        <TabsContent value="email">
          <InkPanel title="Email" hint="Order receipts and account messages">
            <div className="space-y-4">
              <div>
                <Label className={labelClass}>Provider</Label>
                <Select value={email.provider} onValueChange={(v) => setEmail({ ...email, provider: v })}>
                  <SelectTrigger className={`${fieldClass} w-full`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resend">Resend</SelectItem>
                    <SelectItem value="sendgrid">SendGrid</SelectItem>
                    <SelectItem value="ses">AWS SES</SelectItem>
                    <SelectItem value="smtp">Custom SMTP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="fromEmail" className={labelClass}>From address</Label>
                <Input id="fromEmail" type="email" value={email.fromEmail} onChange={(e) => setEmail({ ...email, fromEmail: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <Label htmlFor="apiKey" className={labelClass}>API key</Label>
                <Input id="apiKey" type="password" value={email.apiKey} onChange={(e) => setEmail({ ...email, apiKey: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <Label htmlFor="templatesPath" className={labelClass}>Templates path</Label>
                <Input id="templatesPath" value={email.templatesPath} onChange={(e) => setEmail({ ...email, templatesPath: e.target.value })} className={fieldClass} />
              </div>
              <Button onClick={() => flash("Email settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save email
              </Button>
            </div>
          </InkPanel>
        </TabsContent>

        <TabsContent value="storage">
          <InkPanel title="Storage & CDN" hint="Where product photography is kept">
            <div className="space-y-4">
              <div>
                <Label className={labelClass}>Provider</Label>
                <Select value={storage.provider} onValueChange={(v) => setStorage({ ...storage, provider: v })}>
                  <SelectTrigger className={`${fieldClass} w-full`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="supabase">Supabase</SelectItem>
                    <SelectItem value="s3">AWS S3</SelectItem>
                    <SelectItem value="cloudinary">Cloudinary</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="bucket" className={labelClass}>Bucket</Label>
                  <Input id="bucket" value={storage.bucket} onChange={(e) => setStorage({ ...storage, bucket: e.target.value })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="cdnUrl" className={labelClass}>CDN URL</Label>
                  <Input id="cdnUrl" value={storage.cdnUrl} onChange={(e) => setStorage({ ...storage, cdnUrl: e.target.value })} className={fieldClass} />
                </div>
              </div>
              <div className="sm:max-w-xs">
                <Label htmlFor="maxFileSize" className={labelClass}>Max file size (MB)</Label>
                <Input id="maxFileSize" type="number" value={storage.maxFileSize} onChange={(e) => setStorage({ ...storage, maxFileSize: Number(e.target.value) })} className={fieldClass} />
              </div>
              <Button onClick={() => flash("Storage settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save storage
              </Button>
            </div>
          </InkPanel>
        </TabsContent>

        <TabsContent value="security">
          <InkPanel title="Security" hint="Sessions and credentials">
            <div className="space-y-4">
              <div>
                <Label htmlFor="jwtSecret" className={labelClass}>JWT secret</Label>
                <Input id="jwtSecret" type="password" value={security.jwtSecret} onChange={(e) => setSecurity({ ...security, jwtSecret: e.target.value })} className={fieldClass} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className={labelClass}>Token lifetime</Label>
                  <Select value={security.jwtExpiry} onValueChange={(v) => setSecurity({ ...security, jwtExpiry: v })}>
                    <SelectTrigger className={`${fieldClass} w-full`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1h">1 hour</SelectItem>
                      <SelectItem value="6h">6 hours</SelectItem>
                      <SelectItem value="24h">24 hours</SelectItem>
                      <SelectItem value="7d">7 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="passwordMinLength" className={labelClass}>Minimum password length</Label>
                  <Input id="passwordMinLength" type="number" value={security.passwordMinLength} onChange={(e) => setSecurity({ ...security, passwordMinLength: Number(e.target.value) })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="sessionTimeout" className={labelClass}>Session timeout (minutes)</Label>
                  <Input id="sessionTimeout" type="number" value={security.sessionTimeout} onChange={(e) => setSecurity({ ...security, sessionTimeout: Number(e.target.value) })} className={fieldClass} />
                </div>
                <div>
                  <Label htmlFor="maxLoginAttempts" className={labelClass}>Max login attempts</Label>
                  <Input id="maxLoginAttempts" type="number" value={security.maxLoginAttempts} onChange={(e) => setSecurity({ ...security, maxLoginAttempts: Number(e.target.value) })} className={fieldClass} />
                </div>
              </div>
              <Button onClick={() => flash("Security settings have been updated.")}>
                <Save className="h-3.5 w-3.5" /> Save security
              </Button>
            </div>
          </InkPanel>
        </TabsContent>
      </Tabs>
    </div>
  )
}
