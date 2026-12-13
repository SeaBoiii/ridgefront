# Ridgefront | A player’s critique and improvement plan

**13 December 2026 · Main build at `e523bad` · Browser game v1.1.0**

## The verdict

I would come back for the moment when the line buckles, the horn fills, and I have to choose between calling help and taking command of one soldier. I would leave if, after ten minutes, I still couldn't say why my army lost.

**The best investment is making the consequences of my orders visible.** Ridgefront already has the art, the characters and the simulation to tell interesting stories. Too often the story happens off camera, under a sentence in giant type, or inside a rule I discover after losing. The biggest quality gap is between what the game knows and what I can see in time to act.

Four moments explain the problem.

- I bought a Miner during the captain’s speech. Well after my Swordsmen were ready, the tutorial was still telling me to buy a Miner.
- My view stayed by the mines while my army moved off to the right. The captain told me the enemy wall was cracking. I wanted to **see the wall crack**.
- In The Sword Arrives, doing absolutely nothing brought help and won the battle faster than the median win by the automated commander. This is also the battle meant to sell the fantasy of taking personal command.
- At Balkh, my most expensive units had tiny portraits with no names, and the numbers telling me what they cost were drawn over the numbers telling me how long to wait.

**Keep** the faceless ink figures, gold and lapis identity, painted landscape depth, multilingual performances, changing fortress damage, single-lane battlefield, progressive controls, optional honours, deterministic play and local ownership of saves. The distinctive idea is that I can make a plan as a commander and live through its consequences as one of the people in the line.

**Defer** a ninth act, more currencies, another faction, large-scale art replacement and new permanent HUD buttons. I would spend that budget on one exceptional first hour, legible battles and an ending worth the journey.

### Reading guide

