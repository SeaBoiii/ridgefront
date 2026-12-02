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
| `P` or `Esc` | Pause or resume |
| Owned outpost | Select its flag or rally button to deploy new recruits there |

All battle commands also have onscreen buttons. If you lose your rally outpost, the army trains reinforcements at the home keep.

## Run and verify

Install Node.js 22 or later. The project uses native ES modules and Canvas 2D, with no app dependencies.

```sh
npm test
npm run preview
```

Open the URL printed by the preview server. `npm run build` stages the static site in `dist/`. GitHub Actions checks pull requests and deploys successful builds from `main` to GitHub Pages.

## Artwork

The three painted battlefields were generated with OpenAI's built-in image generation tool. The siege keeps, flags, and stick-figure animations are drawn in Canvas.

<details>
<summary>Battlefield art prompts</summary>

- `assets/iron-pass.jpg` — Create a wide landscape-format production background illustration for Ridgefront, an original browser strategy game. Paint a rugged mountain pass in layered ink and gouache for a side-view battlefield. Twilight with cool slate teal and dark pine ridges, muted copper glow behind the clouds, distant conifers and mist. The horizon and mountain peaks occupy the top two-thirds. Keep the center quiet and the lower quarter a dark, nearly level earthy strip suitable for overlaying a playable path and tiny units. Atmospheric perspective and fine hand-painted texture, with restrained contrast where gameplay will be overlaid. Landscape composition, as wide as possible. No characters, buildings, flags, lettering, borders, logos, or interface.
- `assets/fog-fen.jpg` — Create an ultra-wide landscape background for the tactical browser game Ridgefront. Paint a cool blue-green fen at misty dawn in layered ink and gouache. Side-view level battlefield, large pale fog bands, distant wetland silhouettes and weathered jagged rock, deep jade grasses and quiet steel-blue sky above. At about three-quarters image height a nearly level earthy track extends from left to right for animated characters to be added later. Keep the center quiet for interface overlays. Fine hand-painted texture and clear atmospheric perspective, muted and readable. Wide landscape around 3:1. No characters, structures, flags, lettering, logo, borders, or interface.
- `assets/cinder-pass.jpg` — Create an ultra-wide landscape background for the tactical browser game Ridgefront. Paint a dry volcanic mountain pass at amber dusk in layered ink and gouache. A distant dark caldera and broken basalt ridges rise behind drifting dust and lit clouds, with muted rust, slate, dark plum, and soft ochre. Side-on battlefield viewed across a nearly level dark earthy track taking the lower quarter, suitable for animated units later. Keep the center wide and quiet, use foreground rock sparingly at edges. Deliberately restrained, fine hand-painted texture and clear atmospheric perspective. Wide landscape around 3:1. No characters, buildings, flags, text, logo, borders, or interface.

</details>
