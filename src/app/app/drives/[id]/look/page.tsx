import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LookThrough } from "@/client/look-through";
import { date } from "@/client/say";
import { finish, toLook } from "@/product/drives";
import type { DriveRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Go through the photos" };
export default async function Page({ params }: PageProps<"/app/drives/[id]/look">) {
  const { id } = await params, ws = await pageWorkspace();
  finish(id);
  const d = ws.data.find<DriveRow>("drive", id);
  if (!d) notFound();
  const photos = d.state === "look" ? toLook(ws, id) : [];
  if (!photos.length) redirect(`/app/drives/${id}`);
  const hints = d.finder === "suggests", box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => ({ x, y, w, h });
  return (
    <>
      <h1>Mark the holes, drive of {date(d.day)}</h1>
      <p style={{ maxWidth: "44rem" }}>Tap each hole in a photo. The same hole can show in two photos: mark it in both or in one, it becomes one entry.{hints && " A dashed box is a guess by the finder. Tap it if it is right. It misses many holes, so look at every photo."}</p>
      <LookThrough drive={id} camera={JSON.parse(d.camera)} hints={hints} photos={photos.map((p) => ({ id: p.id, file_id: p.file_id, w: p.w!, h: p.h!, top: p.top!, looked: !!p.looked, marks: p.marks.map(box), hints: p.hints.map(box) }))} />
    </>
  );
}
