"use client";
import { useState } from "react";
import { drives, forgetPages } from "./waiting";
import { send } from "./send";
export function SignOut({ workspace }: { workspace: string }) {
  const [warn, setWarn] = useState(false), [error, setError] = useState("");
  async function out(sure = false) {
    if (!sure && (await drives(workspace).catch(() => [])).length) { setWarn(true); return; }
    try { await send("/api/auth/sign-out"); await forgetPages(); window.location.assign("/"); } catch (e) { setError((e as Error).message); }
  }
  return <span>{warn ? <span role="group" aria-label="Sign out?">A drive still waits on this device. It goes up when you sign in again. <button type="button" onClick={() => void out(true)}>Sign out anyway</button> <button type="button" autoFocus onClick={() => setWarn(false)}>Stay</button></span> : <button type="button" onClick={() => void out()}>Sign out</button>}<span role="alert">{error}</span></span>;
}
