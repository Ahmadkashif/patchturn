import type { Metadata } from "next";
import { GoDrive } from "@/client/go-drive";
import { ImportPhotos, ImportVideo } from "@/client/import-drive";
import { UploadList } from "@/client/upload-list";
import { finder } from "@/product/finder";
import { roadsOf, townOf } from "@/product/town";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Start a drive" };
export default async function Page() {
  const ws = await pageWorkspace(), { camera } = townOf(ws.data), mode = finder();
  return (
    <>
      <h1>Start a drive</h1>
      <UploadList workspace={ws.id} />
      <div className="two even" style={{ marginTop: "1rem" }}>
        <GoDrive workspace={ws.id} camera={camera} tap={mode === "off"} />
        <div><ImportPhotos workspace={ws.id} camera={camera} /><ImportVideo workspace={ws.id} camera={camera} roads={roadsOf(ws.data)} /></div>
      </div>
      <p style={{ marginTop: "1rem" }}><small>Photos of a street can show people and license plates. {mode === "marks" ? "A photo with no hole in it is deleted as soon as it is read. In the others, people" : "People"} and vehicles are blurred before {mode === "marks" ? "the photo" : "a photo"} is kept.{mode !== "marks" && " You go through the photos and mark the holes. Then the photos without a hole are deleted."} The blur can miss some, so look before you share a photo. You can delete any photo, or a whole drive, at any time.</small></p>
    </>
  );
}
