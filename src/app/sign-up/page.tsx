import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/client/account-forms";
import { Door } from "@/client/door";

export const metadata: Metadata = { title: "Create account" };
export default function Page() {
  return <Door><h1>Start your 30 days free</h1><p>No card needed.</p><SignUpForm /><p>Have an account? <Link href="/sign-in">Sign in</Link></p></Door>;
}
