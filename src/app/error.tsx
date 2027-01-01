"use client";
import { Door } from "@/client/door";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Door><h1>Something went wrong</h1><p>Your saved work is safe.</p><button type="button" onClick={reset}>Try again</button></Door>;
}
