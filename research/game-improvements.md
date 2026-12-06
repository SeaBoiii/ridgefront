# Ridgefront: design research and practical improvement plan

Research date: 6 December 2026.

> Researched with OpenAI Codex (live web search) on 6 December 2026, as a design review of this repository. It was written while the siege economy was still being tuned: the shipped values are **0.8 gold/second per sheltered miner** and **spoils of 20% of a fallen enemy's cost within your own 30% of the field**, rather than the 1 gold/second, 30% and 36% quoted below.

## Status

The top five recommendations below are implemented:

1. **Siege economy made visible:** vein and spoils tags under your gold, a full income breakdown on hover, the Shelter button explaining what sheltering earns, seconds-to-afford on unit cards, and the gold breakdown in the battle report.
2. **Mission honours:** every campaign battle's second and third stars are two mission-specific honours (`src/honours.mjs`), honours add up across attempts, and relief timing is spelled out in the briefing and counted down in the HUD. Battle 4 now rewards holding out until the timed relief.
3. **Counters exposed:** an inspect panel on every unit card (what it beats, what beats it, damage rules computed from the damage table), a glint when a braced Spearman turns an arrow, and the Naffat's description corrected (naphtha burns hottest against heavy armour; it does not ignore armour).
4. **Teaching by doing:** tips stay until dismissed and can be replayed; shelter, Hold and brace lessons fire when their situation first happens; battle 1 sends a small raid on the miners and battle 3 a cavalry charge; the Forge compares each upgrade's cost with Swordsmen; the double-click instruction is fixed; and three practice drills live in How to Play.
5. **Faction plans:** Sa'alik raids on miners, Persian spear screens committing with their elephants, and a Roman shield wall stepping forward to bring its mangonels into range, each announced by scouts. The AI also reads your army through periodic scout reports, weighs counters when judging strength, and regroups on an intermediate line.

A later round added more:

6. **Mission objectives (§3.2):** a data-driven objective engine (`src/sim/objectives.mjs`) with Hold, Escort, Rescue, Survive, Protect and Lure, objective units (columns, wagons, captives, roofed rams), a progress strip under the clock, and AI on both sides that plays them. Four existing battles were converted (2, 5, 10, 11) and five new ones added in two acts, the Road to Nahavand and the Nile, with a new faction (Makuria), new heroes and commanders, Codex-researched History entries and Codex art. The campaign screen now groups battles by act.
7. **Readability (§4, in part):** status symbols over units (braced, ready to charge, burning, panicking), team markers at the feet, and a screen-shake strength slider with a cap on accumulated shake. Health bars already showed only for hurt, commanded and priority units.
9. **Seeded challenges (§3.3, in part):** four rule presets for skirmish and a daily challenge from the UTC date, ruleset version and seed, with the last week replayable, local records and cosmetic-only rewards. Replay files of recorded commands are not done.

Not yet addressed: late-match stalemates once the deposits run dry (§1.2), command replays, and the remaining UX, audio and accessibility items.

## Executive summary

Ridgefront’s strongest identity is the combination of army management, personal combat and a carefully qualified historical setting. Improve the decisions and their explanation before expanding the roster. The largest opportunities are recovery visibility, mission objectives, readable counters and opponents with recognizable plans.

This report follows a read-only review of `README.md`, then `src/data.mjs`, `src/sim/game.mjs`, `src/sim/ai.mjs`, `src/main.mjs` and `src/render/`, supplemented by `src/audio.mjs` and `src/history.mjs`. It combines implementation findings with live web research; it is not a hands-on usability test or a measured balance audit. Suggested numbers are prototype starting points, not established optima. No repository files were changed and no git commands were run.

Effort: **S** = localized data/UI work; **M** = a system change with tuning; **L** = new gameplay infrastructure or substantial content and validation. Rankings weigh expected player impact against effort, rather than estimating a numerical return.

