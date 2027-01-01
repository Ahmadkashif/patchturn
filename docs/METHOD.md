# How Patchturn works, how we tested its pothole finder, and why the finder is off

## The photos
| Set | Photos used | Potholes | Used for |
|---|---|---|---|
| Brazil, highways and some city streets, action camera (ANTT and UFMT) | 7,998 | 495 | Training |
| Iraq, city streets, phones (IRDD) | 6,199 | 1,203 | Training |
| Brazil, other recordings | 881 | 64 | Tuning: every setting was chosen here |
| Iraq, other recordings | 600 | 307 | Tuning |
| **Italy, a country kept out of everything else** | **2,009** | **1,261** | **Test** |
| Brazil, the authors' test recordings, less nine | 1,849 | 182 | Test |
| Iraq, other recordings | 1,200 | 450 | Test |

Links and licences are in `DATA_LICENSES.md`. None of these photos are from the United States.

**How the test was set apart.** The list of Italian photos was written to `docs/held-out.json` from the file names in the zip, before any of the pictures was opened. After that a program computed a picture code for each, to look for the same road in two sets (see below). Nobody looked at them, and no setting came from them. Rules for stopping the training, for scoring and for what counts as found were written in the same file before the first pass ended.

**How we split.** Neighboring photos in a recording are nearly the same picture, so a random split puts the same hole in training and in the test. The published Iraqi split does this. We split by recording and left a gap of 60 photos around each part.

**The same road twice.** We gave every photo a 256-bit picture code and looked for near-equal codes in different parts and different sets. Two Brazilian tuning recordings and nine test recordings show the same road at the same moment as a training or tuning recording. They are left out. That took 5,058 of the 6,907 published test photos away.

**Were the sets copied from elsewhere?** We looked for Street View marks, other sets' file names and equal pictures between sets, and found none. That is not proof. We left RDD2022 out: part of it comes from Google Street View, which does not allow this use.

## The steps
1. **Take the road part.** The lower two thirds of a wide photo, the lower 60% of an upright one. The rest is never stored.
2. **Find potholes.** A small network (YOLOX-tiny, about 5 million weights) looks at the road part at about 832 by 320 pixels and gives boxes with a score.
3. **Put each on the road.** From the box, the phone's height, the horizon line and the angle of view, assuming a flat road. This gives a place and a rough width. It never gives a depth.
4. **What it may do by itself** depends on the test, see below. After this test it is switched off: step 2 is skipped, and a person goes through the photos and marks the holes. A photo closer than 14 m to the one before is left out. Steps 3 and 5 to 8 work the same on holes a person marked.
5. **Join sightings.** The same hole in several photos becomes one entry. A hole seen in one photo only needs a higher score than one seen in two.
6. **Match with last week.** A find near a known hole is matched when nothing else is close. Otherwise the app asks.
7. **A person decides.** Nothing goes on a run that a person has not marked or kept.
8. **Put in order.** Points for the kind of road, width, measured depth, calls and weeks open.

## The rules we set before the test
`docs/rules.json` was written when the first of up to twelve passes of the training had ended, and before any test photo was scored.

- **Which pass.** The weights of every pass are kept. Each is run through the product's own code on all 1,481 tuning photos, and the highest mean of the two countries wins. `docs/passes.json` has them all. The training script's own shorter score leaves out most empty Brazilian photos, which hides false alarms, so it only decides when to stop.
- **Which least score.** The lowest with at most 10 false alarms in 100 photos, in Brazil and in Iraq.
- **What the finder may do.**

| | Must find at least | False alarms in 100 photos, at most | In |
|---|---|---|---|
| Mark holes by itself, for a person to check | 50 of 100 | 10 | Italy, Brazil and Iraq, each |
| Draw hints, while a person looks at every photo | 25 of 100 | 25 | Italy |
| Nothing. It is switched off | anything less | | |

The app reads the published scores and follows this table by itself (`src/product/finder.ts`). A server can ask for less, never for more.

