# A calmer, beginner-friendly Ridgefront: plan

Written and approved on 11 Dec 2026, with all five recommended decisions, and built on the `beginner-ui` branch.

**As built, where it differs from the plan:**
- On a sideways phone the Forge is a side panel over the right half of the field, not a bottom sheet: a phone held sideways has width to spare but not height.
- Skirmish's quick view shows three tiles (battlefield, enemy, enemy commander); each opens its page.
- The war horn's second order is called Barrage on its button, so the Field School uses that name.
- Tablets and windows narrower than 1100 px also get the one-band dock.

It's based on:
- a first-time playthrough of `main` (commit cdce1d4) with a fresh save, on a desktop (1440×900) and on a phone held sideways, both installed (844×390) and in the browser (844×340);
- a research report on how other games teach and lay out this kind of game, in [ux-research.md](ux-research.md). Codex compiled it with web search, and its sources are linked there.

## What a new player meets today

- **The title screen** offers about 14 choices at once: five modes, two collections and seven links, with Grand Muster locked. There's no plain "Start" or "Continue".
- **The campaign** opens with a War Council line ("Normal · Balanced Banner · No gambit · Each battle's own · 0 of 3") that means nothing yet. Seven of the eight acts show as locked tiles, and the battle detail is long.
- **Battle 1** has only Miners and Swordsmen, but 25 controls are on screen:
  - Defend, Hold and Attack;
  - Formation and Flank;
  - Mining, Forge and Command;
  - the war horn's gauge and three orders;
  - pause, slow motion and sound;
  - the minimap, the Orders button and the unit cards.
- **The first ten seconds on a phone** stack four overlays on the field:
  - the commander's speech card, with portrait, Arabic line and English line;
  - the "Field orders" tip card;
  - Skip;
  - Orders.

  They overlap each other, and the speech's black band covers the clock. The code confirms it: a tip waits for the previous tip, but never for a speech.
- **The Forge** in battle 1 lists seven projects plus the locked capstones. Each is a card with a name, a sentence, portraits, a cost and a forge time. On a sideways phone it covers most of the field, and its cards are too small to read.
- **The Hold banner:** you reported it can't be moved again on your phone. I couldn't reproduce this in emulation (re-planting works there, even with finger drift), but the code makes it fragile:
  - tapping a unit card between "Hold" and the field cancels the placement;
  - once planted, nothing shows that the banner can be moved, and tapping the banner itself does nothing.
- **Text:** on the sideways-phone battle screen, 13 of the 24 text labels are under 12 px, and 11 of those are 9–10 px.

## What other games do (summary of the research)

- **Teach through battles, one useful action at a time.**
  - Plants vs. Zombies hands over one new plant, then a level that needs it.
  - Stick War: Legacy grows the army as the campaign conquers.
  - Mindustry has the player perform the real action (mine, research, place) with guidance, rather than reading about it.
- **Keep the battle visible.**
  - Clash Royale shows a small hand of cards, not the collection.
  - Kingdom Rush shows upgrade actions only around the thing you selected.
  - Into the Breach, Northgard and Rome: Total War were reorganized for touch, not just shrunk: panels collapsed, and information was removed.
  - Bad North slows time while you choose.
- **Upgrades a beginner understands at a glance.**
  - Stick War and Kingdom Rush tie each upgrade to a familiar subject ("make my miners better").
  - Each upgrade shows one benefit and one price.
  - Bloons TD 6 gives upgrades a focused panel, and players complain when details are hard to find.
- **One obvious way forward.**
  - Plants vs. Zombies opens with Adventure and unlocks the other modes through progress.
  - Into the Breach lets players turn its advanced additions off.
  - Stick War: Saga groups its modes behind Play.
- **Touch and reading:**
  - Targets of 44 pt (Apple) or 48 dp (Google).
  - Body text no smaller than 12 sp, and comfortably 16–18 px for instructions.
  - 4.5:1 contrast for text.
  - Icons paired with short labels.
  - Briefings of about 25–40 words.
- **Layout budget for a sideways phone:** a status strip of about 28–36 px and an action band of 64–76 px. That leaves about 230–300 px of battlefield at 340–390 px tall.

## The plan

### 1. Fix what's broken on phones (first)

- **One thing on screen at a time.** Speeches, tips, announcements and the Forge share one queue: a tip waits until a speech ends, and announcements wait until neither is showing. Nothing ever covers the clock or the walls' health.
- **Phone speeches become a subtitle strip:** a small portrait, the name and the English line in one band at the top of the field.
  - The spoken-language line becomes a setting, on by default on desktop and off on phones.
  - The black letterbox band is dropped on phones.