| Rank | Recommendation | Impact | Effort | Detail |
| --- | --- | --- | --- | --- |
| 1 | Explain and measure the existing siege recovery economy | Very high | S–M | §1.1 |
| 2 | Replace generic stars and clarify hero rescue conditions | Very high | S–M | §3.1 |
| 3 | Expose counter rules and reconcile damage descriptions | High | S | §1.3 |
| 4 | Teach shelter, Hold and counters through short encounters | High | M | §6.1 |
| 5 | Give AI factions distinct, readable battle plans | High | M | §2.1 |
| 6 | Add withdrawal, escort and position-control objectives | Very high | L | §3.2 |
| 7 | Add a crowd-readability layer and restrained impact hierarchy | High | M | §4 |
| 8 | Add remapping, text scaling and comprehensive reduced motion | High | M | §7 |
| 9 | Add seeded challenges with cosmetic-only persistent rewards | High | M | §3.3 |
| 10 | Prioritize audio events and enforce device-tested voice budgets | Medium–high | M | §5.1 |

## 1. Core loop, economy, counters and micro

### 1.1 Make recovery understandable before adding another rescue button — S–M

**Do:** Surface the systems already implemented: baseline income is 2 gold/second; each sheltered miner adds 1 gold/second before modifiers; home-ground kills yield 30% of the defeated unit’s cost, modified by income multiplier. Every three sheltered miners also add a tower arrow. Show these separately in a gold breakdown, explain them beside Shelter, and summarize safe income and spoils after battle. Preview a training card’s approximate affordability time using reliable recurring income, excluding speculative kills.

**Why:** Losing workers can compound into an unrecoverable RTS economy, as [Sirlin’s slippery-slope analysis][1] explains. Ridgefront already addresses this unusually well. Three sheltered miners plus passive income provide 5 gold/second before upgrades: a 120-gold Swordsman takes about 24 seconds to fund, ignoring spoils. Players need to see that recovery route.

Validate pinned-at-gate scenarios with zero, three and six surviving miners. Measure time to field a useful counter and escape siege. Also test deliberate turtling: the broad 36%-of-map spoils zone and safe income may overreward waiting. Adjust only after observing both failure modes; avoid automatic fort healing that erases a successful attack.

### 1.2 Give expansion a visible payoff and matches a closing rhythm — M

**Do:** Display mine occupancy, idle-worker warnings and rolling delivered income. The two home deposits provide eight worker slots; miners beyond that increasingly depend on the contested rich center. Show “home slots 7/8” and a center-mine route marker before players overinvest. Prototype a small, finite central deposit in selected missions to create an earlier territorial decision; current home deposits each contain 9,000 gold.

**Why:** [Age of War][2] uses visible age transitions to punctuate its lane battle, while [Clash Royale][3] changes resource generation over time. Ridgefront can get comparable rhythm through contested extraction and Forge timing without leaving the seventh-century setting. For skirmish stalemates, test a clearly announced, symmetric late supply increase; never introduce an invisible income adjustment because a player is losing.

### 1.3 Make counters truthful, affordable and conditional — S–M

**Do:** Put “strong against / vulnerable to” icons on cards, with an inspect panel showing armor, range, population and relevant conditions. A braced Spearman takes only `0.45 × 0.2 = 0.09` of frontal piercing damage: an ordinary 18-damage arrow becomes 1.62 before other modifiers. Show a shield-block cue instead of letting archers appear ineffective without explanation.

Audit three balance risks: Naffat fire pots use `magic` damage, affecting heavy armor differently from `fire`; “ignores armour” does not describe that table accurately. The AI’s categorical counter lists ignore conditions such as frontal bracing and safe ranged uptime. Mubariz’s strong general stats may overshadow his specialist role; test this rather than assuming his description guarantees specialization.

**Why:** [Josh Bycer’s balance questions][4] distinguish popularity from dominance and ask whether counters are practical. Use Ridgefront’s deterministic headless simulation for equal-gold and equal-population encounters, mixed formations, braced/unbraced states and different engagement distances. Follow [Slay the Spire’s metrics-plus-feedback precedent][5]: record outcomes and player comprehension, not just theoretical DPS.

### 1.4 Clarify stance contracts and the cost of personal control — M

**Do:** Preview Hold’s formation footprint and pursuit boundary; describe Defend as retreating to the citadel frontage. Give cavalry an optional “return after charge” rally order, making run-up and withdrawal deliberate. Preserve automatic spear bracing. Explain direct control’s existing bonuses: +40% damage, +18% movement speed and 30% less incoming damage. Test commander-free challenge clears against controlled-unit clears before adjusting them.