## How it was trained
One run on a processor, 492 minutes. It started from YOLOX-tiny trained on everyday pictures (COCO) and saw the 14,197 training photos from Brazil and Iraq. It could go on for twelve passes and was to stop after three with no better tuning score. It stopped after seven.

Each pass, through the product's own code on all the tuning photos, average precision at half overlap:

| Pass | Brazil, 881 photos | Iraq, 600 photos | Mean |
|---|---|---|---|
| 1 | 0.280 | 0.036 | 0.158 |
| 2 | 0.303 | 0.109 | 0.206 |
| 3 | 0.375 | 0.199 | 0.287 |
| 4 | 0.367 | 0.202 | 0.284 |
| **5** | **0.377** | **0.230** | **0.303** |
| 6 | 0.352 | 0.200 | 0.276 |
| 7 | 0.348 | 0.202 | 0.275 |

The fifth is used. In `docs/passes.json` the count starts at 0, so there it is "4". The rule gave a least score of 0.31: 10.0 false alarms in 100 Brazilian tuning photos and 7.2 in Iraq. A hole seen in one photo only would need 0.47. All of this was written to `docs/frozen.json`. Then Italy was scored, once and alone, and after it Iraq and Brazil.

## The results, the country it had never seen first
| | Photos | Potholes | Found | False alarms in 100 photos | Average precision | Simple way: found | False alarms in 100 | Average precision |
|---|---|---|---|---|---|---|---|---|
| **Italy, never seen before** | 2,009 | 1,261 | **247 (20 of 100)** | **12.8** | 0.121 | 7 (1 of 100) | 1.9 | 0.002 |
| Iraq, other recordings | 1,200 | 450 | 129 (29 of 100) | 17.7 | 0.188 | 26 (6 of 100) | 8.0 | 0.025 |
| Brazil, other recordings | 1,849 | 182 | 155 (85 of 100) | 15.0 | 0.603 | 19 (10 of 100) | 4.6 | 0.045 |

Found means that a box shares a tenth of the joint area with the marked hole. Average precision is at half overlap. Every number is in `docs/scores.json`.

**So the finder is switched off.** In Italy it found 20 of 100 potholes, and hints needed 25. In the product a person looks at the photos and marks the holes, or a passenger taps the phone at each hole.

- It gave more false alarms in every country than the 10 in 100 we had set it for. The tuning photos were too kind a guide.
- It did well only on Brazilian highways, filmed with the same kind of camera as most of its training.
- The simple way looks for dark, rough spots and was trained on the same photos. Its least score was set to give as many false alarms on the tuning photos as ours. On the test photos it gave fewer, which flatters ours. So after scoring we also compared them at an equal number of false alarms: then the simple way finds 3 of 100 in Italy, 9 in Iraq and 18 in Brazil. Ours is still better in all three.
- We also saw after scoring that a least score of 0.2 would have found 27 of 100 in Italy with 21.6 false alarms in 100 photos, enough for hints. We did not change it. Picking a setting because it does well on the test photos would spoil the test. It needs a new test on roads nobody has used yet, best of all American ones.

## The patch order
There is no open record of which open hole hurt whom. So `training/order.ts` makes 200 towns up, patches 10 holes a week for 26 weeks and adds up the harm: each day, vehicles on that road times width times depth over an inch. The assumptions were written down before the first run. No order is told the true depth, width or traffic.

Harm with our order, as a share of the harm with the other. Under 100 means ours is better. In brackets: in how many of 200 towns ours was better.

| Compared with | Main roads carry ten times a side street | Traffic differs less | The kind of road says nothing |
|---|---|---|---|
| Largest box in the photo first | 78 (200) | 96 (161) | **107 (20)** |
| Widest hole first | 81 (200) | 98 (123) | **110 (10)** |
| Oldest report first | 46 (200) | 62 (200) | 68 (200) |
| Most calls first | 77 (200) | 80 (200) | 91 (187) |
| Main roads first, then oldest | 89 (199) | 82 (200) | 70 (200) |
| All-knowing, the best possible | 115 (0) | 121 (0) | 138 (0) |