[Priority order](#priority-order) · [First hour](#the-first-hour) · [Battle controls](#reading-and-commanding-the-battle) · [Art and animation](#art-direction-and-animation) · [Campaign](#campaign-direction) · [All 40 battles](#battle-by-battle-notes) · [Other modes](#other-modes-and-long-term-play) · [Audio](#sound-speech-and-music) · [Reliability](#reliability-and-player-trust) · [Delivery](#delivery-and-playtesting) · [Evidence](#evidence-and-limits)

## Priority order

P0 means I would fix it before promoting the affected feature. P1 means the next quality release. P2 is a prototype to test after the basics work. S is a localized change, M crosses a few systems, L needs design iteration, new assets or substantial testing. These are estimates of scope, not dates. The tests below are proposed acceptance criteria.

| Order | Priority · size | What I would change first | How to know it worked |
|---|---|---|---|
| 1 | P0 · M | Stop training labels colliding. Restore visible identity and accessible names. | Every card can be identified and priced at low gold on phone and laptop. |
| 2 | P0 · M | Make the tutorial remember early actions and teach the first camera move. | Players who train during speech get the next useful prompt and see their first engagement. |
| 3 | P0 · M | Respect modal focus, pause, controller input and the speech tail. | Reading, pausing and resuming never start a match, spend gold or strand an input device by accident. |
| 4 | P0 · M | Fix cold offline startup and failed restores. | After one online visit the game starts from service-worker storage alone. A failed restore preserves the old save. |
| 5 | P0 · M | Record the decisive simulation tick and separate playback, retry and rematch. | A real browser recording verifies, and playback never writes campaign rewards. |
| 6 | P0 for multiplayer · L | Correct the guest’s view and agree on pauses, disconnections and shared rewards. | Two clients can identify their own side, finish, compare correct results and leave cleanly. |
| 7 | P1 · M | Give the objective and critical warnings priority over announcements. | The Desert March, a rescue, and Balkh remain readable during overlapping events. |
| 8 | P1 · L | Restore agency in battles 3, 6, 32 and 33. | Normal rewards participation. A setback creates a recoverable decision before the player spends minutes waiting. |
| 9 | P1 · M | Make branching progression and non-campaign modes teach what they expose. | Both openings after Act I work for a new player. Everyone gets the same usable tools in a Daily. |
| 10 | P1 · M | Give the result screen one reason, one reward and one obvious next action. | A first-time player can name why they won or lost and what they will try next. |
| 11 | P1 · L | Improve silhouette separation, regional foregrounds and feedback from contact. | A still frame communicates ownership, role, terrain and who is winning without enabling every health bar. |
| 12 | P2 · L | Connect the war map, the player’s campaign story, veterans and replays. | After an act, players can recall a personal moment and find it again. |

## The first hour

### Replace repeated setup with one useful decision

**What I experienced.** Start takes me to Campaign. I see The Caravan Road, its art, orders, roster and synopsis. March out presents another box with the same title and synopsis, Read more and Begin. Then comes the same title over the field and a long speech. The repeated introductions make a small, direct game feel slower than it plays.

- On a fresh save, let Start open one illustrated mission card with Normal selected, an obvious difficulty control, **Begin**, and a smaller **View campaign**. Let returning players open the map from Continue or resume the selected battle in one deliberate action. Keep the list available for choosing honours and trials.
- If I have already read the details, load behind that card and enter play directly. Keep an optional pre-battle pause for accessibility. Collapse the intro on Retry, with a way to replay the speech.
- Replace the generic **Read more** when the only hidden content is two stars with **Show 2 bonus goals**. Put one clear win condition first. The two bonus goals should feel optional.
- Tell me what the game is on the title screen. A line such as *Raise an army. Lead the charge yourself.* describes the unusual mechanic. The current historical footer sets a mood but leaves that promise hidden. Let the attract battle cross the visible side thirds earlier. In my first desktop view, the central menu covered most of the interesting action.
- Correct the destinations. A new title says “Multiplayer and replays” under Other battles, but Replays lives in Collection. Later the count says six ways when the hub has five tiles. Derive title copy from the visible destinations. “2 found · 0 earned” also needs nouns. Try **Chronicle · Armoury · Replays** until there is something new to claim.
- At 390 × 844 the pale How to play, Settings and Credits links can sit over a bright gold deposit. Use a quiet backing strip. Preserve the strong primary button and reduce competition from the outer border and ornaments at short heights.

### Make the tutorial answer what I just did

`src/main.mjs` — `setupTips`, `updateTips`, `trainUnit`, `speechTick`. The opening line lasts about 11.08 seconds. The battle runs and purchases work during it. The tip logic acknowledges a completed action when its tip is **currently open**. Earlier purchases can leave an obsolete tip at the head of the sequence until the player dismisses it or repeats the action.

1. Record successful actions and useful state continuously. At display time skip a completed step, including a Miner already queued, a Swordsman already trained or an attack already ordered. Distinguish “I already learned this” from “my unit died and I could use recovery advice.”
2. Give each lesson a visible result. A brief glint connects a returning miner to the gold total. Training reads **Swordsmen ready 3/5 · 1 training** near the appropriate card. The Attack prompt appears at five available units. Fade the temporary count once the lesson is done.
3. The first time the front leaves the view, give me a small moving flag at the edge with **See the front** and the current jump binding. A tap or Space frames the first contact. Offer gentle following until I pan manually. Keep manual play and reduced motion fully functional.
4. If I attack too soon and lose the group, teach regrouping once. A useful line would be *Your next soldiers are arriving alone. Defend to gather them at the gate.* Withdraw the advice if I do it. Never prescribe an unavailable unit, a hidden button or a fixed key.
5. Make Orders a short history of mission-critical events as well as tips. Include the last missed warning and a way to see where it happened. Retain **Got it** and the existing earlier-orders behavior.

**A better opening, using the same two cards**

| Player moment | What appears | What goes away |
|---|---|---|
| First view of the gate | One field objective and a short, skippable captain line in the sky | Second synopsis, giant duplicate title |
| First gold delivery | A subtle link from the gate to the gold total and the named Miner card | Explanatory copy if I have already bought one |
| First group ready | “Five ready. Attack to advance.” The button and the flag share a brief accent. | Training lesson |
| First clash | A readable view of both sides and the result of the first exchange | Camera lesson as soon as I pan or follow |
| First victory | The broken gate, earned stars, Archer reveal and Next battle | Full statistics until I open Battle report |

**Why the economy lesson matters.** In ten deterministic Normal openers per strategy, always keeping purchases going and attacking at five ready Swordsmen, three total miners won in 148–290 seconds, five in 105–110. Both groups won all ten. Three miners with an eight-Swordsman threshold took 142–161 seconds. One extra example of *why* to reinvest or wait teaches more than another generic tip. Do not present five miners as a universal optimum.

### Make the route through the campaign coherent

The Act I ending opens the Persian and Byzantine fronts in parallel. That is an excellent choice, but visually it looks like two unlocked tabs. The suggested Next battle follows a fixed sequence. Choosing Act III immediately starts **battle 12**. With just four victories I saw seven cards and eight staged controls beyond Defend and Attack, including Formation, Command, Flank and two horn orders. Only Barrage was queued for its introduction.

- Give Act I a real fork on the existing map. Offer **Persia — learn formations and command** and **Syria — advanced start, with a short refresher**. Remember the chosen front when I come back. Let me change freely.
- Track learned controls by action and save, not just furthest battle number. On the advanced route teach one relevant missing action at a time, triggered by a situation. Never queue five blocking popups. Keep Show every control for experienced players.
- Reconcile the other rules. Daily opens on a win at battle 10, Grand Muster on the first four acts, War Council on a final victory or a qualifying older save. A player can reach late content out of sequence. Show the actual named prerequisite and a shortcut back to it.
- Let me sample the game’s signature feature earlier. Offer a **Lead one soldier** drill from How to play or after battle 1. Current drills cover raiders, holding and bracing. Give this one a clear, short success condition and return me to the battle I left. Keep the minimal first battle.

## Reading and commanding the battle

### Give each card one unmistakable identity

**Reproduction.** With battles 1–39 cleared, enter Balkh on Normal. Queue three Mubariz and a Miner using slots 8, 8, 8, 1. At about 33 gold, inspect the price and affordability timer in each card. These are measurements of intersecting text boxes with both coordinates checked, followed by visual inspection. They are specific to this state.

| Chromium viewport | Unit names visible in the dock | Price and timer intersections | What I saw |
|---|---:|---:|---|
| 844 × 340, touch | 0/8 | 8/8 | A 367 px viewport for a 412 px strip. The last card was off to the right. |
| 1280 × 720 | 0/8 | 7/8 | Three-digit waits ran into costs by as much as 16 px. |
| 1366 × 768 | 0/8 | 7/8 | A wider laptop still lost every name. |
| 1440 × 900 | 0/8 | 7/8 | More total space did not resolve the collision. |

The accessibility tree contained buttons such as “460 214s” on touch and “7 460 214s” on desktop. A player cannot infer Heavy Ballista from that. The button is large, but its queue-cancel target measured only **20 × 20 px**. The same surface buys a unit, cancels from a queue, opens a long-press inspection and sometimes links to the Forge. A near miss can spend gold.

**Recommended redesign** — `buildCards`, `updateHud`, `updateTrainTray`, `src/styles.css` under `.card`, `.eta`, `.poor` and the 76 px container rule.

- Reserve separate space for the short name and fixed price. Put estimated wait in the inspector or a dedicated second row at wide sizes. Under pressure, cost wins. Never layer the two strings. Distinguish affordability from training completion through location and a word such as **Ready in**.
- Use compact names like **Miner**, **Sword**, **Spear**, **Archer**, **Banner**, **Rider**, **Ballista** with full local names on focus, long press and in the accessibility tree. Distinguish mounted variants when they share a roster. Give two or three early cards more width on short phones, where a large part of the first dock is empty.
- Replace full-card darkening with a dimmed price or edge. Keep role silhouette, name and ownership legible. Remove NEW after the first successful purchase or inspection. At 1:04 of my first battle, the Swordsman was still “NEW” after repeated purchases.
- Give every button an action and name, for example **Train Heavy Ballista, 460 gold**. Associate queue and shortfall as descriptions. Avoid announcing a new countdown every second. Give the focused player a separate, reachable Cancel action. Make the much larger training tray the primary touch cancellation surface and show the refund.
- Make overflow obvious with a partial next card, a small count and a strong edge cue. Scroll the focused slot into view on keyboard and controller. Keep the current tap-to-train speed. Teach the 420 ms long press once, then keep inspection open while held or pinned.
- At wide sizes let the initial empty dock show one temporary task or the first two training slots. Do not fill it with decorative counters. At narrow sizes measure the whole dock before deciding when labels can fit.

### Decide which message gets the screen

In real-time opening captures with speeches off, **The Desert March** title crossed both the Wells objective and the water text at 844 × 390. **Balkh, the Edge of the World** crossed the phase and relief row at 844 × 340. In later stress captures, the Command card overlapped the minimap and a warning passed underneath a tip. Opening the horn could cover the central words of an alert.

Use one layout owner for mission state, urgent events, speech, coaching, announcements and panels. The first-battle test checks several overlay pairs but leaves out the objective, phase, water and relief strips. Give these priorities explicit behavior.

| Information | Where it lives | When room runs out |
|---|---|---|
| Objective, deadline, endangered escort, water | Persistent compact strip directly below or beside the minimap | Replace decorative title and phase copy. Keep value, direction and urgency. |
| Immediate danger to miners, fort or mission | Local marker and one short alert with a jump action | Interrupt routine advice. Coalesce duplicate events. Expire warnings whose condition has cleared. |
| Story speech, reinforcements, landmark events | One caption with portrait and a short subject line | Switch to compact captions during a fight. Preserve the line in Orders. |
| Coaching and tips | One anchored card close to the relevant action | Pause for an essential first use. Defer optional advice until the field is clear. |
| Achievements, Chronicle discoveries, incidental gains | Quiet icon or post-battle summary | Batch them. Never displace a danger warning. |

Examples of shorter copy include **Beacon 1 going out · left**, **Mahoe arrives · elephant and riders**, **Wells 1/3 · water 48 s**. Keep the longer narration where a player can read it. Clear deferred announcements when changing battles. A timeout from the old fight should never speak over the next briefing.

### Make the battlefield explain itself

- **Camera.** Follow big moments already handles arriving heroes and collapse. It leaves ordinary first contact to the player. Build on the existing Space jump, minimap drag, edge alerts and Command peek. Let a tap on the objective frame the relevant ground. When I inspect home, offer **Return to front**. Never pull me away while placing a banner, aiming, dragging or commanding.
- **Minimap.** At phone size a field of dots and a white camera box is hard to parse. Differentiate my line, enemy mass, objective, endangered neutral and controllable banner by shape. Use a slightly larger invisible target around high-value markers. Show a direction and short name when an objective is offscreen. Give contact points priority over decorative marks.
- **Terrain.** The rendered rise at Balkh resembles a brown step with a straight vertical seam. “High Ground” can sit behind vegetation. Blend the lip into the local material, quiet the plants behind the label, mark both edges and show the actual bonus briefly when occupied. Treat wet ground, sanctuary, light and water the same way. Players should be able to predict which side of the boundary counts.
- **Army condition.** A full population bar tells me little about combat readiness. When inspecting the army, show deployed, training, sheltered and fighting-fit counts plus the reason for a cap. In a crowd, aggregate similar states at the formation edge. Make a fresh casualty, a retreat and a successful block visually distinct.
- **Hold.** Preview the proposed line, capture radius and whether I will contest the objective before release. Offer gentle snapping to known objective centers with a manual override. Leave the drag handle above the crowd. Mark when my order changes from Hold to Attack and what the next reinforcements will do.
- **Objective rules.** The enemy meter looks destructible even when there is a hard floor. Several objectives use a 15% floor until complete. Jerusalem has 100%, Nahavand 60%, Babylon 45%, Dongola 35%. Hatch the protected portion from the start, label the unlocking condition, and replace the ordinary bar with the relevant resource where appropriate. A one-time message after ineffective hits arrives too late.
- **Orders with similar meanings.** Make Formation read **Ranks · Tight** and the miner switch express the action **Shelter** or **Send out**, with current state nearby. Distinguish the Walaja ambush signal from the Resolve horn. Use one name for Barrage across settings, help and HUD. Say why a disabled Flank is unavailable.
- **Economy.** Income includes spoils but affordability time excludes them. The early estimate also uses a minimum 30-second sample window. In the low-gold test I saw a 214-second estimate for a 460-gold unit almost immediately. Use a provisional mark until enough trips have completed, label steady income separately from one-off gains and re-estimate after miners move or shelter. Keep the existing ledger accessible by touch.
- **Reinforcement timing.** “Khalid in 5:09” reads like a promise even though a crisis can bring him earlier. Say **By 5:30 · sooner if the walls fail** and mark the relevant health threshold. Show which condition fired after the fact. Never shorten a meaningful decision window under an unavoidable speech.

### Make direct command worth leaving the overview

The simultaneous strategy and action game is the feature I would show a friend. Command gives a real damage bonus, follow camera, abilities and individual animation. Its presentation buries that difference.

1. Entering Command should briefly isolate the chosen soldier with a strong foot ring, pennant above the crowd, unit name and one purpose. If another soldier is eligible under the pointer, preview the target. Preserve my prior overview position for release.
2. Command on a phone hides the name and ability text. I saw arrows, crossed swords, a shield and a star with no indication of the star’s ability. Put the short ability name, readiness and relevant state above the pad. Show a cooldown arc and clear touch-down feedback. Audit which actions require two simultaneous fingers.
3. Teach the timing through a short optional drill with a visible success event. Cover selecting, acting, using an ability, releasing and returning to the army. Tell me immediately when the selected soldier falls. Offer a successor without moving me into it automatically.
4. Give touch a clear equivalent for the held-input mechanic. The current input loop includes touch in attack but omits it from the hold-to-charge calculation. Test hold, slide-off cancellation, interrupted touches and hand switching.
5. Report personal contribution in terms the player understands, such as **3 blocks while commanding · wagon saved** only when supported by events. Avoid awarding arbitrary points for time spent in the mode.

### Turn the Forge into a decision I can evaluate

The side drawer, quarter-speed solo play, project queue, Details toggle, illustrated icons and contextual suggestions are good foundations. The weak point is comparison.

- Keep base price and time stable. “Need 149 more” changes constantly and conceals the total. Add that shortfall as secondary information. Compare the current suggestion with the cost of one familiar unit from my actual lineup.
- Separate **Working**, **Next**, **Suggested** and **Owned**. Keep research progress visible when scrolled. For exclusive mastery choices, show both outcomes together and the consequence before buying. Put the lesson at the first eligible pair, not at four seconds into a water-management mission.
- Factor immediate danger, time remaining, eligible units and objective into suggestions. On a timed defense, a long investment may mature too late. Explain the relevant effect in a single sentence and leave me free to pick another.
- At 844 × 390, the drawer covered part of the minimap, Wells status and water supply. Reflow critical status above the exposed half of the field. Scope the “slowed” label and the visual slow-motion cue to solo play.
- Give separate feedback for insufficient gold, population, a full queue, locked rules and an unavailable technology. `trainUnit` currently has no locked-unit explanation and can recommend War Camp before the Forge is available. Generate recovery text from the active rules and learned controls.

## Art direction and animation

**Art direction in one sentence.** Let the painted world establish *where I am*, the ink silhouettes show *what is happening*, and the gold ornament mark *what needs my attention*. At present all three compete at full strength in several views.

### Asset work in the order I would commission it

| First pass | Actual problem | Art brief and acceptance test |
|---|---|---|
| 1. Training portraits | Full-body black limbs and equipment disappear into the dark textile, especially when unaffordable. Several helmets and capes become a few blue pixels. | Crop to the identifying gesture or equipment. Use a restrained pale sky or parchment disk with a consistent horizon and team rim. Inspect the real 48–76 px render in affordable, poor, new, queued and upgraded states. A new player should match card to unit in a five-second test. |
| 2. Ownership and role | My mostly black figures and the enemy’s share line weight. Blue versus teal at Balkh and pale details against snow are demanding. | Give the two sides different ground marks, banner-edge shapes and a stable high-contrast cloth accent. Preserve earned colors. Test monochrome, night, snow, dust and identical-faction matchups. Make the selected soldier unmistakable without constant labels. |
| 3. Formation spacing | At Nahavand, a dozen bodies and the commander’s mount collapsed into one black cluster at my gate. | Use stable visual depth slots, staggered head heights, controlled overlap and small shadow anchors. Keep animation and targeting aligned with simulation positions. Show the front rank fully and let the rear simplify. Inspect moving groups of 3, 12 and 30. |
| 4. Playable ground | The material at the feet is often smoother and more generic than the spectacular distance painting. A valuable ridge can look like an overlay. | Author feathered terrain transitions, local contact shadows, broken edges and a small library of region-specific surface details. Protect a quiet strip behind bodies. Check the boundaries at every supported zoom. |
| 5. Location identity | The map changes dramatically, but a familiar gate, tents, palms and gold piles can dominate the first view. Alexandria, Carthage and Damascus share an orchard prop family. | Give each act one near-field landmark and one ambient motion cue. Start with a canal edge in the Nile, wind-tossed scrub and a caravan silhouette in Khorasan, salt crust in The Salt Flats and a distinct waterfront in Tripoli. Show differences in the first camera view. |
| 6. Objective assets | A capture point, decorative flag and draggable banner can compete. Caravans and rams need to read in the crowd. | One consistent objective sign family with states for neutral, contested, owned and failing. Distinguish moving objectives by a patterned canopy and an escort marker. Reuse their shapes on the minimap, briefing and report. |
| 7. Hero recognition | The Chronicle has expressive back-view paintings. In play a hero often relies on a floating name. | Match a cloak shape, banner device, mount detail and color in portrait, miniature and entrance. Keep every face concealed. Use one entrance pose that reads even with speech skipped. |
| 8. Menu imagery | In quick Skirmish the map tile is a scene, while the other two are nearly empty dark blocks. | Use an existing faction banner and a small formation vignette for Enemy. Show a commander emblem and a one-line behavior preview for Difficulty. Avoid a new set of unrelated portrait styles. |

### Make individual actions readable at either zoom

- Retain articulated rigs and the strong stick-figure readability. For each important motion, review anticipation, contact and recovery side by side at game speed and slow motion. Emphasize weight through foot plants, cloth delay, dust and reaction of the receiver. A hit should look different from a blocked or missed action even with audio muted.
- Give the Standard-Bearer, a braced line and a withdrawing group characteristic poses visible before any small status icon. Let a brief group ripple explain an aura taking effect or breaking. Use the current animation state, with no random changes to outcomes.
- Spread idle breathing, mining returns and footsteps across the group. Keep intentional synchronized salutes and horn responses. Make directional changes legible without a sudden full-body flip.
- Make ink marks and sparks brief and local. In a crowded fight show fewer, stronger impacts. Keep a common danger color reserved for urgent events. Protect the edge of the selected figure from fire, lightning, weather and damage numbers. Check the low-quality path as a first-class art mode.
- Fallen figures can reduce to repeated straight dark strokes and loose circular heads. Use a few clear resting poses and fade older remains when they obscure living units or objective edges. Keep the existing gore switch. Test the non-gore version for equal clarity.
- The fortress is a strong visual payoff. Carry the progressive cracking, dust and collapse language into damaged fieldworks and changing objectives. Give a victory by rescue, holding or negotiation an equally distinctive ending. For example, the last wagon clears the gate, the escorts lower their banners, and the camera holds for a beat before the report.
- Keep spectacle out of the input path. Any dramatic slowdown should be brief, skippable, local to presentation where possible, and disabled by reduced motion. Keep manual zoom available with reduced motion. The renderer currently forces the zoom target to 1 in that mode.

### Typography, hierarchy and finish

Reem Kufi and the dark patterned panels give the game a recognizable voice. I would reserve caps, tracking and ornamental dividers for major titles. The title, resources, tabs, chip labels and warnings currently compete for the same emphasis.

- Use compact sentence case for tactical messages. Use a low-detail backing behind body copy and a more open text face for long Chronicle entries. Keep equal visual weight for Arabic and English. Test diacritics, bidirectional names and line breaks with the actual fallback fonts.
- Show selection, affordability, completion and keyboard focus in distinct ways. Gold currently means a button, a selected item, an honour, a resource, a decorative edge or a suggestion. Establish one interaction color, one persistent selection treatment, one focus ring and one danger treatment.
- Apply a consistent illustration crop and one light direction across the Forge, horn, ornaments and commander cards. The bright Forge paintings work well against dark panels. The soldier cards need equally deliberate contrast.
- On the campaign screen, remove repetitions such as “against the armies of Sasanian Persia. Against Sasanian Persians.” Keep either the faction chip or that clause. At 1280 × 720 on a completed save I saw three rows of act art above barely two complete mission rows. Collapse the act selector to a named strip plus **All acts** when browsing an act.
- Give scrollable areas a visible edge and a clear stopping point above pinned actions. The first campaign view showed faint honours text underneath the March out footer. On short screens reserve real padding at the end of every scrolling body. Test with 140% text, long names and an address bar present.

## Campaign direction

### Protect the player’s role in the story

I counted **22 stronghold missions and 18 missions with other objective definitions**, across 19 maps. That is substantial variety. The risk is that the dominant experience becomes “build the same opening, move right, wait for help” even while the story changes.

**The rescue paradox.** In three Normal, no-input simulations, battle 6 ended in victory at 101, 100 and 102 seconds. The five-seed autoplayer median was 155 seconds. The dramatic rescue is explicitly authored. The problem is the incentive it creates. Losing ground sooner can complete the mission sooner. At Dongola, all three untouched runs won exactly at 300 seconds with crisis relief. I would keep the relief and the possibility of a narrow escape.

- On Story, retain generous rescue behavior. On Normal, let relief stabilize a nearly lost battle and open a visible opportunity. Give me an achievable follow-through, such as rallying the surviving line at the gate, securing a marked point or escorting the returning banner. Give active defense a distinct benefit. Never strand a player with no means to finish.
- In battle 6, preserve the optional 5:30 honour and the existing 45% distinction. Tell me why holding longer matters before the crisis. In battle 32, emphasize protecting the camp through the last exchange. Test multiple viable ways to contribute, including players who never use personal Command.
- Make any change deterministic and trial-aware. Watch for players intentionally idling to obtain a better outcome, while protecting accessibility and allowing pauses to think. Do not require arbitrary button presses.

**Setbacks should cost a decision, not an empty stretch of clock.** Two runs exceeded the 900-second campaign sweep cap. Both eventually completed. They are useful stress cases, not proof of a human deadlock.

| Scenario | What the trace showed | Design experiment |
|---|---|---|
| The Oasis Raid, save ID 20, seed 4 | Three lights by 49 s. All lost by 125 s. The next light came at 841 s. Victory at 906 s. | Show why capture is blocked and where the next attack is going. Give a recently relit beacon a brief grace period on Normal, or make the first a safe rally point after a full reset. Test these separately. Preserve the stricter Heroic variant. |
| Barqa, save ID 33, seed 5 | Second well at 75 s, third at 1,012 s, victory at 1,042 s. At 960 s the automated side had 15,592 gold and remained on Hold. | Check the autoplayer’s readiness and water conditions first. For humans, preview the contested zone, the cost of marching and the return window to the last well. If active players stall too, test a visible lull in reinforcements. |

A warning can be valuable without changing balance. Log seconds since meaningful objective progress, time spent capped, time holding with no nearby threat, and gold unused. Test if better information alone breaks the stalemate before adjusting the enemy.

### Make a campaign feel like a journey

- At each act boundary use a short transition on the existing painted map. Show the last landmark, destination and one consequence of the previous victory. Tie the landscape, route and encounter together before revealing the next menu. Keep it skippable.
- Carry the Chronicle’s distinctions between historical setting, dramatization and outright tale into the mission card. Signal the turn into the Ifrit story and the return to historical material. Split **Your battle** from **Historical note** wherever a game victory departs from the written account. Avoid implying one result settles a disputed event.
- Put a short source or editorial note beside significant historical claims in the Chronicle, with uncertainty where appropriate. Give civilians, supply routes, negotiations, costs and opposing perspectives space. Preserve the existing respectful faceless treatment. Have qualified readers review language, pronunciation and sensitive passages. This is an editorial recommendation, not a historical fact-check.
- Give an act a memorable musical phrase, horizon and signature interaction. Reprise these at the final screen. At Balkh, show the road traveled, earned honours, a saved soldier story, the last map transition and a clear choice between **See the Chronicle**, **Open War Council** and **Finish**.
- Vary late mastery goals. Of 80 optional honours, 13 use fortress health, 11 use a generic time check and 9 count commanders. The final two share both goals. Reward choices unique to the level, maintain separate-attempt credit, display cumulative stars distinctly from this run and preserve earned honours across migrations.

## Battle-by-battle notes

Numbers below are the order a player sees. Save IDs differ. The notes are proposed design changes grounded in mission definitions and the simulation sweep. Only selected missions were inspected live. Each row describes a change worth testing, not a demand to rebuild the level.

### Act I · The Wells

| # | Battle | What I would change |
|---|---|---|
| 1 | The Caravan Road | Let me watch one complete cycle from mining to a visible group advance. Remove stale Dig in and NEW prompts. Land the camera on the last push. End with the Archer reveal. |
| 2 | The Ridge Road | The name Hold is used for a command and the objective. Show a spring boundary, who counts inside, and why the cumulative 60-second timer is advancing or stopped. Let me drag the first flag there during the lesson. |
| 3 | The Oasis Raid | Teach lighting before dousing. Show four persistent flames, the threatened one, and its six-second danger countdown. Explain when archers cannot see a target. Delay the Shelter lesson until miners are at risk. |
| 4 | The Salt Flats | Give the crest a salt-white material and a brief range comparison on occupation. Introduce a useful first research choice after the terrain is understood. End by presenting the two fronts. |

### Act II · The Persian Front

| # | Battle | What I would change |
|---|---|---|
| 5 | Among the Reeds | Teach the narrow dry rise and bracing in separate beats. Show a visible block count toward 30. Make the first elephant entrance clear even if the camera is home. |
| 6 | The Sword Arrives | Put the survival bargain on screen, make Command practical immediately, and give the player a role in finishing the rescue. Let the outcome celebrate time bought for the column. |
| 7 | The Chains | Track broken blocks out of three required, with five visible. Give exhaustion a gait and an icon as well as amber. Show the first successful reversal before introducing another control. |
| 8 | Walaja | Show hidden rider strength versus pressure on the line. Label the scenario signal **Spring trap** throughout. Report the actual strength and how the 25-second honour went. |
| 9 | The Bridge | Use six individual column markers with safe, exposed and lost states. Mark four required and five for the honour. Let me jump to the most exposed group. |
| 10 | Day of the Elephants | Give the three phases distinct sight and sound cues. Time Rally teaching to a useful decision. Let a muted player see exactly why the elephants’ behavior changed. |
| 11 | The White Palace | Show the earthwork and palace as distinct obstacles. Make the siege share honour inspectable while playing. End with an act-scale view of the crossing. |

### Act III · The Byzantine Front

| # | Battle | What I would change |
|---|---|---|
| 12 | The Black City | Support direct entry from Act I. Introduce the enemy’s packed ranks and the new unit first. Offer a short catch-up for skipped controls. Make Bosra visually distinct from the later lava trilogy. |
| 13 | Ajnadayn | Give the duel its own readable marker and a moment of space around the participants. Explain what qualifies for the honour and why a near miss did not count. |
| 14 | Khawlah's Charge | Mark the transition from reaching the prisoners to getting them home. Put the safe route and surviving count ahead of the new Vanguard lesson during the reversal. |
| 15 | Fihl | Before the dikes break, draw the future waterline and indicate how soon it changes. Afterward, show the consequence of staying on the low ground and both mud honours. |
| 16 | The Winter Pass | Make the five-minute wait a sequence of wagon-specific decisions. Preview the departure lane shortly before the pass opens. Celebrate the second wagon home. |
| 17 | The Yarmouk | Make the ridge a recognizable landmark across the phases. Mark the 60% enemy wall threshold for early relief. Let the report connect my pressure to Khalid’s arrival. |
| 18 | Jerusalem | Lead with three road posts and the city’s resolve. Explain when the relief can retake posts. Visually distinguish city resolve from my horn resource. Give terms an ending distinct from collapse. |

### Act IV · The Ifrit

| # | Battle | What I would change |
|---|---|---|
| 19 | The Desert March | Make water the dominant timer. Preview how one more recruit changes endurance. Defer Forge mastery until I open the Forge. Introduce the transition into legend explicitly. |
| 20 | Out of the Ash | Start with a damaged, recognizable landmark from the opening act. Give the first Ghul a silhouette reveal in the ash. Keep the ridge readable against smoke. |
| 21 | The Obsidian Gate | Let the Sapper make a visible change to one named obstacle. Replace the repeated two-Ghul bonus with a goal about opening the route or protecting engineers. |
| 22 | Throne of the Ifrit | Give the boss a recognizable silhouette, a clear warning before major effects and a visible two-minute bonus window. End the tale with a quiet return to the wells and a Grand Muster preview where eligible. |

### Act V · The Road to Nahavand

| # | Battle | What I would change |
|---|---|---|
| 23 | The Trenches of Jalula | Distinguish this rescue from Khawlah’s through a clearly staged crossing, detour or safe return window for each group. Mark the minimum two versus all three. |
| 24 | Hulwan Pass | Make the Standard-Bearer’s influence inspectable. Show its reach and an unmistakable change when the line leaves it. Avoid making every nearby soldier wear another badge. |
| 25 | Nahavand | Divide the plan into **Be seen → Draw eight past the marker → Break their army**. Keep the marker visible offscreen. Pause competing commentary for the change of command so it reads as a story event. |
| 26 | The Gates of Isfahan | Give the Horse Archer room to demonstrate automatic movement. Show why it yields ground and how it differs from a Camel Rider. Test against a player who interprets retreat as disobedience. |
| 27 | The Elburz Road | Give each of the two earthworks a distinct silhouette and progress state. Use the return of chained troops as an intentional recall of battle 7. Replace a generic timer with a terrain-specific optional goal. |

### Act VI · The Nile

| # | Battle | What I would change |
|---|---|---|
| 28 | The Gate of Egypt | Introduce the Nile with a near-field canal crossing or distinctive road marker. Show the numerical contest for the road and give the 90-second hold a midpoint event. |
| 29 | Heliopolis | Make ridge possession visibly affect the timing decision, distinguishing the ambush from Walaja. Explain the trade-off before I press the signal. |
| 30 | The Walls of Babylon | Give each ram a persistent condition marker and destination. Clarify that two arrivals decide the mission. Stop presenting the protected section of wall as available damage. |
| 31 | Alexandria | Introduce shore signals, ships and the Heavy Ballista in sequence. Link each captured tower to the fleet’s response. Test that the harbor remains readable in dust and on phone. |
| 32 | The Archers of Dongola | Keep five minutes to talks. Give me responsibility for protecting a marked part of the camp after help arrives. Replace the conventional enemy health emphasis with time, camp status and the 40-block bonus. |

### Act VII · The Western Frontier

| # | Battle | What I would change |
|---|---|---|
| 33 | Barqa | Give this return to wells a different decision, such as waiting out the storm versus moving during a short relief window. Surface the cost before the choice. Re-run seed 5 for long inactivity. |
| 34 | Walls of Tripoli | Differentiate the port from Alexandria through shoreline art, surf and signal timing. Make silencing the fleet a visible accomplishment even on the regular mission. |
| 35 | Sufetula | Stage Gregory’s appearance around a recognizable change in the coalition. Use a distinct standard and formation response. Make the moment matter beyond one commander counter. |
| 36 | The Atlas Pass | Distinguish a narrow mountain saddle from Juniper Heights with cold light, cliffs and wind. Explain why the hold can stop. Reward retaining the pass through a meaningful reversal. |

### Act VIII · Beyond the Oxus

| # | Battle | What I would change |
|---|---|---|
| 37 | The Works of Nishapur | Make the two defensive lines visually different and label the breach states. Promote an engineering honour. Reuse the no-Forge trial as a clear mastery test after victory. |
| 38 | Oasis of Merv | Replace generic protection language with three distinct caravan markers, visible departure times and a route home. Give each rescue a small payoff. |
| 39 | The Oxus Crossing | Make the river crossing the subject. Show the narrowing lane and movement change as the snowmelt rises. Replace one repeated endgame honour with a crossing-specific task. |
| 40 | Balkh, the Edge of the World | Close the campaign with a decision that recalls an earlier lesson. The last reserve is scheduled at 315 s. All five sampled runs ended before it could appear. If it is essential, trigger it from progress with fair warning. If it is a fallback for long games, let a fast victory celebrate beating it. Give the ending its own scene and goals. |

## Other modes and long-term play

### Turn the results into a reason to play again

On my first normal-speed victory at 1280 × 720, the result card opened with three stars against its top edge. **Victory was above the visible area and Next battle below it.** The graph, numbers, soldier story and unlocks are individually useful. Together they bury the outcome.

On a separate defeat, the screen put “Victory” directly under “Defeat,” said “3 of at most 0,” counted 45 soldiers raised and 47 lost without explaining starting units, and suggested Mangonels in a battle with only Miners and Swordsmen. The default practice recommendation was Hold the Line. As a new player, I would reasonably conclude I had overlooked a menu.

**Proposed first screen, using the actual normal-speed win**

```text
THE CARAVAN ROAD                               1:48
Victory                                        ★★★
Your walls held. A Swordsman survived with four kills.

No miners lost                          Under 7:00 ✓
New unit · Archer             Next lesson · Hold

[Battle report]        [Campaign]        [Next battle ›]
```

- Pin the verdict and one primary action. Give Retry the same prominence after defeat. Put Report, Retry, Watch replay, sharing, history and full unlock details one layer deeper as needed. Reset scroll explicitly and focus without scrolling the header out of sight.
- Use natural result language. **No miners lost**, **3 miners lost · goal 0**, **1:48 · target 7:00**. Show a previously earned star in a distinct style and explain that the best honours carry across attempts. Use “survived” and “lost” consistently, including initial units and reinforcements.
- Rank one piece of advice by the loss condition, current objective, available roster and observed behavior. If a player never saw the front, offer the camera shortcut. If the last protected wagon fell, show the time and place. Never state a guessed cause as fact. Practising from defeat should return to that exact mission, difficulty and chosen lineup.
- Give the army-strength graph a meaningful label, patterned lines and a text summary. It measures combat power weighted by remaining health. Tiny 9 px time labels and an unexplained gold line are poor teachers. Select the decisive event, then offer **Watch from here** with a short lead-in once replay accuracy is fixed.
- Lead with something personal. The existing best-soldier sentence is better than another number. Attach a unit portrait and, where eligible, show the exact path into the Retinue. Give new colors a preview with **Try in Armoury**.

### Give each mode a clear reason to exist

| Mode | Friction | Change worth shipping |
|---|---|---|
| Skirmish | Quick setup hides saved rules and the player’s army. My completed campaign profile still saw advice to finish the first campaign battles. | Summarize every non-default choice before launch. Offer Reset to standard, a remembered setup and a compact enemy style preview. Keep the three fast choices. Give new players a choice of learned controls or all controls. |
| Lineup | “7 of 7” plus eight portraits, and a dim pool, can read as locked content. Changing a unit involves removal, reselection and a possible hotkey change. | Label the fixed Miner separately. Allow selecting a slot and comparing replacements directly. Show cost, population, role, useful pairings and what capability I would lose. Preserve the slot when swapping. |
| Rules | In a seed 7 Skirmish with Lancer, Horse Archer and Swordsman selected, No cavalry left the Lancer in the supplied lineup but locked its training. Horse Archer still trained. | Decide whether this means no Camel Riders or no mounted units. Make name, description, permitted roster and cards agree. Warn before starting with an invalid or empty combat lineup. Test every faction and preset combination. |
| Daily | The seed is more prominent than how to score. The 12-place Small vanguard rule competes with the ordinary population limit. Controls depend on campaign progress and Show every control. | Show the three scoring criteria before play, including the 50% fortress and 12-minute thresholds. Give all entrants the same available commands. Show the special cap separately. Offer one comparison with my best attempt, the UTC reset in my local time and an optional share summary without a wall of code. |
| Last Stand | The red opposing-fort bar becomes a wave countdown. At 844 × 340 I saw a filling red bar without its timer label. “Wave reached” can also be one higher than the saved cleared-wave record. | Replace the bar with **Wave 6 · 4 left · next 18 s** and a preview of the relevant threat. Label records as waves cleared. Show the next supply milestone, already owned relics and what each choice changes. Consider a checkpoint only between completed solo waves. |
| Grand Muster | “Any unit from any side” suggests the entire Chronicle. The actual pool has 14 combat types. The 3-battle expedition has a fixed route despite nearby field and enemy choices. | State exactly which units are draftable. Put Single battle versus Expedition first. In Expedition, show Red Wadi → Euphrates → Damascus and suppress choices that do not affect the stages. Preview carried veterans and losses. |
| Heroic and Challenge | Sixteen trials live under the act lists. An alternate ruleset is easy to forget after the briefing. | Reveal both at act completion, offer a filter for unfinished trials, pin the exceptional rule while playing, and show best time and the specific failed constraint afterward. |
| War Council | Many strategic choices arrive together after Balkh. The single summary can obscure how a doctrine or veteran changed the game. | Offer a recommended first run with one optional difference and a visible return to default. Show the effects of doctrine, gambit and veterans separately. Warn when a custom lineup makes a chosen honour impractical. Explain if Expedition veterans can open the Council early through the existing-save condition. |
| Armoury | A full-color preview is attractive, but it does not tell me if I can still read my side at battle scale. | Add a one-tap small-scale preview against the current opponent on sand, snow and night. Let me compare locked rewards, track one goal and reset only the preview. Add a high-contrast ally marker independent of cosmetics. |
| Chronicle | One of the best pieces of art is tucked away. On an all-won profile the war map selected battle 22, with the timeline showing its opening entries. Several pins shared space. | Open on the last played or selected entry, keep map and list synchronized, cluster close points and make the list a complete alternative. Use the map between acts. Add a newly discovered filter, search by name or role, and a path back to the battle that introduced each entry. |

**Balance interpretation.** The bundled Skirmish autoplayer won 18/18 against Recruit, 13/18 against Soldier, 6/18 against Veteran and 9/18 against Conqueror. Against outlaws it went from 0/3 on Veteran to 3/3 on Conqueror. This is a reason to sample more seeds and compare builds, not evidence that one difficulty is universally easier. Pair seeds and maps, log opening decisions and time to first meaningful contact, and include casual players before changing income or combat multipliers. The script’s first-hit metric is fortress damage, which can miss minutes of midfield fighting.

## Sound, speech and music

The recorded lines and the pairing of the speaker’s language with English are among the game’s strongest identity choices. Preserve the existing separate volume controls, mono option, environmental beds, faction scores, speech ducking and skip.

**A reproducible audio fault.** In battle 1 I paused just after the recording ended, during the subtitle tail. The clip lasted about 11.075 s. After resuming, the speech clock stayed at 11.199 s while battle time advanced for another 3.6 s. The overlay and audio ducking remained until I pressed Enter. In `src/audio.mjs`, `playVoice.resume` returns when elapsed time is beyond the buffer. In `src/main.mjs`, `updateSpeech` still waits for that frozen time to reach the end of the caption tail.

- Let completed audio hand the remaining caption time to a resumable clock. Test pausing before, during and just after the last word, changing tabs while a line loads, and skipping into another line. Verify the mix returns to normal once.
- Offer **Full performance**, **Short captions** and **Off** independently of volume. A muted player may want the whole sentence immediately. Keep the speaker’s language optional on a phone. A player who reads quickly should not have to wait for the last word to learn the instruction.
- Preload the next likely line with its mission if appropriate. On slow connections, avoid advancing subtitles, starting the voice late and resetting the text clock. Protect a critical objective cue even while a commander speaks. Move long responses to safe pauses.
- Use a small consistent sound vocabulary for completed training, a blocked purchase, a changing objective, an offscreen threat and a filled horn. Give each a visual equivalent. If the same alert repeats, refresh its marker and suppress duplicate audio. Make a commander entrance sound different from an order the player can issue.
- Review the busiest moments with earbuds, a single phone speaker, mono and quiet volume. Prioritize readability of the voice, avoid a cluster of repeated impacts obscuring the horn, and let the score breathe after a decisive reversal. Reprise an act’s theme in the report. Test loop seams and fatigue over a long Last Stand.
- All 98 manifest clips decoded in the browser. First-channel, whole-clip RMS measured roughly −16.0 to −13.7 dBFS. That is a useful technical baseline. Perceived loudness, pronunciation, translation and the live mix still need human listening review.

## Reliability and player trust

### Make input predictable

| Reproduction | What happened | Required behavior |
|---|---|---|
| Focus Read more on the first briefing, then press Enter. | Play began. The global briefing handler activates Begin for Enter, Space and Escape. | Let the focused button handle activation. Escape backs out or closes the top layer. Only an explicit Begin action starts the fight. |
| Pause in battle 1 and press 1. Tab repeatedly. | Gold changed from about 300 to 250 and the Miner queue grew while the clock stayed still. Focus reached the underlying sound button. | Contain focus, make the covered view inert and restore focus on close. If tactical planning is intended, design it as a visible, equally accessible mode. |
| With a simulated standard controller on battle 1, press D-pad Up, then Back. Close Forge and press Start twice. | The hidden Hold command and Forge worked. Start paused, but another Start could not resume. | Poll navigation while paused and use one permission check for keyboard, pointer, touch and controller. Let the pad navigate results, lessons, choices and menus or clearly state where it is unsupported. |
| Enter a battle upright at 390 × 844. | The rotate overlay correctly stopped play but covered the entire briefing with no visible exit. | Warn before committing, provide **Back to campaign** on the overlay and make returning to landscape safe. Test rotation lock, incoming calls and standalone mode. |
| Remap a battle key and check How to play. | Some quick cards use literal Q/E, W, G, C, H/J/K strings. Formation and Flank are grouped under battle 7 despite Formation arriving in 5. | Generate labels and unlock times from the same bindings and Field School definitions as the dock. Use the last active device’s vocabulary. |

Additional accessibility work should start with full keyboard and screen-reader paths through the menus, a concise text view of the current battlefield on pause and optional spoken alerts for material changes. Do not flood a live region with gold ticks. Keep objective state legible without red versus green or audio. Test visible focus, switch-style sequential navigation, large text, one-handed touch and reduced motion. Distinguish these goals from claiming complete nonvisual real-time play.

Restart and Leave are adjacent, immediate actions. Preserve fast retry after a loss. During a long live battle or Expedition, offer a small contextual confirmation with **Keep playing** focused, or recoverable suspension. An accidental tap should not discard a twenty-minute run.

### Give replays a trustworthy beginning and end

**Browser reproduction.** A normal-speed opening victory ended at 108.98 simulation seconds. The saved log reported 111 seconds and tick 6,684. `verifyReplay` stopped at tick 6,539 and returned `matches: false`, also with victory. I reproduced the mismatch in a second, accelerated win. These results do not establish that every previous command diverged. The final tick alone is enough to change the checksum.

- `Game.step` advances time during the end presentation. `showResult` calls `ReplayRecorder.finish` afterward. `ReplayPlayer.stepOne` can stop immediately after a terminal state with no more commands. Freeze a canonical record at the end of the deciding simulation step. Drive presentation separately and derive time, stars, replay and receipt from one result. Test normal and reduced motion.
- Cover real input routes. The floating training chip calls `cancel('player', type)` directly. The card uses `sendOrRun`. Route both through the same local-team command system. Verify recorded cancellations, direct command, aimed actions, upgrades, surrender or exit and Last Stand supplies.
- Retrying a completed replay in my accelerated run reopened a briefing with the already victorious game at about 109 seconds and no active replay. `startBattle(S.cfg)` reuses the old playback game. Split **Watch again**, **Play this setup** and **Exit**. Playback must never present new unlocks, apply a second relic choice, advance records or grant achievements. Explicitly test watching a shared late-game replay on a fresh save.
- Show a plain-language status such as **Result matches recording** only after comparison. Label older or incompatible rulesets. Provide copyable diagnostics on request. A checksum by itself means little to a player.
- The local list keeps five replays and silently skips codes over 48,000 characters. Explain the limit, report failed saves and allow exporting or pinning a favorite before eviction. The existing backup exports progress and settings only. Say whether recordings are included and offer a separate export if necessary.
- Once accurate, add seeking between key moments, a camera toggle, a compact event list and a way to hide the HUD. Use periodic snapshots or deterministic resimulation for seeking. Check that replay controls do not cover training chips.

### Make multiplayer understandable from both seats

**Menu inspection and code review only.** I did not play a live remote match. Test these issues in two independent browser profiles and on two devices before claiming a fix.

1. The hub promises “one link.” The actual exchange involves an offer and a reply. Replace “Zero-server P2P WebRTC lockstep” with a player outcome. Offer **Create game** and **Join game** first. Hide the host’s map grid from joiners. Show one current step, a copy fallback, an obvious connection state and an exit after failure. Keep network terms under diagnostics.
2. In `src/net/lockstep.mjs`, the 1v1 guest is the enemy team. `showResult` inverts the verdict, but `Game.snapshotScore` uses player, and the report, ace, fortress warning, cavalry check and some affordability/cap checks also use player explicitly. Use one local perspective for all labels and statistics. Keep physical left and right positions stable. Test a guest victory where the two sides have deliberately different gold, kills, losses and surviving units.
3. `visibilitychange` can pause a connected client. The other side waits for input. Communicate **Opponent paused**, **Reconnecting** and **Match ended** separately. Agree on a timeout, resume handshake and mutually accepted rematch. Do not run the solo restart path on a shared session. Replace a fleeting disconnect toast with an actionable state.
4. Co-op shares the treasury, stance and selected soldier. Surface the partner’s last order and add a lightweight ping. Show which player is currently commanding and when a purchase was actually accepted. Make simultaneous spending and competing orders comprehensible.
5. Trace a third-wave relic choice on both clients. Each local modal can submit a command, and `applyRelic` applies the effect when called. Define one shared award per milestone, vote or choose an owner, and resolve it exactly once. Synchronize any new card on both screens. Test duplicate selections, different selections and disconnect mid-choice.

### Protect saves and offline play

**Cold offline startup failed.** I let a clean localhost visit install and activate its service worker. I retained service-worker Cache Storage, set Chromium offline, cleared the ordinary HTTP cache in that temporary profile, and reloaded. It remained on “Preparing the battlefield…” with no active screen. Two required scripts, `src/fieldschool.mjs` and `src/render/text.mjs`, were absent from the cached shell. Both failed to load. Several HUD images were also unavailable.

- Generate the shell list from the production module graph in `scripts/build.mjs`. Include the essential first-screen and control art. Verify the initial install before offering offline readiness. Add a startup timeout with a readable recovery message and retry even if the main module never executes.
- `sw.js` uses cache-first media, while the build ID covers HTML and source code. Include asset revisions in versioning so an art-only release reaches returning players. Keep one consistent build through a battle. Present an update at a safe menu boundary.
- The idle title requested 107 asset resources totaling 10,467,014 encoded body bytes, plus 34 source resources totaling 1,530,319 bytes on the local server in one clean run. This is a warm-up observation, not a measurement of initial blocking traffic or hosted load time. The renderer already respects Save-Data. Prefer the current and next encounter first, then idle prefetch with an optional **Download for offline play** action showing size and completion.
- Backups have a version and confirmation, which are good. Validate nested values and nulls, stage both writes, confirm success before “Backup restored,” and keep a rollback copy until a clean reload. Today the import path ignores the boolean return from both storage writes. Test quota failure halfway through, old saves, cancelled imports and a fresh profile.
- Reset text should name what changes. The current progress reset also clears trials, Daily records, veteran history and medals. Explain retained cosmetics and mode unlocks. Offer a backup before reset. Keep campaign, replay and device preferences independently recoverable.
- Consider one solo suspension slot after replay determinism is reliable. Capture the ruleset, seed, commands and exact tick. Tell me if resuming after an update is impossible. Avoid overturning an existing save silently.

### Performance and production quality

- Establish real-device baselines on a modest phone, a laptop with integrated graphics and a high-DPI display. Measure time to usable Start, first order response, the worst 1% of frames, memory after repeated restarts and time spent at reduced quality. Headless Chromium cannot settle these questions.
- Stress-test a 40-unit overlap, burning fortress, heavy weather, full training queue and speech together. Prioritize input, silhouettes, markers and objective timing before ambient grass, particles and post-processing. Check that the existing automatic quality control recovers without cycling.
- Compare wall time against the game clock during sustained slow frames. `frame` clamps delta to 50 ms. A slow device can stretch a timed mission. Keep the fixed-step outcome consistent and use bounded recovery. Never skip a required command to keep up.
- Give each visible surface one authority. Separate the lesson state, message scheduling, local-team presentation and immutable battle result from the large `src/main.mjs` as these fixes land. Consolidate compact HUD rules in `src/styles.css`. Avoid a broad engine rewrite. Protect deterministic saves and replays before moving simulation code.

## Delivery and playtesting

### Recommended release sequence

| Pass | Deliverable | Exit check |
|---|---|---|
| A · Trust | Fix modal input, speech resume, cold offline boot, restore failure and replay end state. Resolve guest perspective and shared rewards before promoting multiplayer. | Reproduce each issue on the old build. Add a failing check, fix it and keep the check. Verify an existing save still opens. |
| B · The first two battles | One briefing, state-aware prompts, first contact camera, named training cards, clear Hold lesson and compact report. | A new player on mouse and a new player on touch can complete the loop, locate the front, move the banner and explain the result unaided. |
| C · A full army | Rebuild the dense dock and message priorities, then test portraits, command, horn, Forge and terrain across battles 10, 19, 25 and 40. | No essential overlaps at low gold or 140% text. Players can identify a unit, queue it, cancel it, give an order and relocate the objective. |
| D · Agency | Test the Act I fork, crisis relief and long stalls. Retune only where information alone is insufficient. | Repeat the named seeds, runs without input and both campaign routes. Confirm Story still feels welcoming and Normal rewards active decisions. |
| E · Emotional finish | Improve act transitions, regional foregrounds, hero and objective animation, the Chronicle and the finale. | Players can recall a specific place, decision and consequence from the previous act. A non-destruction win has its own payoff. |
| F · Reasons to return | Add a meaningful short session through Daily, a clear Expedition route, better postgame choices and reliable replay navigation. | A returning player can choose a goal, understand its rules and find yesterday’s result without instructions. |

**If there is only time for one playable demonstration**, build the first two battles end to end, then put the same HUD into the opening minute of Balkh. The first test reveals whether it teaches. The second reveals whether it scales. Review both at actual phone size.

### Human playtest script

Recruit a mix of strategy newcomers, returning stick-strategy players and experienced strategy players. Include touch-first players and people who use larger text or alternative input. Run an initial round with roughly six to eight people, revise, then repeat with fresh participants. Treat small samples as diagnostic. Ask before recording and keep observations local where practical.

| Task without coaching | Watch for | Proposed success signal |
|---|---|---|
| Start fresh and win or lose once. | Time to first intentional spend, repeated reading, misunderstood currency, camera left at home. | At least 5 of 6 can explain the goal and find the front without being told. |
| Try The Ridge Road. | Drag discovery, accidental Attack, confusion about which side controls the spring. | At least 5 of 6 can move the banner and explain why time is or is not accumulating. |
| Lose a beacon, then recover it. | Does the player understand darkness, the responsible unit and where to intervene? | The player can name a next action within ten seconds of the warning. |
| Choose either front after Act I. | Which unavailable or unexplained actions do they look for? | Both routes are comprehensible. No required control appears without a discoverable explanation. |
| Use a prepared late save at low gold. | Wrong purchase, accidental cancellation, icon confusion, lost objective, inability to find the horn. | At least 5 of 6 identify the requested unit, its price and the current objective within five seconds each. |
| Resume after a phone interruption, watch a replay, then choose another mode. | Lost speech, focus, state, hidden exit, mistaken shared rewards. | No state loss or unintentional action. The participant can tell playback from a new attempt. |
| Return the next day. | What scene, decision or character do they remember? What would they voluntarily replay? | Record their words before offering prompts. Use these to choose the next art and design investment. |

### Regression checks to keep

- [ ] Check desktop 1440 × 900, laptop 1366 × 768 and 1280 × 720, tablet 768 × 1024, phone 844 × 390 and 844 × 340, portrait 390 × 844, small 360 × 640 and one narrow landscape device with safe-area insets.
- [ ] Exercise fresh, after Act I, alternate-front, late, completed, migrated and remapped profiles. Include a fresh default-motion run, 140% text, reduced motion, mute, slow loading and degraded graphics.
- [ ] Measure actual name visibility, accessible names, timer versus price, scroll reachability, nested touch targets, current objective versus every visible overlay, result heading and primary action together. A hidden element with zero dimensions must not pass a legibility test.
- [ ] Run the normal-speed purchase-during-speech path, a first loss, a first three-star result, a trial loss, a Daily win and wave-three supply. Compare live, saved and replayed outcomes. Confirm opening and leaving menus cannot change the match through obscured inputs.
- [ ] Track time to first purchase, first contact, first decision after a setback, first meaningful objective progress and time spent without progress. Keep campaign display numbers beside stable save IDs in balance reports. Round seconds before formatting to avoid values like 14:60.
- [ ] Test close/reopen after an asset-only update, offline after first install, full storage, interrupted import, session disconnection and two different co-op choices. Keep a known good older save and replay fixture.
- [ ] Use screenshots at real display size for layout and real devices for input latency, legibility, memory, sound and long-session comfort. Include Safari/iOS, Android Chrome and another desktop browser.

## Evidence and limits

This is a player-oriented design and quality review of the current game, not the archived prototype. It combines direct observations, implementation review, automated experiments and suggested changes. I used isolated browser profiles and the local production preview. The preview copies matched the working source, assets and primary HTML byte for byte. No game code or existing player save was changed.

| Evidence | Coverage and interpretation |
|---|---|
| Browser play | Headless Chromium 156. Normal-speed first battle from a fresh profile through victory, an accelerated defeat and additional accelerated wins and replay checks. At 1:04 of the normal-speed run I had five miners, Attack selected and the original Dig in prompt. It was the only tip in that run’s history. |
| Other screens | Inspected menus, campaign paths, mode setup, Chronicle, Armoury, settings, briefings, results and selected battle states. Used prepared progression and simulation advances for later scenes including battles 2, 3, 6, 10, 19, 25, 32, 40 and Last Stand. Fast-forwarded scenes inform layout and state critique, not animation cadence. |
| Existing tests | `node --test --test-reporter=dot` passed 170 tests. `node --test --test-reporter=spec ui-tests/menus.mjs` passed 193 checks in 14 suites. The browser suite covers seven sizes with veteran and fresh fixtures. It uses reduced motion and generally disables tips and speeches, with dedicated exceptions. The additional probes varied timing, gold, focus and progression. |
| Campaign sweep | `node scripts/balance.mjs campaign 5 900` ran 200 automated battles, seeds 1–5 across 40 missions. 187 victories, 11 defeats and 2 still playing at 900 seconds. Ran the two long cases again to a higher cap. The bundled player uses a Veteran AI configuration. These are repeatable simulation probes, never human win rates. |
| Additional campaign probes | Compared seven purchase and attack policies over ten seeds each in battle 1. Once per simulated second buy toward the miner target including queued miners, then queue affordable Swordsmen. Attack once at the ready-unit threshold. Separately, run the normal campaign simulation without player AI or commands on seeds 1–3 for 16 selected missions, capped at 700 seconds. The no-input wins highlighted above are for battles 6 and 32. |
| Skirmish | `node scripts/balance.mjs 3 900` ran 72 automated matches across six factions and four commander tiers with varying maps. Three samples per pairing can reveal an anomaly but cannot establish overall balance. |
| Boundaries | No recruited user study, physical controller or phone ergonomics test, remote multiplayer session, speaker listening panel, independent historical verification or full manual completion of every mission. Controller evidence used simulated gamepad input. Deployment, hardware performance and network quality still need field testing. |

**Where to start in the project.** `index.html`, `src/styles.css` and `src/main.mjs` own the player-facing flow. `src/fieldschool.mjs`, `src/data.mjs`, `src/honours.mjs`, `src/trials.mjs` and `src/challenges.mjs` define progression and rules. Trace outcomes through `src/sim/game.mjs`, `ai.mjs`, `objectives.mjs` and `features.mjs` in the same directory. Review `src/render/`, `assets/art/`, `src/audio.mjs`, `src/speeches.mjs` and `src/voice-manifest.mjs` together for presentation. Keep the browser and deterministic tests coupled to the player-visible behavior.

The standard I would use for the next release is simple. After a fight, can I point to the place on the field where my decision changed the outcome? If I can, the art, controls and simulation are finally telling the same story.