**Why:** [Stick War: Legacy][8] makes formations and direct control central attractions. Ridgefront should retain both, while keeping army command viable for players who prefer strategy. Add a brief input buffer for personal attacks and a clear cooldown indicator before adding more abilities; precision should reward anticipation rather than repeated clicking.

## 2. Enemy AI and difficulty

### 2.1 Build personalities from plans and local opportunities — M

**Do:** Extend the existing weighted counters, stance voting and 18-second regroup behavior with three plans: outlaw miner raids followed by withdrawal; Persian spear screens protecting an elephant commitment; Roman shield advances followed by siege. Keep production faction-legal. When regrouping, choose a useful intermediate Hold line rather than habitually returning to the walls.

Score nearby effective strength using bracing, counter matchups, ranged support and reinforcement travel time. The current power estimate mainly derives from health and nominal DPS, so it can misread a strong positional counter. Give the AI delayed observations of deployed forces rather than instant knowledge of every opponent unit; do not read the player’s production intentions.

**Why:** [Age of War 2’s generals][6] provide a close genre precedent for recognizable opponents. [Game AI Pro’s utility-design chapter][7] supports data-driven considerations; Ridgefront can add these to its small controller without a wholesale architecture replacement. Telegraph commitments through assembling troops and a short scout message, leaving room to counter them.

### 2.2 Separate tactical competence, advantage and assistance — S–M

**Do:** State the actual economic advantages in difficulty descriptions: Veteran has 1.2× income and Conqueror 1.45×, alongside tougher forts. Distinguish campaign reinforcements from normal production in briefings. Offer an equal-economy “Veteran tactics” preset and an independently selectable slower pace or longer warning window.

**Why:** Existing difficulty changes several variables simultaneously, obscuring what players must learn. [Hades’ official FAQ][10] demonstrates explicit optional assistance alongside demanding play. Grade defeats using concrete evidence—miner losses, unused gold, unmatched siege—rather than quietly changing the enemy midbattle. Compare retry rates and perceived fairness around battles 3–4 and 8–9, where new threats and difficulty shifts coincide.

## 3. Campaign structure and replayability

### 3.1 Align stars and hero arrivals with the mission fantasy — S–M

**Do:** Replace universal time/fort-health stars with mission-specific honors. In battle 4, award holding out, protecting miners and preserving a defensive formation. Display “relief expected by 5:30; may arrive earlier in crisis.” The implementation triggers allies when *any* listed condition is met, so low-health thresholds are alternatives to timers, not prerequisites.

**Why:** Battle 4’s 330-second par coincides with its latest relief trigger, leaving no post-relief allowance for the time star. Taking damage to summon help earlier sacrifices the health star. [Kingdom Rush’s challenge variants][9] and [Legacy’s alternate missions][8] show the value of explicit, different success constraints. Let heroic relief turn the situation; require a final player action, such as securing the bridgehead, rather than merely watching an unstoppable ally finish.

### 3.2 Reuse the lane for four genuinely different objectives — L

**Do:** Add a data-driven objective evaluator and persistent progress strip, then convert a few existing missions:

| Mission | Proposed objective | Tactical purpose |
| --- | --- | --- |
| The Caravan Road | Secure the well for a cumulative 60 seconds | Teach moving and defending a Hold line |
| The Bridge | Escort six retreating groups across; save at least four | Make a disciplined withdrawal a victory |
| Khawlah’s Charge | Break a prison escort, then cover its return | Turn the existing rescue story into play |
| The Winter Pass | Protect two supply wagons until an exit opens | Force movement and preservation instead of fort damage |

Give escorts bounded health, clear paths and a recall-free objective interface. Start with The Bridge; it has the strongest narrative justification. Keep historical outcomes and fictional scenarios explicitly distinguished.

**Why:** [They Are Billions][17] separates survival pressure from other campaign activities. [Northgard’s winter economy][32] offers a precedent for preparation against predictable hardship. Borrow those pressures selectively: Ridgefront needs legible supply timing, not an additional food-management layer. Keep all objectives compatible with one lane.

### 3.3 Turn existing determinism and Grand Muster into replay value — M

**Do:** Add fixed challenge presets first: no cavalry; six-population vanguard; expensive siege; depleted home mines. Build a daily challenge from a UTC date, ruleset version and seed. Show the seed and allow past challenges to be replayed. Record tick-stamped commands if adding replay files; a seed alone cannot reproduce player decisions. Validate generated loadouts so required counters remain available.

