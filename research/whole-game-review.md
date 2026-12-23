# The whole game, looked at afresh

December 2026. The game was played as a new player on a desktop and on a phone held sideways: first launch, the first battle, a night battle, victory, defeat and the campaign. What was weak, what others have learnt about it, and what changed.

## What was weak

| # | What a new player met | What changed |
| --- | --- | --- |
| 1 | The campaign was a list of names. Forty battles from the Atlas to the Oxus, and no sense of a journey | A painted map: each act's battles stand where they were fought, with the road between them, and a view of the whole road |
| 2 | The first instruction came 13 seconds in, in a corner, pointing at nothing. On a phone it covered your own citadel | It comes in two seconds, stands over the control it is about, and points at it. It goes when the thing is done |
| 3 | Lessons ran to thirty or forty words, read in the middle of a fight | Nine words at most. "More" opens the rest |
| 4 | A lesson covered the loudest warning in the game ("Raiders are going for your miners!") | Lessons sit by the dock, warnings in the sky |
| 5 | The battle's title ran into the commander's name as he began to speak | A commander who opens the battle has the sky to himself |
| 6 | Sky filled some 60% of the picture. Soldiers fought in a thin strip, in a heap | The camera stands closer, more so on wide phones. The field is deeper, so ranks stand apart, and nearer soldiers are drawn larger |
| 7 | On a 1280-pixel laptop the Attack button ran 41 pixels off the screen | Every order is inside the window at every width, and a test holds it there |
| 8 | Two small cards in a dock made for eight; NEW sat on the soldier's face, every battle | With few soldiers to train, each has a broad card. New is a strip above him, until you have trained him once |
| 9 | Victory buried its prize, a new soldier, in a line of small print, and ran on under the buttons | He steps up in his own frame, named, with what he is for. Goals on one side, the numbers on the other |
| 10 | "Rallied: your soldiers fight harder", said to a player with no soldiers. "Skip Enter", on a phone with no Enter key | Said only when true |
| 11 | The first briefing offered the bonus goals before the goal, and hid the rest on a phone | Goal first, and room for it |

## What others have learnt

**Teaching.** George Fan, on *Plants vs. Zombies* ([GDC 2012, reported by Game Developer](https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan)): blend the tutorial into the game; better to have the player do than read; get them to do the thing once and they understand it; spread the teaching out; keep messages out of the way and fitted to how the player is doing; and "there should be a maximum of eight words on the screen at any given moment". Ridgefront already spread its controls over ten battles. What it lacked was pointing, doing and brevity.

**Reading a fight at a glance.** Valve, on *Team Fortress 2* ([Stylization with a Purpose, GDC 2008](https://cdn.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf)): a character is read in order, team first (by colour), then class (by silhouette), then weapon, with the "highest contrast at chest level, where weapon is held". That order needs silhouettes that can be seen, and a heap of soldiers has one silhouette between them: hence the deeper field and the closer camera. Value contrast, more than hue, separates figures from ground ([How to reduce visual confusion in your game](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game)).

**Text.** Microsoft's [Xbox Accessibility Guideline 102](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102) asks for a contrast of 4.5:1 for text and 3:1 for large text.

**The map.** The Arabic atlas nearest to this story's own world is al-Idrisi's, made in Sicily in 1154. S. Maqbul Ahmad's catalogue ([*The History of Cartography* 2.1, chapter 7](https://www.press.uchicago.edu/books/hoc/HOC_V2_B1/HOC_VOLUME2_Book1_chapter7.pdf)) describes the manuscripts' colours: "ocean blue, waves white, mountains dark red bands, rivers green, cities with 'rosettes' of gold", and "towns are gold rosettes with red centers". His maps [put south at the top](https://blogs.loc.gov/maps/2022/01/al-idrisis-masterpiece-of-medieval-geography/); ours keeps north there, because today's players would misread it. It is a style borrowed from five centuries after the war, not a map its soldiers carried.

## Decided against

- **Using the painted war map for the campaign.** It is a fine picture (the Chronicle and the road between acts use it), but zoomed to one act it blurs, and its warm sands fight with the gold numbers. The two were compared side by side.
- **A closer camera at close range in every window.** On tall windows the sky is the only thing to give up, and the sides matter more: how far you can see down the field is part of the game.
- **Dimming the screen for every lesson.** That stops the player. It is kept for a new control's one introduction.

## Not measured

Frame rate on a real graphics card: the machine used has none. The new field costs the same number of draws as before; the campaign map is painted once, then only while it moves.
