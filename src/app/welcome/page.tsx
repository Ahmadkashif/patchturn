import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WorkspaceForm } from "@/client/account-forms";
import { pageUser } from "@/server/page";
import { Door } from "@/client/door";

export const metadata: Metadata = { title: "Name your town" };
export default async function Page() {
  if (!(await pageUser())) redirect("/sign-in");
  return <Door><h1>Name your town</h1><p>Were you invited? Open the link in your invitation instead.</p><WorkspaceForm /></Door>;
}
