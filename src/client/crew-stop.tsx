"use client";
import { useEffect, useState } from "react";
import { Field, Form } from "./form";
import { send } from "./send";

/** One hole on the crew's phone. The name is remembered on this phone. */
export function CrewStop({ token, hole, number }: { token: string; hole: string; number: number }) {
  const [who, setWho] = useState(""), [open, setOpen] = useState(false), num = (s: string) => (s.trim() === "" ? null : Number(s));
  useEffect(() => { try { setWho(localStorage.getItem("crew-name") ?? ""); } catch { /* storage switched off */ } }, []);
  if (!open) return <button type="button" className="go" onClick={() => setOpen(true)} aria-label={`Patched it: hole ${number}`}>Patched it</button>;
  return (
    <Form button={`Hole ${number} is patched`} action={async (v) => {
      await send(`/api/shared/${token}`, { hole, who: v.who, minutes: num(v.minutes), bags: num(v.bags), depth_in: num(v.depth_in) });
      try { localStorage.setItem("crew-name", v.who); } catch { /* storage switched off */ }
      window.location.reload();
    }}>
      <Field label="Your name" name="who" maxLength={60} autoComplete="name" value={who} onChange={(e) => setWho(e.target.value)} />
      <div className="three"><Field label="Inches deep" name="depth_in" type="number" inputMode="decimal" min={0.1} max={24} step={0.1} required={false} /><Field label="Bags" name="bags" type="number" inputMode="decimal" min={0} max={500} step={0.5} required={false} /><Field label="Minutes" name="minutes" type="number" inputMode="numeric" min={1} max={1440} required={false} /></div>
      <p><small>Measure the depth with a ruler before you fill it. Leave empty what you didn&apos;t measure.</small></p>
    </Form>
  );
}
