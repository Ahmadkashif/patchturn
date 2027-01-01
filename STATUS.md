# Status

Version 0.1.0, 2027-01-01. It runs on your own computer or server. It is not deployed anywhere.

**The pothole finder is switched off.** In Italy, a country it had never seen, it found 20 of 100 potholes. Our rule, written before the test, asked for 25 to give hints. A person marks the holes.

## Checks
| Check | Result |
|---|---|
| `npm test` (engine, addresses, isolation between towns) | 128 of 128 pass |
| `npm run test:e2e` (the whole journey in Chrome at laptop and phone size, with automated accessibility checks) | 22 of 22 pass, from a clean copy. Run before that with the computer on New York time, when there were 20: all passed |
| `npm run typecheck` | clean |
| `npm audit --omit=dev` | 0 known problems |
| A database from before the last changes opens with the new code | yes, every row kept |
| Docker image | builds (1.24 GB), starts and answers its health check. Three browser tests ran against it at both sizes: the first day, a dash camera video and the sample town. All pass |
| Lighthouse on the home page, phone settings | 99, 100 and 100 for performance in three runs, accessibility 100 |
| Home page weight | 329 KB at first load, 72 KB of it a picture |

## Acceptance criteria
| # | Criterion | Proof |
|---|---|---|
| 1 | From sign-up to a printed run with your own photos, on a phone, with no help | Browser test "a town's first day", at phone and laptop size. No superintendent has tried it yet |
| 2 | Hole finding is measured on recordings and a country it never saw, compared with a simple way, and published | `docs/METHOD.md`, `docs/scores.json` and the page "How well it works". It beats the simple way in all three countries and is still too weak to use, so it is off |
| 3 | Two passes over one hole give one entry, and two holes side by side stay two | **Partly.** Engine tests, and made-up drives: 4 of 100 holes were listed twice and 9 were lost in a neighbor's entry. No open set has both marked holes and positions, so this was not measured on real footage |
| 4 | The patch order is compared with simple orders, and published whichever wins | `docs/order-result.json`, in made-up towns. Ours does less harm when main roads carry more traffic. When the kind of road says nothing about traffic, widest first wins, and the page says so |
| 5 | No depth is ever stated from a photo | Depth has one source, a number a person typed. "severity follows the federal depths" in `tests/unit/engine.test.ts` |
| 6 | No signal: a drive waits on the phone and goes up once | Browser test "a drive with the phone on the dash", and "the same drive and photo sent twice are stored once" |
| 7 | Video with a GPS track, photos with a location and the live drive lead to the same list | Browser tests "a town's first day", "a dash camera video with its GPS track" and "a drive with the phone on the dash" |
| 8 | Photos without a hole are not kept, people and vehicles are blurred with a measured rate, and photos can be deleted | "a drive nobody marked anything on leaves no photo", "a deleted photo is gone, and the hole stays". The blur missed 1 of about 70 people and 9 of about 240 vehicles in 60 photos |
| 9 | Only what a person kept can go on a run, and the history shows who | "a hole is on the list only after a person kept it, and only then can it go on a run" |
| 10 | The PDF, the spreadsheet and the screen agree | "the screen, the PDF and the spreadsheet of a year agree" |
| 11 | One town can't see another's data | `tests/api/isolation.test.ts` tries every address with an id |
| 12 | A sample town without an account, 360 pixels, keyboard, screen reader | Browser test "the sample town has work on every screen", with accessibility and width checks. Not tried with a screen reader by a person |
| | Once a hole was patched, or a run closed or given to the crew, only an owner can delete it | `tests/api/finished.test.ts` |
| | Every day is the town's own day | `tests/api/today.test.ts`, with the clock at 01:00 UTC |

## What is not proven yet
- Nobody has driven a real road with it. We have not timed the work at the desk, so we claim no hours saved.
- None of the test photos are from the United States.
- Widths from a photo assume a flat road and a level phone. We had no photos with measured widths.
- The patch order was tested in made-up towns only.
- The blur was checked by one person on 60 photos.

## What does not work yet
- It does not find potholes by itself.
- It can't take money until you add your own Stripe keys. That path is tested against a stand-in, not with Stripe itself.
- A crew link takes 30 entries an hour. A crew that types in a longer run at the end of the day has to wait.

## What the owner must supply
- A server and a web address with https (`APP_URL`), because a phone's camera and GPS need it, and a mail account (`SMTP_URL`, `MAIL_FROM`, `CONTACT_EMAIL`).
- Stripe keys and prices, if you want to charge.
- A lawyer's check of the privacy page and the terms. They are drafts: see `docs/LEGAL.md`.
- A trademark check of the name Patchturn.
- A few towns to drive with it, best of all with photos they allow us to test on.
