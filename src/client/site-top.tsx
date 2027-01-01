"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { Menu } from "./menu";

const LINKS = [["How it works", "/how-it-works"], ["How well it works", "/method"], ["Pricing", "/pricing"], ["Help", "/help"], ["Sign in", "/sign-in"]];
export function SiteTop() {
  const path = usePathname();
  return (
    <header className={path === "/" ? "top home" : "top"}><div className="in">
      <Link href="/" aria-label="Patchturn home"><Logo /></Link>
      <Menu><nav aria-label="Main">{LINKS.map(([t, h]) => <Link key={h} prefetch={false} href={h} {...(path === h ? { "aria-current": "page" as const } : {})}>{t}</Link>)}</nav></Menu>
    </div></header>
  );
}
