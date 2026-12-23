# How the battles play

December 2026. The battles were measured before anything was changed: the whole campaign, fought over and over by three imitation players who train a mixed army, attack with 8 soldiers (*casual*), 5 (*bold*) or 12 (*careful*), fall back when most are dead, and never open the Forge. `scripts/feel.mjs` is that measurement. This note is what it showed and what changed.

## What was weak

| # | What the numbers showed | What changed |
| --- | --- | --- |
| 1 | An attacking army spent about a sixth of its time under the enemy tower doing nothing. In battle 5 one attacked for fifteen minutes with twice the strength, lost 114 soldiers, and never touched the wall. The line halted whenever enough of it "had a target", and archers always do; it also waited for recruits half a map behind | Only hand-to-hand fighting halts the line. Recruits still on the road are not waited for |
| 2 | Up to one in five of the enemy's dead fell within twelve seconds of leaving his own gate, walking out one at a time into the besiegers | Under siege, recruits wait inside and go out together. The same for both sides. Attack or Hold sends yours out at once |
| 3 | Falling back gained nothing: a hurt soldier stayed hurt | Beside your own gate, with no enemy near, soldiers are bandaged |
| 4 | Winning meant building Mangonels and nothing else (71% of battles, against 70% for a mixed army). Nobody ever came for them | A garrison sallies out for engines left with too small an escort, three seconds after you are warned |
| 5 | Players always won battles 1 and 2, then won 4 and 5 once in nine tries | Battles 3, 4 and 5 are eased, and seven later ones that ordinary players seldom won |
| 6 | Press a card with too little gold and the answer was an error sound | The card is marked *Next*, and trains when the gold is there |
| 7 | The enemy's army set out and you found out when it arrived | War drums, and a marker that says how strong it is |

## Before and after

360 battles each, Normal, three seeds a battle, and a range where the three players differ:

| | Before | The new rules alone | With the numbers tuned |
| --- | --- | --- | --- |
| Battles won by ordinary players | 75% | 64% | 81% |
| Battles won twice or less in nine tries | 5 of 40 | 11 of 40 | none |
| Battles 3, 4 and 5 | 8 of 27 | 4 of 27 | 24 of 27 |
| Attacking army standing idle under the tower | 14–17% | 7–11% | 6–9% |
| Enemies killed on their own doorstep | 11–19% | 8–11% | 9–12% |
| Times the stronger side changed, a battle | 1.9–2.5 | 2.5–2.6 | 2.6–2.8 |
| From a hopeless lead to the victory | 19–21 s | 10–14 s | 9–13 s |

Story and Hard, one seed each and two players: Story 67 of 80 before and 70 after; Hard 51 of 80 before and 44 after. With so few battles the difference on Hard is close to chance, but if anything Hard is a little harder.

An army of one idea, over the campaign on Normal (two seeds, `scripts/strategies.mjs`):

| Trains | Before | After |
| --- | --- | --- |
| A bit of everything | 70% | 73% |
| Everything but engines | 49% | 53% |
| Engines only | 74% | 56% |
| Mangonels only | 71% | 43% |

In skirmishes against a Soldier and a Conqueror a mixed army wins as before (58%), and engines on their own fall from 58% to 21%.

The middle column is why the rules were then taken apart and measured one at a time. The first version of mending worked under siege as well, so defenders healed as they fought: on the battles whose outcome was open, players won 64% without it and 49% with it. It now needs a quiet gate. Waiting inside the gate cost nobody anything.

## What others have learnt

**A defender's advantage, that fades.** Callum McCole's essay on snowballing ([Wayward Strategy, 2020](https://waywardstrategy.com/2020/07/06/anti-snowball-design/)): "Mechanics creating a defender's advantage prevents tiny gains in the early game from suddenly being game ending." It must not last, or a clear winner cannot finish. So the gate gathers recruits only until they are nearly a match or there are eight of them, and nobody mends with the enemy at the door.

**A reason to retreat.** Blendo Games, on *Company of Heroes* ([2017](https://blendogames.com/news/post/2017-05-25-on-company-of-heroes)): "retreating is one of Company of Heroes' best design choices."

## Tried and dropped

- **Marching to the front in groups.** Recruits gathering part-way made no difference that could be measured.
- **A quicker march with no enemy near.** No gain, and ordinary players won fewer battles.
- **Archers choosing targets they hurt most.** No clear gain.

## Not measured

People. The three players are programs with simple habits; they say whether a battle can be won and where it drags, not whether it is fun.
