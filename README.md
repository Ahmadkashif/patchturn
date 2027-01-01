# Patchturn

Drive with a phone on the dashboard. Get a list that says which pothole to patch first.

![The patch list, first one first](docs/screenshots/main.png)

For the road superintendent of a small town or township. Drive your normal route with a phone in a dash mount. It takes a photo about every 25 feet, with or without a signal. Then go through the photos at your desk and tap each pothole. Or let a passenger tap the phone at every hole, so only those photos are kept. Each hole becomes an entry on a map and a list, in the order to patch them, with a photo, a place, a rough width and a reason. A person decides on every hole. Then make a run for the crew, as a PDF or a link for their phone. At the end of the year there is one page for the board.

It never states a depth from a photo, because a photo can't show it. The crew measures that.

## Run it
```sh
docker compose up --build     # then open http://127.0.0.1:5226
```
or, with Node 24:
```sh
npm ci
npm run build && npm start
```
Nothing needs setting up on your own computer. "See a sample town" on the home page opens a made-up town without an account. `npm run seed` makes an account that already holds it. `.env.example` lists the settings for a real server. Emails wait in `npm run outbox` until you add SMTP. A phone's camera and GPS only work on a page with https or on the same computer.

## Why it doesn't find the potholes by itself
We trained a finder and tested it once, with every setting fixed beforehand. On photos from Italy, a country it had never seen, it found 20 of 100 potholes. We had written down before that it must find 25 to give hints and 50 to work alone. So it is switched off, and a person marks the holes.

| | Photos | Potholes | Found | False alarms in 100 photos | Average precision | Simple way: found | False alarms in 100 | Average precision |
|---|---|---|---|---|---|---|---|---|
| **Italy, never seen before** | 2,009 | 1,261 | **247 (20 of 100)** | **12.8** | 0.121 | 7 (1 of 100) | 1.9 | 0.002 |
| Iraq, other recordings | 1,200 | 450 | 129 (29 of 100) | 17.7 | 0.188 | 26 (6 of 100) | 8.0 | 0.025 |
| Brazil, other recordings | 1,849 | 182 | 155 (85 of 100) | 15.0 | 0.603 | 19 (10 of 100) | 4.6 | 0.045 |

The simple way looks for dark, rough spots. None of the photos are from the United States. How it was done: `docs/METHOD.md`.

The patch order was compared with simple orders in made-up towns. It does less harm than patching the largest, the oldest or the most reported hole first, where main roads carry more traffic. Where the kind of road says nothing about traffic, **taking the widest hole first is better**.

## Photos of streets show people
Only the road part of a photo is kept. Once someone has gone through a drive, every photo without a hole is deleted. People and vehicles in it are blurred before it is saved. In 60 street photos from Iraq, with about 70 people and 240 vehicles, the blur missed 1 person and 9 vehicles. So it can miss some. Any photo, drive or whole town can be deleted. Once a hole was marked patched, or a run was closed or given to the crew, only an owner can delete it, and earlier versions stay on its page.

## Tests
```sh
npm test                                   # engine, addresses, isolation between towns
PW_CHANNEL=chrome npm run test:e2e         # the whole journey in a browser, phone and laptop, with accessibility checks
npm run typecheck
```

## Where things are
| Folder | What |
|---|---|
| `src/engine/` | From a box in a photo to a hole on the road, joining sightings, the patch order, roads, runs, the year. Plain library, no web code |
| `src/product/` | Drives, holes, runs, papers, sample town |
| `src/client/`, `src/app/` | Screens, website, addresses |
| `src/server/`, `scripts/` | Accounts, files, plans, email, backup |
| `training/` | How the finder was trained and everything was measured |
| `models/` | Our pothole finder, which is switched off, and a general one for the blur |

## Look after it
`/api/health` answers 200 when the database works. All data is in `DATA_DIR`: one database file and the photos. `npm run backup` makes a copy that is safe while the app runs. To restore, stop the app and put the copy in place of `DATA_DIR`. Database changes run by themselves at start.

## Licence

Copyright (c) 2027 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
