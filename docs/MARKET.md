# Patchturn: market

All pages seen 2026-12-31. "Search summary" means we read what the search engine showed, not the page. Check those before you quote them.

## Who buys
The road superintendent or public works director of a small town or township with 20 to 250 miles of road, a crew of two to ten, and a phone that rings in March. The board or council approves the money. The user is whoever drives the truck.

| Group | How many | Source |
|---|---|---|
| US township and municipal governments, 2022 | 35,705 | [Federal Reserve Bank of St. Louis](https://www.stlouisfed.org/publications/regional-economist/2024/march/local-governments-us-number-type), search summary |

Many of them have no roads of their own, and large cities buy other systems, so this is a ceiling. We found no count of towns with 20 to 250 miles.

## What they use now
Calls, memory, a whiteboard or a spreadsheet. Some have a ticket system for residents' calls. Few have a list in patch order with a reason beside each hole.

| Rival | What it does | Public price |
|---|---|---|
| **Vialytics** | **Closest, and it does the whole job.** A phone in a town vehicle, a rating of all pavement and signs, and a repair list | None on its site. Towns' own records: [$10,961.92 a year plus $950 setup in East Bradford, PA](https://citizenportal.ai/articles/10037364/), [$4,320 a year plus setup near Jim Thorpe, PA](https://www.tnonline.com/20260407/jt-resident-questions-ai-road-tool/), $7,250 a year in Metuchen, NJ, $41,182.80 a year in Jackson County, IN (all search summaries) |
| RoadBotics | Phone video and a rating map | About $100 a mile of road (search summary) |
| [ROAD SYSTEM](https://roadsystem.io) | Phone or dash camera, European | From €6,900 a year up to 250 km (search summary) |
| RoadScout | Priced by distance and year | None |
| RoadBounce | A free phone app that feels bumps | Free (search summary) |

## Where we aim to be better
For towns that can't get $5,000 to $20,000 a year past the board:
1. **A public price, no setup fee, no contract.** $1,548 a year for up to 250 miles.
2. **An order you can argue with.** Every hole shows its points and why. Move the points and the list changes.
3. **The crew needs no account.** A link or a sheet of paper.
4. **Published error rates**, with the misses. We found no rival that says how it did on roads it never saw.
5. **It keeps as few photos as it can.**

**Where they are better:** Vialytics rates the whole pavement, cracks and signs too. We only do potholes, and a person in the town decides on each one. A town that must hand an engineer's rating to the state needs them, or an engineer.

## The finder is off
It found 20 of 100 potholes in Italy, a country it had never seen. Our rule asked for 25, so a person marks the holes. Vialytics and others do this step with their own software, and we say so. The product must be worth its price with no finder at all. What a town pays for is the list with reasons, the crew's sheet and link, the cost of each patch, the year page, and photos with a place on them that nobody had to write down. What it costs them is time at the desk: about 100 photos a mile when the phone takes photos all the way. For most towns the better way is a passenger who taps the phone at each hole. We have not timed either on a real road, so we make no claim about hours saved.

## Price
| Plan | A month | Miles | People |
|---|---|---|---|
| Town | $129 | 250 | 10 |
| Large town | $249 | 1,000 | 30 |

Free for 30 days with 100 miles.

![Demand at five prices, our estimate](demand.svg)

| Price | Buyers of 100 (our guess) | Income | Left after $6 each to serve |
|---|---|---|---|
| $49 | 26 | $1,274 | $1,118 |
| $79 | 22 | $1,738 | $1,606 |
| $129 | 17 | $2,193 | $2,091 |
| $199 | 9 | $1,791 | $1,737 |
| $299 | 4 | $1,196 | $1,172 |

$129 comes out best. It is also small enough that in many towns the superintendent can sign for it without a bid. Limits differ from state to state, so ask.

**These are guesses, not a survey.** Replace them after 30 trials end.

**The supply side:** the lowest price we saw a town pay for a full system is about $2,500 a year plus $1,900 for setup (Chesapeake Beach, MD, search summary). We think each sale there takes a demo, a setup and a council vote. We can go lower only if towns start by themselves, so the sample town and the first drive have to work without us.

## Cost to serve
| | A month for a town with 100 miles, driven twice |
|---|---|
| Reading photos | About 42,000 photos at one every 25 feet. See the seconds a photo in `METHOD.md`. On our own server, no fee per photo |
| Storage | After a drive was gone through, only photos with a hole. Before that, about 90 KB a photo and about 100 photos a mile, so 0.9 GB for a drive of 100 miles |
| Server and backup | $3 to $5 each when 10 or more towns share one server (our assumption) |
| Card fees | About 3% plus a fixed fee. Check the payment company's price |

The real cost is help by email and phone.

## The first 100 customers
1. **Townships in Pennsylvania, New York, Michigan and New Jersey**: many small towns with their own roads, hard winters, and boards that already talk about these tools and their price.
2. **State township associations and their road schools.** One talk with a real phone in a real truck reaches fifty superintendents.
3. **The state's Local Technical Assistance Program**, which trains road crews. Offer free use in class.
4. **Small paving contractors** who patch for several towns. The run sheet carries our name to each of them.

First message, to a road superintendent. Nobody has been contacted.

> Subject: which pothole do you patch first?
>
> Hi [name], when the calls start in March, how do you decide which hole goes first?
>
> I made a tool for that. You put a phone on the dash and drive your normal route. You tap the holes in the photos, or have a passenger tap the phone at each one. You get a map and a list in patch order, with the reason beside each hole. Your crew gets a sheet or a link.
>
> It does not replace an engineer's rating. It is $129 a month for a town your size, with no setup fee.
>
> Could I ride along for an hour on [day] and see what it is like on your roads? Whatever gets in your way, I'd like to know.
>
> [your name]

## What the owner must supply
- A web address, and a trademark search for the name.
- A server, an email account for sending (SMTP), and Stripe keys to take money.
- An address for the contact form (`CONTACT_EMAIL`) and a legal name for the terms.
- A lawyer to read the privacy page and the terms. State rules on public records and on street photos differ.
- One hour of driving on US roads with holes counted by a person. No part of our test photos is from the US.
