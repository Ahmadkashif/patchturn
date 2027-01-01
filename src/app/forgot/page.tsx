import type { Metadata } from "next";
import { ForgotForm } from "@/client/account-forms";
import { Door } from "@/client/door";

export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <Door><h1>Reset your password</h1><ForgotForm /></Door>; }
