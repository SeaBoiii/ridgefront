// The war as it happened: every campaign battle placed in time and on the map, for the
// Chronicle's timeline. Battles that are the game's own tale say so. Dates follow the usual
// chronology of the conquests; where the sources disagree the line says so.
//
// lat/lon place the pin on the painted map (assets/art/ui/warmap.webp), an equirectangular map
// of longitude 5°E–69°E and latitude 10°N–43°N, from Carthage to Balkh and south to Makuria.

export const WAR_MAP = { lon: [5, 69], lat: [10, 43] };

// In order of time. `level` is the campaign battle; `sort` orders entries within a year.
export const TIMELINE = [
  { level: 1, year: null, when: 'Before the conquests', place: 'The Red Wadi, Hijaz', lat: 26.1, lon: 38.1, tale: true,
    line: 'Where the story begins: outlaws of the desert hold the wells on the caravan road.' },
  { level: 2, year: null, when: 'Before the conquests', place: 'The Sarawat highlands', lat: 21.4, lon: 40.5, tale: true,
    line: 'The outlaws flee to the high road and its only spring, among the junipers.' },
  { level: 20, year: null, when: 'Before the conquests', place: 'The Red Wadi, by night', lat: 26.6, lon: 37.5, tale: true,
    line: 'A caravan attacked in the dark, and four beacons to light along the wadi.' },
  { level: 26, year: null, when: 'Before the conquests', place: 'The northern salt flats, Hijaz', lat: 27.9, lon: 39.2, tale: true,
    line: 'A sandstone ridge across the blazing flats guards the northern road out of the Red Wadi.' },
  { level: 3, year: 633, when: 'Early 633', place: 'The marshes of lower Iraq', lat: 31.0, lon: 47.2,
    line: 'Before Khalid came, al-Muthanna ibn Haritha and the Banu Shayban raided the Persian frontier in the reed country of lower Iraq.' },
  { level: 4, year: 633, when: 'Spring 633', place: 'The Iraqi frontier', lat: 29.9, lon: 46.5,
    line: 'Khalid ibn al-Walid was sent from Arabia to join the war in Iraq, where Hormozd held the frontier for Persia. The siege of your citadel is the game’s.' },
  { level: 21, year: 633, when: 'April 633', place: 'Kazima, near the head of the Gulf', lat: 29.4, lon: 47.7,
    line: 'The Battle of Chains opened Khalid’s campaign in Iraq. The chained Persian foot and Khalid’s duel with Hormozd come from Sayf ibn Umar’s account.' },
  { level: 22, year: 633, when: 'May 633', place: 'Walaja, on the lower Euphrates', lat: 31.7, lon: 45.9,
    line: 'Khalid held the Persian army on an open plain while hidden cavalry struck its rear: the double envelopment of Walaja.' },
  { level: 24, year: 634, when: 'Spring 634', place: 'The Samawa desert', lat: 33.0, lon: 39.6,
    line: 'Khalid led his army across the waterless Samawa from Iraq to Syria. The march home past the burning wells is the game’s tale.' },
  { level: 8, year: 634, when: 'Mid 634', place: 'Bosra, the black basalt city', lat: 32.5, lon: 36.5,
    line: 'Bosra, the Roman frontier city of black basalt, opened its gates to the Muslim armies on terms soon after Khalid reached Syria.' },
  { level: 9, year: 634, when: 'July 634', place: 'Ajnadayn, in Palestine', lat: 31.7, lon: 34.95,
    line: 'The first great battle with the Romans in Palestine. Some accounts name Theodore, the emperor’s brother, as the Roman commander.' },
  { level: 5, year: 634, when: 'Autumn 634', place: 'The Euphrates near al-Hira', lat: 32.0, lon: 44.4,
    line: 'At the Battle of the Bridge Persian elephants broke Abu Ubayd’s army; al-Muthanna held the bridge of boats while the survivors crossed.' },
  { level: 10, year: 635, when: '634–635', place: 'Damascus', lat: 33.5, lon: 36.3,
    line: 'The siege of Damascus. Tradition tells of Dirar ibn al-Azwar’s capture and his sister Khawlah’s ride to free him.' },
  { level: 23, year: 635, when: 'January 635', place: 'Fihl (Pella), in the Jordan valley', lat: 32.45, lon: 35.6,
    line: 'The Romans flooded the plain from the dikes of Baysan. The Muslim army waited for the ground to dry, and the Roman night attack ended in the mud.' },
  { level: 12, year: 636, when: 'August 636', place: 'The Yarmouk river', lat: 32.8, lon: 35.95,
    line: 'Over six days near the Yarmouk the great Roman army of Vahan was broken, and Syria was lost to the empire.' },
  { level: 6, year: 636, when: 'Late 636', place: 'al-Qadisiyyah', lat: 31.8, lon: 44.3,
    line: 'Over several days the Persian army of Rostam Farrokhzad and its elephants were defeated; al-Qa’qa’s arrival from Syria is one of the story’s famous moments.' },
  { level: 25, year: 637, when: '637', place: 'Jerusalem', lat: 31.78, lon: 35.23,
    line: 'After a long siege the Patriarch Sophronius surrendered the city to the caliph Umar in person, and its people were given a covenant of safety for their lives, property and churches.' },
  { level: 7, year: 637, when: 'Spring 637', place: 'Ctesiphon, on the Tigris', lat: 33.1, lon: 44.6,
    line: 'The Persian capital, with its great vaulted palace, fell to the army of Sa’d ibn Abi Waqqas.' },
  { level: 15, year: 637, when: 'Late 637', place: 'Jalula, in the Diyala valley', lat: 34.3, lon: 45.2,
    line: 'A hard-won victory that opened the road into the Iranian highlands, though the accounts disagree about its commanders and its course.' },
  { level: 28, year: 637, when: 'Winter 637', place: 'Hulwan Pass, Zagros frontier', lat: 34.46, lon: 45.86,
    line: 'The army took Hulwan, the ancient gate onto the Iranian plateau. One tradition credits al-Qa’qa’ ibn Amr, another Jarir ibn Abdallah.' },
  { level: 11, year: 640, when: 'The 640s', place: 'The Taurus passes', lat: 37.4, lon: 35.4,
    line: 'Raids across the Taurus mountains into Roman Anatolia became a yearly hazard. This raid, and its winter, are the game’s.' },
  { level: 17, year: 640, when: 'Early 640', place: 'Pelusium, the gate of Egypt', lat: 31.05, lon: 32.55,
    line: 'Pelusium fell to Amr ibn al-As after a siege of about a month, and the road into Egypt lay open.' },
  { level: 31, year: 640, when: 'July 640', place: 'Heliopolis (Ayn Shams), Egypt', lat: 30.13, lon: 31.31,
    line: 'Amr ibn al-As drew Theodore’s Roman field army into a prepared flank ambush near Heliopolis, breaking imperial control of the open Nile.' },
  { level: 18, year: 641, when: 'Spring 641', place: 'Babylon fortress, on the Nile', lat: 30.0, lon: 31.25,
    line: 'The Roman fortress held out for months and surrendered on terms; its garrison left by the river. Alexandria came to terms that November.' },
  { level: 32, year: 641, when: 'Late 641', place: 'Alexandria, on the Mediterranean', lat: 31.2, lon: 29.92,
    line: 'Behind limestone sea-walls and an imperial fleet, Alexandria held until terms were struck in November 641; the Roman garrison embarked by sea.' },
  { level: 16, year: 642, when: '642', place: 'Nahavand, in the Zagros', lat: 34.2, lon: 48.4,
    line: 'The “victory of victories”: an-Nu’man ibn Muqrin fell, Hudhayfa ibn al-Yaman carried the army forward, and the Persian field army broke.' },
  { level: 29, year: 642, when: 'Late 642', place: 'Jayy (Isfahan), on the Zayanderud', lat: 32.65, lon: 51.67,
    line: 'Following Nahavand, Muslim columns advanced across the golden Iranian steppe to Jayy, securing central Iran on terms.' },
  { level: 33, year: 642, when: 'Late 642', place: 'Barqa, Cyrenaica', lat: 32.5, lon: 20.9,
    line: 'Amr ibn al-As pushed west from Alexandria across the desert coast to Barqa, securing Cyrenaica on terms.' },
  { level: 30, year: 643, when: '643', place: 'The Elburz road, toward Rayy', lat: 35.58, lon: 51.43,
    line: 'Layered earthworks and upland noble levies resisted along the road toward Rayy and the Elburz foothills before the highway east opened.' },
  { level: 34, year: 643, when: '643', place: 'Tripoli, on the Libyan coast', lat: 32.85, lon: 13.2,
    line: 'After a month-long coastal siege, Tripoli opened the western road toward the Byzantine Exarchate of Carthage.' },
  { level: 35, year: 647, when: '647', place: 'Sufetula, Ifriqiya', lat: 35.2, lon: 9.1,
    line: 'Abdallah ibn Sa’d defeated Exarch Gregory on the olive plain of Sufetula, breaking Byzantine military dominance in Roman Africa.' },
  { level: 36, year: 648, when: '648', place: 'The Atlas foothills, Ifriqiya', lat: 35.5, lon: 8.0,
    line: 'Advance guards secured the mountain passes west of Sufetula before terms were settled with the African provinces.' },
  { level: 37, year: 651, when: '651', place: 'Nishapur, Khorasan', lat: 36.2, lon: 58.8,
    line: 'Eastward along the Silk Road, entrenched ramparts before Nishapur yielded to siege and negotiated terms.' },
  { level: 38, year: 651, when: '651', place: 'Merv, Khorasan', lat: 37.65, lon: 62.1,
    line: 'The great oasis city of Merv surrendered on treaty terms, anchoring the eastern frontier along the Silk Road.' },
  { level: 39, year: 652, when: '652', place: 'The Oxus (Amu Darya) crossing', lat: 37.35, lon: 65.9,
    line: 'Al-Ahnaf ibn Qays checked Sogdian and steppe riders along the muddy river crossings of the Oxus.' },
  { level: 19, year: 652, when: '652', place: 'Dongola, in Makuria', lat: 18.2, lon: 30.75,
    line: 'Two campaigns against Makuria could not take Dongola. Abdallah ibn Sa’d and King Qalidurut agreed the Baqt, which held for centuries.' },
  { level: 40, year: 652, when: '652', place: 'Balkh, Bactria', lat: 36.75, lon: 66.9,
    line: 'Ancient Balkh beneath the Hindu Kush submitted to al-Ahnaf ibn Qays, closing the first great wave of campaigns from Arabia to the Oxus.' },
  { level: 13, year: null, when: 'The tale’s ending', place: 'The lava fields', lat: 25.6, lon: 39.9, tale: true,
    line: 'Home again, where the Ifrit’s outlaws are burning the wells.' },
  { level: 27, year: null, when: 'The tale’s ending', place: 'The Obsidian Gate, harrat', lat: 25.4, lon: 40.15, tale: true,
    line: 'Field Sappers breach the outlaws’ spiked lava-stone barricade on the road into the crater.' },
  { level: 14, year: null, when: 'The tale’s ending', place: 'The Throne of the Ifrit', lat: 25.2, lon: 40.4, tale: true,
    line: 'The fire djinn of the old stories, on its throne of ash.' },
];

