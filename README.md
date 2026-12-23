<p align="center">
  <a href="https://seaboiii.github.io/ridgefront/"><img src="docs/readme/hero.webp" alt="Ridgefront: hand-inked stick-figure armies clash before a desert citadel, a war elephant on the far flank" width="100%"></a>
</p>

<h1 align="center">The Ridgefront Chronicle</h1>

<p align="center"><b>Sand · Steel · Legend</b><br>A guidebook to a hand-inked strategy game, and to the seventh-century history behind it.</p>

<p align="center">
  <a href="https://seaboiii.github.io/ridgefront/"><img alt="Play in the browser" src="https://img.shields.io/badge/play-in%20the%20browser-f2c94c?style=for-the-badge&labelColor=17120d"></a>
  <img alt="40 campaign battles in eight acts" src="https://img.shields.io/badge/campaign-40%20battles-c96b3c?style=for-the-badge&labelColor=17120d">
  <img alt="Plays on desktop and phones" src="https://img.shields.io/badge/desktop%20%26%20phone-installable-5fd39a?style=for-the-badge&labelColor=17120d">
  <img alt="Vanilla JavaScript with Canvas 2D and WebGL2" src="https://img.shields.io/badge/vanilla%20JS-Canvas%202D%20%2B%20WebGL2-4aa3ff?style=for-the-badge&labelColor=17120d">
</p>

Put miners to work in the gold veins, raise an army of ink soldiers, and break the enemy stronghold before it breaks yours. At any moment you can step into one soldier's sandals and fight in the front rank yourself.

The campaign follows the early Muslim conquests, from the wells of Arabia to Carthage in the west and Balkh in the east. This book follows the same road. It tells what the sources say about each battle and each commander, how sure anyone can be, and which parts the game made up.