- **The Hold banner lives on the field.** It stands at your army's line with a visible handle; drag it to move the line.
  - Tapping Hold also arms tap-to-place, and that survives training a unit in between.
  - The first time, the battle pauses and points at the banner: "Drag the banner to where your army should hold."
- **The Forge gets its own focused view** that leaves the battlefield readable (section 4).
- **The briefing always shows Begin**, at any height, without scrolling.

### 2. Field School: each control arrives when it's needed

Controls join the HUD as the campaign reaches them, the same way units already do.

**How a new control is taught:**
- After a victory, the next control is announced on the result screen: its icon, one sentence, and "You'll use it next battle."
- The first time it matters in battle, the game pauses, highlights the control, waits for you to use it, and shows the effect. This is guided use, not a tip to read.
- Only one control is introduced per battle.
- Tips become one-sentence reminders. How to play can replay any lesson.

| Campaign battle | What joins | Why there |
| --- | --- | --- |
| 1. The Caravan Road | Miners, Swordsmen, **Defend** and **Attack** | The whole game in its simplest form: earn, train, defend, attack, win |
| 2. The Ridge Road | **Hold** and the banner | The battle is about holding a spring |
| 3. The Oasis Raid | **Shelter miners** | Raiders go for your miners |
| 4. The Salt Flats | **The Forge**, with a guided first purchase | A calm battle to try it |
| 5. Among the Reeds | **Formation** | Spearmen arrive, and the shield wall matters |
| 6. The Sword Arrives | **Command a soldier**, then **Flank** in battle 7 | Camel Riders arrive (the existing "control" tip is here) |
| 10, 12, 14 | **The war horn**, one order at a time: Rally, then Arrow Storm, then Vanguard | Big set-pieces to rally in |
| Act IV onward | Forge capstones | Once the basic projects are familiar |

- **Skirmish, Daily, Last Stand and the Grand Muster** show every control the player has reached in the campaign. A player who starts there sees the full set.
- **A setting, "Show every control"** (in Play), overrides the schedule. It's on automatically for saves already past battle 10.

### 3. A calmer battle screen

**Always visible:**
- the walls' health and the clock, in one thin strip of about 30 px;
- gold and army size;
- the unit cards;
- Defend / Hold / Attack, each an icon with a label, the current one clearly marked;
- the Forge (once unlocked);
- pause.

**Phones held sideways:**
- **The dock becomes one band of about 70 px:** cards on the left, Defend/Hold/Attack and the Forge on the right, under the thumbs. A setting mirrors it for left-handed players.
- **The field gains about 60 px:** about 260 px of battlefield at 390 px tall, and about 230 px with the browser bar.
- **One Tactics button** opens a small tray with Formation, Flank, Mining and Command, as large icons with one-word labels.
- **The war horn is one round button** with its Resolve gauge as a ring. Tapping it fans out the orders you can afford.
- **The minimap becomes a thin strip**, or is hidden (dragging the field moves the camera).
- **The chips** (day, relief countdown) merge into one line under the clock.
- **Slow motion** moves into the pause menu.
- **Commanding a soldier** replaces the army controls with move, strike and ability, and a clear "Back to the army" button. The two sets no longer stack.
- **Every battle control is at least 44 px.**

**Desktop:** the same grouping, with keys shown. There's room, so the tools can stay visible, but as icons with labels.

### 4. The Forge, rebuilt for a glance

- **A focused view that slows the battle** to quarter speed while it's open in a solo battle (as slow motion does today), so choosing isn't a race. In multiplayer it doesn't slow anything.
  - On a phone it's a bottom sheet over the lower half, with the field above it still readable.
  - On desktop it's a side panel that leaves the middle of the field clear.
- **Grouped by what it improves:** Miners and camp, Soldiers, Archers, Riders, Engines, Walls. Only groups for units in this battle appear. The view is marked "This battle" so nobody expects it to last.
- **One line each:**
  - a big icon;
  - the name;
  - the effect in a few words ("Swords hit 20% harder").

  One gold price button that says "Need 80 more" when you can't afford it, and "Owned" once done. Forge time shows only as a progress ring on the tile and on the dock button. Exact numbers go under a visible **Details** button.
