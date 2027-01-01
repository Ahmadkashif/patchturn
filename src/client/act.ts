"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "./send";

/** One change at a time, then the page is read again from the server. */
export function useAct() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [pending, go] = useTransition();
  const act = async <T = Record<string, unknown>>(path: string, body?: unknown, method = "POST", then?: string | ((x: T) => string | void)): Promise<boolean> => {
    setBusy(true); setError("");
    try { const out = await send<T>(path, body, method), to = typeof then === "function" ? then(out) : then; go(() => { if (to) router.push(to); router.refresh(); }); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  return { act, busy: busy || pending, error, setError };
}
