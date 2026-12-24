/* ==========================================================================
   ui.js - DOM overlay: HUD, screens, floating text, lists, EN/AR text.
   ========================================================================== */

const AR_DIGITS = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];

const TEXT = {
  en: {
    tagline: 'Eat the city. Grow the hole.',
    play: 'PLAY', level: 'Level', map: 'Levels', skins: 'Skins', upgrades: 'Upgrades',
    daily: 'Daily', paused: 'Paused', resume: 'Resume', restart: 'Restart', home: 'Home',
    hazard_press: 'Hydraulic press: it squeezes you smaller', hazardPressHit: 'The press squeezed you down!',
    hazard_slick: 'Oil slick: you slide here', hazard_snatcher: 'Grab crane: it hauls props away',
    hazardSnatcherHit: 'The crane lifted a prop away!',
    hazard_drag: 'Tow magnet: it drags you off course', hazardDragPull: 'The magnet is pulling you!',
    hazard_clock: 'Rush clock: keep out of its ring', hazardClockHit: 'The clock is running twice as fast!',
    hazard_splitter: 'Split pod: it breaks apart when you approach', hazardSplitHit: 'The pod split. Watch the pieces!',
    hazardSplitBlock: 'Go around or grow to clear the pieces', hazard_late: 'Last call: the fan is about to scatter props',
    hazardLateHit: 'The fan scattered the nearby props!',
    hazard_gate: 'Street shutter: wait for it to lift', hazardGateHit: 'Gate closed. Wait for green!',
    hazard_sweeper: 'Street sweeper: keep moving', hazardSweepCombo: 'The sweeper broke your combo!',
    hazardSweepSlow: 'The sweeper slowed you down!', hazard_skimmer: 'Point skimmer: stay outside the ring',
    hazardSkimmerWarn: 'This ring takes points', hazardSkimmerHit: 'The skimmer took {n} points!',
    rivalWarning: 'Rival vortex: grow before you touch it', rivalHit: 'The rival shrank your hole!',
    rivalRepel: 'The rival pushed you back!', rivalDefeated: 'Rival swallowed!',
    pause: 'Pause', gameView: 'Hole City game view', secondsShort: 's',
    police: 'POLICE', policeCar: 'POLICE CAR!', secondWind: 'SECOND WIND', building: 'BUILDING!', soon: 'Soon', combo: 'COMBO',
    levelClear: 'Level clear!', coins: 'coins', score: 'Score', next: 'Next level',
    doubleCoins: 'Double coins',
    soClose: 'So close!', youAte: 'You ate', retry: 'Retry', qualityDropped: 'Graphics lowered to keep the game smooth', replayPay: 'Replay: a quarter of the coins', needCoins: 'You need {n} coins for that', alreadyDoubled: 'Already doubled', extraTime: '+10 seconds · {n} coins',
    settings: 'Settings', sound: 'Sound', music: 'Music', vibration: 'Vibration',
    quality: 'Graphics', language: 'Language', reset: 'Reset progress', done: 'Done',
    landmark_crane: 'Port crane!', landmark_lighthouse: 'Lighthouse!', landmark_clocktower: 'Clock tower!', landmark_neonsign: 'Neon sign!', landmark_controltower: 'Control tower!', landmark_towercrane: 'Site crane!', landmark_snowman: 'The snowman!', landmark_ferriswheel: 'The big wheel!', landmark_watertower: 'The water tower!', landmark_domechurch: 'The dome!', landmark_stadium: 'The stadium!', landmark_coolingtower: 'Cooling tower!', landmark_hospital: 'The hospital!', landmark_prison: 'The prison!', landmark_carcrusher: 'The crusher!',
    place_suburb: 'The Suburbs', place_downtown: 'Downtown', place_park: 'The Park', place_sunset: 'Sunset Strip', place_night: 'Neon Quarter', place_harbor: 'The Harbour', place_airport: 'The Airport', place_site: 'The Building Site', place_snow: 'Frostfield', place_fair: 'The Fairground', place_depot: 'The Rail Yard', place_canal: 'The Canal Town', place_stadium: 'The Stadium', place_plant: 'The Power Station', place_yard: 'The Scrap Yard', place_hospital: 'The Hospital', place_prison: 'The Prison',
    placeSub_suburb: 'Houses and gardens', placeSub_downtown: 'Tall blocks, tight streets', placeSub_park: 'Trees and open grass',
    placeSub_sunset: 'Beach lights and parasols', placeSub_night: 'Neon and night traffic', placeSub_harbor: 'Cranes and containers', placeSub_airport: 'Runways and hangars', placeSub_site: 'Cranes and girders', placeSub_snow: 'Snow and ice', placeSub_fair: 'Wheels and stalls', placeSub_depot: 'Trains and tracks', placeSub_canal: 'Water streets and boats', placeSub_stadium: 'Pitch and floodlights', placeSub_plant: 'Cooling towers and pipes', placeSub_yard: 'Crushers and crushed cars', placeSub_hospital: 'Helipads and ambulances', placeSub_prison: 'Walls and watchtowers',
    rival: 'Rival', rivalClosing: 'The rival is about to win!', rivalWon: 'The rival finished first',
    difficulty: 'Difficulty', diffEasy: 'Easy', diffNormal: 'Normal', diffHard: 'Hard',
    dragToMove: 'Drag to move', introEat: 'Eat the cones', introCars: 'You grew: now eat a car', dayStreak: 'day streak', playDaily: "Play today's city",
    close: 'Close', resetConfirm: 'Reset all progress? This clears every level and coin.', back: 'Back',
    nice: 'Nice', tip1: 'Swallow everything smaller than you.', tip2: 'Chain swallows for combo points.',
    tip3: 'Grow big enough and the buildings are on the menu.', timeUp: "Time's up!",
    growFirst: 'Grow bigger first!', notEnough: 'Not enough coins', locked: 'Locked',
    bountySpawn: 'Golden van! Catch it', bountyCaught: 'Golden van swallowed!',
    buy: 'Buy', equip: 'Equip', equipped: 'Equipped', maxed: 'MAX', upgrade: 'Upgrade',
    missions: 'Missions', missionsDone: 'All missions done today', missionReward: 'Mission reward',
    msn_swallow: 'Eat {n} things', msn_cars: 'Eat {n} cars', msn_towers: 'Swallow {n} buildings',
    msn_combo: 'Chain a x{n} combo', msn_wins: 'Clear {n} levels', finalPush: 'FINAL PUSH',
    newPowerup: 'NEW:', achievement: 'ACHIEVEMENT', achievements: 'Trophies',
    endless: 'ENDLESS', endlessTip: 'No clock. Eat until the city is gone.', best: 'best',
    noClock: 'no clock', wave: 'WAVE', runOver: 'RUN OVER', newBest: 'NEW BEST!', again: 'Again',
    finale: 'The city is on the menu!', finaleGoal: 'Swallow a house',
    starNext: 'Next star: finish with more than {n}% of the clock left',
    starNextCombo: 'Next star: 48% of the clock left and a x4 combo',
    allStars: 'Three stars. Nothing left to prove here.',
    loading: 'Warming up the city...', dailySub: 'One seeded city per day. Same city for everyone.', dailyDone: 'Today is done. Come back tomorrow for a new city.', autoQ: 'Auto', qLow: 'Low', qHigh: 'High', lvlShort: 'Lv'
  },
  ar: {
    tagline: 'كُل المدينة. كبّر الحفرة.',
    play: 'العب', level: 'المرحلة', map: 'المراحل', skins: 'الأشكال', upgrades: 'الترقيات',
    daily: 'اليومي', paused: 'إيقاف مؤقت', resume: 'متابعة', restart: 'إعادة', home: 'الرئيسية',
    hazard_press: 'مكبس: يضغط حفرتك فتصغر', hazardPressHit: 'المكبس صغّر حفرتك!',
    hazard_slick: 'زيت على الطريق: تنزلق هنا', hazard_snatcher: 'رافعة: تسحب الأشياء بعيداً',
    hazardSnatcherHit: 'الرافعة رفعت جسماً بعيداً!',
    hazard_drag: 'مغناطيس: يسحبك عن طريقك', hazardDragPull: 'المغناطيس يسحبك!',
    hazard_clock: 'ساعة مسرّعة: ابقَ خارج الحلقة', hazardClockHit: 'الساعة تعدّ بضعف السرعة!',
    hazard_splitter: 'حاجز متشعّب: ينقسم إذا اقتربت', hazardSplitHit: 'انقسم الحاجز. انتبه للقطع!',
    hazardSplitBlock: 'التفّ حول القطع أو كبّر الحفرة', hazard_late: 'مروحة النهاية على وشك بعثرة الأشياء',
    hazardLateHit: 'المروحة بعثرت الأشياء القريبة!',
    hazard_gate: 'حاجز الشارع: انتظر حتى يرتفع', hazardGateHit: 'الحاجز مغلق. انتظر الضوء الأخضر!',
    hazard_sweeper: 'كنّاسة الشوارع: لا تتوقّف', hazardSweepCombo: 'الكنّاسة قطعت الكومبو!',
    hazardSweepSlow: 'الكنّاسة أبطأت حفرتك!', hazard_skimmer: 'سارق النقاط: ابقَ خارج الحلقة',
    hazardSkimmerWarn: 'هذه الحلقة تسحب النقاط', hazardSkimmerHit: 'سارق النقاط خصم {n} نقطة!',
    rivalWarning: 'دوّامة منافسة: كبّر حفرتك قبل لمسها', rivalHit: 'الدوّامة صغّرت حفرتك!',
    rivalRepel: 'الدوّامة دفعتك بعيداً!', rivalDefeated: 'ابتلعت الدوّامة!',
    pause: 'إيقاف مؤقت', gameView: 'مشهد لعبة هول سيتي', secondsShort: ' ث',
    police: 'شرطة', policeCar: 'عربة شرطة!', secondWind: 'نفس ثانٍ', building: 'مبنى!', soon: 'قريباً', combo: 'كومبو',
    levelClear: 'أحسنت!', coins: 'عملة', score: 'النقاط', next: 'المرحلة التالية',
    doubleCoins: 'ضاعف العملات',
    soClose: 'قريب جداً!', youAte: 'أكلت', retry: 'حاول مرة أخرى', qualityDropped: 'خفّضنا الرسومات ليبقى اللعب سلساً', replayPay: 'إعادة: ربع العملات فقط', needCoins: 'تحتاج {n} عملة لذلك', alreadyDoubled: 'تمت المضاعفة', extraTime: '+10 ثوانٍ · {n} عملة',
    settings: 'الإعدادات', sound: 'الصوت', music: 'الموسيقى', vibration: 'الاهتزاز',
    quality: 'الرسومات', language: 'اللغة', reset: 'مسح التقدم', done: 'تم',
    landmark_crane: 'رافعة الميناء!', landmark_lighthouse: 'المنارة!', landmark_clocktower: 'برج الساعة!', landmark_neonsign: 'لوحة النيون!', landmark_controltower: 'برج المراقبة!', landmark_towercrane: 'رافعة الورشة!', landmark_snowman: 'رجل الثلج!', landmark_ferriswheel: 'العجلة الكبيرة!', landmark_watertower: 'برج الماء!', landmark_domechurch: 'القبة!', landmark_stadium: 'الملعب!', landmark_coolingtower: 'برج التبريد!', landmark_hospital: 'المستشفى!', landmark_prison: 'السجن!', landmark_carcrusher: 'المكبس!',
    place_suburb: 'الضواحي', place_downtown: 'وسط المدينة', place_park: 'الحديقة', place_sunset: 'شريط الغروب', place_night: 'حي النيون', place_harbor: 'الميناء', place_airport: 'المطار', place_site: 'ورشة البناء', place_snow: 'الحقل المتجمد', place_fair: 'مدينة الملاهي', place_depot: 'ساحة القطارات', place_canal: 'مدينة القنوات', place_stadium: 'الملعب', place_plant: 'محطة الكهرباء', place_yard: 'ساحة الخردة', place_hospital: 'المستشفى', place_prison: 'السجن',
    placeSub_suburb: 'بيوت وحدائق', placeSub_downtown: 'أبراج وشوارع ضيقة', placeSub_park: 'أشجار ومساحات خضراء',
    placeSub_sunset: 'أنوار الشاطئ والمظلات', placeSub_night: 'نيون وحركة ليلية', placeSub_harbor: 'رافعات وحاويات', placeSub_airport: 'مدارج وحظائر', placeSub_site: 'رافعات وجسور حديد', placeSub_snow: 'ثلج وجليد', placeSub_fair: 'عجلات وأكشاك', placeSub_depot: 'قطارات وسكك', placeSub_canal: 'شوارع مائية وقوارب', placeSub_stadium: 'ملعب وأضواء كاشفة', placeSub_plant: 'أبراج تبريد وأنابيب', placeSub_yard: 'مكابس وسيارات مسحوقة', placeSub_hospital: 'مهبط طائرات وإسعاف', placeSub_prison: 'أسوار وأبراج حراسة',
    rival: 'المنافس', rivalClosing: 'المنافس على وشك الفوز!', rivalWon: 'المنافس سبقك',
    difficulty: 'الصعوبة', diffEasy: 'سهل', diffNormal: 'عادي', diffHard: 'صعب',
    dragToMove: 'اسحب للتحرك', introEat: 'كل الأقماع', introCars: 'كبرت: كل عربية الآن', dayStreak: 'يوم متتالي', playDaily: 'العب مدينة اليوم',
    close: 'إغلاق', resetConfirm: 'أتصفّر كل التقدّم؟ سيُمحى كل مستوى وكل عملة.', back: 'رجوع',
    nice: 'تمام', tip1: 'ابلع كل شيء أصغر منك.', tip2: 'سلسل البلع لتحصل على كومبو.',
    tip3: 'كبّر الحفرة لتبلع المباني.', timeUp: 'انتهى الوقت!',
    growFirst: 'كبّر الحفرة أولاً!', notEnough: 'لا توجد عملات كافية', locked: 'مقفل',
    bountySpawn: 'الشاحنة الذهبية! الحقها', bountyCaught: 'بلعت الشاحنة الذهبية!',
    buy: 'شراء', equip: 'استخدام', equipped: 'مُستخدم', maxed: 'الأقصى', upgrade: 'ترقية',
    missions: 'المهام', missionsDone: 'أنجزت كل مهام اليوم', missionReward: 'مكافأة المهمة',
    msn_swallow: 'ابلع {n} شيئاً', msn_cars: 'ابلع {n} سيارة', msn_towers: 'ابلع {n} مبنى',
    msn_combo: 'سلسلة كومبو ×{n}', msn_wins: 'أكمل {n} مراحل', finalPush: 'الدفعة الأخيرة',
    newPowerup: 'جديد:', achievement: 'إنجاز', achievements: 'الجوائز',
    endless: 'بلا نهاية', endlessTip: 'بلا وقت. كُل حتى تفرغ المدينة.', best: 'الأفضل',
    noClock: 'بلا وقت', wave: 'الموجة', runOver: 'انتهت المحاولة', newBest: 'أفضل نتيجة!', again: 'مرة أخرى',
    finale: 'المدينة صارت على القائمة!', finaleGoal: 'ابلع بيتاً',
    starNext: 'النجمة التالية: أنهِ المرحلة وبقي أكثر من {n}% من الوقت',
    starNextCombo: 'النجمة التالية: بقي 48% من الوقت مع كومبو ×4',
    allStars: 'ثلاث نجوم. لا شيء آخر لتثبته هنا.',
    loading: 'نجهّز المدينة...', dailySub: 'مدينة واحدة كل يوم، نفسها للجميع.', dailyDone: 'أنجزت مدينة اليوم. عُد غداً لمدينة جديدة.', autoQ: 'تلقائي', qLow: 'منخفض', qHigh: 'عالي', lvlShort: 'المستوى'
  }
};

