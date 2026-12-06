# The Forge: research and the design that came of it

## What was built (6 December 2026)

A **short list, not a skill tree**, tied to the unit cards. Battles last five to ten minutes and the Forge is opened mid-fight, so it has to be read and used in seconds.

- **Thirteen projects, each naming the soldiers it improves.** Their portraits sit on the tile; once done, a badge appears on their unit cards and in the hover card, and the card portrait wears the new gear. Only projects for soldiers trainable in this battle are shown (six in battle 1, thirteen with the whole army). Every unit now has at least one project (Spearmen, Camel Riders, Mangonels and Mubarizun had none).
- **One project at a time, one more can wait.** The header shows "Forging" and "Next"; the dock button counts down while closed. `×`, right-click or `Delete` calls a project off for a full refund (players asked for a way to undo mistakes).
- **Three to five purchases a battle.** Projects cost about two or three of the soldiers they improve, so the decision is which soldiers to invest in and when, not whether to buy everything in a fixed order (the old eight could all be finished inside five minutes).
- **One short chain only:** Naphtha Arrows after Bodkin Arrows, named on the tile ("After Bodkin Arrows"). No other prerequisites, after the Stick War 2 complaints about chains.
- **Visible on the field:** broader blades, mail, fire arrows, longer spears, camel barding, a champion's red band, a burning pot on the Mangonel and burning stones.
- **The enemy uses it too,** saving up when safe for projects that strengthen what its army is made of.

**Why not a skill tree.** A tree with mutually exclusive branches (the Dota 2 talent or Age of Mythology minor-god model) creates sharp decisions, but each decision needs reading two options, understanding what is closed off and navigating tiers. That suits a long match or a between-battle screen, not a panel opened for a few seconds while the line is fighting. The decisions that matter here (which soldiers, and army now versus upgrade later) come from cost and time instead.

Effects are data (`RESEARCH` in `src/data.mjs`): side-wide modifiers, per-unit stat multipliers applied through each side's own unit definitions (`Game.defOf`), the army limit, the citadel and how soldiers are drawn.

---

## Research (Codex, live web search)

Researched 6 December 2026. **Recommendation: retain a short Forge list, supported by unit-card status indicators.** The recommendations below are design hypotheses for Ridgefront; cited game mechanics and individual player opinions are evidence, not proof of usability. Ridgefront facts come from the supplied brief. Historical Flash versions, mobile releases and fan ports must be distinguished.

## 1. Stick War: Legacy — Armory and castle upgrades

**Timing and payment.** Legacy's campaign Armory operates between battles, spending upgrade points rather than battlefield gold. Campaign victories award two points; Endless Deads awards two per survived night, with the upgrade screen between nights. Tournament allocations differ by battle type, and weekly missions supply varying budgets. Progress belongs to the campaign/mode rather than carrying universally between modes. [Upgrade points](https://stick-war.fandom.com/wiki/Upgrade_Point), [Endless Deads](https://stick-war.fandom.com/wiki/Endless_Deads), [Pocket Gamer](https://www.pocketgamer.com/stick-war-legacy/beginners-guide/).