- **One suggestion**, marked with its reason ("Suggested: most of your army fights in melee"). A first-timer can just press it.
- **Unit cards show an anvil badge** when an upgrade for that unit can be bought. Tapping the badge opens the Forge at that unit's upgrades.
- **Capstones** appear later as one "Mastery" group, collapsed until opened.
- **Art:** Codex paints any missing project icons, and a set of simple effect glyphs (sword, shield, arrow, wall, coin, speed) in the same style.

### 5. Menus for a first-time player

- **Title:**
  - one large button: **Start the campaign**, then **Continue: Battle 7 · The Chains**;
  - under it, two buttons: **Other battles** (Skirmish, Daily, Last Stand, Grand Muster, Multiplayer) and **Collection** (Chronicle, Armoury, Replays);
  - How to play and Settings as small links.
- **Modes unlock as you learn:** Skirmish after battle 1, the Daily after the war horn arrives, Last Stand after Act I, and the Grand Muster as now. Each is announced once on a victory screen. Saves past those points see everything.
- **Campaign:**
  - **Difficulty** is the only choice: three pills in the header (Story, Normal, Hard).
  - Locked acts show as a numbered path, not seven greyed tiles.
  - A battle shows its goal as an icon and one sentence. The history and honours fold under "About this battle".
- **Briefing:** one goal and one hint, about 25–40 words, plus the new unit (if any) and Begin. The story stays on the campaign screen.
- **Skirmish starts ready.** Battlefield, enemy and difficulty are pre-chosen, so **To battle** works at once, with three large choice tiles to change them. **More options** opens the current tabs (your army, lineup, rules, condition, doctrine, gambit). Last Stand works the same way.
- **How to play** becomes short illustrated cards (mine, train, defend/attack, hold, forge, war horn), in the order the Field School teaches them, plus the practice drills.

### 6. The War Council becomes New Game+

- During the first campaign the only choice is **difficulty**.
- **Winning the campaign opens the War Council as "New Game+".** Every battle can then be replayed with doctrine, gambit, your own lineup and the veteran retinue, and the War Council summary appears on the campaign screen.
- **The retinue starts recording veterans only in New Game+**, so a first playthrough never shows it.
- **Existing saves** that already changed a doctrine or gambit keep the War Council, so nobody loses a setup they chose.

### 7. Readability

- **Text sizes:**
  - nothing under 12 px anywhere;
  - 14–16 px for battle labels;
  - 16–18 px for instructions and descriptions.

  Long labels get shorter, not smaller.
- **Icons with short labels on buttons.** Sentences go only in peeks, Details and How to play.
- **Contrast:** 4.5:1 for text, 3:1 for icons and button edges. Text over the battlefield sits on a panel, never on bare scenery.
- **Shorter copy** wherever a beginner meets it first: briefings, reminders (one sentence each) and the Forge.

### 8. Art (Codex)

- **A consistent set of painted HUD icons**, to replace the current mix of text buttons and line icons:
  - Defend, Hold (banner), Attack;
  - Formation, Flank, Shelter miners, Command;
  - Forge, war horn, Tactics, pause.
- **Effect glyphs** for the Forge.
- **Six small illustrations** for the How to play cards.

### 9. Checks

The browser checks gain:
- **a first-time save:** battle 1 shows only what the schedule allows, about nine controls;
- **no two overlays overlapping:** speech, tip, announcement and the Forge, at every size;
- **the battlefield's visible height:** at least 230 px on a sideways phone with the browser bar, with the Forge open included;
- **the Hold banner:** moving by drag, and by tap-to-place even after training a unit in between;
- **sizes:** no text under 12 px, and battle controls at least 44 px on touch.

## Decisions for you

1. **Skirmish's advanced options:** fold doctrine, gambit, lineup and conditions under "More options" (recommended), or lock them until New Game+?
2. **Modes unlocking as you learn:** Skirmish after battle 1, the Daily after the war horn, Last Stand after Act I (recommended), or keep every mode open from the start and only reorganize the title?
3. **The Forge in solo battles:** slow to quarter speed while it's open (recommended), pause completely, or keep the battle running?
4. **Phone speeches:** English subtitles only on phones, with the spoken-language line as a setting (recommended), or both lines in the compact strip?
5. **The war horn on phones:** one round button that fans out its orders (recommended), or three small buttons?

## Order of work

1. Phone fixes (section 1), with the checks for overlays, the Forge and the banner.
2. The Field School (2) and the calmer battle screen (3).
3. The Forge (4).
4. Menus and New Game+ (5, 6).
5. Readability and art (7, 8), then the README.

Each part lands as its own commit, then a PR and a merge, as before.
