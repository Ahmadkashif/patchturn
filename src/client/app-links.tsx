"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function AppLinks({ check, sample }: { check: number; sample: boolean }) {
  const path = usePathname(), on = (p: string) => (p === "/app" ? path === "/app" || path.startsWith("/app/holes") : path.startsWith(p)) ? { "aria-current": "page" as const } : {};
  return <nav aria-label="Main"><Link href="/app" {...on("/app")}>Patch list</Link><Link href="/app/check" {...on("/app/check")}>Check{check > 0 && <span className="count">{check}<span className="vh"> waiting</span></span>}</Link><Link href="/app/runs" {...on("/app/runs")}>Runs</Link><Link href="/app/drives" {...on("/app/drives")}>Drives</Link><Link href="/app/year" {...on("/app/year")}>Year</Link><Link href="/app/roads" {...on("/app/roads")}>Roads</Link><Link href="/app/town" {...on("/app/town")}>Town settings</Link><Link href="/app/history" {...on("/app/history")}>History</Link><Link href="/app/settings" {...on("/app/settings")}>Workspace</Link>{!sample && <Link href="/app/account" {...on("/app/account")}>Account</Link>}</nav>;
}
