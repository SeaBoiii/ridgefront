# Ridgefront | Claude's improvement plan

**13 December 2026 · main at `e523bad`**

Written after building the last three pull requests (#7–#9) and after checking, line by line, the defects the other two reviews report. Their claims and what the checks found are in [improvement-plans-compared.md](improvement-plans-compared.md).

## The verdict

Ridgefront's shape is right now: one lane, a small army, painted places, and the choice to lead one soldier yourself. What holds it back is **trust**. A player can't yet rely on the game to:
- keep its promises (an offline install that never opens, a pause that still spends gold, a replay that doesn't match its battle);
- or to tell the truth about itself (a Forge upgrade shown as "After Bodkin Arrows" in a battle with no archers, a first battle that sends raiders before you can shelter your miners).

The game has grown faster than its checks. Most of the defects found this week are **content and state errors**, not design mistakes. Data that names a technology that doesn't exist, a phase key nobody reads, a speech for a commander who never arrives, a migration that runs on the wrong saves. A human can't hold forty battles of data in their head. The game needs to check its own content.

So my plan is in three parts, in this order:
1. **Make the game trustworthy:** fix the defects, and add checks that make whole classes of them impossible.
2. **Make the first hour and the busy battle legible:** one message at a time by priority, unit cards you can read, a camera that finds the fight, results that say why.
3. **Make choices matter:** only where the evidence is clear, rebalance the snowballs and the battles that win themselves. Leave broad unit retuning to human playtests.

Art, music and multiplayer come after, in bounded pieces.

## What I would keep, and what I would not do

**Keep:**
- the faceless ink figures and the painted horizons;
- the Field School;
- the War Council as New Game+. The owner chose this, and it keeps a first playthrough calm;
- speeches in the speakers' own languages;
- deterministic simulation.

**Not now:**
- a ninth act or new factions;
- repainting the whole portrait set;
- widening the lane, which changes the simulation, the replays and the balance all at once;
- broad unit retuning from autoplayer numbers alone;
- small type to fit more on screen. The 12 px floor stays, and long names get short forms instead.

## Priorities

### 1. Trust (P0)

| Item | Why it matters | What done looks like |
|---|---|---|
| **A content check** in `npm test` that validates the data against the code | Most defects this week were data no code reads, or code waiting on data that never comes. | Every Forge upgrade a battle offers can actually be bought there. Every phase key, spawn type, trial rule, Last Stand technology and speech trigger names something real. A deliberate typo fails the test. |
| **Offline start** | An installed game that hangs on its loading screen is the worst first impression there is. | The offline shell is built from the real module graph; art changes bust the cache; a load that never finishes says so and offers Retry. |
| **Input that respects what's on screen** | A pause that spends gold, or Enter on "Read more" that starts the battle, makes every key feel unsafe. | While the pause menu, a relic choice, a guide or the briefing is open, battle keys do nothing; Enter acts on the focused button; Escape closes the top layer. |
| **The speech clock** | Pausing during a subtitle's tail leaves the speech, and the dimmed mix, on screen forever. | Pausing at any point of a speech and resuming ends it normally. |
| **State that leaks between battles and saves** | A deferred announcement plays in the next battle; "Show every control" switches itself on for saves that never chose it; the Chronicle's Back skips its list on phones. | Each has a check. |
| **Replays** | A replay that doesn't match its battle undermines sharing and the battle report. | The recording ends on the deciding step; cancelling from the training tray is recorded; Retry after a replay plays a fresh battle; playback never grants rewards. |
| **Restore and reset** | A failed restore must never lose a save; a reset must do what it says. | A restore checks its writes and keeps the old save if anything fails; the reset buttons say exactly what they clear. |

### 2. The first hour (P1)

- **One message at a time, by priority.** Speech, guides, tips, announcements and warnings all pass through one small scheduler:
  - the objective strip is never covered;
  - danger beats story, and story beats tips;
  - a title waits for a speech;
  - nothing carries over into the next battle.

  The fixes in PR #9 were separate conditions in five places. A scheduler makes the rule one place.
- **The tutorial answers what you did.** A tip whose lesson is already done is skipped. Buying a Miner during the opening speech moves the lesson on.
- **A camera that finds the fight.** The first time fighting starts off screen, a small flag at the edge says "See the front"; one tap (or Space) frames it. Never move the camera without asking.
- **The Field School follows what you've learned, not the furthest battle number.** After Act I you may choose either front; controls you skipped join one per battle, with their guide.
- **A fresh Start goes straight to battle 1's briefing.** The campaign screen is for choosing; the first battle needs no choosing.
- **Results that say why.** The verdict, stars and one primary action are always on screen. The honours read as sentences, and the losing tip fits the battle.

### 3. Reading a busy battle (P1)

- **Unit cards:**
  - every card always shows a short name ("Sword", "Spear", "Ballista") and its price;
  - the wait for gold never sits on top of the price;
  - each card's accessible name is the full sentence ("Train Heavy Ballista, 460 gold").
- **Key badges** on desktop buttons sit in their own corner, clear of the icon and label.
- **Commanding on a phone** shows the soldier's name and ability with a cooldown ring, and holding the strike button charges, as it does with a mouse.
- **The Forge** shows the full price at all times, with the shortfall beside it. It closes when you tap the field, and its Mastery guide waits until you open it.

### 4. Choices that matter (P1, evidence first)

- **Battles that win themselves:** measure which campaign battles end in victory with no input. Where relief arrives and wins without the player, give the player the finishing role.
- **The skirmish Waystation:** a held centre vein pays a miner about 7.6 gold a second, against 3.1 at home, plus a 2.5 gold-per-second trickle. Its own comment intends about 3. Bring it toward that.
- **Clear exploits only:** Vanguard troops ignore the army limit; the Last Stand's escalation names technologies that don't exist; two capstone pairs can't be reached at Sufetula and Balkh; Byzantine Rome's riders can't use Camel Barding.
- Leave Mubariz, Standard-Bearer and Ballista tuning to playtests. The autoplayer is not a human.

### 5. Craft, bounded (P2)

- Ambience that matches the place: no garden bees over Jerusalem or Carthage.
- Khorasan's music must not be Nubia's.
- Horses that neigh rather than grunt like camels.
- No firelight from wooden stakes.
- Lightning that lights the ground.
- A ballista that breaks like a ballista.
- A foreign citadel that faces the field when you play as that side.
- The Caravan Captain, who speaks a quarter of the campaign's lines, gets a painted portrait in the house style.

Repainting the expansion portraits and backdrops for consistency is worth doing, but needs the owner's eye on each one. That is a separate pass.

### 6. Modes (P2)

- **Daily:** every entrant gets the same controls, so a Daily is a fair comparison.
- **Last Stand:** the wave meter says "Wave 6 · 4 left · next in 18 s".
- **Multiplayer:** the copy should be honest about invite codes, and the guest's screen should read from the guest's side. Two-browser testing comes before any promotion.
- **Achievements:** cover the expansion acts.

## How I would know it worked

- The content check fails on each of this week's data defects when they are reintroduced.
- The browser checks gain:
  - a pause-key test;
  - a briefing-focus test;
  - a speech-pause test;
  - an offline-start test;
  - a replay-match test;
  - a battle-change test for messages;
  - a phone Chronicle back test.
- The first battle, played with speeches and tips on, never covers the objective, never repeats a lesson already done, and shows the front within one tap.
- At 1280×720 and 844×390, every unit card shows a name and a price with nothing overlapping.
