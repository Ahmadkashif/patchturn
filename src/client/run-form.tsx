"use client";
import { Field, Form } from "./form";
import { send } from "./send";
export const RunForm = ({ id, name, day }: { id: string; name: string; day: string }) => (
  <Form button="Save" action={async (v) => { await send(`/api/runs/${id}`, { name: v.name, day: v.day }, "PATCH"); window.location.reload(); }}>
    <Field label="Name" name="name" defaultValue={name} maxLength={80} /><Field label="Day" name="day" type="date" defaultValue={day} />
  </Form>
);
