# Ridgefront

Ridgefront is an original 2D real-time strategy game set across three mountain battlefields. Recruit a mix of troops, capture outposts to increase supply, and rally reinforcements closer to the enemy keep.

[Play Ridgefront](https://seaboiii.github.io/ridgefront/)

## How to play

Use the tutorial to learn recruitment, orders, capture, and forward deployment. Skirmish offers three maps and Scout, Veteran, and Warden difficulty.

| Control | Action |
| --- | --- |
| `1` | Recruit a Runner for fast captures |
| `2` | Recruit a Guard to hold the line |
| `3` | Recruit a Slinger for ranged support |
| `4` | Recruit a Breaker for siege damage |
| `Q` / `W` / `E` | Advance / hold / retreat |
| `R` | Hire a worker. Each worker adds 1.1 supply per second |
| `F` | Sound the battle horn for 8 seconds of faster movement and attacks. It recharges in 45 seconds |
| `T` | Set a hold point by tapping the field or placing it with the slider |
| `P` or `Esc` | Pause or resume |
| Owned outpost | Select its flag or rally button to deploy new recruits there |

All battle commands also have onscreen buttons. If you lose your rally outpost, the army trains reinforcements at the home keep.

Open a unit card in the lobby to study its role, cost, and training time. A skirmish opponent can rush the flags, protect a line of Slingers, or bring a siege column. The battle report shows your troops trained, enemies defeated, captures, and supply earned. Winning times are saved in your browser for each map and difficulty.

## Run and verify

Install Node.js 22 or later. The project uses native ES modules and Canvas 2D, with no app dependencies.

```sh
npm test
npm run preview
```

Open the URL printed by the preview server. `npm run build` stages the static site in `dist/`. GitHub Actions checks pull requests and deploys successful builds from `main` to GitHub Pages.

## Artwork

The cover, unit portraits, painted battlefields, and fortifications use original artwork generated with OpenAI's image generation tool. Canvas draws the live battle, and Web Audio synthesizes the horn, unit impacts, and signals.

<details>
<summary>Art prompts</summary>

- `assets/frontier-cover.jpg` — Create an original key art painting for Ridgefront, a side-view stick-figure strategy browser game. Ultra-wide cinematic landscape exactly 3:1. In the RIGHT HALF of the image only, show a close group of three unmistakably stylized stick-figure fantasy expedition soldiers on a crag above a vast mountain valley: round smooth featureless dark heads, slender long angular black-ink limbs, practical jade-teal cloth, worn brass fittings, a battered geometric tall shield, a sling. The standing guard with a long streaming jade scarf dominates the right third, silhouetted against a large warm glowing crescent of setting sun. A slim triangular command pennant and tiny luminous amber outpost at the bend of the river far below convey the strategy game. The LEFT 48% must be a dark quiet atmospheric negative space of valley mist, with NO figures or structures there: will receive title and real buttons added by the game. Rich nuanced graphic gouache, screen-printed ink textures, extraordinary art direction and crisply shaped character outlines, deep petroleum blue/cyan mountains and coral rim lighting. In-world field poster rendered by a confident illustrator. Compose everything important inside central horizontal 75% of image height for wide cropping. No typography, lettering, numbers, logos, borders, controls, or watermark.
- `assets/runner.png`, `guard.png`, `slinger.png`, `breaker.png` — Production game art sprite atlas, transparent background. A single 2 by 2 regular grid, four wholly separate large isolated character illustrations for a premium original fantasy stick figure strategy game Ridgefront. Square image, exactly equal quadrants, EXTRA CLEAR transparent spacing along the vertical and horizontal centerlines. No shadows, panels, labels, lettering, frame or ground. Each illustrated unit fits entirely within its designated square quadrant including weapons and clothing, 12 percent transparent margins, facing right, full body from feet to head, strong expressive gesture, memorable black round featureless face, long angular dark charcoal stick limbs, confidently illustrated painterly screen-print textures, jade and warm brass gear with copper rim light. Upper LEFT: lean swift Runner with a short blade, light jade scarf and scout hood thrown back, stepping forward. Upper RIGHT: broad Guard with huge geometric shield bearing a simple jade diamond, iron kettle helm and short spear, firmly planted. Lower LEFT: Slinger in a pale amber hood winding up a clearly legible leather sling over one shoulder, copper pouch. Lower RIGHT: heavy Breaker lifting a massive blocky iron sledgehammer, copper plated pauldrons and rolled dark teal sleeves. Original designs, visually identifiable from silhouettes even at a small size. No recognizable existing characters. Background must be truly transparent, absolutely nothing painted between characters.
- `assets/structures-jade.webp`, `structures-ember.webp`, `structures-outpost.webp` — Illustration-story asset: Three ORIGINAL illustrated fortress sprites on one genuine transparent landscape PNG for a 2D side-view strategy game. Three equal-width columns with large transparent gutters; each sprite centered within its own third; no overlap. All three buildings roughly the same printed height, aligned to a flat baseline with complete foundations and vertical silhouettes, perspective straight on with a tiny visible side face. LEFT: the Jade Gate, a striking fortified timber-and-slate keep with a high steep gable of patinated teal tiles, gate flanked by stout stone towers and ivory capstones, lit window and small turquoise cloth accents. CENTER: the Ember Ward, a distinctly different darker basalt and rust-red keep with strong angular stepped square battlements, warm furnace gate, bronze braces and rust-red fabric. RIGHT: a smaller unclaimed square timber observation post with neutral natural wood, X bracing, short lean-to roof, stone footing and timber lookout platform. Refined painterly ink-on-gouache fantasy fieldbook art, carved lines, textured materials, broad areas of light and shadow, legible clean silhouettes at small size; a restricted earth and sage palette with warm lighting from upper left. All objects completely isolated on true transparent background. No scenery, ground plane or long cast shadows, no decorative frame, no title, text, labels, poles, flags or characters. Each building stands on its own short flat foundation so it can be layered over terrain.

- `assets/iron-pass.jpg` — Create a wide landscape-format production background illustration for Ridgefront, an original browser strategy game. Paint a rugged mountain pass in layered ink and gouache for a side-view battlefield. Twilight with cool slate teal and dark pine ridges, muted copper glow behind the clouds, distant conifers and mist. The horizon and mountain peaks occupy the top two-thirds. Keep the center quiet and the lower quarter a dark, nearly level earthy strip suitable for overlaying a playable path and tiny units. Atmospheric perspective and fine hand-painted texture, with restrained contrast where gameplay will be overlaid. Landscape composition, as wide as possible. No characters, buildings, flags, lettering, borders, logos, or interface.
- `assets/fog-fen.jpg` — Create an ultra-wide landscape background for the tactical browser game Ridgefront. Paint a cool blue-green fen at misty dawn in layered ink and gouache. Side-view level battlefield, large pale fog bands, distant wetland silhouettes and weathered jagged rock, deep jade grasses and quiet steel-blue sky above. At about three-quarters image height a nearly level earthy track extends from left to right for animated characters to be added later. Keep the center quiet for interface overlays. Fine hand-painted texture and clear atmospheric perspective, muted and readable. Wide landscape around 3:1. No characters, structures, flags, lettering, logo, borders, or interface.
- `assets/cinder-pass.jpg` — Create an ultra-wide landscape background for the tactical browser game Ridgefront. Paint a dry volcanic mountain pass at amber dusk in layered ink and gouache. A distant dark caldera and broken basalt ridges rise behind drifting dust and lit clouds, with muted rust, slate, dark plum, and soft ochre. Side-on battlefield viewed across a nearly level dark earthy track taking the lower quarter, suitable for animated units later. Keep the center wide and quiet, use foreground rock sparingly at edges. Deliberately restrained, fine hand-painted texture and clear atmospheric perspective. Wide landscape around 3:1. No characters, buildings, flags, text, logo, borders, or interface.

</details>