// Where a pin goes on the map, as fractions of its width and height (clamped to the edge, with
// `off` set, for places beyond it).
export function mapPoint(e) {
  const x = (e.lon - WAR_MAP.lon[0]) / (WAR_MAP.lon[1] - WAR_MAP.lon[0]);
  const y = (WAR_MAP.lat[1] - e.lat) / (WAR_MAP.lat[1] - WAR_MAP.lat[0]);
  const cx = Math.min(0.98, Math.max(0.02, x));
  const cy = Math.min(0.97, Math.max(0.03, y));
  const offDir = x < 0.02 ? 'west' : x > 0.98 ? 'east' : y > 0.97 ? 'south' : y < 0.03 ? 'north' : null;
  return { x: cx, y: cy, off: !!offDir, offDir };
}

// Places so close that their pins would cover each other are eased apart: `gap` is the least
// distance between two pins, as a fraction of the map's width. Returns the points, same order.
export function spreadPins(points, gap) {
  const out = points.map((p) => ({ ...p }));
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        // The map is 16:10, so a step down is worth 0.625 of a step across.
        let dx = b.x - a.x;
        let dy = (b.y - a.y) * 0.625;
        let d = Math.hypot(dx, dy);
        if (d >= gap - 1e-6) continue;
        if (d < 1e-6) [dx, dy, d] = [Math.cos(i + j), Math.sin(i + j), 1];
        const push = (gap - Math.hypot(b.x - a.x, (b.y - a.y) * 0.625)) / 2;
        a.x -= (dx / d) * push;
        b.x += (dx / d) * push;
        a.y -= ((dy / d) * push) / 0.625;
        b.y += ((dy / d) * push) / 0.625;
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const p of out) {
    p.x = Math.min(0.98, Math.max(0.02, p.x));
    p.y = Math.min(0.97, Math.max(0.03, p.y));
  }
  return out;
}
