// Commander speeches: short, voiced moments in every campaign battle, one as it opens and one at
// its turning point, and a word from the enemy commander when he takes the field. The field slows
// for a breath, the speaker's portrait comes up, and the English words land in time with the
// voice. Each commander speaks in his own language: Arabic for the Muslim commanders (and your
// own captain), Persian for the Sasanian generals, Greek for the Roman ones. After your side's
// speeches the army answers with a roar, and fights a little harder for a few seconds.
//
// `on` is what sets a speech off: 'start', or a battle event ('heroes' for the relief arriving,
// 'trapSprung', 'chainBroken', 'boss' with `utype` for a commander taking the field, ...), with
// `n` to pick the n-th one. Three come from the state of the battle: 'fortHalf' (your walls at
// half), 'enemyHalf' (theirs) and 'objectiveHalf' (the mission half done).
//
// `text` is the English subtitle (words between *stars* are stressed); `native` is what is
// spoken, sentence for sentence, so the subtitle can follow the voice. `tone` sets the delivery.
// The lines are the game's own, written for it; none is a quotation.

export const SPEAKERS = {
  captain: { name: 'Your captain', title: 'Commander of the caravan guard', portrait: 'captain', lang: 'ar', tts: 'ar-JO-TaimNeural' },
  khalid: { name: 'Khalid ibn al-Walid', title: 'The Sword of God', portrait: 'khalid', lang: 'ar', tts: 'ar-SA-HamedNeural' },
  muthanna: { name: 'al-Muthanna ibn Haritha', title: 'Chief of the Banu Shayban', portrait: 'muthanna', lang: 'ar', tts: 'ar-IQ-BasselNeural' },
  qaqa: { name: "al-Qa'qa ibn Amr", title: 'Champion of the Banu Tamim', portrait: 'qaqa', lang: 'ar', tts: 'ar-KW-FahedNeural' },
  khawlah: { name: 'Khawlah bint al-Azwar', title: 'The rider in black', portrait: 'khawlah', lang: 'ar', tts: 'ar-SA-ZariyahNeural' },
  dirar: { name: 'Dirar ibn al-Azwar', title: 'The bare-chested champion', portrait: 'dirar', lang: 'ar', tts: 'ar-YE-SalehNeural' },
  amr: { name: 'Amr ibn al-As', title: 'Conqueror of Egypt', portrait: 'amr', lang: 'ar', tts: 'ar-EG-ShakirNeural' },
  numan: { name: "an-Nu'man ibn Muqrin", title: 'Commander at Nahavand', portrait: 'numan', lang: 'ar', tts: 'ar-OM-AbdullahNeural' },
  hudhayfa: { name: 'Hudhayfa ibn al-Yaman', title: 'Keeper of the secret', portrait: 'hudhayfa', lang: 'ar', tts: 'ar-QA-MoazNeural' },
  hashim: { name: 'Hashim ibn Utba', title: 'The one-eyed', portrait: 'hashim', lang: 'ar', tts: 'ar-AE-HamdanNeural' },
  abdallah: { name: "Abdallah ibn Sa'd", title: 'Governor of Egypt', portrait: 'abdallah-sad', lang: 'ar', tts: 'ar-LY-OmarNeural' },
  ahnaf: { name: 'al-Ahnaf ibn Qays', title: 'Commander of Khorasan', portrait: 'ahnaf', lang: 'ar', tts: 'ar-IQ-BasselNeural' },
  abuubayd: { name: 'Abu Ubayd al-Thaqafi', title: 'Commander at the Bridge', portrait: 'abu-ubayd', lang: 'ar', tts: 'ar-BH-AliNeural' },
  shurahbil: { name: 'Shurahbil ibn Hasana', title: 'Commander in Palestine', portrait: 'shurahbil', lang: 'ar', tts: 'ar-SY-LaithNeural' },
  // The enemy's commanders, in their own languages.
  hormozd: { name: 'Hormozd', title: 'Persian governor of the frontier', portrait: 'hormozd', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  bahman: { name: 'Bahman Jadhuyih', title: 'Persian general', portrait: 'bahman', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  rostam: { name: 'Rostam Farrokhzad', title: 'General of all Persia', portrait: 'rostam', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  khurrazad: { name: 'Khurrazad', title: 'Persian commander at Jalula', portrait: 'khurrazad', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  mardanshah: { name: 'Mardanshah', title: 'Persian commander at Nahavand', portrait: 'mardanshah', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  theodore: { name: 'Theodore', title: "The emperor's brother", portrait: 'theodore-brother', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  theodoreEgypt: { name: 'Theodore', title: 'Imperial commander in Egypt', portrait: 'theodore-egypt', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  vahan: { name: 'Vahan', title: 'Commander of the Roman army', portrait: 'vahan', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  george: { name: 'George', title: 'Roman commander', portrait: 'george-babylon', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  garrison: { name: 'The garrison commander', title: 'Jerusalem', portrait: 'george-babylon', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  gregory: { name: 'Exarch Gregory', title: 'Patrician of Carthage', portrait: 'gregory', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
  mahoe: { name: 'Mahoe Suri', title: 'Marzban of Merv', portrait: 'mahoe', lang: 'fa', tts: 'fa-IR-FaridNeural', foe: true },
  // An Arab king who fought for Rome, so he speaks Arabic; and the king of Makuria, whose court
  // wrote and prayed in Greek (Old Nubian has no voice to give him).
  jabalah: { name: 'Jabalah ibn al-Aiham', title: 'King of Ghassan', portrait: 'jabalah', lang: 'ar', tts: 'ar-SY-LaithNeural', foe: true },
  qalidurut: { name: 'Qalidurut', title: 'King of Makuria', portrait: 'qalidurut', lang: 'el', tts: 'el-GR-NestorasNeural', foe: true },
};

const S = (id, on, who, text, native, tone = 'rousing', more = {}) => ({ id, on, who, text, native, tone, n: null, ...more });

export const SPEECHES = {
  1: [
    S('1-start', 'start', 'captain', "These wells feed every caravan on the road, and the Sa'alik want them. *Dig in*, raise a line, and show them whose road this is.",
      'هذه الآبارُ تسقي كلَّ قافلةٍ على الطريق، والصعاليكُ يطمعون فيها. احفروا، وأقيموا الصفّ، وأَروهم لمن هذا الطريق!', 'determined'),
    S('1-turn', 'enemyHalf', 'captain', 'Their wall is cracking! One more push and the wadi is *free*!', 'سورُهم يتصدّع! دفعةٌ أخرى ويتحرّرُ الوادي!', 'shout'),
  ],
  2: [
    S('2-start', 'start', 'captain', 'Whoever holds the ridge holds the road below it. Take the high ground, and *hold* it.', 'مَن ملكَ الحَيدَ ملكَ الطريقَ تحته. خذوا المرتفعَ، واثبتوا عليه.', 'determined'),
    S('2-turn', 'objectiveHalf', 'captain', 'Half the ridge is ours! Do not give back a *single step*!', 'نصفُ الحَيدِ لنا! لا تتراجعوا خطوةً واحدة!', 'shout'),
  ],
  20: [
    S('20-start', 'start', 'captain', 'Lanterns up. They can see us, and we cannot see them. So we bring the *light* to them. Every fire we light leaves them less dark to hide in.',
      'ارفعوا القناديل. هم يروننا ونحن لا نراهم. فلنحملِ النورَ إليهم. كلُّ نارٍ نوقدُها تُضيّقُ عليهم الظلامَ الذي يختبئون فيه.', 'calm'),
    S('20-turn', 'beaconLit', 'captain', 'Two fires burning! Archers, now you can *see* them. Make every arrow count!', 'ناران تشتعلان! أيها الرماة، الآن ترونهم. اجعلوا لكلِّ سهمٍ هدفًا!', 'shout', { n: 2 }),
  ],
  3: [
    S('3-start', 'start', 'muthanna', 'They think the marsh will swallow us. We were raised in harder country than this. Keep together, and *keep moving*.',
      'يظنّون أنّ المستنقعَ سيبتلعنا. لقد نشأنا في أرضٍ أقسى من هذه. تماسكوا، وواصلوا المسير.', 'determined'),
    S('3-turn', 'fortHalf', 'muthanna', 'Hold! The reeds bend in the wind, but they do not *break*. Neither will we!', 'اثبتوا! القصبُ ينحني للريح لكنّه لا ينكسر. ولن ننكسرَ نحن!', 'shout'),
  ],
  4: [
    S('4-start', 'start', 'muthanna', 'Hormozd brings three men for every one of ours. We do not need to beat them today. We need to *hold*, until help comes.',
      'يأتي هرمزُ بثلاثةِ رجالٍ مقابلَ كلِّ واحدٍ منّا. لا يلزمُنا أن نهزمَهم اليوم. يلزمُنا أن نصمدَ حتى يأتيَ المدد.', 'determined'),
    S('4-foe', 'boss', 'hormozd', 'Go back to your desert. Persia does not bargain with *raiders*.', 'به بیابان خود بازگردید. ایران با راهزنان معامله نمی‌کند.', 'calm', { utype: 'hormozd' }),
    S('4-turn', 'heroes', 'khalid', 'I have crossed the desert to stand beside you. Now, *break them*!', 'قطعتُ الصحراءَ لأقفَ إلى جانبِكم. والآن، حطِّموهم!', 'shout'),
  ],
  21: [
    S('21-start', 'start', 'khalid', 'They come in chains, so that none of them can run. A chained man cannot *rest*, either. Fall back, and let them march until their legs fail.',
      'جاؤوا مُسلسَلين كي لا يفرَّ منهم أحد. والمُسلسَلُ لا يستريحُ أيضًا. تراجعوا، ودعوهم يسيرون حتى تخورَ أرجلُهم.', 'calm'),
    S('21-turn', 'chainBroken', 'khalid', 'The first chain is broken! The others will tire the same way. *Again*!', 'انكسرت السلسلةُ الأولى! وسيتعبُ الباقون كذلك. مرّةً أخرى!', 'shout', { n: 1 }),
    S('21-foe', 'boss', 'hormozd', 'Khalid! Come out and face me, *man to man*!', 'خالد! بیرون بیا و تن به تن با من بجنگ!', 'shout', { utype: 'hormozd' }),
  ],
  22: [
    S('22-start', 'start', 'khalid', 'They see a small army on an open plain. They do not see what waits behind the hills. Hold the centre, and *wait* for my horn.',
      'يرون جيشًا صغيرًا في سهلٍ مكشوف. ولا يرون ما ينتظرُهم خلفَ التلال. اثبتوا في القلب، وانتظروا بوقي.', 'calm'),
    S('22-foe', 'boss', 'bahman', 'Throw in the heavy foot. Crush them before *nightfall*!', 'پیادگان سنگین را به میدان بفرستید. پیش از شب درهمشان بکوبید!', 'shout', { utype: 'bahman' }),
    S('22-turn', 'trapSprung', 'khalid', '*Now!* Sound the horns! Let them feel our steel at their backs!', 'الآن! انفخوا في الأبواق! ليشعروا بسيوفِنا في ظهورِهم!', 'shout'),
  ],
  5: [
    S('5-start', 'start', 'abuubayd', 'This bridge is the only road back across the river. Get every column over it, and *do not stop*.', 'هذا الجسرُ طريقُنا الوحيدُ عبرَ النهر. اعبروا به كلَّ الصفوف، ولا تتوقّفوا.', 'determined'),
    S('5-foe', 'boss', 'bahman', 'Drive them into the river. Let the Euphrates *finish* them.', 'آنان را به رود برانید. بگذارید فرات کارشان را تمام کند.', 'calm', { utype: 'bahman' }),
    S('5-turn', 'heroes', 'muthanna', 'I will hold the bridge myself. *Get them across*, all of them!', 'سأحمي الجسرَ بنفسي. اعبروا بهم، جميعِهم!', 'shout'),
  ],
  6: [
    S('6-start', 'start', 'captain', 'Their elephants will come first. Do not run from the beasts. Strike at the men who *ride* them, and the beasts will turn.',
      'ستتقدّمُ فيلتُهم أوّلًا. لا تفرّوا من الوحوش. اضربوا راكبيها، فتولّي الوحوشُ مدبرة.', 'determined'),
    S('6-foe', 'boss', 'rostam', 'Bring the elephants forward. Let the earth *shake* beneath them!', 'فیل‌ها را پیش ببرید. بگذارید زمین زیر پایشان بلرزد!', 'shout', { utype: 'rostam' }),
    S('6-turn', 'heroes', 'qaqa', "Qa'qa ibn Amr, and a thousand riders behind me! Let their elephants see some *new* faces!", 'أنا القعقاعُ بنُ عمرو، ومعي ألفُ فارس! لِتَرَ فيلتُهم وجوهًا جديدة!', 'shout'),
  ],
  7: [
    S('7-start', 'start', 'qaqa', 'There it stands, the white palace of the Persian kings. The river is behind us now. *Forward*.', 'ها هو القصرُ الأبيضُ لملوكِ فارس. صار النهرُ خلفَنا الآن. إلى الأمام.', 'determined'),
    S('7-turn', 'enemyHalf', 'qaqa', 'The palace walls are giving way! Bring up the engines, and *keep them throwing*!', 'أسوارُ القصرِ تتهاوى! قدِّموا المجانيق، وأديموا الرمي!', 'shout'),
  ],
  8: [
    S('8-start', 'start', 'khalid', 'We crossed the waterless desert to reach Syria. A few black walls will not stop us now. *Up*, and at them!',
      'عبرنا الصحراءَ بلا ماءٍ لنبلغَ الشام. لن توقفَنا الآن بضعةُ أسوارٍ سوداء. انهضوا، وعليهم!', 'rousing'),
    S('8-turn', 'enemyHalf', 'khalid', 'Their walls are cracking! *Keep the stones flying*!', 'أسوارُهم تتشقّق! واصلوا رميَ الحجارة!', 'shout'),
  ],
  9: [
    S('9-start', 'start', 'khalid', 'The biggest Roman army we have ever faced. Do not count them. Fight the man *in front of you*.', 'هذا أعظمُ جيشٍ للرومِ لقيناه. لا تعدّوهم. قاتلوا الرجلَ الذي أمامَكم.', 'determined'),
    S('9-foe', 'boss', 'theodore', 'For the emperor! Drive them back into the *desert*!', 'Για τον αυτοκράτορα! Διώξτε τους πίσω στην έρημο!', 'shout', { utype: 'theodore' }),
    S('9-turn', 'heroes', 'dirar', 'Make way! I will open their line *myself*!', 'أفسحوا الطريق! سأشقُّ صفَّهم بنفسي!', 'shout'),
  ],
  10: [
    S('10-start', 'start', 'captain', 'They took our men in the night. We are going to bring every one of them *home*.', 'أخذوا رجالَنا في الليل. وسنعيدُهم جميعًا إلى ديارِهم.', 'determined'),
    S('10-turn', 'heroes', 'khawlah', 'They took my brother. I have come to *take him back*. Ride with me!', 'أخذوا أخي. وجئتُ لأستردَّه. اركبوا معي!', 'shout'),
  ],
  23: [
    S('23-start', 'start', 'shurahbil', 'They have drowned the fields to keep us out. Let them. We will stand on dry ground, and let *them* come to us through the mud.',
      'أغرقوا الحقولَ ليصدّونا. فليفعلوا. سنقفُ على الأرضِ اليابسة، وندعُهم يأتوننا عبرَ الوحل.', 'calm'),
    S('23-turn', 'flood', 'shurahbil', 'There goes the dike! Stay on the dry ground. Archers: anything in that mud is *yours*.', 'انهارَ السدّ! الزموا الأرضَ اليابسة. أيّها الرماة: كلُّ ما في ذلك الوحلِ لكم.', 'shout'),
    S('23-foe', 'boss', 'theodore', 'Now, in the dark! Strike them while they *sleep*!', 'Τώρα, μέσα στο σκοτάδι! Χτυπήστε τους όσο κοιμούνται!', 'shout', { utype: 'theodore' }),
  ],
  11: [
    S('11-start', 'start', 'captain', 'Snow in the pass, and Romans on the heights. The wagons must get through. Nobody rests until they *roll*.', 'ثلجٌ في الممرّ، والرومُ على المرتفعات. لا بدَّ أن تعبرَ العربات. لا راحةَ لأحدٍ حتى تسير.', 'determined'),
    S('11-turn', 'wagonsRoll', 'captain', 'The road is open! Walk them home, and *do not look back*.', 'انفتحَ الطريق! سيروا بها إلى الديار، ولا تلتفتوا.', 'shout'),
  ],
  12: [
    S('12-start', 'start', 'shurahbil', "Six days they have pressed us. Today *decides* it. Hold the line, and wait for Khalid's horsemen.", 'ستّةَ أيّامٍ وهم يضغطون علينا. واليومَ يُحسَمُ الأمر. اثبتوا في الصفّ، وانتظروا فرسانَ خالد.', 'determined'),
    S('12-foe', 'boss', 'vahan', "Today the empire's whole strength stands here. Not one step *back*!", 'Σήμερα όλη η δύναμη της αυτοκρατορίας στέκεται εδώ. Ούτε ένα βήμα πίσω!', 'shout', { utype: 'vahan' }),
    S('12-jabalah', 'commanderArrives', 'jabalah', 'You speak my tongue, but you will not take my *kingdom*. Ghassan, ride!', 'تتكلّمونَ لساني، لكنّكم لن تأخذوا مُلكي. يا آلَ غسّان، اركبوا!', 'shout', { utype: 'jabalah' }),
    S('12-turn', 'heroes', 'khalid', 'Cut between their horse and their foot, and the Roman army is *finished*!', 'افصلوا بينَ خيلِهم ورَجْلِهم، وينتهي جيشُ الروم!', 'shout'),
  ],
  25: [
    S('25-start', 'start', 'amr', 'We will not storm the holy city. We close the roads, and we *wait*. Hunger opens gates that no ram ever could.', 'لن نقتحمَ المدينةَ المقدّسة. سنُغلقُ الطرقَ وننتظر. الجوعُ يفتحُ أبوابًا لا يفتحُها كبش.', 'calm'),
    S('25-foe', 'boss', 'garrison', 'Open the gate! Drive them off *our roads*!', 'Ανοίξτε την πύλη! Διώξτε τους από τους δρόμους μας!', 'shout', { utype: 'george' }),
    S('25-turn', 'reliefArrives', 'amr', 'Romans on the coast road, *behind us*! Turn and meet them, then back to the roads!', 'الرومُ على طريقِ الساحل، خلفَنا! استديروا ولاقوهم، ثمّ عودوا إلى الطرق!', 'shout'),
  ],
  24: [
    S('24-start', 'start', 'captain', 'Every soldier drinks. The more of us, the faster the skins run dry. Take the wells *one by one*, and do not linger.',
      'كلُّ جنديٍّ يشرب. وكلّما كثُرنا جفّتِ القِرَبُ أسرع. خذوا الآبارَ واحدةً تلوَ الأخرى، ولا تتلكّؤوا.', 'determined'),
    S('24-turn', 'wellTaken', 'captain', 'The last well is ours! *Hold it*, and the desert is ours with it!', 'آخرُ بئرٍ لنا! احموها، تكنِ الصحراءُ لنا معها!', 'shout', { n: 3 }),
  ],
  13: [
    S('13-start', 'start', 'captain', "The Ifrit's fire took our wells. We are taking them *back*.", 'أخذتْ نارُ العفريتِ آبارَنا. وها نحن نستردُّها.', 'determined'),
    S('13-turn', 'enemyHalf', 'captain', 'Their camp is burning now, not ours! *Keep at them*!', 'معسكرُهم هو الذي يحترقُ الآن، لا معسكرُنا! واصلوا الضغطَ عليهم!', 'shout'),
  ],
  14: [
    S('14-start', 'start', 'captain', 'A fire djinn on a throne of ash. Tales are for the campfire. Tonight we *end* this one.', 'جِنّيُّ نارٍ على عرشٍ من رماد. الحكاياتُ لسَمَرِ المواقد. والليلةَ ننهي هذه الحكاية.', 'calm'),
    S('14-turn', 'boss', 'captain', 'There it is! It bleeds like anything else. *Bring it down*!', 'ها هو! إنّه ينزفُ كغيره. أسقطوه!', 'shout', { utype: 'warlord' }),
  ],
  15: [
    S('15-start', 'start', 'qaqa', 'Trenches, thorns and caltrops: they have dug in deep. We will dig them *out*.', 'خنادقُ وأشواكٌ وحَسَك: لقد تحصّنوا عميقًا. وسنقتلعُهم منها.', 'determined'),
    S('15-foe', 'boss', 'khurrazad', 'Let them come at the trench. Every one who falls in *stays* there.', 'بگذارید به خندق بیایند. هر که در آن بیفتد همان‌جا می‌ماند.', 'calm', { utype: 'khurrazad' }),
    S('15-turn', 'heroes', 'hashim', 'The trench is breached! *Through it*, now!', 'اختُرقَ الخندق! اعبروه، الآن!', 'shout'),
  ],
  16: [
    S('16-start', 'start', 'numan', 'They will not come out from behind their works, so we will make them. Fall back when I say, and *only* when I say.', 'لن يخرجوا من وراءِ تحصيناتِهم، فسنُخرجُهم نحن. تراجعوا حين آمرُكم، ولا تتراجعوا إلّا حين آمرُكم.', 'calm'),
    S('16-foe', 'boss', 'mardanshah', 'Stay behind the works. Let them *break* themselves on our walls.', 'پشت استحکامات بمانید. بگذارید خودشان را بر دیوارهای ما بشکنند.', 'calm', { utype: 'mardanshah' }),
    S('16-turn', 'ambush', 'hudhayfa', 'The banner still stands! *Turn*, and strike them now!', 'الرايةُ ما زالت قائمة! استديروا، واضربوهم الآن!', 'shout'),
  ],
  17: [
    S('17-start', 'start', 'captain', 'Pelusium guards the road into Egypt. Take the road before its gate, and *hold* it.', 'الفَرَما تحرسُ طريقَ مصر. خذوا الطريقَ أمامَ بابِها، واثبتوا عليه.', 'determined'),
    S('17-turn', 'heroes', 'amr', 'Egypt is waiting, and I do not like to keep it waiting. *Forward*!', 'مصرُ تنتظر، ولا أحبُّ أن أُطيلَ انتظارَها. إلى الأمام!', 'rousing'),
  ],
  18: [
    S('18-start', 'start', 'captain', 'The fortress of Babylon, on the Nile. Bring up the rams, and keep them *moving*.', 'حصنُ بابليون على النيل. قدِّموا الكِباش، وأبقوها تتقدّم.', 'determined'),
    S('18-foe', 'boss', 'george', 'The walls of Babylon have never fallen. They will *not* fall today.', 'Τα τείχη της Βαβυλώνας δεν έπεσαν ποτέ. Δεν θα πέσουν ούτε σήμερα.', 'calm', { utype: 'george' }),
    S('18-turn', 'heroes', 'amr', 'Hold the garrison off the rams, and Babylon *falls*!', 'ردّوا الحاميةَ عن الكِباش، يسقطْ بابليون!', 'shout'),
  ],
  19: [
    S('19-start', 'start', 'captain', 'The archers of Makuria do not miss. Shields up, heads down, and *hold* until help comes.', 'رماةُ المقُرّة لا يُخطئون. ارفعوا التروس، واخفضوا الرؤوس، واصمدوا حتى يأتيَ المدد.', 'determined'),
    S('19-foe', 'boss', 'qalidurut', 'Dongola has never bowed to any king. Archers, aim for their *eyes*!', 'Η Δογκόλα δεν έσκυψε ποτέ σε κανέναν βασιλιά. Τοξότες, σημαδέψτε στα μάτια!', 'shout', { utype: 'qalidurut' }),
    S('19-turn', 'heroes', 'abdallah', 'We have shown them we will not break. Now let us make an *honourable* peace.', 'أريناهم أنّنا لا ننكسر. فلنعقدِ الآنَ صلحًا كريمًا.', 'calm'),
  ],
  26: [
    S('26-start', 'start', 'captain', 'They have taken the salt ridge above the caravan trail. Claim the *high ground* and clear the flats!', 'لقد احتلّوا التلّةَ المالحةَ فوقَ دربِ القوافل. سيطروا على المرتفعِ وطهّروا السبخة!', 'determined'),
    S('26-turn', 'enemyHalf', 'captain', 'The crest is ours and their camp is breaking. *Drive* them off the salt!', 'القمّةُ لنا ومعسكرُهم يتداعى. اطردوهم عن الملح!', 'shout'),
  ],
  27: [
    S('27-start', 'start', 'captain', 'They barred the gorge with black basalt and timber. Send the *Sappers* forward to crack the barricade!', 'سدّوا الممرَّ بالبازلتِ الأسودِ والخشب. أرسلوا النقّابين إلى الأمام لتحطيمِ المتراس!', 'determined'),
    S('27-turn', 'enemyHalf', 'captain', 'The obsidian wall is breached! Pour through the gap and *break* their gate!', 'اختُرقَ سورُ البازلت! اندفعوا عبر الثغرةِ وحطّموا بوّابتَهم!', 'shout'),
  ],
  28: [
    S('28-start', 'start', 'qaqa', 'Hulwan is the hinge between Iraq and the mountains of Iran. Raise the *standard* and push them off the ridge!', 'حلوانُ هي المفصلُ بين العراقِ وجبالِ إيران. ارفعوا الرايةَ وادفعوهم عن القمّة!', 'determined'),
    S('28-foe', 'boss', 'khurrazad', 'These mountains are the walls of Persia. Not one of them leaves this pass *alive*!', 'این کوه‌ها دیوارهای ایران‌اند. هیچ‌یک از آنان از این گردنه زنده بیرون نمی‌رود!', 'shout', { utype: 'khurrazad' }),
    S('28-turn', 'heroes', 'qaqa', 'The vanguard has reached the pass! Follow the banner and *take* the road east!', 'وصلتِ الطليعةُ إلى الممرّ! اتبعوا الرايةَ وافتحوا الطريقَ شرقًا!', 'shout'),
  ],
  29: [
    S('29-start', 'start', 'hudhayfa', 'Beyond Nahavand lies the plain of Jayy, and Persian horsemen ride its roads. Loose our *Horse Archers* to turn their flanks!', 'وراءَ نهاوند يمتدّ سهلُ جيّ، وفرسانُ الفرس يجوبون طرقه. أطلقوا رماةَ الخيل للالتفافِ على أجنحتهم!', 'determined'),
    S('29-turn', 'enemyHalf', 'hudhayfa', 'Their elephants falter before the city walls! Press the advantage and *open* Isfahan!', 'فيلتُهم تتعثرُ أمام أسوارِ المدينة! استثمروا التفوّقَ وافتحوا أصفهان!', 'shout'),
  ],
  30: [
    S('30-start', 'start', 'hashim', 'Two lines of trenches and chained immortals guard the last mountain road. Bring up the *Sappers* and tear both lines apart!', 'خطّانِ من الخنادقِ ومقيّدون يحرسون آخرَ طريقٍ جبليّ. قدّموا النقّابين ومزّقوا الخطّينِ معًا!', 'determined'),
    S('30-turn', 'enemyHalf', 'hashim', 'Both earthworks are fallen and the plateau lies open! Finish the *campaign*!', 'سقطَ المتراسانِ وانفتحتِ الهضبة! أتمّوا الحملة!', 'shout'),
  ],
  31: [
    S('31-start', 'start', 'amr', 'Theodore marches out from Babylon with the whole Roman army of Egypt. Draw him onto the plain, then *spring* the hidden wings!', 'تيودور يخرجُ من بابليون بكلّ جيشِ الروم في مصر. استدرجوه إلى السهل، ثمّ أطلقوا الجناحينِ الكامنين!', 'determined'),
    S('31-foe', 'boss', 'theodoreEgypt', 'Egypt belongs to the empire! Advance the shields and *crush* them on the plain!', 'Η Αίγυπτος ανήκει στην αυτοκρατορία! Προχωρήστε τις ασπίδες και συντρίψτε τους στον κάμπο!', 'shout', { utype: 'theodore' }),
    S('31-turn', 'trapSprung', 'amr', 'Now! Close the jaws from behind and *shatter* their centre!', 'الآن! أطبِقوا عليهم من الخلفِ وحطّموا قلبَهم!', 'shout'),
  ],
  32: [
    S('32-start', 'start', 'amr', 'The Pharos watches over Alexandria, and Roman fire-ships sweep the mole. Seize the *Signal Towers* to silence the fleet, and wheel up the Heavy Ballistae!', 'المنارةُ تُطلّ على الإسكندرية، وسفنُ النار الرومية تمسحُ الرصيف. سيطروا على أبراجِ الإشارة لإسكاتِ الأسطول، وقدّموا المنجنيقاتِ الثقيلة!', 'determined'),
    S('32-foe', 'boss', 'theodoreEgypt', 'The imperial fleet rules these waters! Burn them back into the *sand*!', 'Ο αυτοκρατορικός στόλος κυριαρχεί σε αυτά τα νερά! Κάψτε τους πίσω στην άμμο!', 'shout', { utype: 'theodore' }),
    S('32-turn', 'heroes', 'amr', 'The harbor defenses are breaking! Push to the Sea-Gate and *claim* Alexandria!', 'دفاعاتُ الميناء تتداعى! اندفعوا نحو بابِ البحر واستولوا على الإسكندرية!', 'shout'),
  ],
  33: [
    S('33-start', 'start', 'amr', 'West of Alexandria the desert stretches to Barqa, and every skin of water counts. Take the *wells* along the coast road and keep moving!', 'غربَ الإسكندريةِ تمتدّ الصحراءُ إلى برقة، وكلّ قِربةِ ماءٍ لها ثمن. خذوا الآبارَ على طريقِ الساحلِ وواصلوا المسير!', 'determined'),
    S('33-turn', 'wellTaken', 'amr', 'The third well is ours! *Hold* the oasis and Cyrenaica opens before us!', 'البئرُ الثالثةُ لنا! احموا الواحةَ وتنفتحْ برقةُ أمامَنا!', 'shout', { n: 3 }),
  ],
  34: [
    S('34-start', 'start', 'captain', "A ditch bars Tripoli's gate, and the fleet guards its walls. Take both *beacons*, then send the Sappers in!", 'خندقٌ يسدُّ بابَ طرابلس، والأسطولُ يحرسُ أسوارَها. خذوا المنارتين، ثمّ أرسلوا النقّابين!', 'determined'),
    S('34-turn', 'heroes', 'amr', 'The ditch is broken and the coast road is clear! *Press* on to the walls of Tripoli!', 'كُسرَ الخندقُ وانفتحَ طريقُ الساحل! تقدّموا نحو أسوارِ طرابلس!', 'shout'),
  ],
  35: [
    S('35-start', 'start', 'abdallah', 'Exarch Gregory has marched the whole host of Carthage onto the plain of Sufetula. Hold the *ridge* through the heat of noon, and break them at dusk!', 'خرجَ البطريقُ جرجيرُ بكلّ جيشِ قرطاجةَ إلى سهلِ سُبَيطلة. اثبتوا على المرتفعِ في قيظِ الظهيرة، واكسروهم عند المساء!', 'determined'),
    S('35-foe', 'boss', 'gregory', 'Africa stands under my banner! Lock shields and *sweep* them back into the sand!', 'Η Αφρική στέκεται υπό τη σημαία μου! Κλείστε τις ασπίδες και σαρώστε τους πίσω στην άμμο!', 'shout', { utype: 'gregory' }),
    S('35-turn', 'heroes', 'abdallah', 'Fresh riders are up and the Roman centre wavers! *Charge* and take Sufetula!', 'وصلتِ الخيلُ الجديدةُ وقلبُ الروم يتزعزع! اهجموا وافتحوا سُبَيطلة!', 'shout'),
  ],
  36: [
    S('36-start', 'start', 'captain', 'The mountain pass rises above the olive plains, lined with swift riders and skirmishers. Claim the *high pass* and hold it against their counter-charges!', 'يرتفعُ الممرّ الجبليّ فوقَ سهولِ الزيتون، وتملؤه الخيلُ السريعةُ والمناوشون. سيطروا على الممرّ العالي واثبتوا أمامَ هجماتِهم!', 'determined'),
    S('36-turn', 'heroes', 'abdallah', 'We hold the crest of the Atlas! Keep the line *firm* and the western road is ours!', 'نحن نُمسكُ بقمّةِ الأطلس! أبقوا الصفّ ثابتًا والطريقُ الغربيّ لنا!', 'shout'),
  ],
  37: [
    S('37-start', 'start', 'ahnaf', 'Two lines of ramparts and heavy ballistae guard the gates of Nishapur. Bring up the *Sappers* under mantlets and clear both earthworks!', 'خطّانِ من المتاريسِ والمنجنيقاتِ الثقيلةِ يحرسانِ أبوابَ نيسابور. قدّموا النقّابين تحتَ المتاريسِ وافتحوا الخطّين!', 'determined'),
    S('37-turn', 'enemyHalf', 'ahnaf', 'Their ramparts are shattered and Khorasan lies open! *Finish* the siege!', 'تحطّمت متاريسُهم وانفتحت خراسان! أتمّوا الحصار!', 'shout'),
  ],
  38: [
    S('38-start', 'start', 'ahnaf', 'Steppe horsemen circle the canals of Merv, hunting our camel train. Keep shields and archers close to the *wagons* until they reach camp!', 'فرسانُ السهوبِ يطوفون حولَ قنواتِ مرو ويطاردون قافلتنا. أبقوا التروسَ والرماةَ قربَ العرباتِ حتى تصلَ المعسكر!', 'calm'),
    S('38-turn', 'heroes', 'ahnaf', 'Our riders have cleared the canal bank! Bring the *supply train* safely home!', 'طهّرَ فرسانُنا ضفّةَ القناة! أوصلوا القافلةَ سالمةً إلى الديار!', 'shout'),
  ],
  39: [
    S('39-start', 'start', 'ahnaf', "Snowmelt floods the banks of the Oxus, leaving only the high causeway firm. Hold the *ridge* against Mahoe's riders and smash his line!", 'مياهُ الثلجِ تغمرُ ضفافَ جيحون، ولم يبقَ ثابتًا سوى الجسرِ المرتفع. اثبتوا على المرتفعِ أمامَ خيلِ ماهويه واكسروا صفّه!', 'determined'),
    S('39-foe', 'boss', 'mahoe', 'No foreign banner crosses the Oxus! Loose every *bow* and drive them into the river!', 'هیچ درفش بیگانه‌ای از جیحون نمی‌گذرد! همهٔ کمان‌ها را بکشید و آنان را به رود برانید!', 'shout', { utype: 'mahoe' }),
    S('39-turn', 'heroes', 'ahnaf', 'The crossing is ours! Press across the mud and *break* their camp!', 'المعبرُ لنا! اندفعوا عبرَ الوحلِ وحطّموا معسكرَهم!', 'shout'),
  ],
  40: [
    S('40-start', 'start', 'ahnaf', 'Balkh, at the edge of the world. Take the *ridge*, breach their ditch, and end this long road!', 'بلخُ على تخومِ الأرض. خذوا المرتفعَ واخترقوا خندقَهم، وأنهوا هذا الطريقَ الطويل!', 'determined'),
    S('40-foe', 'boss', 'mahoe', 'All Khorasan rides beneath my standard today! *Break* them before the walls of Balkh!', 'امروز همه خراسان زیر درفش من می‌تازد! آنان را پیش از دیوارهای بلخ درهم بشکنید!', 'shout', { utype: 'mahoe' }),
    S('40-turn', 'heroes', 'ahnaf', 'From the Red Wadi to the Oxus, every empire has tested us! Raise the *banner* one last time!', 'من الوادي الأحمرِ إلى جيحون، اختبرَتنا كلُّ إمبراطورية! ارفعوا الرايةَ مرّةً أخيرة!', 'shout'),
  ],
};

// The road between the acts: as you march out into a new act, your captain tells what the last
// one won and where the road goes now, over the painted map. `act` is the act it opens (its
// index in ACTS). The epilogue is his last word, at Balkh.
const T = (id, act, text, native) => ({ id, act, who: 'captain', text, native, tone: 'tell', on: 'interlude', n: null });
export const INTERLUDES = [
  T('act-2', 1, 'The wells are ours again, and the caravans move. But word has come from the north: al-Muthanna is raiding the Persian frontier, and he needs riders. We ride for *Iraq*.',
    'عادتِ الآبارُ لنا، وعادتِ القوافلُ تسير. لكنّ خبرًا جاءَنا من الشمال: المثنّى يُغيرُ على تخومِ فارس، ويحتاجُ إلى فرسان. إلى العراقِ نمضي.'),
  T('act-3', 2, 'We have seen the white palace of the Persian kings. But the Romans are gathering in Syria, and Khalid is called west across the desert. Where he goes, we *follow*.',
    'رأينا القصرَ الأبيضَ لملوكِ فارس. لكنّ الرومَ يحتشدون في الشام، ويُدعى خالدٌ غربًا عبرَ الصحراء. وحيثُ يمضي، نمضي معه.'),
  T('act-4', 3, 'Jerusalem opened its gates, and Syria is ours. Then a rider came from home, half dead from thirst. The wells of the Red Wadi are *burning*.',
    'فتحتِ القدسُ أبوابَها، وصارتِ الشامُ لنا. ثمّ جاءنا فارسٌ من الديار، يكادُ يهلكُ عطشًا. آبارُ الوادي الأحمرِ تحترق.'),
  T('act-5', 4, 'The Ifrit is gone, and the wells run clean. But Persia has not surrendered. Its last armies gather in the *mountains*, and the road to them starts at Jalula.',
    'زالَ العفريت، وصفَتِ الآبار. لكنّ فارسَ لم تستسلم. جيوشُها الأخيرةُ تحتشدُ في الجبال، والطريقُ إليها يبدأُ من جلولاء.'),
  T('act-6', 5, 'Nahavand has fallen, and the Persian empire with it. Amr ibn al-As has a bolder plan: Egypt, the granary of the Romans. We march for the *Nile*.',
    'سقطت نهاوند، وسقطت معها إمبراطوريّةُ فارس. ولعمرِو بنِ العاصِ خطّةٌ أجرأ: مصرُ، أهراءُ الروم. إلى النيلِ نسير.'),
  T('act-7', 6, 'Makuria would not bow, so we made peace, and turned west. Beyond Alexandria the coast road runs a thousand miles through the desert. Every well on it is a *battle*.',
    'لم تنحنِ المقُرّة، فصالحناها، واتّجهنا غربًا. وراءَ الإسكندريّةِ يمتدُّ طريقُ الساحلِ ألفَ ميلٍ عبرَ الصحراء. وكلُّ بئرٍ عليه معركة.'),
  T('act-8', 7, "Carthage's army lies broken on the olive plains, and the west is quiet. Now the call comes from the far east, where al-Ahnaf rides for Khorasan. One last road, to the *edge* of the world.",
    'تحطّمَ جيشُ قرطاجةَ في سهولِ الزيتون، وهدأَ الغرب. والآنَ يأتي النداءُ من أقصى الشرق، حيثُ يمضي الأحنفُ إلى خراسان. طريقٌ أخيرٌ، إلى تخومِ الأرض.'),
];
export const EPILOGUE = T('epilogue', null, 'We set out to guard a few wells on a caravan road. Twenty years later, we stand at the edge of the world. Not everyone who rode out with us is here to see it. Remember them, and go *home*.',
  'خرجنا لنحرسَ بضعَ آبارٍ على طريقِ القوافل. وبعدَ عشرين عامًا، نقفُ على تخومِ الأرض. ليس كلُّ مَن خرجَ معنا هنا ليراها. اذكروهم، وعودوا إلى دياركم.');
export const interludeFor = (act) => INTERLUDES.find((i) => i.act === act) ?? null;

// The words of a speech for the screen, with the stressed ones marked.
export function speechWords(text) {
  return text.split(/\s+/).filter(Boolean).map((w) => {
    const stress = /^\*|\*[^\w]*$/.test(w);
    return { w: w.replace(/\*/g, ''), stress };
  });
}

// When each word starts if there is no recorded voice: a steady pace, with a breath at stops.
export function speechTiming(words) {
  let t = 0.25;
  const out = words.map((w) => {
    const at = t;
    t += 0.24 + w.w.length * 0.035 + (/[.!?]$/.test(w.w) ? 0.32 : /[,:;]$/.test(w.w) ? 0.16 : 0);
    return at;
  });
  return { starts: out, dur: t + 0.4 };
}

export const speechesFor = (levelId) => SPEECHES[levelId] ?? [];