Use a three-battle Muster expedition with one of three mutually exclusive doctrines between battles, such as cheaper replacements versus stronger siege. Reset these advantages after the expedition. Persistent rewards should remain banners, titles, music selections and optional lore; unlock alternate loadouts as sidegrades. Keep standard stats fixed and results separated by ruleset and assistance settings.

**Why:** [Stick War 3/Saga][11] supports custom armies and replays; [Hades’ Pact revisions][12] illustrate replay through selectable conditions. These are strong precedents for extending Ridgefront’s existing modes. A local challenge record and shareable seed are enough initially; a trustworthy public leaderboard is separate infrastructure.

## 4. Battle feel and crowded-lane readability

### 4.1 Make impact direction and importance readable — M

**Do:** Retain the existing IK rigs, knockback, ragdolls, embedded arrows and fortress cracks. Refine three impact families: a small directional reaction for ordinary hits; shield displacement and restrained sparks for blocks; pronounced anticipation, contact and recovery for charges and Heavy Stone. [Bannerlord’s shield IK work][13] is a useful precedent for communicating where force lands. Borrow [Total War’s][14] readable charge preparation and rally behavior for commanders; avoid adding universal morale collapse before testing its snowball effect.

Prototype a 40–60 ms *visual pose hold* for a selected unit’s major hit. Keep simulation, input and cooldowns running; repeated global freezes would disrupt strategy. Existing end-of-battle slow motion is sufficient for routine victories. Reserve optional brief slow motion for rare decisive events, and separate its setting from battle speed.

**Why:** [Juice It or Lose It][15] demonstrates the value of layered response. Here, the design inference is to strengthen causal feedback rather than increase the volume of effects on an already busy battlefield.

### 4.2 Protect the tactical layer from spectacle — M

**Do:** Add a readability preset: stable team-shaped foot markers, a distinct commanded-unit outline, brace/burn/charge-ready symbols, and health bars limited to selected, damaged or priority units. Preserve separate ranged silhouettes and foreground outlines in storms. Put threat warnings and offscreen siege markers above weather and smoke; reduce particle opacity near controlled soldiers.

Keep camera shake distance-scaled as it already is, cap accumulated trauma and offer an intensity slider. Add follow-camera hysteresis so momentary facing changes do not shift the view repeatedly; allow manual pan to suspend follow. Extend existing damage states with visible shield wear and siege-engine damage, without reducing unit effectiveness as health falls.

**Why:** Players must recognize both the action and its consequence. [XAG 103][23] supports redundant symbols and color; [XAG 117][22] supports control over automatic camera motion. Test screenshots from the most crowded Last Stand waves, including grayscale and reduced-effects views.

## 5. Audio: weight, setting and mixing

### 5.1 Replace probabilistic congestion handling with deliberate priorities — M

**Do:** The engine already has positional attenuation, event cooldowns, random variation, separate buses and master compression. Its busy-state rule starts above 110 counted voices and randomly drops minor events. Replace this with measured event/node budgets: reserve capacity for UI, citadel alarms and selected-unit impacts; limit simultaneous bows, clangs and hoof clusters; steal the quietest low-priority event first. Web Audio nodes and middleware voices are different measures, so derive limits on target devices.

Build weight from a short attack transient, a material-specific body and a restrained tail: wood flex for a mangonel, stone debris for a wall, dull leather/wood contact for shields. Alternate several procedural timbre/envelope patterns, exclude immediate repeats, and vary pitch only slightly. Aggregate distant clashes into a battle bed instead of synthesizing every collision.

**Why:** [Plarium’s mobile-audio account][16] advocates priority hierarchies and platform-specific limits. Briefly duck music and routine combat under an alarm or hero signal, then restore them smoothly; compression alone cannot establish attention. Check phone speakers, headphones and mono so weight does not depend entirely on bass or stereo.

### 5.2 Deepen the musical language without claiming a reconstruction — M

**Do:** Keep the procedural oud, ney, percussion and Bayati/Hijaz starting point. Commission a short review by a practitioner of Arabic music: examine characteristic phrases, resting tones, ornamentation and intonation, not only scale membership. Avoid describing a fixed quarter-tone value as the uniquely “true” tuning. Treat the current ensemble and named rhythms as a modern, regionally informed score unless their seventh-century use is independently established.