/* --------------------------------------------------------------------------
   Every Arabic word for content that lives in data files. Level names are
   names, not translations: they read like districts of an Arabic city.
   -------------------------------------------------------------------------- */
const AR_NAMES = {
  chapter: { 'Quiet Streets': 'شوارع هادئة', Downtown: 'وسط البلد', 'Night Shift': 'وردية الليل', Gridlock: 'اختناق', 'City Eater': 'آكل المدينة' },
  goal: { objects: 'أشياء', cars: 'سيارات', building: 'أبراج', points: 'نقاط', size: 'كبّر الحفرة', endless: 'النقاط', landmark: 'ابلع المعلم', blocks: 'كل حي' },
  tier: { Tiny: 'صغير', Small: 'صغير', Medium: 'متوسط', Large: 'كبير', Huge: 'ضخم', 'City Eater': 'آكل المدينة' },
  daily: { standard: 'مدينة عادية', police: 'شرطة مضاعفة', clock: 'وقت قصير', heavy: 'مدينة كثيفة' },
  powerup: { magnet: 'مغناطيس', speed: 'سرعة', freeze: 'تجميد الوقت', lightning: 'برق', compass: 'بوصلة' },
  powerupHelp: {
    magnet: 'يسحب الأشياء القريبة إلى الحفرة.', speed: 'يزيد سرعة الحركة لبضع ثوانٍ.',
    freeze: 'يوقف العدّ التنازلي مؤقتاً.', lightning: 'يبتلع الأشياء الصغيرة القريبة دفعة واحدة.',
    compass: 'تدلّك على أقرب شيء يقرّبك من الهدف.'
  },
  upgrade: {
    startSize: ['حجم البداية', 'ابدأ كل مرحلة بحفرة أكبر.'],
    speed: ['سرعة الحركة', 'تحرك في المدينة أسرع.'],
    magnet: ['مغناطيس', 'اسحب الأشياء من مسافة أبعد.'],
    extraTime: ['وقت إضافي', 'ثوانٍ أكثر في كل مرحلة.'],
    combo: ['مدة الكومبو', 'وقت أطول لسلسلة البلع.'],
    shield: ['نفس ثانٍ', 'تحمّل ضربة شرطة واحدة في كل مرحلة.'],
    reach: ['فم واسع', 'ابلع أشياء أكبر منك بربع.']
  },
  skin: { classic: 'البنفسجي الكلاسيكي', tornado: 'الإعصار', monster: 'فم الوحش', galaxy: 'المجرة', golden: 'الذهبي', rainbow: 'قوس قزح' },
  trophy: {
    firstwin: ['أول قضمة', 'أكمل أول مرحلة'],
    houses5: ['صيّاد البيوت', 'ابلع 25 مبنى'],
    houses25: ['ملك الأبراج', 'ابلع 150 مبنى'],
    combo10: ['ملك الكومبو', 'سلسلة 20 بلعة متتالية'],
    stars15: ['جامع النجوم', 'اجمع 60 نجمة'],
    coins2000: ['حفرة العملات', 'اجمع 25000 عملة']
  }
};

