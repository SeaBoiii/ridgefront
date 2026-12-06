# Claude's independent review (written before reading Codex's)

Measurements (autoplayer on the player side, 0.1 s ticks, 15-minute cap):
- Skirmish, 6 seeds per difficulty: Recruit W6 L0, avg 272 s; Soldier W5 L1, 363 s; Veteran W5 L0 T1 (one 15-min stalemate), 600 s; Conqueror W2 L4, 498 s.
- Longest stretch with no damage to either citadel: 203 s (Recruit) to 523 s (Veteran) on average. First citadel damage usually comes 3-4 minutes in.
- Campaign, 3 seeds per battle: every battle 3/3 except battle 3 Among the Reeds (1/3, two 15-min stalemates: the army melts by 6 min, then neither side can break the other) and 11 The Winter Pass (2/3). Most wins end with the player's citadel untouched (100%).
- Performance (headless Chromium, 1440x900): 60 fps at the start; ~120 extra soldiers in one melee: 40 fps average, p95 33 ms.
- Loading: 1.3 s to the title, but 8.5 MB in 105 requests before the first click (every backdrop, prop and sound). Source art 9.9 MB, audio 2.2 MB. The build copies into dist/ without cleaning it (stale 4 MB PNGs were left in my local dist).
- Phones: landscape works; portrait cuts the order buttons off and the camera shows only the citadel. Tips say "Press 1" on a touchscreen.
- Accessibility: shake slider, speed setting, team markers, status symbols exist. Missing: key remapping (all keys hard-coded), text size, a no-flash option (white flash and red vignette on hits), colour-blind check of team colours against chosen palettes.
- Code: main.mjs is 2,961 lines; files mix CRLF and LF (no .editorconfig); CI runs tests before deploying.

Recommendations (impact / effort):
1. Stalemate breaker (high/M): an announced escalation after ~8 minutes ("the war drums": both sides earn more, towers weaken, siege hits harder), and a campaign fallback ("the enemy's resolve breaks"). Precedent: Clash Royale's double elixir and sudden death. Fixes battle 3 and the Veteran timeouts.
2. Faster opening (high/S-M): first contact by ~60-90 s in skirmish; start with one more miner or more gold, or a contested middle vein with an early objective.
3. Re-tune battle 3 (high/S): the first battle where blades meet a braced spear line; give two starting Archers, soften the 70 s war band, and add a tip that Spearmen stop blades.
4. Campaign difficulty choice (high/M): Story / Normal / Hard per battle, Hard worth a badge; most battles end with the citadel untouched for a competent player, while battle 3 walls new ones.
5. Hit-stop and impact framing (medium/S): 40-80 ms freeze on a charged hit, elephant smash, Heavy Stone, champion's kill and citadel breach; distinct shake per event. Vlambeer's screenshake talk.
6. Big-fight performance (high/M): cache static rig parts, batch shadows and markers, cap particles under load, an automatic quality step when frame time passes ~20 ms.
7. Lazy loading (medium/S-M): load the chosen map's backdrop, props and sounds when a battle starts; keep the title to its own art. Clean dist/ in the build.
8. Phone support (high/M): a portrait "turn your device" overlay or a portrait layout; touch wording in tips ("Tap"); bigger hit targets.
9. Battle report (medium/M): a strength/gold graph over time, key moments (first breach, hero arrival, Forge projects), the soldier with most kills. Makes battles memorable and teaches.
10. Save export/import (medium/S): 19 battles of progress live only in localStorage.
11. Accessibility basics (medium/S-M): key remapping, text scale, no-flash toggle, colour-blind check (and warn when a palette is close to the enemy's colours).
12. Music variety (medium/M): per-act or per-faction variations of the synthesised score, victory/defeat stingers, ducking on big moments.
13. Code health (low/M): split main.mjs (HUD, Forge, menus, battle loop), add .editorconfig for line endings, keep tests in CI.

Things not to do: more units before the roster's counters are readable; monetisation-style timers; a mandatory long tutorial.