Layer biome ambience: broad wind plus intermittent tent cloth in Arabia; reeds, water and insects in Iraq; orchard birds and distant settlement activity near Damascus. Let battle intensity suppress delicate layers. Save zurna and heavy drums for peaks so escalation has room.

**Why:** [MaqamWorld][18] defines maqam through melodic behavior and aesthetic conventions as well as pitches. Regional identity comes from phrasing and environment, not perpetual exotic tension. Avoid using Qur’anic recitation or the adhan as combat music, spell sounds or victory rewards; this is a presentation recommendation requiring cultural review, not a claim that all audiences share one preference.

## 6. UX, onboarding, controls and performance

### 6.1 Teach one decision through its visible consequence — M

**Do:** Preserve the existing action-completed tips, but add a safe raider encounter that prompts Shelter, visibly raises tower fire and shows safe income. Introduce Hold against archers, then a cavalry charge stopped by bracing. Give the Forge a short comparison: spend now on replacements or invest in a lasting upgrade. Offer optional practice drills outside campaign progression.

Fix the control instruction mismatch: the tutorial says double-click, while an uncommanded soldier is selected with one click. Replace the current 18-second automatic tip expiry with dismissible, replayable messages; experienced players can skip already-demonstrated actions.

**Why:** [George Fan’s tutorial guidance][19] emphasizes doing, staged learning and adaptive messaging. Ridgefront already has the necessary event flags; extend them around decisions players commonly misread rather than adding a long opening manual.

### 6.2 Make desktop and touch commands equally explicit — M

**Do:** Add persistent inspect panels opened by hover, keyboard focus or a touch “info” button. Include train time, population, queue state, counter conditions and the exact reason an action is unavailable. On touch, use “Hold here” then tap the field; use ability targeting then tap to confirm with a visible cancel button. Current touch control supplies no mouse aim coordinate, so cursor-based Volley/Heavy Stone need an explicit equivalent.

Use roughly 48 CSS-pixel primary touch targets as a prototype target, adjustable pad size/position, safe-area padding and clear release-command access. Prevent camera dragging from issuing a command; test multi-touch movement plus attack. Add a tactical pause that permits inspecting, queuing and placing orders before resume.

**Why:** [Battle Cats][20] demonstrates accessible tap deployment with an occasional decisive action. [They Are Billions][17] shows how orders during pause preserve strategic depth. These precedents fit Ridgefront’s existing cards and pause system without requiring faster reactions.

### 6.3 Protect simulation fidelity while reducing presentation cost — M

**Do:** Add a low-effects preset: DPR 1, reduced weather, smaller particle budgets, shorter corpse persistence and cheaper reverb. The current DPR cap is 2; corpses and decals already have caps. Profile actual bottlenecks before changing them. Cache repeated scenery drawing where useful; consider lane-position buckets for repeated target scans if simulation dominates.

**Why:** [MDN’s Canvas guidance][21] supports caching and avoiding repeated work. Keep the deterministic 60 Hz simulation independent of render quality. Set measurable targets—stable 30 fps on a named low-end phone, responsive commands during dense waves—and compare identical seeds across quality settings. Pause on browser suspension so returning to a tab does not resume into an unnoticed defeat.

## 7. Accessibility

### 7.1 Make the whole command surface reachable — M

**Do:** Add remapping for training, stances, command, ability and camera actions, updating every displayed hint. Support keyboard-only menu navigation, unit cycling and keyboard ability targeting. Offer toggle-to-attack and adjustable input timing. Expose strategic state in semantic DOM controls: selected unit, stance, available gold and objective progress. Add a restrained screen-reader event feed for alarms and objectives, not every hit. Full nonvisual battle play would require a separately tested interaction design.

**Why:** [Game Accessibility Guidelines][24] and [XAG 107][25] call for alternative inputs and manageable interaction demands. Test with keyboard-only users and players with motor disabilities; neither a touch pad nor configurable speed covers those needs alone.

### 7.2 Combine readable information with sensory controls — S–M