import { UPGRADES, SKINS, ACHIEVEMENTS } from './save.js?v=132';
import { POWERUPS } from './powerups.js?v=132';

// Inline SVG icons: no emoji fonts, no image files, crisp at every size.
const SVG = {
  dot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7 .9-5.1 4.9 1.3 7L12 18l-6.2 3.4 1.3-7L2 9.5l7-.9z" fill="currentColor"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M4 15l1.6-5.2A2 2 0 017.5 8h9a2 2 0 011.9 1.4L20 15v4h-3v-2H7v2H4z" fill="currentColor"/><circle cx="7.5" cy="15" r="1.3" fill="#182046"/><circle cx="16.5" cy="15" r="1.3" fill="#182046"/></svg>',
  tower: '<svg viewBox="0 0 24 24"><path d="M6 22V4h9v18z" fill="currentColor"/><path d="M15 22V9h3v13z" fill="currentColor" opacity=".7"/><g fill="#182046"><rect x="8" y="6" width="2" height="2"/><rect x="11" y="6" width="2" height="2"/><rect x="8" y="10" width="2" height="2"/><rect x="11" y="10" width="2" height="2"/><rect x="8" y="14" width="2" height="2"/><rect x="11" y="14" width="2" height="2"/></g></svg>',
  size: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="2"/></svg>',
  magnet: '<svg viewBox="0 0 24 24"><path d="M5 3h5v9a2 2 0 004 0V3h5v9a7 7 0 01-14 0z" fill="currentColor"/><rect x="5" y="3" width="5" height="3" fill="#ffc93c"/><rect x="14" y="3" width="5" height="3" fill="#ffc93c"/></svg>',
  speed: '<svg viewBox="0 0 24 24"><path d="M3 5l7 7-7 7M11 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  freeze: '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/><path d="M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5"/></g></svg>',
  lightning: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>',
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 8.5l-2.2 5.3-5.3 2.2 2.2-5.3z" fill="currentColor"/></svg>'
};
const ICONS = { dot: 'dot', car: 'car', tower: 'tower', size: 'size', star: 'star' };

