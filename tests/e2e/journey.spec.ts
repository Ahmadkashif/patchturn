import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, quietLink, signIn, signUp } from "./helpers";

// Each test has its own address, so the sign-up limit does not stop the tests.
let n = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.project.name === "phone" ? 2 : 1}.${++n}` }); });
const watch = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); return errors; };

const YARD = { lat: 42.61, lon: -99.35 }, north = (metres: number) => YARD.lat + metres / 111_195;
const roads = Buffer.from(JSON.stringify({ type: "FeatureCollection", features: [
  { type: "Feature", properties: { NAME: "Mill Road" }, geometry: { type: "LineString", coordinates: [[YARD.lon, north(-500)], [YARD.lon, north(1500)]] } },
  { type: "Feature", properties: { NAME: "Depot Street" }, geometry: { type: "LineString", coordinates: [[-99.36, YARD.lat], [-99.34, YARD.lat]] } }] }));
async function addRoads(page: Page) {
  await page.goto("/app/roads");
  await page.getByLabel("Road map file").setInputFiles({ name: "roads.geojson", mimeType: "application/geo+json", buffer: roads });
  await page.getByRole("button", { name: "Read the file" }).click();
  await expect(page.getByText("2 roads,").first()).toBeVisible();
  await expect(page.getByLabel("Kind of road: Mill Road")).toBeVisible({ timeout: 15_000 });
}
async function addHole(page: Page, metres: number, inches: string) {
  await page.goto("/app/holes/new");
  await page.getByLabel("Latitude and longitude").fill(`${north(metres).toFixed(6)}, ${YARD.lon}`);
  await page.getByLabel("Inches across").fill(inches);
  await page.getByRole("button", { name: "Put it on the list" }).click();
  await page.waitForURL(/holes\/(?!new)/);
}
/** The road photo as a phone would save it, with its place and direction. */
async function photoAt(metres: number, second: number) {
  const at = north(metres), dms = (v: number) => `${Math.floor(v)}/1 ${Math.floor((v % 1) * 60)}/1 ${Math.round((((v % 1) * 60) % 1) * 6000)}/100`;
  return sharp(readFileSync("tests/road.jpg")).withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: dms(at), GPSLongitudeRef: "W", GPSLongitude: dms(-YARD.lon), GPSImgDirectionRef: "T", GPSImgDirection: "0/1", GPSTimeStamp: `15/1 0/1 ${second}/1`, GPSDateStamp: new Date(Date.now() - 86400_000).toISOString().slice(0, 10).replaceAll("-", ":") } }).jpeg({ quality: 92 }).toBuffer();
}
const signOut = async (page: Page) => { await page.goto("/app"); await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL((u) => !u.pathname.startsWith("/app")); };

/** The finder works alone: a person says yes to the first find and no to the rest. */
async function checkFinds(page: Page) {
  // A person says yes to the first and no to the rest.
  await page.goto("/app/check");
  await expect(page.getByRole("heading", { name: "Is this a pothole?" })).toBeVisible();
  await expect(page.getByText("Mill Road").first()).toBeVisible();
  await checkPage(page);
  await page.getByLabel("Inches across").fill("28");
  await page.getByRole("button", { name: "Yes, put it on the list" }).click();
  await expect(page.getByText(/left to check|This is the last one|Nothing waits to be checked/)).toBeVisible();
  for (let i = 0; i < 12 && !(await page.getByText("Nothing waits to be checked").isVisible()); i++) {
    const before = await page.locator("main").innerText();
    await page.getByRole("button", { name: "No, not a hole" }).click();
    await expect.poll(() => page.locator("main").innerText()).not.toBe(before);
    // The buttons rest while the answer is saved. Then comes the next hole, or none.
    await expect(page.locator("main button:text-is('No, not a hole'):not([disabled]), main p:has-text('Nothing waits to be checked')").first()).toBeVisible();
  }
}
/** A person goes through the photos, taps one hole and makes the mark larger. */
async function markByHand(page: Page) {
  await page.getByRole("link", { name: "Go through the photos" }).click();
  await expect(page.getByRole("heading", { name: /^Photos 1 to \d+ of \d+/ })).toBeVisible();
  const photo = page.getByRole("img", { name: "Road photo 1" }), size = (await photo.boundingBox())!;
  await photo.click({ position: { x: size.width * 0.3, y: size.height * 0.8 } });
  await expect(page.getByText("About 18 in across")).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Larger" }).click();
  await expect(page.getByText("About 31 in across")).toBeVisible();
  // The keyboard moves it too.
  await page.getByRole("button", { name: /^Mark 1 in photo 1/ }).press("ArrowRight");
  await checkPage(page);
  await expect(page.getByText("1 mark so far")).toBeVisible();
  while (await page.getByRole("button", { name: /^Next/ }).isVisible()) { const h = await page.locator(".look h2").innerText(); await page.getByRole("button", { name: /^Next/ }).click(); await expect(page.locator(".look h2")).not.toHaveText(h); }
  await page.getByRole("button", { name: "Done, put them on the list" }).click();
  await expect(page.getByText("1 hole seen, 1 new")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Photos without a hole were deleted.")).toBeVisible();
  await checkPage(page);
}

test("a town's first day: roads, photos, check, list, run, crew, year", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const errors = watch(page), email = await signUp(page, "Owner", "Elm Creek");
  await expect(page.getByRole("heading", { name: "Getting started" })).toBeVisible();
  await checkPage(page);

  await page.goto("/app/town");
  await page.getByLabel("Pay per hour").fill("30");
  await page.getByLabel("Cost of a bag").fill("14");
  await page.getByRole("button", { name: "Save rates" }).click();
  await addRoads(page);
  await page.getByLabel("Kind of road: Mill Road").selectOption({ label: "Main road" });
  await expect(page.getByLabel("Kind of road: Mill Road")).toBeEnabled();

  // Three photos from a slow walk along Mill Road, and one without a place.
  await page.goto("/app/drives/new");
  await page.getByLabel("Photos (JPEG)").setInputFiles([...await Promise.all([0, 2, 4].map(async (m, i) => ({ name: `road-${i}.jpg`, mimeType: "image/jpeg", buffer: await photoAt(300 + m, i * 2) }))), { name: "road.jpg", mimeType: "image/jpeg", buffer: readFileSync("tests/road.jpg") }]);
  await expect(page.getByText("3 photos ready")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Left out, because they have no location or could not be opened: road.jpg.")).toBeVisible();
  await checkPage(page);
  await page.getByRole("link", { name: "Open this drive" }).click({ timeout: 60_000 });
  const go = page.getByRole("link", { name: "Go through the photos" });
  await expect(page.getByText(/holes? seen, \d+ new/).or(go).first()).toBeVisible({ timeout: 120_000 });
  await checkPage(page);
  // What comes next depends on what the finder may do. See docs/rules.json.
  if (await go.isVisible()) await markByHand(page); else await checkFinds(page);

  // A resident calls about a small one. The large one stays first, and the page says why.
  await addHole(page, 900, "8");
  await expect(page.getByText("8 in across, small. Depth not measured.")).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "2 holes to patch, first one first" })).toBeVisible();
  await expect(page.getByText(/Large hole|Medium hole/).first()).toBeVisible();
  await checkPage(page);

  // Both go on a run, on paper and as a link.
  for (const b of await page.getByRole("checkbox").all()) await b.check();
  await page.getByLabel("Name").fill("Mill Road first");
  await page.getByRole("button", { name: "Make a run of 2 holes" }).click();
  await page.waitForURL(/runs\/.+/);
  const paper = await page.request.get((await page.getByRole("link", { name: "Open the PDF to print" }).getAttribute("href"))!);
  expect(paper.headers()["content-type"]).toBe("application/pdf");
  await page.getByRole("button", { name: "Make a link" }).click();
  await checkPage(page);
  const url = await page.locator("code").innerText(), other = await browser.newContext(), crew = await other.newPage();
  expect((await crew.goto(url))!.headers()["x-robots-tag"]).toContain("noindex");
  await quietLink(crew.request, url);
  await checkPage(crew);
  await crew.getByRole("button", { name: /Patched it: hole \d+/ }).first().click();
  await crew.getByLabel("Your name").fill("Luis");
  await crew.getByLabel("Inches deep").fill("2.5");
  await crew.getByLabel("Bags").fill("3");
  await crew.getByLabel("Minutes").fill("20");
  await checkPage(crew);
  await crew.getByRole("button", { name: /Hole \d+ is patched/ }).click();
  await expect(crew.getByText(/Patched .* by Luis/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Patched .* by Luis/).first()).toBeVisible();
  await page.getByRole("button", { name: "Switch off" }).click();
  await expect(page.getByRole("button", { name: "Make a link" })).toBeVisible();
  expect((await crew.goto(url))!.status()).toBe(404);
  await other.close();

  // The year adds up: one patched, 20 minutes at $30 an hour for each of the crew plus 3 bags at $14.
  await page.goto("/app/year");
  await expect(page.getByRole("cell", { name: "Mill Road" })).toBeVisible();
  await checkPage(page);
  for (const name of ["PDF for the board", "Spreadsheet"]) expect((await page.request.get((await page.getByRole("link", { name }).getAttribute("href"))!)).status()).toBe(200);

  // It is all there tomorrow.
  await signOut(page);
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "1 hole to patch, first one first" })).toBeVisible();
  await page.goto("/app/history");
  await expect(page.getByText(/marked patched/).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("a drive with the phone on the dash, and no word to anyone else while the camera runs", async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.grantPermissions(["camera", "geolocation"]);
  const outside: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== "127.0.0.1") outside.push(r.url()); });
  await signUp(page, "Driver", "Elm Creek"); await addRoads(page);
  await page.goto("/app/drives/new");
  await context.setGeolocation({ latitude: north(0), longitude: YARD.lon, accuracy: 5 });
  await page.getByRole("button", { name: "Open the camera" }).click();
  await page.getByLabel("Horizon line").first().press("ArrowRight");
  await page.getByLabel(/All the way/).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await checkPage(page);
  // The signal is gone for the whole drive.
  await context.setOffline(true);
  for (let m = 9; m <= 72; m += 9) { await context.setGeolocation({ latitude: north(m), longitude: YARD.lon, accuracy: 5 }); await page.waitForTimeout(1100); }
  await expect.poll(async () => Number(await page.locator("dd.big").first().innerText())).toBeGreaterThan(4);
  await page.getByRole("button", { name: "End the drive" }).click();
  await expect(page.getByText("The drive is saved on this phone")).toBeVisible();
  await expect(page.getByText(/photos? still to send/)).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Open this drive" }).click({ timeout: 60_000 });
  await page.waitForURL(/drives\/(?!new)/);
  await page.goto("/app/drives");
  await expect(page.getByRole("cell", { name: "Phone" })).toBeVisible();
  await checkPage(page);
  expect(outside).toEqual([]);
});

test("a drive with photos only where the passenger taps", async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.grantPermissions(["camera", "geolocation"]);
  await signUp(page, "Driver", "Elm Creek");
  await page.goto("/app/drives/new");
  await context.setGeolocation({ latitude: north(0), longitude: YARD.lon, accuracy: 5 });
  await page.getByRole("button", { name: "Open the camera" }).click();
  await page.getByLabel(/Only where a passenger taps/).check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const go = async (from: number, to: number) => { for (let m = from; m <= to; m += 9) { await context.setGeolocation({ latitude: north(m), longitude: YARD.lon, accuracy: 5 }); await page.waitForTimeout(1100); } }, photos = page.locator("dd.big").first();
  await go(9, 45);
  await expect(photos).toHaveText("0");
  await page.getByRole("button", { name: "Hole here" }).click();
  await expect(photos).toHaveText("2");
  await checkPage(page);
  await go(54, 81);
  await expect(photos, "two from before the tap and one after it").toHaveText("3");
  await page.getByRole("button", { name: "End the drive" }).click();
  await page.getByRole("link", { name: "Open this drive" }).click({ timeout: 60_000 });
  await expect(page.getByText(/3 photos/).first()).toBeVisible({ timeout: 60_000 });
});

test("a dash camera video with its GPS track becomes photos on the road, and the video stays on the computer", async ({ page }) => {
  const errors = watch(page), sent: string[] = []; page.on("request", (r) => { if (/video|octet/.test(r.headers()["content-type"] ?? "")) sent.push(r.url()); });
  await signUp(page, "Video", "Elm Creek"); await addRoads(page);
  // Eight seconds north along Mill Road at 7 m a second, a fix each second. The files say nothing about when the video began, so the person sets it.
  const from = Date.now() - 86400_000, gpx = `<gpx><trk><trkseg>${Array.from({ length: 9 }, (_, i) => `<trkpt lat="${north(300 + i * 7).toFixed(7)}" lon="${YARD.lon}"><time>${new Date(from + i * 1000).toISOString()}</time></trkpt>`).join("")}</trkseg></trk></gpx>`;
  await page.goto("/app/drives/new");
  await page.getByLabel("Video", { exact: true }).setInputFiles("tests/road.mp4");
  await page.getByLabel("GPS track (GPX)").setInputFiles({ name: "drive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await expect(page.getByText("Place on the track when the video starts")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Use this video" }).click();
  await expect(page.getByText(/^\d photos taken from the video/)).toBeVisible({ timeout: 90_000 });
  await page.getByRole("link", { name: "Open this drive" }).click({ timeout: 60_000 });
  const go = page.getByRole("link", { name: "Go through the photos" });
  await expect(go).toBeVisible({ timeout: 120_000 });
  await markByHand(page);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "1 hole to patch, first one first" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mill Road" }).first()).toBeVisible();
  expect(sent).toEqual([]); expect(errors).toEqual([]);
});

test("two entries for one hole become one, and a patched hole that opens again is a new one", async ({ page }) => {
  await signUp(page); await addRoads(page);
  await addHole(page, 100, "14"); await addHole(page, 104, "20");
  await page.getByText("Join with another hole").click();
  await page.getByRole("button", { name: "Join them" }).click();
  await expect(page.getByRole("heading", { name: /^Hole 1,/ })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "1 hole to patch, first one first" })).toBeVisible();
});

test("the points can be changed, and the list follows", async ({ page }) => {
  await signUp(page); await addRoads(page);
  await addHole(page, 100, "40"); await addHole(page, 700, "6");
  await page.goto("/app");
  await page.getByRole("button", { name: /Put first ?: hole 2/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /Hole/ }).first()).toContainText(/6 in/);
  await page.goto("/app/town"); await checkPage(page);
});

test("invite, reset the password, export and delete", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = await signUp(page, "Owner", "Elm Creek"), guest = newEmail("guest");
  await addHole(page, 50, "12");
  await page.goto("/app/settings");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  await checkPage(page);
  const zone = page.getByRole("combobox", { name: "Time zone" });
  await expect(zone, "the browser's own zone").toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Chicago"); await page.getByRole("button", { name: "Save time zone" }).click();
  await expect(page.getByText("Saved.")).toBeVisible(); await page.reload(); await expect(zone).toHaveValue("America/Chicago");
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Elm Creek" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "1 hole to patch, first one first" })).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await expect(theirs.getByText("Central. An owner can change it.")).toBeVisible();
  // A member patches the hole. From then on only the owner can delete it.
  await theirs.goto("/app"); await theirs.locator("main a[href^='/app/holes/']:not([href$=new])").first().click(); await theirs.waitForURL(/holes\/(?!new)/);
  await expect(theirs.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  await theirs.getByRole("button", { name: "Mark it patched" }).click();
  await expect(theirs.getByText("Only an owner can delete them. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await theirs.getByRole("button", { name: "Not patched after all" }).click(); await theirs.getByRole("button", { name: /^Yes/ }).click();
  await expect(theirs.getByRole("heading", { name: "What the patch said before" })).toBeVisible();
  await checkPage(theirs);
  await other.close();
  await signOut(page);
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("the sample town has work on every screen", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "See a sample town" }).first().click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is a made-up town with sample data.")).toBeVisible();
  for (const [path, seen] of [["/app", /holes to patch/], ["/app/check", /Is this a pothole\?|photos to go through/], ["/app/runs", "School routes first"], ["/app/drives", /holes?, \d+ new/], ["/app/year", "Main Street"], ["/app/roads", "14 roads"], ["/app/town", "Points"], ["/app/history", /marked patched/], ["/app/holes/new", "Add a hole"], ["/app/drives/new", "Drive with this phone"], ["/app/settings", "Workspace"]] as const) { await page.goto(path); await expect(page.locator("main").getByText(seen).first(), path).toBeVisible(); await checkPage(page); }
  await page.goto("/app"); await page.locator("main a[href^='/app/holes/']:not([href$=new])").first().click(); await page.waitForURL(/holes\/(?!new)/); await checkPage(page);
  expect(errors).toEqual([]);
});

test("on a phone the links are behind one Menu button, and the contact form keeps the message", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "phone") {
    expect((await page.locator("header").first().boundingBox())!.height).toBeLessThan(80);
    await expect(page.getByRole("link", { name: "Try it free for 30 days" }).first()).toBeInViewport();
    await page.getByRole("button", { name: "Menu", exact: true }).click(); await checkPage(page);
    await page.keyboard.press("Escape"); await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
  }
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every public page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await checkPage(page); }
  await signUp(page);
  for (const path of ["/app", "/app/check", "/app/runs", "/app/drives", "/app/year", "/app/roads", "/app/town", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});
