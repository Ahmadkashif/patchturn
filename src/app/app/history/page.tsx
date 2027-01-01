import type { Metadata } from "next";
import { timeOf } from "@/product/clock";
import { clear, sayAction } from "@/product/words";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "History" };

export default async function Page() {
  const ws = await pageWorkspace();
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export.</p>
      <div className="panel scroll"><table className="log"><caption className="vh">Changes, newest first</caption><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>{history(ws.id, { count: 200 }).map((h) => (
        <tr key={h.id}><td style={{ whiteSpace: "nowrap" }}><time dateTime={h.at}>{timeOf(ws, h.at)}</time></td><td>{h.user_name}</td><td>{h.subject && <b>{h.subject}: </b>}{sayAction(h.action)}{clear(h.after) && `${/ to$/.test(sayAction(h.action)) ? "" : ","} ${clear(h.after)}`}{clear(h.before) && ` (was ${clear(h.before)})`}</td></tr>
      ))}</tbody></table></div>
    </>
  );
}