**Tracks and tiers.** A community Armory table documents the following campaign structure: each purchase costs one point, generally three purchases per sub-track—base plus three upgraded states. Unlock numbers refer to campaign stages, not research prerequisites. [Armory table](https://stickempires.fandom.com/wiki/Armory).

| Entity | Separate sub-tracks; documented effects | Unlock stage |
|---|---|---|
| Miner | Bag capacity +20%; pickaxe mining rate +20% per step | 1 |
| Swordwrath | Helmet: health +20%, movement +10%; sword: damage +20% | Helmet 1; sword 3 |
| Archidon | Quiver: arrow damage | 1 |
| Spearton | Helmet: health; shield: health/block chance; spear: damage | 4 |
| Magikill | Hat: maximum minions; staff: stun attack | 6 |
| Giant | Growth: health +30% per step | 9 |
| Statue/base | Crown: passive gold; size: statue health; Castle Archer: defensive archer damage | 1 |

The table lists three levels throughout, but a Japanese community guide documents **four sword purchases in Tournament**, because the first converts a club to a sword; campaign conquest supplies that conversion. Sources also disagree on Archidon damage: the Armory table says +20%, while the Japanese unit guide says +25%. Treat exact percentages as version-sensitive rather than silently choosing one. [Tournament exception](https://w.atwiki.jp/stickwarjp/pages/17.html), [unit guide](https://w.atwiki.jp/stickwarjp/pages/16.html), [Armory table](https://stickempires.fandom.com/wiki/Armory).

**Effects and presentation.** This is equipment-specific investment, not one universal unit level. The hat increases Magikill's minion cap from two to five when maximized. Upgrades also change equipment visibly: upgraded Swordwrath wear helmets, and the developer explicitly demonstrated “visual upgrades” in the early Armory preview. Separate purchasable skins have gameplay perks too; they should not be confused with Armory steps. [Minions](https://stick-war.fandom.com/wiki/Summon_Minion), [Swordwrath](https://stick-war.fandom.com/wiki/Swordwrath), [developer preview](https://www.youtube.com/watch?v=zOQEDyr7K70), [official listing](https://play.google.com/store/apps/details?gl=gb&hl=en-GB&id=com.maxgames.stickwarlegacy).

The Armory presents units on stone slabs, with upgrade boxes associated with them: select a box, then press Upgrade. That layout makes ownership concrete, although it requires a dedicated screen and a selection/purchase sequence. The latter usability observation is my inference from the documented interaction. [Armory UI](https://stick-war.fandom.com/wiki/Armory).

**In battle:** I found no evidence of Legacy offering the sequel's timed, building-based castle research. Castle Archidons appear through garrisoning; their damage upgrade belongs to the between-battle Armory. Legacy's Miner Hustle is instead a consumable spell: the wiki lists 20 gems and a 30-second boost to mining speed/capacity. “Castle Deadly” was not verified; the official sequel guide names **Castle Dead**, the Chaos defensive unit upgrade. These are distinct systems. [Legacy garrison guide](https://kbhgames.com/game/stick-war-legacy), [Armory table](https://stickempires.fandom.com/wiki/Armory), [Legacy Hustle](https://stick-war.fandom.com/wiki/Miner_Hustle), [official sequel guide](https://www.stickpage.com/stickempiresguide.shtml).

## 2. Stick War 2: Order Empire / Stick Empires — match research

The original games use castle buildings as contextual research menus. Click a building behind the castle; its technologies appear bottom-right. Hover reveals resource cost and build time; click starts research. After completion, some abilities are passive, others require selecting units and activating or toggling them; Q/W shortcuts activate abilities. **SW2 adds a campaign unlock layer:** one point per completed stage purchases access to technologies that must subsequently be researched in battle. Stick Empires' separate Armory sells cosmetic equipment. [Official controls/research guide](https://www.stickpage.com/stickempiresguide.shtml), [campaign points](https://stick-war.fandom.com/wiki/Upgrade_Point), [Armory distinctions](https://stick-war.fandom.com/wiki/Armory).

The official Order building groups are: **Bank**—Hustle, Passive Income I–III, Tower Spawn I–II, Miner Wall; **Barracks**—Rage, Shield Wall/Bash, Shinobi I–II; **Archery Range**—Fire Arrows, Blazing Bolts, Castle Archer I–III; **Mage Guild**—Blast, Poison Spray, Electric Wall; **Temple**—Cure/Resilience; **Giant's Prison**—Growth I–II. These are short local menus with mixed one-off abilities and numbered chains. [Official building list](https://www.stickpage.com/stickempiresguide.shtml).

Representative community-documented prices—not guaranteed for every historical build:

| Research | Gold / mana; time | Result / tiers | Source |
|---|---|---|---|
| Miner Hustle | 300 / 100; 20s | One purchase; improves worker speed, mana production and health | [Hustle](https://stick-war.fandom.com/wiki/Miner_Hustle_%28Upgrade%29) |
| Passive Income | 150 / 100 each; 20s | Three levels; 5/10/15 gold and mana every 5s | [Income](https://stick-war.fandom.com/wiki/Passive_Income) |
| Fire Arrows | 50 / 100; 40s | Unlocks burning-arrow ability; casting separately costs mana | [Fire Arrows](https://stick-war.fandom.com/wiki/Fire_Arrows) |
| Giant Growth I / II | 200 / 200, then 400 / 400; 40s / 60s | More health and visibly larger giants | [Growth](https://stick-war.fandom.com/wiki/Giant_Growth) |
| Castle Archer I–III | SW2: 300/400/500 gold; SE: 300/600/1000; no mana; 10/17/23s | Successive defensive archer purchases | [Castle units](https://stick-war.fandom.com/wiki/Castle_Unit) |

**Disagreement:** the general Gold page gives Stick Empires' third archer as 900, whereas the dedicated Castle Unit page says 1000. Archived patch notes explicitly record an increase to 1000 in patch 1.39, making 1000 the better-supported post-patch figure. The official guide verifies Chaos' Castle Dead I–III at the Graveyard; it does not supply a complete price/time table. [Gold table](https://stick-war.fandom.com/wiki/Gold), [patch history](https://stick-war.fandom.com/wiki/Game_Updates_%28Stick_Empires%29), [official guide](https://www.stickpage.com/stickempiresguide.shtml).

## 3. What players and reviewers value or dislike

- **Useful specialization:** a Legacy player guide values Magikill's staff upgrades for improving mobility, and recommends different hat/staff priorities by mode. A competitive Stick Empires guide calls Magikill's researched utility substantial. These support upgrades that change a unit's practical role, but are individual strategy judgments. [Legacy guide](https://note.com/heroin/n/n7ededd612eb7?hl=en), [StickPage strategy discussion](https://forums.stickpage.com/?action=thread&id=98314).
- **Research workload:** December 2012 Newgrounds reviewers criticize prerequisite chains forcing unrelated unit investments, the time spent researching, and upgrades requiring further activation/payment. One explicitly prefers research after battle. These are historical complaints about original SW2, not a representative survey or evidence of current Legacy defects. [Contemporary reviews](https://www.newgrounds.com/reviews/portal/607593/2/date/44).
- **Clarity and mistakes:** Stick Empires forum posters ask for explanations of upgrade effects and a way to cancel accidental research. Legacy players still ask what statue reinforcement upgrades do. The practical signal is to expose scope, consequences and recovery clearly. [StickPage feedback](https://forums.stickpage.com/?action=thread&id=41982&post=777174), [Legacy question](https://www.reddit.com/r/StickWarLegacy/comments/1k93hri/questions/).

## 4. Other useful comparisons

**Age of War:** five ages bundle new units and turrets into large in-match advances; the creator documents mouse control through top-screen buttons. **Design inference:** one recognizable evolution decision is easier to scan than many small stat branches. However, a mobile reviewer complains that the flashing evolution reminder pressures unwanted purchases—availability cues can become intrusive. [Creator's game page](https://www.kongregate.com/en/games/louissi/age-of-war?permalink=age-of-war&set_locale=true&uploaded_by=louissi), [official mobile listing/review](https://play.google.com/store/apps/details/?hl=en&id=com.maxgames.ageofwar1).

**The Battle Cats:** unit/base progression lives in the Upgrade menu, while the battle's Worker Cat button increases income and wallet capacity, up to level eight. **Design inference:** a dedicated economic button reduces navigation and separates deployment from development. This is a narrow repeatable decision rather than an entire unit Armory during combat. [Upgrade menu](https://battle-cats.fandom.com/wiki/Upgrade_Menu), [battle interface](https://battle-cats.fandom.com/wiki/Battle).

**Kingdom Rush:** the original separates star-funded persistent upgrades from tower upgrades during a stage, accessed through the tower's radial menu. **Design inference:** selecting the affected object makes scope legible. Ironhide's Battles developers explicitly praise affordability glows and upgrade-ready highlights for keeping attention on action. Keep that newer game's evidence distinct from the original. [Original upgrade guide](https://www.reddit.com/r/kingdomrush/comments/rll70m), [radial interface documentation](https://trophieshunter.com/pt/games/kingdom-rush-pc-xbox/achievements/home-improvement), [developer Q&A](https://www.ironhidegames.com/News/Details/420).

## 5. Prioritized recommendations for Ridgefront

These are proposed starting points to test, not measured optimums.

1. **Choose (c), a short list, with (a) as a status/access aid.** Keep all eight projects in a compact, stable Forge panel. A persistent Forge button opens it in one click; buying takes one further click. Unit cards show completed/researching badges and optionally open the relevant Forge entry. Preserve their main click for training. Full per-unit tracks multiply choices across eight units; a separate skill tree adds navigation and prerequisite interpretation. Legacy's contextual ownership is useful, while SW2 feedback warns against unnecessary chains. [Armory UI](https://stick-war.fandom.com/wiki/Armory), [SW2 reviews](https://www.newgrounds.com/reviews/portal/607593/2/date/44).

2. **Target three to five meaningful purchases per battle.** Tune shared gold costs and timing accordingly. The brief's eight projects at 20–35 seconds total only 160–280 seconds: serial research alone permits every upgrade within five minutes. Make economy, immediate army strength and specialization compete for resources. Avoid requiring purchases for unused units, and keep Fire Arrows' existing prerequisite visible as a simple two-step chain. This addresses the cited complaints about forced cross-unit investment. [SW2 reviews](https://www.newgrounds.com/reviews/portal/607593/2/date/44).

3. **Put decision information directly on each entry.** Show name, affected unit icons, exact effect, gold price and duration; distinguish Available, Unaffordable, Locked, Researching and Complete with text/icons as well as color. Show one global progress bar and seconds remaining beside Forge even when closed. Name “Requires Archer Damage” explicitly. Why: players have requested clearer effects, while Ironhide identifies readiness cues as useful. [Player feedback](https://forums.stickpage.com/?action=thread&id=41982&post=777174), [developer Q&A](https://www.ironhidegames.com/News/Details/420).

4. **Make completion visible on soldiers.** Give upgraded weapons a clear silhouette/detail, health upgrades a helmet/shield accent, and Fire Arrows an unmistakable projectile effect. Update existing and future affected units; state that scope in the description. Use a brief completion cue rather than persistent flashing. Why: Legacy demonstrates equipment progression, and Age of War feedback cautions against nagging reminders. [Developer preview](https://www.youtube.com/watch?v=zOQEDyr7K70), [Age of War review](https://play.google.com/store/apps/details/?hl=en&id=com.maxgames.ageofwar1).

5. **Test choices for distinct battlefield purposes.** Retain broad damage/health projects initially; specify exactly which units “melee” covers. Make Naffat research a clearly described specialization, and show army capacity as “current cap → new cap.” Explain whether Fortress Health also restores health, since a delayed project may be bought during danger. Add cancellation with an explicit refund rule instead of a confirmation dialog on every purchase. Why: readable consequences and recoverable mistakes address documented research friction. [StickPage feedback](https://forums.stickpage.com/?action=thread&id=41982&post=777174).

## Sources

All URLs are also attached to the claims they support. Community tables are provisional mechanics references; forum/review posts represent their authors only.

- Legacy: [Armory table](https://stickempires.fandom.com/wiki/Armory); [Armory UI](https://stick-war.fandom.com/wiki/Armory); [points](https://stick-war.fandom.com/wiki/Upgrade_Point); [Endless Deads](https://stick-war.fandom.com/wiki/Endless_Deads); [Japanese units](https://w.atwiki.jp/stickwarjp/pages/16.html) and [stages](https://w.atwiki.jp/stickwarjp/pages/17.html); [minions](https://stick-war.fandom.com/wiki/Summon_Minion); [Swordwrath](https://stick-war.fandom.com/wiki/Swordwrath); [Hustle spell](https://stick-war.fandom.com/wiki/Miner_Hustle).
- Legacy presentation/context: [developer preview](https://www.youtube.com/watch?v=zOQEDyr7K70); [official listing](https://play.google.com/store/apps/details?gl=gb&hl=en-GB&id=com.maxgames.stickwarlegacy); [Pocket Gamer](https://www.pocketgamer.com/stick-war-legacy/beginners-guide/); [garrison guide](https://kbhgames.com/game/stick-war-legacy).
- SW2/SE: [official guide](https://www.stickpage.com/stickempiresguide.shtml); [Hustle](https://stick-war.fandom.com/wiki/Miner_Hustle_%28Upgrade%29); [Income](https://stick-war.fandom.com/wiki/Passive_Income); [Fire Arrows](https://stick-war.fandom.com/wiki/Fire_Arrows); [Growth](https://stick-war.fandom.com/wiki/Giant_Growth); [castle units](https://stick-war.fandom.com/wiki/Castle_Unit); [gold](https://stick-war.fandom.com/wiki/Gold); [patches](https://stick-war.fandom.com/wiki/Game_Updates_%28Stick_Empires%29).
- Reception: [Legacy strategy](https://note.com/heroin/n/n7ededd612eb7?hl=en); [SE strategy](https://forums.stickpage.com/?action=thread&id=98314); [SW2 reviews](https://www.newgrounds.com/reviews/portal/607593/2/date/44); [SE feedback](https://forums.stickpage.com/?action=thread&id=41982&post=777174); [Legacy reinforcement question](https://www.reddit.com/r/StickWarLegacy/comments/1k93hri/questions/).
- Comparators: [Age of War creator](https://www.kongregate.com/en/games/louissi/age-of-war?permalink=age-of-war&set_locale=true&uploaded_by=louissi) and [mobile reviews](https://play.google.com/store/apps/details/?hl=en&id=com.maxgames.ageofwar1); [Battle Cats upgrades](https://battle-cats.fandom.com/wiki/Upgrade_Menu) and [battle](https://battle-cats.fandom.com/wiki/Battle); [Kingdom Rush guide](https://www.reddit.com/r/kingdomrush/comments/rll70m), [radial menu](https://trophieshunter.com/pt/games/kingdom-rush-pc-xbox/achievements/home-improvement), and [Ironhide Q&A](https://www.ironhidegames.com/News/Details/420).