[**Play Ridgefront**](https://seaboiii.github.io/ridgefront/) · [Learn to play](#book-six-the-art-of-war) · [The first version, archived](https://seaboiii.github.io/ridgefront/archived/)

## Contents

- [How to read this book](#how-to-read-this-book)
- [Book One: The world in 633](#book-one-the-world-in-633)
- [Book Two: The road, in eight acts](#book-two-the-road-in-eight-acts)
- [Book Three: The commanders](#book-three-the-commanders)
- [Book Four: The peoples and their arms](#book-four-the-peoples-and-their-arms)
- [Book Five: The old tales](#book-five-the-old-tales)
- [Book Six: The art of war](#book-six-the-art-of-war) (how to play)
- [Book Seven: The workshop](#book-seven-the-workshop) (how it is built)
- [Words worth knowing](#words-worth-knowing)
- [The library](#the-library) (every source, and how far to trust it)

## How to read this book

Three kinds of truth share these pages, and they are kept apart:

- **History** is what the surviving sources broadly agree on.
- **Tradition** is a story the sources tell that nobody can check. It is worth knowing, and it is always labelled.
- **The game's tale** is made up. The Ifrit is one. So is any battle marked *tale*.

The Arabic books on the conquests were written long after the events. Al-Baladhuri, quoted most often here, lived in Baghdad in the ninth century, some two hundred years later. He worked by collecting reports, each with the names of the people who had passed it on, and when reports disagreed he often set down both.[^hitti-intro] Al-Tabari, the other great compiler, put the method in one line: "We only transmit to others what has been transmitted to us."[^hitti-intro]

So read them as you would read several witnesses. Two examples to practise on:

- **The numbers grow.** Al-Baladhuri gives the emperor's army at the Yarmouk about 200,000 men against 24,000.[^bal-yarmouk] Figures like that measure how big the victory felt. This book does not repeat army sizes as fact.
- **The chains keep coming back.** Persians are chained together at the "Battle of Chains". In al-Baladhuri, Romans are chained together at the Yarmouk "so that no one might set his hope on flight", and Persians again at Nahavand, "in tens and fives".[^bal-yarmouk][^bal-nahavand] One story told of three armies is a sign of storytelling.

Small numbers in the text lead to the notes at the foot of the page, with page numbers wherever a book was read directly. [The library](#the-library) lists every work.

> **Depicting people.** Soldiers and commanders are faceless ink figures, and the Chronicle's portraits never show a face. No prophet, caliph or member of the Prophet's family appears in the game. Persian, Roman and Makurian commanders are drawn with the same respect as their opponents.

## Book One: The world in 633

<p align="center"><img src="assets/art/ui/warmap.webp" alt="An antique painted map from Tunisia to Afghanistan and from the Black Sea to the Horn of Africa" width="100%"></p>
<p align="center"><sub>The Chronicle's war map. In the game, every battle is pinned where it was fought.</sub></p>

**Two tired empires.** Rome (the empire we now call Byzantine) and Sasanian Persia had just fought each other to exhaustion. Persian armies took Jerusalem and then the whole of Egypt by 618. The emperor Heraclius struck back from 622, Khosrow II of Persia fell in 628, and in September 629 the Cross that had been carried off from Jerusalem was raised there again.[^butler-dates]

**A new power.** Muhammad died in Medina in 632.[^butler-dates] Within a year armies were marching north under his successors, the caliphs.[^tdv-khalid] By 652, where the campaign ends, Persia's royal house had fallen and Rome had lost Syria and Egypt.

**The lines were not simple.** It is tempting to picture two solid blocs. The sources do not:

- At the Yarmouk, the vanguard of the Roman army was Arab. Jabalah ibn al-Aiham led the Arab tribes of Syria for the emperor.[^bal-yarmouk]
- At the Bridge, one of the men who held the bank for the retreating Muslims was the poet Abu Zubayd, "a Christian", who happened to be in al-Hira on business.[^bal-bridge]
- When the Roman army approached, the Muslims are said to have handed back the tax they had collected in Homs, because they could no longer protect the city. In this account its Christians and Jews shut the gates against Heraclius and said they preferred the new rulers.[^bal-homs] The story comes from the winning side, so weigh it accordingly.

## Book Two: The road, in eight acts

Each act opens with the road there, told over the war map by your captain. Battles are numbered as in the campaign.

### Act I: The Wells

<p align="center"><img src="docs/readme/act-1-wells.webp" alt="The Red Wadi: outlaws and tribesmen fight between red sandstone arches while naphtha burns on the sand" width="100%"></p>

*The Red Wadi, before the conquests.* **The game's tale.** Outlaws hold the wells on the caravan road, and you learn to dig, train and hold a line.

| Battle | What it is based on |
| --- | --- |
| **1. The Caravan Road** · tale | The outlaws are the *sa'alik*, the brigand poets of old Arabia. See [Book Five](#book-five-the-old-tales). |
| **2. The Ridge Road** · tale | A spring among the junipers of the Sarawat highlands. Whoever stands uphill shoots farther. |
| **3. The Oasis Raid** · tale | A caravan attacked by night, and four beacons to light. |
| **4. The Salt Flats** · tale | The last ridge before the road north to Iraq. |

### Act II: The Persian Front

<p align="center"><img src="docs/readme/act-2-persia.webp" alt="Before the great arch of Ctesiphon at sunset, Persian war elephants walk into the line" width="100%"></p>

*Iraq, 633 to 637.* The rich river country of the Persian kings, and the campaign that took it.

| Battle | What the sources say |
| --- | --- |
| **5. Among the Reeds**<br>early 633 | Before any army came from Medina, al-Muthanna ibn Haritha and his tribe, the Banu Shayban, were already raiding this frontier.[^morony-arab][^tdv-muthanna] |
| **6. The Sword Arrives**<br>spring 633 | Khalid ibn al-Walid was sent from Arabia to join the war in Iraq.[^tdv-khalid] The siege of your citadel is the game's. |
| **7. The Chains**<br>633 | **Tradition.** Khalid beats Hormozd in a duel, and the Persian foot fight chained together. It all rests on one storyteller, Sayf ibn Umar, and al-Tabari's translator doubts there was a separate battle at all.[^tabari-11] |
| **8. Walaja**<br>633 | **Tradition.** Khalid pins a Persian army while hidden riders strike it from behind. A famous double envelopment, known only from later accounts.[^tabari-11] |
| **9. The Bridge**<br>autumn 634 | A Persian victory. Abu Ubayd was warned not to cross the Euphrates, and crossed. Facing an elephant, he asked where it could be hurt, struck at its trunk and was killed; some say the animal threw its weight on him. Al-Muthanna brought the survivors away.[^bal-bridge] |
| **10. Day of the Elephants**<br>c. 636 | Al-Qadisiyyah, the battle that opened Iraq. Rostam Farrokhzad, the Persian commander, was found dead with so many wounds that no one could say who had killed him.[^bal-qadis] Scholars still argue about the year.[^iran-qadesiya] |
| **11. The White Palace**<br>637 | Ctesiphon, the Persian capital. The boats were gone and the bridge was burned, so the army swam its horses over the Tigris. "Those we are fighting", the Persians are made to say, "are nothing less than demons."[^bal-ctesiphon] |

> **Three stories from al-Qadisiyyah**
>
> *The basket.* Rostam sent the envoys away with a basket of soil: "This is for you from our land!" One of them carried it off in his cloak, delighted. He took it as an omen that the land would follow.[^bal-basket]
>
> *The prisoner.* Abu Mihjan had been flogged and chained for drinking. He begged to be let out to fight, charged the white elephant on his commander's own mare, and went back to his chains. The commander, who had watched it all, swore never to punish him for wine again. "As for me," said Abu Mihjan, "I shall never drink it again."[^bal-mihjan]
>
> *The trick.* Al-Qa'qa' ibn Amr is said to have brought his reinforcements up in small groups, one after another, so that they looked like an endless army. In the game he does exactly that.[^tabari-12]
>
> All three are **tradition**. They tell you what later generations admired.

### Act III: The Byzantine Front

<p align="center"><img src="docs/readme/act-3-syria.webp" alt="Fighting in the orchards below the walls of Damascus" width="100%"></p>

*Syria and Palestine, 634 to 637.* West, against the armies of Rome.

| Battle | What the sources say |
| --- | --- |
| **12. The Black City**<br>634 | Bosra, built of black basalt. After a fight outside, it came to terms: its people kept their lives, property and children safe and paid a tax.[^bal-bosra] |
| **13. Ajnadayn**<br>634 | The first great battle in Palestine, and a Muslim victory.[^bal-ajnadayn] Its site, its exact date and the name of the Roman general are all disputed.[^tdv-ajnadayn] |
| **14. Khawlah's Charge**<br>634–635 | The siege of Damascus is history. Khawlah riding masked to free her brother is **tradition**, from a late book of adventures.[^tdv-khawlah] |
| **15. Fihl**<br>635 | "A most fierce and bloody battle" in the Jordan valley.[^bal-fihl] The flooded fields and the Roman night attack that ended in the mud come from the accounts in al-Tabari.[^tabari-11] |
| **16. The Winter Pass** · tale | A raid into the Taurus mountains. The winter and the wagons are the game's. |
| **17. The Yarmouk**<br>August 636 | The battle that cost Rome Syria. Al-Baladhuri calls it "of the fiercest and bloodiest kind" and records that women fought in it, among them Hind bint Utbah, shouting the men on.[^bal-yarmouk] |
| **18. Jerusalem**<br>c. 637 | The city agreed to surrender only if the caliph Umar came and made the contract himself. He did.[^bal-jerusalem] The game names him and never draws him. |

> **How Damascus fell, twice.** Khalid camped at the east gate, where a friendly bishop used to talk with him from the wall, and he gave the bishop a written promise of safety for the people, their property and their churches. One feast night the bishop's friend told him the gate was unguarded. Khalid's men went over the wall on two borrowed ladders. At the same time Abu Ubayda broke in by force on the other side. The two commanders met in the middle, in the coppersmiths' quarter: one half of the city taken by treaty, the other by storm.[^bal-damascus]

>
> **The bride of Marj as-Suffar.** Before the siege, an army met the Romans on the road to Damascus. Khalid ibn Sa'id had married Umm Hakim the evening before, and he was killed. When she heard, she pulled up the post of the tent and fought with it. Some say she killed seven men, with the saffron of the wedding still on her face.[^bal-umm-hakim] This is **tradition** too, but it is in al-Baladhuri. Khawlah's adventures have a scene very like it, with tent poles, in a much later book.[^tdv-khawlah]

### Act IV: The Ifrit

<p align="center"><img src="docs/readme/act-4-ifrit.webp" alt="On the lava fields under a burning crater, a kahin's lightning leaps from soldier to soldier" width="100%"></p>

*Home again, where the wells are burning.* **The game's tale**, with one true desert in it.

| Battle | What it is based on |
| --- | --- |
| **19. The Desert March** · part tale | The Samawa is real. In 634 Khalid crossed it from Iraq to Syria. **Tradition** says he let the camels drink their fill, then ran spears through their lips so that they could not chew the cud and grow thirsty. The water he carried still ran out on the way.[^bal-samawa] |
| **20. Out of the Ash** · tale | Outlaws burn the wells of the lava fields. |
| **21. The Obsidian Gate** · tale | A barricade of lava stone on the crater road, and Sappers to break it. |
| **22. Throne of the Ifrit** · tale | The fire djinn of the old stories. See [Book Five](#book-five-the-old-tales). |

### Act V: The Road to Nahavand

<p align="center"><img src="docs/readme/act-5-nahavand.webp" alt="A battle in a green valley of the Zagros below a hill fortress" width="100%"></p>

*The Zagros mountains, 637 to 643.* Up from the plains of Iraq onto the plateau of Iran.

| Battle | What the sources say |
| --- | --- |
| **23. The Trenches of Jalula**<br>late 637 | The Persians dug trenches and swore not to run. They fought until the arrows and lances were broken and the swords were bent.[^bal-jalula] Al-Baladhuri names Khurrazad as their commander; others name Mihran.[^iran-jalula] The rescue is the game's. |
| **24. Hulwan Pass**<br>637 | The old gate to the plateau. One **tradition** gives its capture to al-Qa'qa', another to Jarir ibn Abdallah.[^bal-hulwan][^iran-jalula] |
| **25. Nahavand**<br>c. 642 | "The victory of victories." Nu'man ibn Muqrin told his men he would shake the standard three times and that they should charge at the third. He was the first to fall. One of his men washed his face with water and told him the day was won. Hudhayfa ibn al-Yaman took up the standard.[^bal-nahavand] |
| **26. The Gates of Isfahan**<br>c. 642–644 | Jayy, the old half of Isfahan, came to terms after a fight.[^bal-isfahan] The dates in the accounts do not agree.[^iran-isfahan] |
| **27. The Elburz Road**<br>c. 643 | Rayy, near today's Tehran, made peace after some fighting. The terms promised that no one would be killed or enslaved and that none of its fire temples would be pulled down.[^bal-rayy] |

### Act VI: The Nile

<p align="center"><img src="docs/readme/act-6-nile.webp" alt="Roman and Arab lines meet beside the papyrus of the Nile Delta" width="100%"></p>

*Egypt and Nubia, 640 to 652.* The dates here follow Alfred Butler, who spent a book working them out.

| Battle | What the sources say |
| --- | --- |
| **28. The Gate of Egypt**<br>January 640 | Pelusium, the eastern door of the country, fell to Amr ibn al-As after about a month.[^butler-pelusium] |
| **29. Heliopolis**<br>July 640 | Amr hid two detachments by night. When the Roman army came out to meet him in the morning, they fell on its flank and rear.[^butler-heliopolis] |
| **30. The Walls of Babylon**<br>641 | Not the Babylon of Iraq: a Roman fortress in what is now Old Cairo. It held for months, and its garrison left under terms on 9 April 641.[^butler-babylon] No ram broke it; the rams are the game's. |
| **31. Alexandria**<br>641 | Agreed to surrender on 8 November 641. The Roman garrison sailed away the next September.[^butler-alexandria] |
| **32. The Archers of Dongola**<br>c. 652 | The kingdom of Makuria could not be conquered. See below. |

> **The archers of the eyes.** The first expedition into Nubia came home "with many wounds and blinded eyes", and the Nubians earned a name: the *archers of the eyes*. An old soldier remembered one of them asking, "Where do you want me to hit you with my arrow?" and never missing the spot. "The best thing to do with such a people", he said, "was to make peace."[^bal-nubia]
>
> The peace was the *baqt*. In al-Baladhuri it was a truce, not a submission: Nubia sent three or four hundred enslaved people a year, and Egypt sent food of the same value.[^bal-nubia] The people traded in that bargain left no account of it. Makuria kept its king and its independence.[^denoix]

### Act VII: The Western Frontier

<p align="center"><img src="docs/readme/act-7-west.webp" alt="Riders and spearmen fight below the ruins and the aqueduct of Carthage, beside a blue bay" width="100%"></p>

*Libya and Tunisia, 642 to 648.* Along the coast to Roman Africa.

| Battle | What the sources say |
| --- | --- |
| **33. Barqa**<br>642–643 | Came to terms for 13,000 dinars. Its people became known for sending the money to Egypt without anyone having to come and ask. The same terms allowed for children being sold to raise it.[^bal-barqa] |
| **34. Walls of Tripoli**<br>c. 643 | **Tradition.** After a month outside the walls, a small hunting party noticed that the tide left a way in along the shore.[^abd-hakam] |
| **35. Sufetula**<br>647 | Gregory, the governor who had broken with Constantinople, was killed in battle near his capital.[^abd-hakam][^bmcr-kaegi] The leading men of the province then paid 300 quintals of gold for the army to go home.[^bal-ifriqiya] |
| **36. The Atlas Pass** · part tale | After Sufetula, raiding parties spread across the country.[^bal-ifriqiya] This pass, and the fight for it, are the game's. |

### Act VIII: Beyond the Oxus

<p align="center"><img src="docs/readme/act-8-oxus.webp" alt="Sogdian horsemen under green banners cross the dry steppe before a walled city" width="100%"></p>

*Khorasan, 651 to 652.* East along the Silk Road, to the end of the campaign.

| Battle | What the sources say |
| --- | --- |
| **37. The Works of Nishapur**<br>651 | Besieged for months. The keeper of one quarter let the army in by night in return for safety.[^bal-nishapur] |
| **38. Oasis of Merv**<br>651 | Opened its gates on terms.[^bal-merv] The last Persian king had just died outside them. See below. |
| **39. The Oxus Crossing**<br>652 | Al-Ahnaf ibn Qays beat a league of the upper Oxus. Whether the army then crossed the river was disputed even in al-Baladhuri's day.[^bal-oxus] |
| **40. Balkh, the Edge of the World**<br>652 | The ancient capital of Bactria made peace for 400,000 dirhams, or 700,000 in another report.[^bal-balkh] It would change hands again.[^iran-balkh] |

> **The king and the miller.** Yazdegerd III, the last Sasanian king, fled from city to city until Merv shut its gates on him. He took shelter with a miller on the river bank and was killed there. Al-Baladhuri gives one version after another. In one, the miller wants his crown and drops a millstone on him. In another, the governor Mahoe sends killers. In a third, the king has to beg four dirhams for bread and laughs, because someone had once told him he would.[^bal-yazdegerd] Nobody knows which is true. All of them are about how far a king can fall.
>
> **The general who listened.** One night, with a far larger army close by, al-Ahnaf went out and listened to his men talking in their tents. "The commander ought to go after them", said one. "Not so", said another, who was lighting the fire under his pot, or perhaps kneading dough. Let him stand between the river and the mountain, and however many they are, only as many as his own men can reach him. Al-Ahnaf thought it the right plan and used it.[^bal-oxus]

## Book Three: The commanders

Twenty-eight commanders have a page in the game's Chronicle, with a portrait, a story, their battles and their sources. A page opens when you meet its commander. These are their lives in short. **Battles** says where they stand in the game, which is not always where they stood in life.

### The early Muslim armies

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Commander | Life |
| --- | --- | --- |
| <img src="assets/art/portraits/khalid.webp" width="88" alt="Khalid ibn al-Walid, a faceless ink portrait"> | **Khalid ibn al-Walid**<br>d. 642<br><sub>Battles 6, 17</sub> | He fought in Iraq and then crossed the desert to Syria, where he was at Damascus and the Yarmouk.[^tdv-khalid][^bal-samawa] How fast he really marched, and by what road, nobody has settled. |
| <img src="assets/art/portraits/muthanna.webp" width="88" alt="al-Muthanna ibn Haritha, a faceless ink portrait"> | **al-Muthanna ibn Haritha**<br>d. 635 or 636<br><sub>Battle 9</sub> | A chief of the Banu Shayban on the Iraqi border, raiding there before the armies came. His finest hour was a retreat, when he got the survivors away from the Bridge.[^bal-bridge][^tdv-muthanna] |
| <img src="assets/art/portraits/abu-ubayd.webp" width="88" alt="Abu Ubayd al-Thaqafi, a faceless ink portrait"> | **Abu Ubayd al-Thaqafi**<br>d. 634<br><sub>Battle 9</sub> | Commander at the Bridge. His officer Salit warned him not to cross and to send for more men; he crossed.[^bal-bridge] The account honours his courage and shows his mistake. |
| <img src="assets/art/portraits/qaqa.webp" width="88" alt="al-Qa'qa' ibn Amr, a faceless ink portrait"> | **al-Qa'qa' ibn Amr**<br>d. c. 660?<br><sub>Battles 10, 24</sub> | A hero of many stories, most of them told by Sayf ibn Umar.[^tabari-12] Scholars disagree about how far to trust Sayf, and so about how much of al-Qa'qa' is history.[^landau][^tdv-qaqa] |
| <img src="assets/art/portraits/asim.webp" width="88" alt="Asim ibn Amr, a faceless ink portrait"> | **Asim ibn Amr**<br>fl. 630s–640s<br><sub>Battle 10</sub> | Said to be al-Qa'qa's brother. **Tradition** has him beat the elephants at al-Qadisiyyah with a plan: archers for the riders, swordsmen for the straps that held the towers.[^tabari-12] |
| <img src="assets/art/portraits/dirar.webp" width="88" alt="Dirar ibn al-Azwar, a faceless ink portrait"> | **Dirar ibn al-Azwar**<br>d. 634, or 639<br><sub>Battle 13</sub> | A warrior and poet, and a puzzle. One report counts him among the men who rushed Rostam at al-Qadisiyyah; another has him dead years earlier, in Arabia.[^bal-qadis][^tdv-dirar] |
| <img src="assets/art/portraits/khawlah.webp" width="88" alt="Khawlah bint al-Azwar, a faceless ink portrait"> | **Khawlah bint al-Azwar**<br>dates unknown<br><sub>Battle 14</sub> | The masked rider who saves her brother Dirar. Her story comes from a book of adventures under al-Waqidi's name that he probably did not write.[^tdv-khawlah][^matvieiev] She may be a legend. The women who fought at the Yarmouk are in the older books.[^bal-yarmouk] |
| <img src="assets/art/portraits/shurahbil.webp" width="88" alt="Shurahbil ibn Hasana, a faceless ink portrait"> | **Shurahbil ibn Hasana**<br>d. 639<br><sub>Battles 12, 17</sub> | One of the commanders in Syria, best known on the Jordan. He is called after his mother, Hasana; his tribe was argued over for centuries.[^perlman] He died of plague.[^tdv-shurahbil] |
| <img src="assets/art/portraits/amr.webp" width="88" alt="Amr ibn al-As, a faceless ink portrait"> | **Amr ibn al-As**<br>d. 663 or 664<br><sub>Battles 18, 28, 30, 31, 34</sub> | He opened Egypt and governed it.[^tdv-amr] The camp his army pitched beside the fortress of Babylon grew into Fustat, the seed of Cairo.[^tdv-amr] |
| <img src="assets/art/portraits/hashim.webp" width="88" alt="Hashim ibn Utba, a faceless ink portrait"> | **Hashim ibn Utba**<br>d. 657<br><sub>Battle 23</sub> | He lost an eye at the Yarmouk[^bal-yarmouk] and went on to command at Jalula.[^bal-jalula] His nickname, *al-Mirqal*, was for how fast he moved in battle.[^tdv-hashim] |
| <img src="assets/art/portraits/numan.webp" width="88" alt="Nu'man ibn Muqrin, a faceless ink portrait"> | **Nu'man ibn Muqrin**<br>d. c. 642<br><sub>Battle 25</sub> | Commander at Nahavand and the first to fall there. When the news reached Medina, the caliph Umar covered his face with his hands and wept.[^bal-nahavand] |
| <img src="assets/art/portraits/hudhayfa.webp" width="88" alt="Hudhayfa ibn al-Yaman, a faceless ink portrait"> | **Hudhayfa ibn al-Yaman**<br>d. 656<br><sub>Battle 25</sub> | He took up the standard when Nu'man fell, and won the day.[^bal-nahavand][^tdv-hudhayfa] |
| <img src="assets/art/portraits/abdallah-sad.webp" width="88" alt="Abdallah ibn Sa'd, a faceless ink portrait"> | **Abdallah ibn Sa'd**<br>d. c. 656<br><sub>Battles 32, 35, 36</sub> | Governor of Egypt after Amr. He made peace with Nubia[^bal-nubia] and led the expedition that beat Gregory.[^bal-ifriqiya] Not to be confused with Sa'd ibn Abi Waqqas, who commanded at al-Qadisiyyah.[^tdv-abdallah] |
| <img src="assets/art/portraits/ahnaf.webp" width="88" alt="al-Ahnaf ibn Qays, a faceless ink portrait"> | **al-Ahnaf ibn Qays**<br>d. c. 687<br><sub>Battles 38, 39, 40</sub> | Chief of Tamim, and the general who listened at the cooking fire. He took the far east of Khorasan as much by treaty as by battle.[^bal-oxus][^bal-balkh] |

### Sasanian Persia

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Commander | Life |
| --- | --- | --- |
| <img src="assets/art/portraits/hormozd.webp" width="88" alt="Hormozd, a faceless ink portrait"> | **Hormozd**<br>d. 633?<br><sub>Battles 6, 7</sub> | Governor of the frontier in the Chains story, with a jewelled cap to show his rank. Like the battle, he depends on a single storyteller.[^tabari-11] |
| <img src="assets/art/portraits/bahman.webp" width="88" alt="Bahman Jadhuyih, a faceless ink portrait"> | **Bahman Jadhuyih**<br>d. 636 or 637<br><sub>Battles 8, 9</sub> | He beat Abu Ubayd at the Bridge and might have cleared Iraq, but was called home by a power struggle in the capital.[^iran-bahman] |
| <img src="assets/art/portraits/rostam.webp" width="88" alt="Rostam Farrokhzad, a faceless ink portrait"> | **Rostam Farrokhzad**<br>d. c. 636<br><sub>Battle 10</sub> | The great noble who led Persia at al-Qadisiyyah. The accounts of his death cannot all be true.[^iran-rostam][^bal-qadis] |
| <img src="assets/art/portraits/khurrazad.webp" width="88" alt="Khurrazad, a faceless ink portrait"> | **Khurrazad**<br>fl. 630s<br><sub>Battles 23, 24</sub> | Rostam's brother, and commander at Jalula according to al-Baladhuri.[^bal-jalula] Others name Mihran.[^iran-jalula] |
| <img src="assets/art/portraits/mardanshah.webp" width="88" alt="Mardanshah, a faceless ink portrait"> | **Mardanshah**<br>fl. c. 642<br><sub>Battle 25</sub> | One of two men named as commander at Nahavand; the other is Firuzan.[^iran-nehavand] He and Bahman share a nickname, and are often mixed up.[^iran-bahman] |
| <img src="assets/art/portraits/mahoe.webp" width="88" alt="Mahoe Suri, a faceless ink portrait"> | **Mahoe Suri**<br>fl. 651<br><sub>Battles 39, 40</sub> | Governor of Merv, blamed in several versions for the murder of his king.[^bal-yazdegerd] His battles against you are the game's. |

### Rome

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Commander | Life |
| --- | --- | --- |
| <img src="assets/art/portraits/theodore-brother.webp" width="88" alt="Theodore, brother of Heraclius, a faceless ink portrait"> | **Theodore, brother of Heraclius**<br>fl. 610s–630s<br><sub>Battles 13, 15</sub> | A veteran of the Persian war who was sent to defend Syria. The sources keep confusing him with other Theodores.[^filipczak][^saraceni] |
| <img src="assets/art/portraits/vahan.webp" width="88" alt="Vahan, a faceless ink portrait"> | **Vahan**<br>fl. 636<br><sub>Battle 17</sub> | An Armenian general, one of the commanders at the Yarmouk. A story says that his soldiers proclaimed him emperor; it may have been told to explain the defeat.[^kaegi-1992][^matvieiev] |
| <img src="assets/art/portraits/theodore-trithyrios.webp" width="88" alt="Theodore Trithyrios, a faceless ink portrait"> | **Theodore Trithyrios**<br>d. 636<br><sub>Battle 17, in the Chronicle</sub> | The emperor's treasurer, put in charge of an army, and killed at the Yarmouk.[^filipczak] |
| <img src="assets/art/portraits/jabalah.webp" width="88" alt="Jabalah ibn al-Aiham, a faceless ink portrait"> | **Jabalah ibn al-Aiham**<br>d. after 642?<br><sub>Battle 17</sub> | Remembered as the last king of Ghassan, the Christian Arabs who guarded Rome's desert border. He led the Arab horse on the Roman side.[^bal-yarmouk][^tdv-jabalah] |
| <img src="assets/art/portraits/theodore-egypt.webp" width="88" alt="Theodore of Egypt, a faceless ink portrait"> | **Theodore of Egypt**<br>fl. 640–642<br><sub>Battles 29, 31</sub> | Commander of the Roman army in Egypt, and one more Theodore to keep apart.[^butler-heliopolis] |
| <img src="assets/art/portraits/george-babylon.webp" width="88" alt="George of Babylon, a faceless ink portrait"> | **George of Babylon**<br>fl. 640–641<br><sub>Battle 30</sub> | Arabic writers call the officer of the fortress *al-A'raj*. Butler guessed that this was a garbled "George".[^butler-babylon] The whole man hangs on that guess. |
| <img src="assets/art/portraits/gregory.webp" width="88" alt="Gregory, a faceless ink portrait"> | **Gregory**<br>d. 647<br><sub>Battle 35</sub> | Governor of Roman Africa. He broke with the emperor in 646 and fell the next year.[^bmcr-kaegi] |

### Makuria

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Commander | Life |
| --- | --- | --- |
| <img src="assets/art/portraits/qalidurut.webp" width="88" alt="Qalidurut, a faceless ink portrait"> | **Qalidurut**<br>fl. c. 652<br><sub>Battle 32</sub> | King of Makuria. Little more than his name survives, and it survives in Arabic.[^nubia-kings] His people kept their kingdom for centuries more.[^shinnie] |

Your own **captain**, who leads the first battles and tells the road between the acts, is the game's invention.

## Book Four: The peoples and their arms

<p align="center"><img src="docs/readme/foes.webp" alt="The armies of Persia, Rome, Makuria, Carthage, the Sogdians and the outlaws, each in its own gear, with their commanders and monsters" width="100%"></p>

| People | In history | In the game |
| --- | --- | --- |
| **The Arab armies** | Tribes and towns of Arabia, joined by Arabs who had lived for generations on the edges of both empires, such as the Banu Shayban of Iraq.[^morony-arab] | Your army. Quick camels and horsemen, patient spearmen. |
| **Sasanian Persia** | The empire of the Iranian plateau and Iraq. It took elephants to war until the end.[^iran-elephant] | Wicker shields, armoured Savaran horsemen, elephants behind a screen of spears. |
| **Rome** | Greek-speaking and Christian, ruled from Constantinople. It called itself Roman; "Byzantine" is our word. | Oval shields walking forward in a wall until the mangonels are in range. |
| **Makuria** | A kingdom on the Nile in what is now Sudan, Christian since the sixth century.[^shinnie] | The best archers on the map, behind shields of cowhide. |
| **Roman Africa** | The province around Carthage, ruled by a governor called an exarch.[^bmcr-kaegi] | Heavy spearmen with fast Amazigh skirmishers beside them. |
| **The Sogdians** | The caravan merchants of Central Asia, at their height from the fifth to the eighth century.[^iran-sogdian] | Steppe horse archers and lancers in scale. |
| **The Sa'alik** | Outlaw poets of old Arabia. See [Book Five](#book-five-the-old-tales). | Raiders who go for your miners. |

### Your army, and what is behind it

<p align="center"><img src="docs/readme/army.webp" alt="Your twelve units and six of the heroes, drawn by the game's own stick-figure rigs" width="100%"></p>

| Unit | On the field | Behind it |
| --- | --- | --- |
| **Miner** | Digs gold and carries it home. | The game's own. Armies were paid from spoils and taxes, not from digging. |
| **Swordsman** | Cheap and fast. *Dust Devil.* | At Jalula, swords "were applied until they were bent".[^bal-jalula] |
| **Archer** | Kills from behind the line. *Volley* at the cursor. | Everyone had archers. The ones everyone feared were Nubian.[^bal-nubia] |
| **Spearman** | Braces against arrows, stops riders and elephants. *Shield Wall.* | At Jalula again, arrows and lances were used "until broken to pieces".[^bal-jalula] |
| **Camel Rider** | A charge from a full gallop sends enemies flying. *Stampede.* | The camel is what let an army cross a desert. In the Samawa, Khalid's camels carried the water inside them.[^bal-samawa] |
| **Naffat** | Clay pots of burning naphtha; the fire leaps through packed ranks. | *Naft* is Arabic for petroleum, and *naffata* a tool for throwing it.[^aramco-oil] Regular fire-troops belong to later armies: the game brings them forward. |
| **Mangonel** | Out-ranges the tower and breaks walls. *Heavy Stone.* | A long arm swung by a team pulling ropes. By the seventh century all sides had it.[^wiki-mangonel] At Alexandria both the besieged and the besiegers used them.[^bal-mangonel] |
| **Mubariz** | Champion: double damage to commanders, Ghuls and elephants. *Challenge.* | Battles could open with duels between champions.[^wiki-mubarizun] |
| **Sapper** | Plants stakes, repairs, breaks earthworks, behind a mantlet. | The *dabbaba*, a shelter of hides that men pushed up to a wall. At Ta'if in 630 the defenders burned one with hot iron.[^bal-mantlet] |
| **Standard-Bearer** | Soldiers near him strike faster and hold their nerve. | Someone always picks it up. At the Bridge the standard goes from Abu Ubayd to his brother, to his son, and to al-Muthanna, who saves the army.[^bal-bridge] |
| **Horse Archer** | Shoots over the saddle as he retreats. | The way of fighting of the steppe. |
| **Heavy Ballista** | Bolts that pass through a line of men. | A Roman engine. |

### The war elephant

The elephant is the biggest thing on any field in this game, and it was the biggest thing at the Bridge and at al-Qadisiyyah. The Arab accounts all look for the same thing, a way to stop it. "Which is the vulnerable point in this creature?" asks Abu Ubayd at the Bridge. The trunk, he is told, and he dies trying.[^bal-bridge] At al-Qadisiyyah the army remembers: "the vulnerable point in the elephant is his trunk."[^bal-mihjan]

In the game, spearmen hold an elephant and a Mubariz or a Ballista brings it down.

> **The Elephant Gate.** Only one elephant was taken alive at Ctesiphon. The caliph Umar told the army to sell it. A man of al-Hira bought it, threw a cloak over its back and led it round the villages for people to see. One lady had it brought to the door of the mosque at Kufa. She looked, gave its owner something, and sent them away; the elephant took a few steps and fell down dead. That, says al-Baladhuri, is why the door is called *Bab al-Fil*, the Elephant Gate. Then, being al-Baladhuri, he gives four other explanations.[^bal-elephant-gate]

## Book Five: The old tales

Act IV, and the raiders of Act I, come out of Arabia's stories. None of this is history, but the stories are real ones.

| In the game | In the tales |
| --- | --- |
| **The Ifrit**<br>A giant of burnt rock with fire under its skin | The Qur'an speaks of "an ifrit of the jinn" who offers to bring Solomon the Queen of Sheba's throne before he can rise from his seat (27:39). There the word describes a strong and cunning jinni. The giant of smoke and flame grew up later, in folklore.[^wiki-ifrit] |
| **The Ghul**<br>A hyena's head, a donkey's hooves | A shape-shifter of the empty desert, far older than Islam. Travellers said that it called to them by name, in the voice of someone they knew, and that it could change everything except its feet, which were an ass's hooves.[^rawi-ghoul] The grave-robbing ghoul of the English word came in with a French translator of the *Thousand and One Nights*.[^rawi-ghoul] |
| **The kahin**<br>A soothsayer who calls lightning from a djinn in a brass lamp | A *kahin* was a soothsayer of old Arabia.[^bal-kahin] The djinn, the lamp and the lightning are the game's. |
| **The Sa'alik**<br>The outlaws of the caravan road | Men cast out by their tribes, or poor enough to leave them, who lived by raiding. Some were among the finest poets of their age: al-Shanfara, Ta'abbata Sharran, and Urwa ibn al-Ward, who shared what he took with the poor.[^wiki-suluk] |

## Book Six: The art of war

<p align="center"><img src="docs/readme/ui-battle.webp" alt="A battle before Ctesiphon with its controls: unit cards on the left, the war horn, and Defend, Hold and Attack on the right" width="100%"></p>

**Press Start.** The first battle needs two cards and two orders. Everything else joins as the campaign reaches it, one control at a time, with one line on what it does.

### Your first battle

1. **Train Miners first.** They dig the gold that pays for everything.
2. **Then Swordsmen.** Press **Defend** to keep them by your walls until you have six or so.
3. **Press Attack.** The army marches on the enemy stronghold.
4. **Click a soldier** (once the campaign has taught you *Command*) and fight as that one soldier.

Break their walls before they break yours.

### When it goes badly

- **Fall back before you are broken.** Press **Defend**. Soldiers beside your own gate, with no enemy near, are bandaged and go back out whole.
- **Do not feed the siege one man at a time.** While you defend against a stronger force, your recruits wait inside the gate and come out together. **Attack** or **Hold** sends them out at once.
- **Guard your engines.** A Mangonel left alone in front of a wall brings the garrison out for it. You are told three seconds before the gates open.
- **Ask early.** Press a card you cannot pay for yet and it is marked *Next*: he is trained as soon as the gold is there.

The enemy lives by the same rules. Its wounded mend and its recruits gather too, so follow up a victory in the field: an army at the gates gives nobody time for bandages.

### Who beats whom

| Against | Send |
| --- | --- |
| Swordsmen in a crowd | Naffatun, Archers |
| Archers | Camel Riders, or the Flank order |
| Camel Riders and horsemen | Spearmen, a Sapper's stakes |
| War elephants | Spearmen to hold them, a Mubariz or a Heavy Ballista to kill them |
| Commanders and Ghuls | A Mubariz and his Challenge |
| Mangonels and Ballistae | Camel Riders: engines are helpless up close |
| Walls | Mangonels and Sappers |

Hover over a card, or press and hold it on a phone, for the exact numbers.

### The controls

| Input | Action |
| --- | --- |
| `1`–`8` or the cards | Train a unit. `Shift` + number or right-click cancels one |
| `Q` / `W` / `E` | Defend / Hold at the banner / Attack |
| Right-click the field, or drag the banner | Move the Hold banner |
| `X` / `V` | Change formation / send the cavalry round the flank |
| `H` / `J` / `K` | War horn: Rally / Arrow Storm at the cursor / Vanguard |
| `R` | Shelter the miners in the citadel |
| `G` | Open the Forge. A solo battle slows while it is open |
| Click a soldier, or `C` | Command it. `Tab` cycles, `A` and `D` move, `Space` or a click strikes, `F` is its ability |
| `Alt` | Slow motion while you plan |
| Scroll, drag, arrow keys, minimap | Look around. `Space` jumps to the front |
| `P` / `M` / `Esc` | Pause / mute / step back |

Every key can be changed in **Settings, Keys**. A gamepad works too.

<details>
<summary><b>When each control joins the campaign</b></summary>

| Campaign victories | What joins |
| --- | --- |
| 1 | **Hold**: plant a banner where the army should stand |
| 2 | **Shelter miners** when raiders come |
| 3 | **The Forge** |
| 4 | **Formation**: tight ranks or loose |
| 5 | **Command a soldier** |
| 6 | **Flank**: riders round the side |
| 9, 11, 13 | **The war horn**: Rally, then Barrage, then Vanguard |
| 18 | **Forge mastery** |

**Settings, Play: Show every control** brings everything at once.

</details>

### Three things that win battles

**The war horn.** Your army's *Resolve* grows as it kills, parries and holds its ground. It pays for Rally (50: clears fear, 15% faster for six seconds), Arrow Storm (75: every archer and the tower loose together) and Vanguard (100: a fresh band marches out of your gate).

**The Forge.** Upgrades that last the whole battle. Each costs two or three soldiers' worth of gold, so a battle affords three to five. The Forge suggests one, with a reason. The enemy commander uses the same Forge.

<details>
<summary><b>Every Forge upgrade</b></summary>

| For | Upgrades |
| --- | --- |
| Swordsmen, Spearmen, Camel Riders, Mubarizun | Crucible Steel (melee +20%) |
| Every soldier | Mail Coats (+20% health) |
| Archers, Horse Archers and the tower | Bodkin Arrows (+25%), then Naphtha Arrows (set foes ablaze) |
| Spearmen | Long Spears (+40% reach, impale riders twice as hard) |
| Camel Riders and Cataphracts | Iron Barding (+30% health, charge +20%) |
| Naffatun | Refined Naphtha (+20% heat, fire leaps to two more) |
| Mangonels | Fire Pots (burning stones, +25% splash) |
| Mubarizun | Champions' Oath (+35% health, Challenge 40% sooner) |
| Miners, camp and citadel | Prospector Picks, War Camp (+12 army), Watchmen (tower faster and farther), Mud-Brick Ramparts (+40% walls, 30% repaired) |
| Mastery, from battle 19, one of each pair | Damascus Temper or Towering Shields · Counterweight Arm or Heavy Iron Bolts · Parthian Drills or Iron Stirrups |

Why it took this shape is written up in [research/forge.md](research/forge.md).

</details>

**The ground.** Whoever holds a ridge shoots farther and hits harder. Earthworks stop horsemen until something breaks them. Darkness hides the enemy beyond the lantern light, mud slows horses, and gusts bend arrows. Fire-ships rain Greek fire on the shore until you take both signal towers.

And when you are losing: shelter the miners (`R`), who can still work a slow vein inside the walls. Enemies who fall in your third of the field leave gold behind.

### Not every battle is a siege

Eighteen battles ask for something else.

| Mission | Battles | What it asks |
| --- | --- | --- |
| Hold | 2, 28, 36 | Keep more fighters than theirs in a zone for a total time |
| Beacons | 3 | Light four beacons at night |
| Chains | 7 | Draw the chained blocks after you until they tire, then strike |
| Trap | 8, 29 | Hold while hidden columns circle behind them, then sound the horn |
| Escort | 9, 30 | Bring columns home over the bridge; roll rams to the gate |
| Rescue | 14, 23 | Break the guard, free the captives and cover them home |
| Protect | 16, 38 | Keep the supply wagons alive |
| Siege | 18 | Hold the road posts until the city's resolve fails |
| Wells | 19, 33 | Take the wells along the road before the water runs out |
| Lure | 25 | Fall back past the marker, then turn on the pursuit |
| Survive | 32 | Hold out for five minutes |

A battle still undecided at 8:00 enters the **siege hour**: walls take more from every blow, and again more at 12:00. Most battles end in four to nine minutes.

<p align="center"><img src="docs/readme/forts.webp" alt="The seven strongholds: your desert citadel and the Persian, Roman, Makurian, Carthaginian, Sogdian and outlaw fortresses" width="100%"></p>
<p align="center"><sub>Strongholds show their health: they crack, burn, are breached and come down.</sub></p>

### Ways to play

- **Campaign.** Forty battles, on Story, Normal or Hard. Each has a star for winning and two **honours** built around what the battle is about. A finished act opens a Heroic battle and a Challenge.
- **Skirmish.** Any of six sides against any of six, on any of the nineteen battlefields.
- **Last Stand.** No enemy stronghold and no end. Opens after Act I.
- **Daily challenge.** The same battle for everyone, each UTC day.
- **Grand Muster.** Up to seven units from any side at once, elephants and Ghuls included. Opens after the first four acts.
- **Multiplayer.** A 1v1 skirmish or a Last Stand for two, connected directly with an invite code. Any battle can be saved as a **replay**.
- **New Game+.** Winning at Balkh opens the **War Council**: a doctrine, a gambit, your own seven units, and veterans who remember their battles.

<p align="center"><img src="docs/readme/ui-campaign.webp" alt="The campaign map open at Act VI: five battles from Pelusium to Dongola, joined by the road, beside their list and the details of the first" width="100%"></p>
<p align="center"><sub>The campaign map. Each battle stands where it was fought; square pins are tales of the game's own.</sub></p>

The map is painted in the colours of the atlas al-Idrisi made for King Roger II of Sicily,[^loc-idrisi] finished in 1154:[^maqbul-idrisi] blue seas with white waves, green rivers, mountains in dark red bands, and gold rosettes with red centres for towns.[^maqbul-idrisi] It is a style five centuries younger than the war, not a map its soldiers carried. His maps have south at the top; this one keeps north there.[^loc-idrisi]

<p align="center"><img src="docs/readme/ui-council.webp" alt="The War Council, open at the Retinue: three veterans with their ranks, records and traits" width="75%"></p>

<p align="center"><img src="docs/readme/maps.webp" alt="The nineteen battlefields, from the Red Wadi to the Steppe of Khorasan" width="100%"></p>
<p align="center"><sub>The nineteen battlefields.</sub></p>

### Inside the game: the Chronicle

<p align="center"><img src="docs/readme/ui-chronicle.webp" alt="The Chronicle, open at Amr ibn al-As, with the battle of Heliopolis unfolded to show its account and its source" width="85%"></p>

The Chronicle is this book's older sibling. It lives under **Collection**, and fills as you play:

- **The war** traces your campaign year by year on the painted map.
- **Your army** and **Enemy forces** show every soldier you have trained or met.
- The **commanders** have a portrait, a life, and the battles they fought. Open a battle and it unfolds to where it was, who met there, what happened and what the source is.

### On a phone

<p align="center"><img src="docs/readme/ui-phone.webp" alt="A battle on a phone held sideways, with one band of controls under the field" width="85%"></p>

Every screen works by touch. Battles need the phone on its side.

- **Android:** battles go full screen by themselves. **Install app** on the title screen adds it to your phone.
- **iPhone and iPad:** choose Share, then **Add to Home Screen**. From there it opens full screen, like an app.
- Tap a card to train, or press and hold it to read about the unit. Tap **Hold**, then the field, to plant the banner.
- After the first visit, the game also plays offline.

### Settings, comfort and secrets

<p align="center"><img src="docs/readme/ui-title.webp" alt="The title screen over the Red Wadi: Start, Other battles and Collection" width="75%"></p>

- **Comfort:** text size, calm flashes, reduced motion. **Play:** battle speed, tips, speeches. **Display:** quality, bloom, shake, ink, health bars, name tags.
- **Your progress is stored in your browser.** Export and restore it under **Settings, Data**.
- **Armoury:** twenty-four achievements unlock army colours, emblems, banners and mount coats.
- **A hidden cheat menu:** click the logo five times quickly, then type `ridge`. A battle with cheats records nothing.

### What you hear

The commanders speak at the turning points in their own languages, with English subtitles: Arabic, Persian, and Greek for the Romans. King Jabalah of Ghassan speaks Arabic from the Roman side. King Qalidurut speaks Greek, which his court wrote and prayed in; there is no voice for Old Nubian.

The music is played live by the browser, on oud, qanun, ney, zurna, darbuka, daf, riq and kettle drums. The battle score is in the mode called *Hijaz*, the menu in *Bayati*, and every front has a colour of its own. Battle sounds are real recordings, credited one by one in [assets/audio/CREDITS.md](assets/audio/CREDITS.md).

## Book Seven: The workshop

Ridgefront is plain JavaScript, with no framework and no runtime dependencies.

- **The battle** is a simulation that gives the same result for the same seed, with or without a screen. That is how tests, replays and multiplayer work.
- **The ink** is drawn with Canvas 2D. On a computer or phone with a graphics card, a WebGL2 compositor then lights it like a painting: soft shadows, glow, drifting clouds and haze, and light from fire. Without one, the game draws a simpler picture, and nothing about the battle changes.
- **It keeps its pace.** If frames come slowly, the picture steps down before the battle does.

To run it, install Node.js 22 or later:

```sh
npm install
npm run preview
```

- [docs/development.md](docs/development.md): tests, checks, balance tools and a map of the code.
- [docs/artwork.md](docs/artwork.md): how the pictures were made.
- [research/](research/): design notes, including the [first history notes](research/heroes.md) and [how the battles play](research/gameplay-review.md).

**Found a mistake in the history?** Open an issue with the source and the page. The Chronicle and this book are meant to be corrected.

## Words worth knowing

| Word | Meaning |
| --- | --- |
| **AH** | *Anno Hegirae*, the Islamic calendar, counted from 622. Its years are lunar and shorter than ours, so one often falls in two of our years. Some disputes over dates begin there. |
| **Baqt** | The agreement between Egypt and Nubia after the siege of Dongola |
| **Dinar, dirham** | A gold coin and a silver coin. The names go back to the Roman *denarius* and the Greek *drachma* |
| **Exarch** | The Roman governor of Africa or Italy, with both civil and military power |
| **Ghanima** | Spoils of war |
| **Kahin** | A soothsayer of old Arabia |
| **Marzban** | A Persian governor of a border province |
| **Mubariz** | A champion who fights duels before the battle; plural *mubarizun* |
| **Naffat** | A thrower of naphtha; plural *naffatun* |
| **Sa'alik** | Outlaws; one is a *su'luk* |
| **Wadi** | A valley that is dry except after rain |

## The library

Books read page by page for this guide. Start here: they are free, and livelier than you would expect.

- **Al-Baladhuri**, *Futuh al-Buldan*, "The Conquests of the Lands", ninth century. In English as *The Origins of the Islamic State*: [volume I](https://archive.org/details/originsofislamic01albauoft), trans. Philip K. Hitti (Columbia, 1916), and [volume II](https://archive.org/details/originsofislamic02bald), trans. Francis C. Murgotten (Columbia, 1924). Short reports, often several for one event. **Mind:** written two centuries later, by the victors' side.
- **Alfred J. Butler**, [*The Arab Conquest of Egypt*](https://archive.org/details/arabconquestofeg00butl) (Oxford, 1902). Still the fullest account of Egypt. **Mind:** its author is sure of himself, and some of his identifications are guesses.
- **Ibn Abd al-Hakam**, *Futuh Misr*, ninth century: [the chapters on North Africa](https://dhspriory.org/kenny/NWAfr/a03.htm) in English.
- **Ahmed Al-Rawi**, ["The Mythical Ghoul in Arabic Culture"](https://ocf.berkeley.edu/%7Eculturalanalysis/volume8/pdf/ghouls.pdf), *Cultural Analysis* 8 (2009).

Works to go on to. The game's Chronicle cites these too.

- **Al-Tabari** (d. 923), *History*, in the SUNY translation: XI [*The Challenge to the Empires*](https://fliphtml5.com/qzpe/dpoo/History_of_Al_Tabari_-_Vol_11/), XII [*The Battle of al-Qadisiyyah*](https://fliphtml5.com/qzpe/pxjf/History_of_Al_Tabari_-_Vol_12/), XIII and XIV on Iraq, Egypt and Iran. The translators' notes say which stories to doubt.
- **Hugh Kennedy**, [*The Great Arab Conquests*](https://books.google.com/books?id=nV28i9Ticz0C) (2007). The best single book to begin with.
- **Fred M. Donner**, [*The Early Islamic Conquests*](https://press.princeton.edu/books/ebook/9781400847877/the-early-islamic-conquests-pdf) (Princeton, 1981).
- **Walter E. Kaegi**, [*Byzantium and the Early Islamic Conquests*](https://doi.org/10.1017/CBO9780511470615) (Cambridge, 1992): the same war from the Roman side.
- [***Encyclopaedia Iranica***](https://www.iranicaonline.org/): scholars' articles on Persia, free to read.
- [***TDV İslâm Ansiklopedisi***](https://islamansiklopedisi.org.tr/): biographies of the commanders, in Turkish, free to read.

Wikipedia is used below for four articles on folklore and weapons, as a way in rather than an authority. Some of these sites turn away automatic link checkers; open the links in a browser.

---

[^hitti-intro]: Al-Baladhuri, *Origins* I, trans. Hitti (1916), introduction, pp. 3–4. The line from al-Tabari is quoted there on p. 3.
[^bal-yarmouk]: Al-Baladhuri I, pp. 207–208.
[^bal-nahavand]: Al-Baladhuri I, pp. 472–475.
[^butler-dates]: Butler, *Arab Conquest of Egypt*, chronological table, p. 544.
[^tdv-khalid]: Mustafa Fayda, ["Khâlid b. Velîd"](https://islamansiklopedisi.org.tr/halid-b-velid), *TDV İslâm Ansiklopedisi* (1997).
[^bal-bridge]: Al-Baladhuri I, pp. 403–405.
[^bal-homs]: Al-Baladhuri I, pp. 210–211.
[^morony-arab]: Michael G. Morony, ["Arab ii. Arab conquest of Iran"](https://www.iranicaonline.org/articles/arab-ii/), *Encyclopaedia Iranica*.
[^tdv-muthanna]: İsrafil Balcı, ["Müsennâ b. Hârise"](https://islamansiklopedisi.org.tr/musenna-b-harise), *TDV İslâm Ansiklopedisi* (2006).
[^tabari-11]: Al-Tabari, *History* XI, [*The Challenge to the Empires*](https://fliphtml5.com/qzpe/dpoo/History_of_Al_Tabari_-_Vol_11/), trans. K. Y. Blankinship (SUNY, 1993).
[^bal-qadis]: Al-Baladhuri I, pp. 409–416; the wounds and the names put forward, pp. 414–415.
[^iran-qadesiya]: D. Gershon Lewental, ["Qādesiya, Battle of"](https://www.iranicaonline.org/articles/qadesiya-battle/), *Encyclopaedia Iranica*.
[^bal-ctesiphon]: Al-Baladhuri I, pp. 417–418. The translator notes that the word is *jinn*.
[^bal-basket]: Al-Baladhuri I, pp. 412–413.
[^bal-mihjan]: Al-Baladhuri I, pp. 413–414.
[^tabari-12]: Al-Tabari, *History* XII, [*The Battle of al-Qādisiyyah*](https://fliphtml5.com/qzpe/pxjf/History_of_Al_Tabari_-_Vol_12/), trans. Yohanan Friedmann (SUNY, 1992), from Sayf ibn Umar.
[^bal-bosra]: Al-Baladhuri I, p. 173.
[^bal-ajnadayn]: Al-Baladhuri I, pp. 174–175.
[^tdv-ajnadayn]: Hakkı Dursun Yıldız, ["Ecnâdeyn Savaşı"](https://islamansiklopedisi.org.tr/ecnadeyn-savasi), *TDV İslâm Ansiklopedisi* (1994).
[^tdv-khawlah]: Kasım Kırbıyık, ["Havle bint Ezver"](https://islamansiklopedisi.org.tr/havle-bint-ezver), *TDV İslâm Ansiklopedisi* (1997).
[^bal-fihl]: Al-Baladhuri I, pp. 176–177.
[^bal-jerusalem]: Al-Baladhuri I, pp. 213–214.
[^bal-damascus]: Al-Baladhuri I, pp. 186–188. Other reports turn the two sides round.
[^bal-umm-hakim]: Al-Baladhuri I, p. 182.
[^bal-samawa]: Al-Baladhuri I, pp. 169–170.
[^bal-jalula]: Al-Baladhuri I, pp. 420–421.
[^iran-jalula]: Klaus Klier, ["Jalula"](https://www.iranicaonline.org/articles/jalula/), *Encyclopaedia Iranica* (2008).
[^bal-hulwan]: Al-Baladhuri I, p. 469.
[^bal-isfahan]: Al-Baladhuri I, pp. 485–487.
[^iran-isfahan]: ["Isfahan iv. Pre-Islamic period"](https://www.iranicaonline.org/articles/isfahan-iv-pre-islamic-period), *Encyclopaedia Iranica*.
[^bal-rayy]: Al-Baladhuri II, trans. Murgotten (1924), pp. 3–5.
[^butler-pelusium]: Butler, pp. 209–214 and 544.
[^butler-heliopolis]: Butler, pp. 230–233 and 544.
[^butler-babylon]: Butler, pp. 249–274 and 545.
[^butler-alexandria]: Butler, p. 545.
[^bal-nubia]: Al-Baladhuri I, pp. 379–381.
[^denoix]: Sylvie Denoix, ["Islamic Historiography on Early Muslim Relations with Nubia"](https://doi.org/10.1017/9781009170031.005) (2022), pp. 103–130.
[^bal-barqa]: Al-Baladhuri I, pp. 352–353.
[^abd-hakam]: Ibn Abd al-Hakam, *Futuh Misr*, [the North African chapters](https://dhspriory.org/kenny/NWAfr/a03.htm) in English.
[^bmcr-kaegi]: Walter E. Kaegi, *Muslim Expansion and Byzantine Collapse in North Africa* (Cambridge, 2010), as reviewed in [*Bryn Mawr Classical Review* 2011.08.10](https://bmcr.brynmawr.edu/2011/2011.08.10/).
[^bal-ifriqiya]: Al-Baladhuri I, pp. 356–357.
[^bal-nishapur]: Al-Baladhuri II, p. 161.
[^bal-merv]: Al-Baladhuri II, pp. 163–164.
[^bal-oxus]: Al-Baladhuri II, pp. 164–168.
[^bal-balkh]: Al-Baladhuri II, p. 167.
[^iran-balkh]: ["Balkh ii. History from the Arab conquest to the Mongols"](https://www.iranicaonline.org/articles/balkh/), *Encyclopaedia Iranica*.
[^bal-yazdegerd]: Al-Baladhuri I, pp. 491–493.
[^landau]: Ella Landau-Tasseron, ["Sayf Ibn 'Umar in Medieval and Modern Scholarship"](https://doi.org/10.1515/islm.1990.67.1.1), *Der Islam* 67 (1990).
[^tdv-qaqa]: Hayrettin Yücesoy, ["Ka'kā' b. Amr"](https://islamansiklopedisi.org.tr/kaka-b-amr), *TDV İslâm Ansiklopedisi* (2001).
[^tdv-dirar]: Nevzat Âşık, ["Dırâr b. Ezver"](https://islamansiklopedisi.org.tr/dirar-b-ezver), *TDV İslâm Ansiklopedisi* (1994).
[^matvieiev]: Andrii Matvieiev, study of the *Futuh al-Sham* ascribed to al-Waqidi, [*Vox Patrum* 77](https://doi.org/10.31743/vp.6571) (2021), pp. 51–80, in Polish.
[^perlman]: Yaara Perlman, ["The Tribal Affiliations of Shuraḥbīl ibn Ḥasana"](https://doi.org/10.1086/707614), *Journal of Near Eastern Studies* 79 (2020), pp. 113–124.
[^tdv-shurahbil]: Mehmet Efendioğlu, ["Şürahbîl b. Hasene"](https://islamansiklopedisi.org.tr/surahbil-b-hasene), *TDV İslâm Ansiklopedisi* (2010).
[^tdv-amr]: Ahmet Önkal, ["Amr b. Âs"](https://islamansiklopedisi.org.tr/amr-b-as), *TDV İslâm Ansiklopedisi* (1991).
[^tdv-hashim]: Asri Çubukçu, ["Hâşim b. Utbe"](https://islamansiklopedisi.org.tr/hasim-b-utbe), *TDV İslâm Ansiklopedisi* (1997).
[^tdv-hudhayfa]: Selman Başaran, ["Huzeyfe b. Yemân"](https://islamansiklopedisi.org.tr/huzeyfe-b-yeman), *TDV İslâm Ansiklopedisi* (1998).
[^tdv-abdallah]: Mustafa Fayda, ["Abdullah b. Sa'd b. Ebû Serh"](https://islamansiklopedisi.org.tr/abdullah-b-sad-b-ebu-serh), *TDV İslâm Ansiklopedisi* (1988).
[^iran-bahman]: Michael G. Morony, ["Bahman Jādūya"](https://www.iranicaonline.org/articles/bahman-jaduya/), *Encyclopaedia Iranica*.
[^iran-rostam]: D. Gershon Lewental, ["Rostam b. Farroḵ-Hormozd"](https://www.iranicaonline.org/articles/rostam-farrokh-hormozd/), *Encyclopaedia Iranica*.
[^iran-nehavand]: C. E. Bosworth, ["Nehāvand"](https://www.iranicaonline.org/articles/nehavand/), *Encyclopaedia Iranica*.
[^filipczak]: Paweł Filipczak, [*An Introduction to the Byzantine Administration in Syro-Palestine on the Eve of the Arab Conquest*](https://doi.org/10.18778/7969-661-1) (Łódź, 2015), pp. 110–117.
[^saraceni]: ["Theodoros"](https://saraceni.uni-koeln.de/wiki/Theodoros), *Repertorium Saracenorum*, University of Cologne.
[^kaegi-1992]: Walter E. Kaegi, [*Byzantium and the Early Islamic Conquests*](https://doi.org/10.1017/CBO9780511470615) (Cambridge, 1992), chapters 5–6.
[^tdv-jabalah]: Mustafa Fayda, ["Cebele b. Eyhem"](https://islamansiklopedisi.org.tr/cebele-b-eyhem), *TDV İslâm Ansiklopedisi* (1993).
[^nubia-kings]: ["Kings"](https://www.medievalnubia.info/dev/index.php/Kings), *Medieval Nubia*, after D. A. Welsby (2002).
[^shinnie]: P. L. Shinnie, "Christian Nubia", *Cambridge History of Africa* II (1978), pp. 564–567.
[^iran-elephant]: ["Elephant"](https://www.iranicaonline.org/articles/elephant/), *Encyclopaedia Iranica*, on elephants in the Sasanian army.
[^iran-sogdian]: ["Sogdian Trade"](https://www.iranicaonline.org/articles/sogdian-trade), *Encyclopaedia Iranica*.
[^aramco-oil]: ["The Oil Weapons"](https://archive.aramcoworld.com/issue/199501/the.oil.weapons.htm), *Aramco World* 46.1 (1995).
[^wiki-mangonel]: ["Mangonel"](https://en.wikipedia.org/wiki/Mangonel), Wikipedia.
[^bal-mangonel]: Al-Baladhuri I, p. 348, on the Roman return to Alexandria in the 640s. For another, at Dabil in Armenia, see p. 314.
[^wiki-mubarizun]: ["Mubarizun"](https://en.wikipedia.org/wiki/Mubarizun), Wikipedia, after David Nicolle.
[^bal-mantlet]: Al-Baladhuri I, pp. 84–85, with the translator's note on the *dabbaba*.
[^bal-elephant-gate]: Al-Baladhuri I, pp. 446–447.
[^wiki-ifrit]: ["Ifrit"](https://en.wikipedia.org/wiki/Ifrit), Wikipedia; Qur'an 27:39.
[^loc-idrisi]: ["Al-Idrisi's Masterpiece of Medieval Geography"](https://blogs.loc.gov/maps/2022/01/al-idrisis-masterpiece-of-medieval-geography/), *Worlds Revealed*, Library of Congress, January 2022.
[^maqbul-idrisi]: S. Maqbul Ahmad, ["Cartography of al-Sharīf al-Idrīsī"](https://www.press.uchicago.edu/books/hoc/HOC_V2_B1/HOC_VOLUME2_Book1_chapter7.pdf), *The History of Cartography* 2.1 (University of Chicago Press, 1992), ch. 7: the date at the opening, the colours in appendix 7.1.
[^rawi-ghoul]: Ahmed Al-Rawi, ["The Mythical Ghoul in Arabic Culture"](https://ocf.berkeley.edu/%7Eculturalanalysis/volume8/pdf/ghouls.pdf), *Cultural Analysis* 8 (2009), pp. 45–69, especially pp. 55–56.
[^bal-kahin]: Al-Baladhuri I, p. 360, translator's note.
[^wiki-suluk]: ["Su'luk"](https://en.wikipedia.org/wiki/Su%27luk), Wikipedia; and A. Arazi, "Ṣuʿlūk", *Encyclopaedia of Islam*, 2nd ed., IX, pp. 863–868.