export class UI {
  constructor() {
    this.screens = {};
    document.querySelectorAll('.screen').forEach((s) => { this.screens[s.dataset.screen] = s; });
    this.current = null;
    this.lang = 'en';
    this.fx = document.getElementById('fx');
    this.puSignature = '';
    this.tipIndex = 0;
  }

  t(key) {
    return (TEXT[this.lang] && TEXT[this.lang][key]) || TEXT.en[key] || key;
  }

  /** Latin digits in English, Arabic-Indic digits in Arabic. */
  digits(v) {
    const str = String(v);
    if (this.lang !== 'ar') return str;
    return str.replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
  }

  /**
   * Numbers are written by a dozen different renderers, so rather than chase
   * every one, the overlay's text nodes are converted in place: Latin digits to
   * Arabic-Indic while the UI is Arabic, and back if it switches. Only text
   * nodes with digits are touched, so it settles after one pass per change.
   */
  watchDigits() {
    const root = document.getElementById('ui') || document.body;
    const toAr = (s) => s.replace(/[0-9]/g, (d) => AR_DIGITS[+d]).replace(/,/g, '\u066C');
    const toEn = (s) => s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\u066C/g, ',');
    const fix = (node) => {
      const v = node.nodeValue;
      if (this.lang === 'ar') { if (/[0-9]/.test(v)) node.nodeValue = toAr(v); }
      else if (/[\u0660-\u0669]/.test(v)) node.nodeValue = toEn(v);
    };
    const walk = (n) => {
      if (n.nodeType === 3) fix(n);
      else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|INPUT|TEXTAREA|CANVAS)$/.test(n.tagName)) n.childNodes.forEach(walk);
    };
    if (!this.digitObserver) {
      this.digitObserver = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === 'characterData') fix(m.target);
          else m.addedNodes.forEach(walk);
        }
      });
    }
    this.digitObserver.disconnect();
    walk(root);
    this.digitObserver.observe(root, { subtree: true, childList: true, characterData: true });
  }

  /**
   * A counter of the form "done of total". In Arabic a slash counter reads
   * backwards ("0/111" is read as 111 of 0), so the two numbers are joined with
   * the word for "of" instead and the order comes out right on its own.
   */
  count(done, total) {
    const a = Math.max(0, Math.floor(done));
    const b = Math.max(0, Math.floor(total));
    return this.lang === 'ar' ? this.digits(a) + ' \u0645\u0646 ' + this.digits(b) : a + '/' + b;
  }

  setLang(lang) {
    this.lang = lang === 'ar' ? 'ar' : 'en';
    document.documentElement.lang = this.lang;
    document.documentElement.dir = this.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      const v = this.t(k);
      if (v) el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', this.t(el.dataset.i18nAria));
    });
    this.watchDigits();
  }

  show(name) {
    for (const [key, el] of Object.entries(this.screens)) {
      if (key === name) el.classList.remove('hidden');
      else el.classList.add('hidden');
    }
    this.current = name;
  }

  hide(name) { if (this.screens[name]) this.screens[name].classList.add('hidden'); }

  isOpen(name) { return this.current === name; }

  setLoading(p) {
    const fill = document.getElementById('load-fill');
    if (fill) fill.style.width = Math.round(6 + p * 94) + '%';
  }

  setLoadTip(text) {
    const el = document.getElementById('load-tip');
    if (el) el.textContent = text;
  }

  // --- home ---------------------------------------------------------------
  setHome(save) {
    const coins = document.getElementById('home-coins');
    if (coins) coins.textContent = save.coins.toLocaleString();
    const lvl = document.getElementById('home-level');
    if (lvl) lvl.textContent = save.data.level;
    const stars = document.getElementById('home-stars');
    if (stars) stars.innerHTML = this.starsHTML(save.levelStars(save.data.level), 3);
    const msn = document.getElementById('home-missions');
    if (msn) msn.textContent = this.count(save.missionsDone(), save.missions.length);
    const ach = document.getElementById('home-achievements');
    if (ach) ach.textContent = this.count(save.achievedCount(), ACHIEVEMENTS.length);
    const eb = document.getElementById('endless-best');
    if (eb) {
      const best = (save.data.best.endless && save.data.best.endless.score) || 0;
      eb.textContent = best ? this.t('best') + ' ' + best.toLocaleString() : this.t('noClock');
    }
    const streak = document.getElementById('home-streak');
    const sn = document.getElementById('home-streak-n');
    if (streak && sn) {
      if (save.data.daily.streak > 0) { streak.classList.remove('hidden'); sn.textContent = save.data.daily.streak; }
      else streak.classList.add('hidden');
    }
  }

  starsHTML(n, total = 3) {
    let out = '';
    for (let i = 0; i < total; i++) out += `<i class="${i < n ? 'on' : ''}">★</i>`;
    return out;
  }

  // --- HUD ----------------------------------------------------------------
  setHUD({ level, stars, time, goal, goalValue, goalTotal, tier, tierProgress, mode }) {
    const lv = document.getElementById('hud-level');
    if (lv) lv.textContent = level;
    // a word where the number normally sits: the daily is a mode, not a level, so it
    // says "Daily" and drops the "Level" label rather than showing a star in its place
    const badge = lv && lv.closest('.lvl');
    if (badge) {
      badge.classList.toggle('mode', !!mode);
      const small = badge.querySelector('small');
      if (small) small.textContent = mode ? '' : this.t('level');
    }
    const st = document.getElementById('hud-stars');
    if (st) {
      // a daily pays no stars, so empty star slots next to the word read as missing progress
      st.style.display = mode ? 'none' : '';
      st.innerHTML = this.starsHTML(stars || 0, 3);
    }
    this.updateTimer(time);
    if (goal) this.updateGoal(goal, goalValue, goalTotal);
    if (tier) this.updateSize(tier, tierProgress);
  }

  updateTimer(seconds, danger) {
    const t = document.getElementById('timer-text');
    const pill = document.getElementById('timer');
    if (!t) return;
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    t.textContent = `${m}:${String(s % 60).padStart(2, '0')}`;
    const isDanger = danger ?? s <= 10;
    if (pill) pill.classList.toggle('danger', isDanger && s > 0);
  }

  updateGoal(goal, value, total) {
    const icon = document.getElementById('goal-icon');
    const label = document.getElementById('goal-label');
    const count = document.getElementById('goal-count');
    const fill = document.getElementById('goal-fill');
    if (icon) icon.innerHTML = SVG[ICONS[goal.icon] || 'dot'] || SVG.dot;
    if (label) label.textContent = goal && goal.landmarkId ? this.landmarkLabel(goal.landmarkId) : this.goalLabel(goal);
    const v = Math.min(value, total);
    if (count) count.textContent = this.count(v, total);
    if (fill) fill.style.width = Math.min(100, (v / Math.max(1, total)) * 100) + '%';
  }

  updateSize(tierName, progress) {
    const label = document.getElementById('size-label');
    const fill = document.getElementById('size-fill');
    if (label) label.textContent = this.name('tier', tierName, tierName);
    if (fill) fill.style.height = Math.round(6 + Math.min(1, Math.max(0, progress)) * 94) + '%';
  }

  /** The size pill flashes when the hole crosses into a bigger class. */
  sizeUp(tierName) {
    const label = document.getElementById('size-label');
    if (!label) return;
    label.textContent = this.name('tier', tierName, tierName);
    label.classList.remove('grew');
    void label.offsetWidth;
    label.classList.add('grew');
    clearTimeout(this._sizeUpTimer);
    this._sizeUpTimer = setTimeout(() => label.classList.remove('grew'), 700);
  }

  /** The goal pill pulses gold in the last 15 seconds of a level. */
  setFinalPush(on) {
    const wrap = document.querySelector('.goal-wrap');
    if (wrap) wrap.classList.toggle('final', !!on);
  }

  comboLabel(mult) {
    return `${this.t('combo')} ${this.lang === 'ar' ? `\u2066×${mult}\u2069` : `×${mult}`}`;
  }

  updateCombo(mult, pct) {
    const wrap = document.getElementById('combo-wrap');
    const text = document.getElementById('combo-text');
    const fill = document.getElementById('combo-fill');
    if (!wrap) return;
    if (mult > 1 && pct > 0) {
      wrap.classList.add('on');
      text.textContent = this.comboLabel(mult);
      fill.style.width = Math.round(pct * 100) + '%';
    } else {
      wrap.classList.remove('on');
    }
  }

  renderPowerups(list, counts, active, fresh) {
    const host = document.getElementById('powerups');
    if (!host) return;
    const sig = this.lang + '|' + list.map((id) => `${id}:${counts[id] || 0}:${active[id] ? 1 : 0}`).join('|');
    if (sig !== this.puSignature) {
      this.puSignature = sig;
      host.innerHTML = list.map((id) => {
        const def = this._puDef(id);
        const n = counts[id] || 0;
        const on = active[id];
        const isNew = !!(fresh && fresh.has && fresh.has(id));
        return `<button class="pu ${on ? 'active' : ''} ${n <= 0 && !on ? 'empty' : ''} ${isNew ? 'new' : ''}" data-act="powerup" data-id="${id}" aria-label="${this.name('powerup', id, def.name)}">
          <span class="ring"></span>${SVG[id] || ''}<span class="n">${n}</span></button>`;
      }).join('');
    }
    // refresh counts cheaply
    host.querySelectorAll('.pu').forEach((b) => {
      const id = b.dataset.id;
      const n = counts[id] || 0;
      const el = b.querySelector('.n');
      if (el) el.textContent = n;
      b.classList.toggle('empty', n <= 0 && !active[id]);
      b.classList.toggle('active', !!active[id]);
      if (fresh && fresh.has && fresh.has(id)) b.classList.add('new');
      else b.classList.remove('new');
    });
  }

  _puDef(id) {
    return POWERUPS[id] || { icon: '?', name: id };
  }

  tutorial(on, key) {
    const el = document.getElementById('tutorial');
    if (!el) return;
    const text = document.getElementById('tutorial-text');
    if (text && key) text.textContent = this.t(key);
    el.classList.toggle('hidden', !on);
  }

  toast(msg, ms = 1500) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // --- floating text ------------------------------------------------------
  floatAt(text, x, y, cls = '') {
    const d = document.createElement('div');
    d.className = 'float-pt ' + cls;
    d.textContent = text;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    this.fx.appendChild(d);
    d.addEventListener('animationend', () => d.remove());
    if (this.fx.childElementCount > 40) this.fx.firstElementChild.remove();
  }

  clearFx() { this.fx.innerHTML = ''; }

  // --- win / lose ---------------------------------------------------------
  showWin({ stars, coins, score, next }) {
    const st = document.getElementById('win-stars');
    if (st) st.innerHTML = this.starsHTML(stars, 3);
    const nx = document.getElementById('win-next');
    if (nx) nx.textContent = next || '';
    const c = document.getElementById('win-coins');
    if (c) c.textContent = coins;
    const s = document.getElementById('win-score');
    if (s) s.textContent = score.toLocaleString();
    this.show('win');
  }

  showEndlessRun({ score, wave, coins, best, isBest }) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('er-title', isBest ? this.t('newBest') : this.t('runOver'));
    set('er-score', score.toLocaleString());
    set('er-wave', wave);
    set('er-coins', coins.toLocaleString());
    set('er-best', best.toLocaleString());
    this.show('endlessResult');
  }

  showLose({ progress, total, title: customTitle, revive, coins = 0, goal }) {
    const p = document.getElementById('lose-progress');
    const f = document.getElementById('lose-fill');
    const reviveBtn = document.querySelector('[data-act="extraTime"]');
    if (reviveBtn && typeof revive === 'number') {
      const can = coins >= revive;
      reviveBtn.classList.toggle('disabled', !can);
      reviveBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
      const label = reviveBtn.querySelector('span');
      if (label) label.textContent = this.t('extraTime').replace('{n}', revive);
    }
    // A loss is the screen that decides whether someone comes back, so it says
    // what they nearly did and calls a near miss a near miss.
    const done = Math.min(progress, total);
    const near = total > 0 && done / total >= 0.7;
    const title = document.getElementById('lose-title');
    if (title) title.textContent = customTitle || this.t(near ? 'soClose' : 'timeUp');
    if (p) {
      const noun = goal ? this.goalLabel(goal) : '';
      const nounText = this.lang === 'en' ? noun.toLowerCase() : noun;
      p.textContent = (this.t('youAte') + ' ' + this.count(done, total) + (nounText ? ' ' + nounText : '')).trim();
    }
    if (f) f.style.width = Math.min(100, (progress / Math.max(1, total)) * 100) + '%';
    this.show('lose');
  }

  // --- meta screens -------------------------------------------------------
  /** Arabic name for a data-file entry, or the English one. */
  name(kind, id, fallback) {
    if (this.lang !== 'ar') return fallback;
    const v = AR_NAMES[kind] && AR_NAMES[kind][id];
    return v || fallback;
  }

  /** [name, desc] for an entry that carries both. */
  pair(kind, id, name, desc) {
    if (this.lang !== 'ar') return [name, desc];
    const v = AR_NAMES[kind] && AR_NAMES[kind][id];
    return Array.isArray(v) ? [v[0], v[1]] : [name, desc];
  }

  /** The goal pill's words. */
  /** The landmark's own name for the goal pill, in the current language, without
      the exclamation mark the swallow toast uses. The Arabic HUD used to say only
      "the landmark", which lost the one instruction the level gives. */
  landmarkLabel(id) {
    if (!id) return '';
    const s = this.t(`landmark_${id}`);
    return (s || '').replace(/[!]+$/, '').trim();
  }

  goalLabel(goal) {
    if (this.lang !== 'ar' || !goal) return goal ? (goal.label || '') : '';
    return AR_NAMES.goal[goal.type] || goal.label || '';
  }

  /** Level name: hand-authored Arabic name, or the generated district name. */
  levelName(level, n) {
    if (!level) return this.lang === 'ar' ? 'حيّ ' + n : 'District ' + n;
    if (this.lang === 'ar') {
      if (level.nameAr) return level.nameAr;
      if (level.chapter) {
        const ch = AR_NAMES.chapter[level.chapter] || level.chapter;
        const step = (level.name || '').match(/(\d+)\s*$/);
        return ch + ' ' + (step ? step[1] : '');
      }
    }
    return level.name || '';
  }

  renderUpgrades(save) {
    const host = document.getElementById('upgrade-list');
    const coins = document.getElementById('upg-coins');
    if (coins) coins.textContent = save.coins.toLocaleString();
    if (!host) return;
    host.innerHTML = UPGRADES.map((u) => {
      const lvl = save.upgradeLevel(u.id);
      const maxed = lvl >= u.max;
      const cost = maxed ? 0 : (u.base * Math.pow(u.growth, lvl) / 10);
      const c = Math.round(cost) * 10;
      const [un, ud] = this.pair('upgrade', u.id, u.name, u.desc);
      return `<div class="upg">
        <div class="uic">${u.icon}</div>
        <div class="info"><b>${un}</b><small>${ud}</small><span class="lvl">${this.t('lvlShort')} ${lvl}/${u.max}</span></div>
        <button data-act="buyUpgrade" data-id="${u.id}" ${maxed || save.coins < c ? 'disabled' : ''}>${maxed ? this.t('maxed') : '◉ ' + c}</button>
      </div>`;
    }).join('');
  }

  renderSkins(save) {
    const host = document.getElementById('skin-grid');
    const coins = document.getElementById('skin-coins');
    if (coins) coins.textContent = save.coins.toLocaleString();
    if (!host) return;
    host.innerHTML = SKINS.map((s) => {
      const owned = save.ownsSkin(s.id);
      const equipped = save.data.skins.equipped === s.id;
      const stars = save.totalStars();
      const can = owned || (stars >= s.stars && save.coins >= s.cost);
      return `<div class="skin ${equipped ? 'selected' : ''} ${can ? '' : 'locked'}" data-act="skin" data-id="${s.id}">
        <div class="swatch" style="background: radial-gradient(circle at 50% 50%, ${s.core} 0 45%, ${s.glow} 62%, ${s.rim} 78%, ${s.rim2} 86%, transparent 90%)"></div>
        <b>${this.name('skin', s.id, s.name)}</b>
        <small>${equipped ? this.t('equipped') : owned ? this.t('equip') : (s.stars > stars ? `★ ${s.stars}` : `◉ ${s.cost}`)}</small>
      </div>`;
    }).join('');
  }

  renderMissions(save) {
    const host = document.getElementById('mission-list');
    const count = document.getElementById('msn-count');
    const list = save.missions;
    if (count) count.textContent = this.count(save.missionsDone(), list.length);
    if (!host) return;
    host.innerHTML = list.map((m) => {
      const pct = Math.round((m.progress / Math.max(1, m.target)) * 100);
      const label = (this.t('msn_' + m.id) || m.id).replace('{n}', m.target);
      return `<div class="msn ${m.done ? 'done' : ''}">
        <div class="uic">${m.done ? '✓' : '★'}</div>
        <div class="info"><b>${label}</b>
          <small>${this.count(Math.min(m.progress, m.target), m.target)}</small>
          <div class="msn-bar"><i style="width:${pct}%"></i></div>
        </div>
        <div class="rew">◉ ${m.reward}</div>
      </div>`;
    }).join('');
  }

  renderAchievements(save) {
    const host = document.getElementById('achievement-list');
    const count = document.getElementById('ach-count');
    const list = save.achievementList();
    if (count) count.textContent = this.count(save.achievedCount(), list.length);
    if (!host) return;
    host.innerHTML = list.map((a) => {
      const pct = Math.round((a.value / Math.max(1, a.target)) * 100);
      return `<div class="msn ${a.done ? 'done' : ''}">
        <div class="uic">${a.done ? '✓' : '★'}</div>
        <div class="info"><b>${this.pair('trophy', a.id, a.name, a.desc)[0]}</b>
          <small>${this.pair('trophy', a.id, a.name, a.desc)[1]} · ${this.count(a.value, a.target)}</small>
          <div class="msn-bar"><i style="width:${pct}%"></i></div>
        </div>
        <div class="rew">◉ ${a.reward}</div>
      </div>`;
    }).join('');
  }

  renderMap(levels, save) {
    const host = document.getElementById('map-path');
    const stars = document.getElementById('map-stars');
    if (stars) {
      // "0" alone is a single dot in Arabic and reads as a stray mark, so the
      // map's star pill counts against the campaign's total instead.
      let earned = 0;
      for (let i = 1; i <= levels.length; i++) earned += save.levelStars(i);
      stars.textContent = this.count(earned, levels.length * 3);
    }
    if (!host) return;
    // always show the whole authored campaign, plus a few generated ones ahead
    const total = Math.max(levels.length + 6, save.data.level + 6);
    const items = [];
    for (let i = 1; i <= total; i++) {
      const unlocked = i <= save.data.level;
      const st = save.levelStars(i);
      const name = this.levelName(i <= levels.length ? levels[i - 1] : null, i);
      items.push(`<div class="map-node ${unlocked ? '' : 'locked'} ${i === save.data.level ? 'current' : ''}" data-act="playLevel" data-id="${i}">
        <span class="num">${i}</span><span class="nm">${name}</span><span class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>
      </div>`);
    }
    host.innerHTML = items.join('');
    // open the map where the player actually is, not at the far end of the road
    const cur = host.querySelector('.map-node.current');
    if (cur && cur.scrollIntoView) {
      requestAnimationFrame(() => {
        try { cur.scrollIntoView({ block: 'center' }); } catch (e) { cur.scrollIntoView(); }
      });
    }
  }

  setDaily(streak, done) {
    const el = document.getElementById('daily-streak');
    if (el) el.textContent = streak;
    const sub = document.getElementById('daily-sub');
    if (sub) sub.textContent = done ? this.t('dailyDone') : this.t('dailySub');
  }

  setSettings(settings) {
    document.querySelectorAll('[data-toggle="sound"]').forEach((b) => b.classList.toggle('on', !!settings.sound));
    document.querySelectorAll('[data-toggle="music"]').forEach((b) => b.classList.toggle('on', !!settings.music));
    document.querySelectorAll('[data-toggle="vibration"]').forEach((b) => b.classList.toggle('on', !!settings.vibration));
    const q = document.querySelector('[data-toggle="quality"] b');
    if (q) q.textContent = settings.quality === 'low' ? this.t('qLow') : settings.quality === 'high' ? this.t('qHigh') : this.t('autoQ');
    const d = document.querySelector('[data-toggle="difficulty"] b');
    if (d) {
      const key = settings.difficulty === 'easy' ? 'diffEasy' : settings.difficulty === 'hard' ? 'diffHard' : 'diffNormal';
      d.textContent = this.t(key);
    }
    const l = document.querySelector('[data-toggle="lang"] b');
    // the button shows the language it switches TO, so it is never ambiguous
    if (l) l.textContent = settings.lang === 'ar' ? 'EN' : 'AR';
  }
}
