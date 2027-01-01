import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import "./door.css";

/** Sign-in and the pages around it: the form on one side, the road on the other. */
export const Door = ({ children }: { children: ReactNode }) => (
  <div className="door">
    <main id="main"><Link href="/" aria-label="Patchturn home" className="home-link"><Logo /></Link>{children}</main>
    <svg viewBox="0 0 700 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="#cfe1e9" d="M0 0h700v900H0Z" /><path fill="#a9bcc0" d="M0 430q180-70 380-20t320-30v90H0Z" /><path fill="#b4b98f" d="M0 455h700v445H0Z" />
      <path fill="#596267" d="M345 455h14l420 445H-120Z" /><path fill="#f3c316" d="m351 470 2 30h-3Zm-4 62h8l3 62h-14Zm-9 104h22l6 92h-34Zm-15 142h46l8 122h-62Z" />
      <path fill="#23292c" d="M462 700c30-14 92-10 104 10s-14 34-62 32-70-28-42-42Z" /><path fill="none" stroke="#f5247f" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" d="m560 668-136 3 12 98 184-4-20-52" />
      <text x="452" y="812" fontSize="34" fontWeight="900" fill="#fff">35 in</text>
    </svg>
  </div>
);