**Do:** Add independent UI/text scaling, opaque tooltip backgrounds and a plain body-font option while retaining Reem Kufi for headings. Keep allied/enemy symbols distinct from cosmetic colors. Pair citadel alarms, reinforcement signals and cooldown readiness with persistent visual indicators and optional captions; offer mono audio.

Expand existing shake/weather/gore switches into Reduced Motion: suppress flashes, parallax, automatic follow shifts and decorative menu animation; allow end slow motion to be disabled. Reduced flashing still needs photosensitivity testing. Let players read briefings and tips at their own pace. Present slower speed, tactical pause and campaign assistance as ordinary options, with their settings recorded rather than using the hidden cheat flag.

**Why:** [XAG 101][26] addresses text presentation, [XAG 103][23] redundant cues and [XAG 117][22] controllable motion. Test these together: larger text must remain usable with touch controls and objective banners on a small screen.

## 8. Historical and cultural authenticity

### 8.1 Bring the History tab’s uncertainty into the campaign — S

**Do:** Keep the faceless visual convention, omission of prophets/caliphs/the Prophet’s family, respectful opponents and explicit fictional Free Tribes. Preserve commander withdrawal, but label it as a gameplay convention rather than historical fate. Add brief labels—“historical context,” “later narrative tradition,” “fictional scenario”—to relevant briefings and announcements, especially Khawlah’s rescue and al-Qa’qa’s reinforcement stratagem.

**Why:** `history.mjs` already distinguishes uncertain traditions more carefully than some unit descriptions. [TDV’s Khawlah entry][27] identifies the attributed narrative source, while [Morony’s conquest survey][28] stresses contradictory accounts and uncertain dates. Keep the heroine and her story, but avoid presenting every exploit as verified. Have an early-Islamic historian review the final claims and an Arabic-language reviewer check names and pronunciation.

### 8.2 Let credible material culture guide visual differentiation — M

**Do:** Audit Roman “Spartan-style” helmets, Persian wicker shields, curved upgrade swords and naphtha technology against dated regional references. Record speculative designs rather than silently treating them as proven. Emphasize mail/scale silhouettes, shield construction, textiles, horse equipment, irrigation, basalt and mud brick; keep the existing distinction between Iraqi reeds, Syrian orchards and Arabian lava fields.

**Why:** [Iranica’s army survey][29] documents Sasanian cavalry equipment, and [the Met’s dated Sasanian objects][30] offer stronger material references than generic fantasy imagery. [Smarthistory’s early-Islamic overview][31] emphasizes continuity with neighboring traditions. This supports regional specificity without importing a single later “Arabian” visual package across every faction.

### 8.3 Make protection and withdrawal part of the setting’s humanity — S–M

**Do:** Use The Bridge’s retreat objective to acknowledge a Persian victory and al-Muthanna’s preservation of survivors. Add short aftermath notes about surrendered garrisons, displaced households and restored access to water. Keep djinn/ghuls clearly within the fictional outlaw story; avoid suggesting historical Sa’alik were uniformly sorcerers, or assigning evil to an ethnicity or religion. Review symbols and generated ornament for accidental sacred text before release.

**Why:** [Morony’s Bahman entry][33] describes the Bridge disaster and the survivors’ escape. Making that a meaningful player objective improves both historical framing and mission variety. Seek feedback from Arab/Muslim, Iranian and relevant Christian/Byzantine-history perspectives; these are varied audiences, not interchangeable authorities or a single approval gate.

## Sources

All external sources used in the report are linked below. Store descriptions establish advertised features, not proof of their balance. Northgard and Kingdom Rush references are community documentation. GDC session summaries were consulted; this report does not claim to have watched the complete talks. Microsoft Learn links for XAG 101/103 are archived guidance; current Xbox documentation was consulted for 107/117.

