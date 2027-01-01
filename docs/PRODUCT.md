# Patchturn

**Drive with a phone on the dashboard. Get a list that says which pothole to patch first.**

## Who it is for
The road superintendent of a small town or township: one to six people on the crew, 10 to 80 miles of road, no engineer and no road software. They know the roads by heart, get calls about holes, and decide each morning where the truck goes. At budget time they have little on paper.

## Their job today
Drive the roads, remember the holes, write some on a pad, answer calls, patch what is closest or loudest. In spring they ask the board for money and are asked for numbers.

## The promise
Drive your normal route with a phone on the dashboard. That evening you have one list of holes, in the order to patch them, with a photo, a place and a reason for each. Print the day's run for the crew. At the end of the year, hand the board one page.

## Who we serve better than the rivals
Towns too small for a sales call. Vialytics does this job well and sells three-year contracts with a setup fee. Patchturn has a public price, no setup fee and no contract, and works with the phone already in the truck.

We also keep less. Photos with no hole in them are deleted, at the latest when a person has gone through the drive. In the ones we keep, people and vehicles are blurred before the photo is saved. How often that works is measured and published. A town can delete any photo, or all of a drive. After the hole was patched, only an owner can.

## The journey
1. Sign up. Name the town and set the crew's hourly rate and the cost of a patch.
2. Add the roads from a map file, or skip it. Mark which roads matter most: main road, school bus route, dead end.
3. Mount the phone, press Start, drive. No signal is needed. Photos wait on the phone and go up later. A dash camera video with a GPS track, or photos that carry a location, work too.
4. Go through the photos and tap the holes. A program could have done part of this, but ours found too few in a country it had never seen, so it is switched off (`docs/METHOD.md`). A passenger can also tap the phone at each hole during the drive, so only those photos are kept.
5. The holes go on the map, and sightings of the same hole are joined. Throw one out, join two or fix a size. Nothing goes on a work order that a person has not marked or kept.
6. See the list in patch order, with the reason for each place. Move anything by hand.
7. Make a run: the holes for one day, in driving order, as a PDF or on the crew's phone. The crew measures the depth, marks it patched and notes the material.
8. A year summary: found, patched, days open, cost by road, and roads where holes keep coming back.

## Acceptance criteria
1. From sign-up to a printed run with the user's own photos on a phone, with no help.
2. On recordings and on a whole country it never saw, hole finding is measured, compared with a simple way, and published.
3. Two passes over the same hole give one entry. Two holes side by side stay two. Measured on real video frames with the labels people drew.
4. The patch order is compared with simple orders (largest box first, oldest first). The result is published, whichever wins.
5. No depth is ever stated from a photo. Depth is only what a person measured, shown with the federal severity classes.
6. No signal: a drive is recorded, waits on the phone, and goes up once.
7. Video with a GPS track, photos with a location, and the live drive all lead to the same list.
8. Photos without a hole are not kept after the drive was gone through. People and vehicles in stored photos are blurred, with a measured hit rate. Any photo, drive or town can be deleted.
9. Only what a person kept can go on a run. The history shows who kept, moved or patched it.
10. The PDF, the spreadsheet and the screen show the same numbers.
11. One town can never see another's data.
12. The sample town needs no account and is marked as made up. Every page works at 360 pixels, by keyboard and with a screen reader.

## Not in version one
- Depth or volume from photos.
- A pavement condition index. That needs a trained surveyor's method.
- Gravel road grading, signs and road markings.
- A public page for residents. Staff can type in a call.
- Legal notice deadlines for holes. They differ by state.
