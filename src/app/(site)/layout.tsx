import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/client/logo";
import { SiteTop } from "@/client/site-top";
import "@/client/site.css";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a href="#main">Skip to content</a>
      <SiteTop />
      <main id="main">{children}</main>
      <footer className="foot"><div className="wrap">
        <div><Logo /><p>The right hole first.</p></div>
        <nav aria-label="More"><ul>{[["How it works", "/how-it-works"], ["How well it works", "/method"], ["Pricing", "/pricing"], ["Help", "/help"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"]].map(([t, h]) => <li key={h}><Link prefetch={false} href={h}>{t}</Link></li>)}</ul></nav>
      </div></footer>
    </div>
  );
}