So where the kind of road tells you nothing about its traffic, taking the widest hole first beats our order. The points can be changed in Town settings, and a town like that should give every kind of road the same points.

## One hole, one entry
No open set has both marked holes and positions, so `training/joining.ts` uses made-up drives: 3 km, 60 holes, a third of them 1.2 to 4 m from another, a photo every 7.6 m, GPS that wanders, a camera that nods and finds that go missing. Per 100 holes, over 200 drives:

| | GPS off by 2 m: listed twice | swallowed by a neighbor | GPS off by 5 m: listed twice | swallowed |
|---|---|---|---|---|
| Patchturn | 4.0 | 9.1 | 12.3 | 8.5 |
| Join all within 1 m | 43.9 | 2.8 | 54.2 | 2.1 |
| Join all within 2 m | 17.3 | 10.9 | 28.5 | 9.4 |
| Join all within 3 m | 6.0 | 20.3 | 13.1 | 17.3 |

On a second drive:

| | Matched by itself | Asks a person | Wrong hole | Listed again |
|---|---|---|---|---|
| GPS off by 2 m | 34.6 | 58.3 | 2.1 | 5.0 |
| GPS off by 5 m | 19.7 | 65.2 | 1.1 | 14.1 |

This test ran twice. The first time, 42 of 100 holes were listed again with poor GPS, so we made the app ask out to 16 m instead of 8.

## The blur
People, bicycles, cars, motorcycles, buses and trucks are found with a general network we did not train (YOLOX-tiny on COCO), at a low score, and the whole box is blurred. `training/blur-sheets.ts` drew its boxes on 60 photos spread over the Iraqi training recordings, and one person counted by eye: about 70 people, 1 missed, and about 240 vehicles, 9 missed. The missed ones were behind trees, bins or a stall, or in strong glare, and no face or plate could be read in them. In 6 photos it had taken a kerb for a train and blurred bare road, so trains came off the list. Posters are not blurred.

Sixty photos looked at by one person is a small test. The app tells people to look at a photo before they share it.

## Limits
- No photos from the United States, and no drive on a real road with this app yet.
- Widths are rough: they assume a flat road and a level phone. We had no photos with measured widths, so we can't say how rough.
- Labels were made by people, and people disagree about what a pothole is.
- Daylight and dry roads. Wet holes, deep shade and night were not tested apart.

## Do it again
Save these as they are named, in `data/dl/`. Downloaded 2026-12-31.

| Save as | From | Bytes | SHA-256 |
|---|---|---|---|
| `br-train.zip` | https://zenodo.org/records/24990106 | 4,799,590,588 | `1fb82d3b3dd88112ce6aac956d8b0504667eeeabbc8715eb3f4cf6ee6a4a440e` |
| `br-val.zip` | the same | 576,518,327 | `f8f4485ee46fa0d38a900773da180993969659525e548f16d75e6f51e72a7acd` |
| `br-test.zip` | the same | 4,297,378,781 | `34fdb731fe45c0805f455095990fd08867106cac1bfc3467c4b1f98b3e798964` |
| `br-labels.zip` | the same | 3,103,163 | `ba9cc60a1e46fa3e28d199e7e83581a0ca2fca75b9124d0887b60c75df6aa302` |
| `br-metadata.csv` | the same | | |
| `iq.zip` | https://zenodo.org/records/21167531 | 1,129,719,341 | `990c266d9cf9a80ededc25ad7ab581d38995352fc257d820d7252518e287acdb` |
| `it.zip` | https://zenodo.org/records/18528034 | 194,163,315 | `c7b7247c611efa0a12eb8b998583da496f90c9b4859e9e1de2c1b06adbb80cef` |

Each script in `training/` says at its top how to call it. The order: `hashes.py`, `twins.py`, `split.py`, `prepare.py`, `labels.py`, `train.py`, `unpack.py`, `passes.py`, `export.py`, `find.ts`, `dark.py`, `final.py`. In our run the weights of each pass were copied by hand. `train.py` now saves them itself. Python needs torch, torchvision, onnx, onnxruntime, opencv-python-headless, numpy and pillow.