1. [David Sirlin — Slippery Slope and Perpetual Comeback][1]
2. [Max Games — Age of War, official store description][2]
3. [Supercell Support — Elixir][3]
4. [Josh Bycer / Game Developer — Balancing Your Video Game With 3 Important Questions][4]
5. [Anthony Giovannetti / GDC — Slay the Spire: Metrics Driven Design and Balance][5]
6. [Max Games — Age of War 2, official store description][6]
7. [Mike Lewis / Game AI Pro 3 — Choosing Effective Utility-Based Considerations][7]
8. [Max Games — Stick War: Legacy, official store description][8]
9. [Kingdom Rush Wiki — Iron Challenge][9]
10. [Supergiant — Hades FAQ][10]
11. [Max Games — Stick War: Saga (Stick War 3), official store description][11]
12. [Supergiant — Hades: The Superstar Update Patch Notes][12]
13. [TaleWorlds — Dev Blog 22/03/18, shield impact IK][13]
14. [Official Total War Wiki — Napoleon loading-screen advice][14]
15. [Jonasson and Purho / GDC — Juice It or Lose It][15]
16. [Illia Gogoliev / Plarium — Mobile Audio: Challenges and Solutions][16]
17. [Numantian Games — They Are Billions, official Steam description][17]
18. [MaqamWorld — The Arabic Maqam][18]
19. [Tom Curtis / Game Developer — George Fan’s 10 tutorial tips][19]
20. [PONOS — The Battle Cats][20]
21. [MDN — Optimizing canvas][21]
22. [Xbox — XAG 117: Visual distractions and motion][22]
23. [Microsoft Learn — XAG 103: Additional channels for visual and audio cues][23]
24. [Game Accessibility Guidelines — Basic][24]
25. [Xbox — XAG 107: Input][25]
26. [Microsoft Learn — XAG 101: Text display][26]
27. [Kasım Kırbıyık / TDV — Havle bint Ezver][27]
28. [Michael G. Morony / Encyclopaedia Iranica — Arab conquest of Iran][28]
29. [Encyclopaedia Iranica — Army i. Pre-Islamic Iran][29]
30. [Metropolitan Museum — The Sasanian Empire (224–651 A.D.)][30]
31. [Smarthistory — Continuity and innovation: early Islamic art and architecture][31]
32. [Official Northgard Wiki — Food][32]
33. [Michael G. Morony / Encyclopaedia Iranica — Bahman Jāduya][33]

[1]: https://www.sirlin.net/articles/slippery-slope-and-perpetual-comeback
[2]: https://play.google.com/store/apps/details/?hl=en&id=com.maxgames.ageofwar1
[3]: https://support.supercell.com/clash-royale/en/articles/elixir.html
[4]: https://www.gamedeveloper.com/design/balancing-your-video-game-with-3-important-questions
[5]: https://www.gdcvault.com/play/1025731
[6]: https://play.google.com/store/apps/details?id=com.maxgames.aow2
[7]: https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter13_Choosing_Effective_Utility-Based_Considerations.pdf
[8]: https://play.google.com/store/apps/details?id=com.maxgames.stickwarlegacy
[9]: https://kingdomrushtd.fandom.com/wiki/Iron_Challenge
[10]: https://www.supergiantgames.com/blog/hades-faq/
[11]: https://play.google.com/store/apps/details?hl=en_US&id=com.maxgames.stickwar3
[12]: https://www.supergiantgames.com/blog/hades-superstar-update-patch-notes/
[13]: https://www.taleworlds.com/en/Games/Bannerlord/Blog/52
[14]: https://wiki.totalwar.com/w/Loading_Screen_Advice_(NTW)
[15]: https://www.gdcvault.com/play/1016487/Juice-It-or-Lose
[16]: https://company.plarium.com/en/articles/mobile-audio-challenges-and-solutions/
[17]: https://store.steampowered.com/app/644930/They_Are_Billions/
[18]: https://www.maqamworld.com/en/maqam.php
[19]: https://www.gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan
[20]: https://www.ponos.jp/en/games/thebattlecats/
[21]: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
[22]: https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-117-visual-distractions-motion
[23]: https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103
[24]: https://gameaccessibilityguidelines.com/basic/
[25]: https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-107-input
[26]: https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101
[27]: https://islamansiklopedisi.org.tr/havle-bint-ezver
[28]: https://www.iranicaonline.org/articles/arab-ii/
[29]: https://www.iranicaonline.org/articles/army-i/
[30]: https://www.metmuseum.org/essays/the-sasanian-empire-224-651-a-d
[31]: https://smarthistory.org/reframing-art-history/early-islamic-art-and-architecture-umayyads-abbasids/
[32]: https://northgard.fandom.com/wiki/Food
[33]: https://www.iranicaonline.org/articles/bahman-jaduya/
