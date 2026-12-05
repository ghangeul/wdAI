/* wdAI — Complete Senior-Friendly Singapore Daily AI Companion
 * Zero-dependency browser app (works via start.ps1 localhost:8080 OR direct index.html)
 */

(function () {
  'use strict';

  // Free built-in translation via /api/translate (no API key needed!)
  async function freeTranslate(text, targetLang) {
    if (!text || !targetLang || targetLang === 'en') return text;
    try {
      if (window.location.protocol.startsWith('http')) {
        const res = await fetch(`/api/translate?tl=${encodeURIComponent(targetLang)}&text=${encodeURIComponent(text)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.translated) return data.translated;
        }
      }
    } catch {}
    return text;
  }

  // -------------------- STATE --------------------
  const state = {
    lang: 'en',
    largeText: false,
    slowVoice: false,
    activeSlot: 'morning',
    completedSkills: new Set(),
    waterCups: 2,
    speakingId: null,
    meditationOn: false,
    // Morning
    adaptedExercise: {},
    openExerciseVideo: null,
    // Mid-Morning News
    cnaLang: 'en',
    cnaNews: null,
    cnaLive: false,
    cnaLoading: false,
    zaobaoNews: null,
    zaobaoLive: false,
    zaobaoLoading: false,
    // Lunch
    selectedArea: 'Toa Payoh',
    selectedDiet: 'Balanced & Light',
    lunchResult: null,
    lunchLoading: false,
    // After Lunch
    activeVideo: false,
    // Afternoon (Once upon a time ..)
    storyPromptIndex: 0,
    storyDraftText: '',
    storyListening: false,
    storyCard: null,
    storyLoading: false,
    voiceSampleRecording: false,
    voiceSampleUrl: '',
    voiceSampleMode: 'real', // 'real' | 'ai'
    storyVideoPlaying: false,
    storyVideoBlobUrl: '',
    // Evening Dinner Radio DJ
    dinnerImageDataUrl: '',
    dinnerResult: null,
    dinnerLoading: false,
    djPlaying: false,
  };

  // -------------------- DATA --------------------
  const LANG_CONFIG = {
    en: {
      name: 'warm, clear Singapore English (friendly, respectful for seniors, light natural Singlish touches welcome)',
      speechLang: 'en-SG',
      prefixes: ['en-SG', 'en-GB', 'en-AU', 'en-US', 'en'],
    },
    zh: {
      name: 'Simplified Chinese (简体中文) clear and warm for Singapore seniors',
      speechLang: 'zh-CN',
      prefixes: ['zh-SG', 'zh-CN', 'zh-Hans', 'zh-TW', 'zh'],
    },
    ms: {
      name: 'warm, polite Bahasa Melayu for Singapore seniors',
      speechLang: 'ms-MY',
      prefixes: ['ms-MY', 'ms-SG', 'ms', 'id-ID'],
    },
    ta: {
      name: 'warm, clear Tamil (தமிழ்) for Singapore seniors',
      speechLang: 'ta-IN',
      prefixes: ['ta-SG', 'ta-IN', 'ta'],
    },
  };

  const DAILY_SLOTS = [
    { id: 'morning', time: '7:30 AM', icon: '🌅', label: 'Warm-Up' },
    { id: 'midmorning', time: '10:00 AM', icon: '💧', label: 'Water & News' },
    { id: 'lunch', time: '12:00 PM', icon: '🍜', label: 'Hawker Lunch' },
    { id: 'afterlunch', time: '2:00 PM', icon: '🎵', label: 'Calm & Clips' },
    { id: 'afternoon', time: '4:00 PM', icon: '🎬', label: 'Once upon a time ..' },
    { id: 'evening', time: '7:00 PM', icon: '🎙️', label: 'Dinner DJ' },
  ];

  const PHYSIO_EXERCISES = [
    {
      id: 'shoulder-rolls',
      emoji: '🙆',
      name: 'Seated Shoulder Rolls',
      meta: '1 min · Seated · Tan Tock Seng Hospital (TTSH)',
      hospital: 'Tan Tock Seng Hospital (TTSH)',
      videoUrl: 'https://www.youtube.com/watch?v=wBmoSO0PvCk',
      embedUrl: 'https://www.youtube.com/embed/wBmoSO0PvCk?rel=0',
      benefit: 'Loosens stiff neck & shoulders after waking up.',
      steps: [
        'Sit tall on a sturdy chair with both feet flat on the floor.',
        'Breathe in slowly and lift both shoulders gently toward your ears.',
        'Roll them backward and down as you breathe out. Repeat 8 times.',
      ],
    },
    {
      id: 'ankle-circles',
      emoji: '🦶',
      name: 'Ankle Circles & Balance Warm-Up',
      meta: '1 min · Seated · Singapore General Hospital (SGH)',
      hospital: 'Singapore General Hospital (SGH)',
      videoUrl: 'https://www.youtube.com/watch?v=ARpJeN5TyYU',
      embedUrl: 'https://www.youtube.com/embed/ARpJeN5TyYU?rel=0',
      benefit: 'Wakes up circulation and steadies your legs before walking.',
      steps: [
        'Stay seated and lift your right foot just slightly off the floor.',
        'Draw 5 slow circles clockwise, then 5 circles anti-clockwise.',
        'Switch to your left foot and repeat gently.',
      ],
    },
    {
      id: 'chair-march',
      emoji: '🚶',
      name: 'Gentle Morning Mobility & Marching',
      meta: '1 min · Seated · Changi General Hospital (CGH)',
      hospital: 'Changi General Hospital (CGH)',
      videoUrl: 'https://www.youtube.com/watch?v=AzN4lU9O-r8',
      embedUrl: 'https://www.youtube.com/embed/AzN4lU9O-r8?rel=0',
      benefit: 'Warms up hips, back, and knees without straining joints.',
      steps: [
        'Hold the sides of your chair lightly for balance.',
        'Lift your right knee a few inches, place it down softly, then lift your left knee.',
        'Keep a relaxed, comfortable pace for 10 slow steps.',
      ],
    },
  ];

  const SG_AREAS = ['Toa Payoh', 'Bedok', 'Tampines', 'Ang Mo Kio', 'Jurong West', 'Clementi'];
  const DIET_OPTIONS = [
    'Balanced & Light',
    'Low Sugar (Diabetes)',
    'Less Salt (BP)',
    'Soft & Easy to Chew',
  ];

  const FALLBACK_CNA = {
    spokenSummary:
      'Here are the 3 latest Singapore stories from Channel NewsAsia. First, more Active Ageing Centres across HDB estates are launching hands-on digital and AI clinics for seniors. Second, Healthier SG is expanding preventive health check-ups and CHAS subsidies at neighbourhood polyclinics. Third, ScamShield 1799 reminds residents never to share banking OTPs or click urgent SMS links.',
    stories: [
      {
        headline: 'Active Ageing Centres expand hands-on smartphone & AI sessions for seniors',
        summary:
          'Community hubs across Singapore are offering friendly walk-in help so seniors can learn practical AI tools safely. Volunteers guide seniors one-on-one using their own phones.',
        url: 'https://www.channelnewsasia.com/singapore',
      },
      {
        headline: 'Healthier SG widens preventive care support at polyclinics and GP clinics',
        summary:
          'Older Singaporeans can enjoy simpler follow-up plans for blood pressure, cholesterol, and diabetes care. Pioneer and Merdeka Generation cards continue to cover major subsidies.',
        url: 'https://www.channelnewsasia.com/singapore',
      },
      {
        headline: 'ScamShield 1799 urges seniors to pause and verify unexpected bank SMSes',
        summary:
          'Authorities remind the public that banks and government officers will never ask for OTPs or send urgent verification links. Call 1799 anytime if a message looks suspicious.',
        url: 'https://www.channelnewsasia.com/singapore',
      },
    ],
  };

  const FALLBACK_ZAOBAO = {
    spokenSummary:
      'Here are the 2 latest Singapore updates from Lianhe Zaobao. First, heartland hawker centres are adding clearer Healthier Choice labels for lower-sodium soups and less-oil dishes. Second, more Silver Zones and sheltered walkways are opening near MRT stations and polyclinics for safer senior travel.',
    stories: [
      {
        headline: 'Heartland hawker stalls expand lower-sodium and healthier-choice dishes',
        summary:
          'More cooked-food stalls now offer clearer labels for lower-salt broths and wholegrain noodles. Seniors can easily ask for less gravy and more vegetables at participating stalls.',
        url: 'https://www.zaobao.com.sg/en/news/singapore',
      },
      {
        headline: 'More Silver Zones and sheltered walkways completed near neighbourhood MRTs',
        summary:
          'Upgraded crossings allow seniors to tap their concession card for extra Green Man crossing time. New sheltered walkways keep commuters cool and dry on clinic visits.',
        url: 'https://www.zaobao.com.sg/en/news/singapore',
      },
    ],
  };

  const HAWKER_PHOTOS = {
    fishsoup: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Fish_soup_bee_hoon_at_Food_Junction%2C_May_26%2C_2013.jpg/250px-Fish_soup_bee_hoon_at_Food_Junction%2C_May_26%2C_2013.jpg',
    ytf: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/Hakka_yong_tau_foo_with_noodles.jpg/250px-Hakka_yong_tau_foo_with_noodles.jpg',
    caipng: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Economy_rice_dishes.jpg/250px-Economy_rice_dishes.jpg',
    leicha: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Lei_Cha_in_Vegeterian_Restaurant.jpg/250px-Lei_Cha_in_Vegeterian_Restaurant.jpg',
    teochew: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/%E6%9C%9D%E5%B7%9E%E9%B1%BC%E6%B1%A4_Teochew_Fish_Soup_with_Rice_-_Singapore_Chom_Chom_AUD10.30_%282123163591%29.jpg/250px-%E6%9C%9D%E5%B7%9E%E9%B1%BC%E6%B1%A4_Teochew_Fish_Soup_with_Rice_-_Singapore_Chom_Chom_AUD10.30_%282123163591%29.jpg',
    chicken: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Hainanese_chicken_rice_in_Singapore_-_20140213.jpg/250px-Hainanese_chicken_rice_in_Singapore_-_20140213.jpg',
    herbal: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Steamed_Rice_with_Chicken_and_Chinese_Sausage_-_Soup_Restaurant_%282500744954%29.jpg/250px-Steamed_Rice_with_Chicken_and_Chinese_Sausage_-_Soup_Restaurant_%282500744954%29.jpg',
    porridge: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/%E6%B2%B9%E6%9D%A1%E5%92%8C%E9%B1%BC%E7%B2%A5.jpg/250px-%E6%B2%B9%E6%9D%A1%E5%92%8C%E9%B1%BC%E7%B2%A5.jpg',
    tofu: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/%E9%B2%9C%E8%85%90%E7%AB%B9%E5%8D%B7_Steamed_Beancurd_Rolls_-_Chongqing_Hotpot_AUD3.80_small_%283495769061%29.jpg/250px-%E9%B2%9C%E8%85%90%E7%AB%B9%E5%8D%B7_Steamed_Beancurd_Rolls_-_Chongqing_Hotpot_AUD3.80_small_%283495769061%29.jpg',
  };

  const FALLBACK_HAWKER = {
    greeting: 'Here are 3 tasty, senior-friendly lunches easy to find at your nearby hawker centre or kopitiam:',
    dishes: [
      {
        name: 'Sliced Fish Bee Hoon Soup (鱼片米粉汤)',
        img: HAWKER_PHOTOS.fishsoup,
        stallTip: 'Ask for "clear soup, no milk, more veg, less salt".',
        whyGood: 'Light on digestion, rich in lean protein, and warming without heavy oil.',
      },
      {
        name: 'Yong Tau Foo — Clear Soup (酿豆腐)',
        img: HAWKER_PHOTOS.ytf,
        stallTip: 'Pick 2 leafy greens, 1 soft tofu, 1 boiled egg or fishball, and skip deep-fried pieces.',
        whyGood: 'High fibre and protein while keeping blood sugar and salt gentle.',
      },
      {
        name: 'Economical Rice / Cai Png (杂菜饭)',
        img: HAWKER_PHOTOS.caipng,
        stallTip: 'Choose steamed egg or steamed fish + 2 stir-fried greens, and ask for "no gravy on rice".',
        whyGood: 'Balanced nutrients and easy to control rice portion.',
      },
    ],
    aiTip: 'You just told AI your neighbourhood and diet — that is the secret to getting personal answers!',
  };

  const FALLBACK_DINNER_DJ = {
    stationTitle: 'Makan Wise 95.8 FM — DJ Kaki',
    dishDetected: 'Steamed Fish, Kai Lan & Tofu Cai Png',
    nutritionScore: 'Balanced',
    highlights: [
      'Great lean protein from steamed fish and tofu to keep muscles strong!',
      'Watch out for extra soy sauce or curry gravy — hawker gravy hides salt.',
      'Easy win for tomorrow: ask for half gravy and enjoy a slice of papaya!',
    ],
    djScript:
      'Good evening Singapore! Welcome back to Makan Wise Radio with your buddy DJ Kaki! Wah, tonight’s dinner plate looks shiok AND smart lah! You’ve got steamed fish and soft tofu for strong muscles, plus lovely green kai lan for easy digestion. Just one friendly reminder from DJ Kaki: go easy on the extra gravy because hawker sauce can be a little salty for blood pressure. Overall, steady lah! Have a glass of warm water and a relaxing evening!',
    aiTip: 'You just snapped a dinner photo and turned AI into your personal Radio DJ nutrition coach!',
  };

  const SAMPLE_DINNER_SVG =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360">
      <rect width="600" height="360" fill="#fde68a"/>
      <ellipse cx="300" cy="185" rx="225" ry="145" fill="#fffbeb" stroke="#d97706" stroke-width="10"/>
      <ellipse cx="215" cy="215" rx="90" ry="62" fill="#f8fafc" stroke="#e2e8f0" stroke-width="4"/>
      <ellipse cx="375" cy="135" rx="78" ry="44" fill="#fef3c7" stroke="#b45309" stroke-width="4"/>
      <ellipse cx="235" cy="120" rx="75" ry="42" fill="#15803d"/>
      <circle cx="210" cy="112" r="22" fill="#22c55e"/>
      <circle cx="255" cy="126" r="20" fill="#16a34a"/>
      <rect x="345" y="195" width="76" height="54" rx="14" fill="#f59e0b" stroke="#92400e" stroke-width="4"/>
      <text x="300" y="340" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#78350f">Sample SG Dinner: Steamed Fish, Kai Lan, Tofu &amp; Rice</text>
    </svg>`);

  const STORY_TEMPLATES = [
    {
      id: 'snack',
      emoji: '🍧',
      title: 'Childhood Treat',
      question: 'What was your favourite childhood snack in Singapore?',
      starter: 'Start with: “When I was young, my favourite treat was...”',
      sample:
        'When I was young in the 1960s, after school we always ran to the ice ball uncle near the roadside. For ten cents, he shaved ice into a round ball, poured sweet rose syrup and green pandan syrup on top, and we ate it with our bare hands while laughing with our neighbours.',
    },
    {
      id: 'kampong',
      emoji: '🏘️',
      title: 'Old Neighbourhood',
      question: 'What do you remember most about your old kampong or estate?',
      starter: 'Start with: “In my old neighbourhood, we used to...”',
      sample:
        'In our old kampong, nobody locked their doors in the daytime. When it rained heavily, all the neighbours ran out together to collect laundry and then shared hot ginger tea on the wooden verandah while listening to the radio.',
    },
    {
      id: 'wisdom',
      emoji: '💛',
      title: 'Wisdom for Grandkids',
      question: 'What is one life lesson you want your grandchildren to remember?',
      starter: 'Start with: “My dear grandchildren, always remember to...”',
      sample:
        'My dear grandchildren, always eat your meals slowly with the people you love, and never be afraid to learn something new even when your hair turns silver. Kindness and patience will always bring you further than rushing.',
    },
  ];

  const FALLBACK_STORY_CARD = {
    title: 'Ten-Cent Ice Balls & Rose Syrup Summers',
    story:
      'Back in the 1960s, the sweetest part of every afternoon after school was running to the roadside ice ball uncle. For just ten cents, he packed shaved ice into a chilly round ball, drizzled it with bright rose and fragrant pandan syrup, and handed it straight into our bare hands. Those simple afternoons, laughing with neighbours under the warm Singapore sun, are memories I still treasure today.',
    scenes: [
      'Scene 1 · Sunny 1960s Singapore roadside after school with children running eagerly.',
      'Scene 2 · Close-up of the ice ball uncle pouring bright rose & green pandan syrup over shaved ice.',
      'Scene 3 · Neighbours laughing together under warm golden sunlight.',
    ],
    signoff: 'With love, from my younger days to yours 💛',
    aiTip: 'You just went from spoken story to video storyboard & keepsake — AI helps bring your memories to life for your grandchildren!',
  };

  const SAMPLE_SCAM_SMS =
    '[DBS Alert] Your account will be suspended in 2 hours due to $1,890 overseas charge. Verify now at http://dbs-sg-verify-now.xyz or call +65 8123 4567.';

  // -------------------- AUDIO & VOICE --------------------
  function pickVoice(langCode) {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const cfg = LANG_CONFIG[langCode] || LANG_CONFIG.en;
    for (const p of cfg.prefixes) {
      const found = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(p.toLowerCase()));
      if (found) return found;
    }
    return voices[0] || null;
  }

  function stopSpeaking() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    state.speakingId = null;
    state.djPlaying = false;
  }

  function speakText(text, { lang = state.lang, djMode = false, id = 'speech', onEnd } = {}) {
    if (!window.speechSynthesis || !text) {
      onEnd?.();
      return;
    }
    stopSpeaking();
    state.speakingId = id;
    if (djMode) state.djPlaying = true;
    render();

    const clean = text.replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim();
    const chunks = clean.match(/[^.!?。！？\n]+[.!?。！？]?/g) || [clean];
    const voice = pickVoice(lang);
    const cfg = LANG_CONFIG[lang] || LANG_CONFIG.en;

    let idx = 0;
    const next = () => {
      if (state.speakingId !== id || idx >= chunks.length) {
        state.speakingId = null;
        state.djPlaying = false;
        render();
        onEnd?.();
        return;
      }
      const chunk = chunks[idx++].trim();
      if (!chunk) {
        next();
        return;
      }
      const u = new SpeechSynthesisUtterance(chunk);
      u.lang = voice?.lang || cfg.speechLang;
      if (voice) u.voice = voice;
      u.rate = state.slowVoice ? 0.8 : djMode ? 1.04 : 0.94;
      u.pitch = djMode ? 1.08 : 1.0;
      u.onend = next;
      u.onerror = () => {
        state.speakingId = null;
        state.djPlaying = false;
        render();
      };
      window.speechSynthesis.speak(u);
    };
    next();
  }

  function playRadioJingle() {
    return new Promise((resolve) => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const notes = [
          { f: 523.25, t: 0.0, d: 0.16 },
          { f: 659.25, t: 0.14, d: 0.16 },
          { f: 783.99, t: 0.28, d: 0.2 },
          { f: 1046.5, t: 0.46, d: 0.55 },
        ];
        notes.forEach(({ f, t, d }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + t);
          gain.gain.setValueAtTime(0.001, now + t);
          gain.gain.exponentialRampToValueAtTime(0.22, now + t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + t);
          osc.stop(now + t + d + 0.04);
        });
        setTimeout(() => {
          ctx.close().catch(() => {});
          resolve();
        }, 1050);
      } catch {
        resolve();
      }
    });
  }

  let meditationCtx = null;
  function toggleMeditationMusic() {
    if (state.meditationOn) {
      if (meditationCtx) {
        clearInterval(meditationCtx.timer);
        meditationCtx.oscs.forEach((o) => { try { o.stop(); } catch {} });
        meditationCtx.ctx.close().catch(() => {});
        meditationCtx = null;
      }
      state.meditationOn = false;
      render();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 1.8);
      master.connect(ctx.destination);

      const oscs = [130.81, 196.0].map((freq) => {
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 360;
        o.type = 'sine';
        o.frequency.value = freq;
        o.connect(f);
        f.connect(master);
        o.start();
        return o;
      });

      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const chime = () => {
        const freq = scale[Math.floor(Math.random() * scale.length)];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const now = ctx.currentTime;
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.15, now + 0.2);
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
        o.connect(g);
        g.connect(master);
        o.start(now);
        o.stop(now + 3.2);
      };
      chime();
      const timer = setInterval(chime, 3400);
      meditationCtx = { ctx, oscs, timer };
      state.meditationOn = true;
      markSkill('afterlunch');
      render();
    } catch {
      alert('Audio could not start in this browser.');
    }
  }

  // -------------------- FREE LOCAL + SERVER AI ENGINE (NO API KEY NEEDED) --------------------
  const HAWKER_HUB = {
    'Toa Payoh': 'Toa Payoh Lorong 8 & Hub Hawker Centre',
    'Bedok': 'Bedok Interchange & Blk 85 Fengshan Market',
    'Tampines': 'Tampines Round Market & Our Tampines Hub',
    'Ang Mo Kio': 'AMK 724 Market & Cheng San Hawker Centre',
    'Jurong West': 'Jurong West 505 Market & Boon Lay Place',
    'Clementi': 'Clementi 448 Market & Food Centre',
  };

  const DIET_MENUS = {
    'Balanced & Light': [
      { name: 'Sliced Fish Bee Hoon Soup (鱼片米粉汤)', img: HAWKER_PHOTOS.fishsoup, stallTip: 'Ask for “clear soup, no milk, more veg, less salt”.', whyGood: 'Light on digestion, rich in lean protein, and warming without heavy oil.' },
      { name: 'Yong Tau Foo — Clear Soup (酿豆腐)', img: HAWKER_PHOTOS.ytf, stallTip: 'Pick 2 leafy greens, 1 soft tofu, 1 boiled egg, and skip deep-fried pieces.', whyGood: 'High fibre and protein while keeping salt and oil gentle.' },
      { name: 'Economical Rice / Cai Png (杂菜饭)', img: HAWKER_PHOTOS.caipng, stallTip: 'Choose steamed fish or steamed egg + 2 stir-fried greens, and ask for “no gravy on rice”.', whyGood: 'Balanced nutrients and easy to control portion size.' },
    ],
    'Low Sugar (Diabetes)': [
      { name: 'Thunder Tea Rice / Lei Cha (擂茶)', img: HAWKER_PHOTOS.leicha, stallTip: 'Ask for “half brown rice, extra greens and tofu”.', whyGood: 'High fibre slows blood sugar rise and keeps you full longer.' },
      { name: 'Teochew Fish Soup with Half Rice (潮州鱼汤)', img: HAWKER_PHOTOS.teochew, stallTip: 'Order clear soup with extra bittergourd or leafy greens and half white rice.', whyGood: 'Lean protein with low glycaemic load.' },
      { name: 'Steamed Chicken Breast + Kai Lan (白斩鸡)', img: HAWKER_PHOTOS.chicken, stallTip: 'Ask for “plain white rice instead of oily chicken rice, skin removed”.', whyGood: 'Steady energy without hidden sugars or heavy fat.' },
    ],
    'Less Salt (BP)': [
      { name: 'Herbal Chicken Soup — Clear (药材鸡汤)', img: HAWKER_PHOTOS.herbal, stallTip: 'Enjoy the tender chicken and herbs, and sip only half the broth.', whyGood: 'Naturally flavourful from herbs without needing salty sauces.' },
      { name: 'Steamed Fish & Broccoli Cai Png (蒸鱼杂菜饭)', img: HAWKER_PHOTOS.caipng, stallTip: 'Ask for “no curry or braised gravy on rice, steamed dishes only”.', whyGood: 'Cuts hidden sodium from hawker sauces by more than half.' },
      { name: 'Ban Mian — Dry, Less Sauce (板面)', img: HAWKER_PHOTOS.ytf, stallTip: 'Ask for “no ikan bilis, less dark sauce, extra spinach”.', whyGood: 'Potassium from spinach helps support healthy blood pressure.' },
    ],
    'Soft & Easy to Chew': [
      { name: 'Cantonese Fish & Century Egg Porridge (鱼片粥)', img: HAWKER_PHOTOS.porridge, stallTip: 'Ask for “smooth porridge, no fried dough stick (you tiao), less soy sauce”.', whyGood: 'Warm, gentle on teeth, and easy to digest.' },
      { name: 'Steamed Egg & Minced Meat Tofu Rice (蒸蛋豆腐饭)', img: HAWKER_PHOTOS.tofu, stallTip: 'Choose silky steamed egg, soft tofu, and tender minced pork or fish.', whyGood: 'Protein-rich and effortless to chew.' },
      { name: 'Soft Bee Hoon Soup with Tofu & Spinach (豆腐菠菜米粉)', img: HAWKER_PHOTOS.fishsoup, stallTip: 'Ask the stall to cook the bee hoon extra soft with leafy spinach.', whyGood: 'Hydrating, gentle on the stomach, and easy to swallow.' },
    ],
  };

  function analyzeDinnerImageColors(dataUrl) {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 64;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, 64, 64);
          const pixels = ctx.getImageData(0, 0, 64, 64).data;
          let greenPx = 0;
          let warmPx = 0;
          const total = 64 * 64;
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
            if (g > r + 15 && g > b + 12) greenPx++;
            if (r > 150 && g > 90 && b < 110) warmPx++;
          }
          resolve({ greenRatio: greenPx / total, warmRatio: warmPx / total });
        };
        img.onerror = () => resolve({ greenRatio: 0.15, warmRatio: 0.3 });
        img.src = dataUrl;
      } catch {
        resolve({ greenRatio: 0.15, warmRatio: 0.3 });
      }
    });
  }

  function markSkill(slotId) {
    state.completedSkills.add(slotId);
    updateConfidenceStrip();
  }

  // -------------------- ACTIONS --------------------
  async function loadNews(source, targetLang) {
    const isCna = source === 'cna';
    const count = isCna ? 3 : 2;
    const sourceName = isCna ? 'Channel NewsAsia Singapore' : 'Lianhe Zaobao Singapore';
    const siteUrl = isCna
      ? 'https://www.channelnewsasia.com/singapore'
      : 'https://www.zaobao.com.sg/en/news/singapore';

    if (isCna) {
      state.cnaLoading = true;
      state.cnaLang = targetLang || state.cnaLang;
    } else {
      state.zaobaoLoading = true;
    }
    render();

    let rawItems = [];
    try {
      if (window.location.protocol.startsWith('http')) {
        const res = await fetch(`/api/news?source=${source}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.[source]?.items?.length) {
            rawItems = data[source].items;
          }
        }
      }
    } catch {}

    const langCode = isCna ? state.cnaLang : state.lang;

    try {
      const baseStories =
        rawItems.length > 0
          ? rawItems.slice(0, count).map((it) => ({
              headline: it.title,
              summary: (it.snippet || `Latest Singapore update from ${sourceName}.`).slice(0, 180),
              url: it.url || siteUrl,
            }))
          : (isCna ? FALLBACK_CNA.stories : FALLBACK_ZAOBAO.stories).slice(0, count);

      const translatedStories = [];
      for (const st of baseStories) {
        const h = await freeTranslate(st.headline, langCode);
        const s = await freeTranslate(st.summary, langCode);
        translatedStories.push({ headline: h, summary: s, url: st.url });
      }

      const intro = await freeTranslate(
        `Here are the ${translatedStories.length} latest Singapore news updates from ${sourceName}.`,
        langCode
      );
      const spokenSummary =
        `${intro} ` +
        translatedStories.map((s, i) => `${i + 1}. ${s.headline}. ${s.summary}`).join(' ');

      const resultObj = { lang: langCode, spokenSummary, stories: translatedStories };
      if (isCna) {
        state.cnaNews = resultObj;
        state.cnaLive = rawItems.length > 0;
      } else {
        state.zaobaoNews = resultObj;
        state.zaobaoLive = rawItems.length > 0;
      }
      markSkill('midmorning');
    } catch {
      if (isCna) { state.cnaNews = FALLBACK_CNA; state.cnaLive = false; }
      else { state.zaobaoNews = FALLBACK_ZAOBAO; state.zaobaoLive = false; }
    } finally {
      if (isCna) state.cnaLoading = false;
      else state.zaobaoLoading = false;
      render();
    }
  }

  async function handleAdaptExercise(exId, concern) {
    const ex = PHYSIO_EXERCISES.find((e) => e.id === exId);
    if (!ex) return;
    state.adaptedExercise[exId] = 'Preparing a gentle modification for you...';
    render();
    const baseTip =
      `Safe seated modification for ${ex.name} (${concern}): 1) Keep your back resting comfortably against the chair. 2) Make the movement half as big and twice as slow, breathing normally. 3) Stop immediately if you feel any sharp pain. AI Tip: Always adjust exercises to your comfort level!`;
    const finalTip = await freeTranslate(baseTip, state.lang);
    state.adaptedExercise[exId] = finalTip;
    markSkill('morning');
    render();
    speakText(finalTip, { lang: state.lang, id: `adapt-${exId}` });
  }

  async function handleSuggestLunch() {
    state.lunchLoading = true;
    render();
    const hub = HAWKER_HUB[state.selectedArea] || `${state.selectedArea} Hawker Centre`;
    const rawDishes = DIET_MENUS[state.selectedDiet] || DIET_MENUS['Balanced & Light'];
    const greeting = await freeTranslate(
      `Near ${hub} (${state.selectedDiet}), here are 3 tasty, senior-friendly lunches:`,
      state.lang
    );
    const dishes = [];
    for (const d of rawDishes) {
      dishes.push({
        name: d.name,
        img: d.img,
        stallTip: await freeTranslate(d.stallTip, state.lang),
        whyGood: await freeTranslate(d.whyGood, state.lang),
      });
    }
    const aiTip = await freeTranslate(
      'You just picked your neighbourhood and diet — sharing these details helps AI suggest healthier local meals!',
      state.lang
    );
    state.lunchResult = { greeting, dishes, aiTip };
    state.lunchLoading = false;
    markSkill('lunch');
    render();
  }

  async function handleCreateStoryCard(spokenText) {
    const raw = (spokenText || '').trim();
    if (!raw) return;
    state.storyDraftText = raw;
    state.storyLoading = true;
    render();
    const tpl = STORY_TEMPLATES[state.storyPromptIndex] || STORY_TEMPLATES[0];
    const baseTitle =
      tpl.id === 'snack'
        ? 'Sweet Memories of Childhood Treats'
        : tpl.id === 'kampong'
          ? 'Warm Days in Our Old Neighbourhood'
          : 'A Note of Wisdom for My Grandchildren';
    const baseStory = `${raw} These are the precious moments from my younger days that I hope will always bring a smile to your face.`;
    const baseScenes = [
      `Scene 1 · Warm nostalgic opening inspired by “${tpl.title}” in classic Singapore.`,
      `Scene 2 · Bringing your words to life: “${raw.slice(0, 95)}${raw.length > 95 ? '...' : ''}”`,
      `Scene 3 · Golden sunset closing with your loving message for your grandchildren.`,
    ];
    state.storyCard = {
      title: await freeTranslate(baseTitle, state.lang),
      story: await freeTranslate(baseStory, state.lang),
      scenes: await Promise.all(baseScenes.map((s) => freeTranslate(s, state.lang))),
      signoff: await freeTranslate('With love, from my younger days to yours 💛', state.lang),
      aiTip: await freeTranslate(
        'You just went from spoken story to video storyboard & keepsake — ready to narrate in your real voice!',
        state.lang
      ),
    };
    state.storyLoading = false;
    state.storyVideoBlobUrl = '';
    markSkill('afternoon');
    render();
    setTimeout(() => playStoryVideoClip(), 120);
  }

  let storyVideoRaf = null;
  let storyVideoRecorder = null;

  function stopStoryVideoClip() {
    if (storyVideoRaf) {
      cancelAnimationFrame(storyVideoRaf);
      storyVideoRaf = null;
    }
    if (storyVideoRecorder && storyVideoRecorder.state === 'recording') {
      try { storyVideoRecorder.stop(); } catch {}
    }
    stopSpeaking();
    if (voiceSampleAudio) {
      voiceSampleAudio.pause();
      voiceSampleAudio = null;
    }
    state.storyVideoPlaying = false;
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function playStoryVideoClip() {
    if (!state.storyCard) return;
    if (state.storyVideoPlaying) {
      stopStoryVideoClip();
      render();
      return;
    }

    const canvas = document.getElementById('storyVideoCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const DURATION_MS = 12000; // 12-second video clip (3 scenes x 4s)
    const scenes = (state.storyCard.scenes && state.storyCard.scenes.length >= 3)
      ? state.storyCard.scenes.slice(0, 3)
      : [state.storyCard.title, state.storyCard.story, state.storyCard.signoff];
    const palettes = [
      ['#78350f', '#b45309', '#f59e0b'],
      ['#14532d', '#15803d', '#34d399'],
      ['#4c1d95', '#7c3aed', '#f472b6'],
    ];
    const emojis = ['🍧', '🏘️', '💛'];

    stopStoryVideoClip();
    state.storyVideoPlaying = true;
    render();

    // Start recording the canvas into a downloadable .webm video clip if supported
    const activeCanvas = document.getElementById('storyVideoCanvas');
    if (!activeCanvas) return;
    const activeCtx = activeCanvas.getContext('2d');
    try {
      if (activeCanvas.captureStream && window.MediaRecorder) {
        const stream = activeCanvas.captureStream(24);
        const chunks = [];
        storyVideoRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        storyVideoRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        storyVideoRecorder.onstop = () => {
          if (chunks.length) {
            const blob = new Blob(chunks, { type: 'video/webm' });
            if (state.storyVideoBlobUrl) URL.revokeObjectURL(state.storyVideoBlobUrl);
            state.storyVideoBlobUrl = URL.createObjectURL(blob);
            render();
          }
        };
        storyVideoRecorder.start();
      }
    } catch {}

    // Narration: use real recorded voice sample if provided & selected; otherwise default AI narration in chosen language
    if (state.voiceSampleMode === 'real' && state.voiceSampleUrl) {
      playRealVoiceSample();
    } else {
      speakText(`${state.storyCard.title}. ${state.storyCard.story}`, { lang: state.lang, id: 'story-read' });
    }

    const startTime = performance.now();
    const drawFrame = (now) => {
      if (!state.storyVideoPlaying) return;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      const sceneIdx = Math.min(Math.floor(progress * 3), 2);
      const sceneProgress = (progress * 3) - sceneIdx;
      const [c1, c2, c3] = palettes[sceneIdx];

      // Animated warm gradient background (Ken Burns subtle drift)
      const grad = activeCtx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.6, c2);
      grad.addColorStop(1, c3);
      activeCtx.fillStyle = grad;
      activeCtx.fillRect(0, 0, W, H);

      // Gentle floating golden memory bokeh circles
      activeCtx.save();
      for (let i = 0; i < 10; i++) {
        const bx = ((i * 79 + elapsed * 0.025 * (i % 2 ? 1 : -1)) % (W + 80) + (W + 80)) % (W + 80) - 40;
        const by = ((i * 53 + Math.sin(elapsed * 0.0015 + i) * 28) % H + H) % H;
        activeCtx.fillStyle = 'rgba(255, 248, 220, 0.14)';
        activeCtx.beginPath();
        activeCtx.arc(bx, by, 14 + (i % 4) * 9, 0, Math.PI * 2);
        activeCtx.fill();
      }
      activeCtx.restore();

      // Top film badge
      activeCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      activeCtx.fillRect(20, 18, 250, 34);
      activeCtx.fillStyle = '#FEF3C7';
      activeCtx.font = 'bold 16px sans-serif';
      activeCtx.fillText(`🎬 ONCE UPON A TIME · SCENE ${sceneIdx + 1}/3`, 32, 41);

      // Center animated icon + title
      const scale = 1 + sceneProgress * 0.12;
      activeCtx.save();
      activeCtx.translate(W / 2, H * 0.36);
      activeCtx.scale(scale, scale);
      activeCtx.font = '56px sans-serif';
      activeCtx.textAlign = 'center';
      activeCtx.fillText(emojis[sceneIdx], 0, 12);
      activeCtx.restore();

      activeCtx.fillStyle = '#FFFFFF';
      activeCtx.font = 'bold 26px sans-serif';
      activeCtx.textAlign = 'center';
      activeCtx.fillText(state.storyCard.title.slice(0, 42), W / 2, H * 0.56);

      // Bottom high-contrast subtitle banner
      activeCtx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      activeCtx.fillRect(24, H - 118, W - 48, 96);
      activeCtx.fillStyle = '#FFFBEB';
      activeCtx.font = 'bold 20px sans-serif';
      const lines = wrapCanvasText(activeCtx, scenes[sceneIdx], W - 84, 3);
      lines.forEach((line, idx) => {
        activeCtx.fillText(line, W / 2, H - 86 + idx * 28);
      });
      activeCtx.textAlign = 'left';

      // Update live progress bar & timer
      const fill = document.getElementById('storyProgressFill');
      const timer = document.getElementById('storyVideoTimer');
      if (fill) fill.style.width = `${Math.round(progress * 100)}%`;
      if (timer) timer.textContent = `0:${String(Math.floor(elapsed / 1000)).padStart(2, '0')} / 0:12`;

      if (progress < 1) {
        storyVideoRaf = requestAnimationFrame(drawFrame);
      } else {
        state.storyVideoPlaying = false;
        if (storyVideoRecorder && storyVideoRecorder.state === 'recording') {
          try { storyVideoRecorder.stop(); } catch {}
        }
        render();
      }
    };

    storyVideoRaf = requestAnimationFrame(drawFrame);
  }

  function startStoryVoice() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice recording works best in Chrome or Edge. You can also type or tap the sample memory button!');
      return;
    }
    stopSpeaking();
    const rec = new SpeechRec();
    rec.lang = LANG_CONFIG[state.lang].speechLang;
    rec.interimResults = true;
    let finalTxt = '';
    state.storyListening = true;
    state.storyDraftText = '🎙️ Listening to your memory...';
    render();

    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalTxt += t;
        else interim += t;
      }
      state.storyDraftText = finalTxt + interim;
      const box = document.getElementById('storyInput');
      if (box) box.value = state.storyDraftText;
    };
    rec.onerror = () => {
      state.storyListening = false;
      render();
    };
    rec.onend = () => {
      state.storyListening = false;
      if (finalTxt.trim()) {
        handleCreateStoryCard(finalTxt.trim());
      } else {
        render();
      }
    };
    rec.start();
  }

  let voiceRecorder = null;
  let voiceChunks = [];
  let voiceSampleAudio = null;

  async function toggleVoiceSampleRecord() {
    if (state.voiceSampleRecording && voiceRecorder) {
      voiceRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Microphone recording works best in Chrome or Edge on localhost.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRecorder = new MediaRecorder(stream);
      voiceRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) voiceChunks.push(e.data);
      };
      voiceRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || 'audio/webm' });
        if (state.voiceSampleUrl) URL.revokeObjectURL(state.voiceSampleUrl);
        state.voiceSampleUrl = URL.createObjectURL(blob);
        state.voiceSampleRecording = false;
        state.voiceSampleMode = 'real';
        markSkill('afternoon');
        render();
      };
      voiceRecorder.start();
      state.voiceSampleRecording = true;
      render();
      // Auto-stop after 10 seconds so seniors don't have to worry
      setTimeout(() => {
        if (state.voiceSampleRecording && voiceRecorder && voiceRecorder.state === 'recording') {
          voiceRecorder.stop();
        }
      }, 10000);
    } catch {
      alert('Please allow microphone access in Chrome/Edge to record your voice sample.');
    }
  }

  function playRealVoiceSample() {
    if (!state.voiceSampleUrl) return;
    stopSpeaking();
    if (voiceSampleAudio) {
      voiceSampleAudio.pause();
      voiceSampleAudio = null;
    }
    state.speakingId = 'story-read';
    render();
    voiceSampleAudio = new Audio(state.voiceSampleUrl);
    voiceSampleAudio.onended = () => {
      state.speakingId = null;
      voiceSampleAudio = null;
      render();
    };
    voiceSampleAudio.play().catch(() => {
      state.speakingId = null;
      render();
    });
  }

  async function handleScamCheck(text) {
    state.scamLoading = true;
    render();
    const isRisky = /http|verify|suspend|urgent|otp|bank|dbs|ocbc|uob|prize|click/i.test(text || 'verify');
    const headline = await freeTranslate(
      isRisky ? '🔴 Likely Scam! Do NOT click the link.' : '🟡 Be Careful — Always double-check before clicking.',
      state.lang
    );
    const nextStep = await freeTranslate(
      'Delete suspicious messages or call 1799 (ScamShield Helpline) for free advice.',
      state.lang
    );
    state.scamResult = {
      verdict: isRisky ? 'SCAM' : 'CAUTION',
      headline,
      reasons: [
        await freeTranslate('Real Singapore banks and government agencies never send urgent verification links.', state.lang),
        await freeTranslate('Never share your Singpass or banking OTP with anyone.', state.lang),
      ],
      nextStep,
      aiTip: await freeTranslate('Always pause and verify suspicious messages before clicking!', state.lang),
    };
    state.scamLoading = false;
    markSkill('afternoon');
    render();
    speakText(`${state.scamResult.headline}. ${state.scamResult.nextStep}`, { lang: state.lang, id: 'scam-read' });
  }

  async function handleDinnerAnalyze({ imageDataUrl, isSample = false }) {
    state.dinnerImageDataUrl = imageDataUrl;
    state.dinnerLoading = true;
    state.dinnerResult = null;
    state.activeSlot = 'evening';
    render();

    const colors = isSample
      ? { greenRatio: 0.22, warmRatio: 0.25 }
      : await analyzeDinnerImageColors(imageDataUrl);

    const hasGoodGreens = colors.greenRatio >= 0.08;
    const score = hasGoodGreens ? 'Balanced & Colourful' : 'Add a Little More Greens';
    const dishDetected = isSample
      ? 'Steamed Fish, Kai Lan & Tofu Cai Png'
      : hasGoodGreens
        ? 'Home / Hawker Dinner Plate with Greens'
        : 'Warm Savoury Dinner Plate';

    const baseHighlights = hasGoodGreens
      ? [
          'Lovely green vegetables spotted on your plate for great fibre and digestion!',
          'Good protein balance — just go easy on extra gravy or dipping sauces to keep salt low.',
          'Easy win for tomorrow: pair dinner with a small slice of papaya or warm water.',
        ]
      : [
          'Warm, satisfying dinner plate — great energy for your evening!',
          'Watch out for hidden salt and oil in gravies or stir-fried sauces.',
          'Easy win for tomorrow: add a small side of steamed greens or leafy kai lan!',
        ];

    const baseScript = hasGoodGreens
      ? 'Good evening Singapore! Welcome back to Makan Wise 95.8 FM with your buddy DJ Kaki! Wah, tonight’s dinner plate looks shiok AND smart lah! I can see nice green veggies for healthy digestion alongside comforting protein. Just one friendly tip from DJ Kaki: go easy on extra gravy so blood pressure stays happy. Steady lah! Enjoy a glass of warm water and have a peaceful evening!'
      : 'Good evening Singapore! Welcome back to Makan Wise 95.8 FM with DJ Kaki! Wah, tonight’s dinner looks tasty and comforting lah! Here is your quick nutrition shout-out: enjoy every bite slowly, and go easy on salty gravies or heavy oil. Tomorrow night, try adding a little portion of green vegetables or fruit on the side for extra fibre. Enjoy your evening and stay hydrated!';

    const baseDieticianOneLiner = hasGoodGreens
      ? 'Dietician’s Note: Well-balanced plate with visible greens for fibre and steady protein — just keep gravies light to protect blood pressure.'
      : 'Dietician’s Note: Good evening energy and protein, though a small side of leafy greens tomorrow would boost fibre and heart health.';

    state.dinnerResult = {
      lang: state.lang,
      stationTitle: 'Makan Wise 95.8 FM — DJ Kaki',
      dishDetected: await freeTranslate(dishDetected, state.lang),
      nutritionScore: await freeTranslate(score, state.lang),
      dieticianOneLiner: await freeTranslate(baseDieticianOneLiner, state.lang),
      highlights: await Promise.all(baseHighlights.map((h) => freeTranslate(h, state.lang))),
      djScript: await freeTranslate(baseScript, state.lang),
      aiTip: await freeTranslate(
        'You just snapped a dinner photo and turned wdAI into your personal Local Radio DJ nutrition coach!',
        state.lang
      ),
    };

    state.dinnerLoading = false;
    markSkill('evening');
    render();
    playDinnerPodcast();
  }

  async function speakInChosenLang(text, { lang = state.lang, djMode = false, id = 'speech', translate = true } = {}) {
    if (!text) return;
    const spoken = translate && lang !== 'en' ? await freeTranslate(text, lang) : text;
    speakText(spoken, { lang, djMode, id });
  }

  async function playDinnerPodcast() {
    if (!state.dinnerResult) return;
    if (state.djPlaying) {
      stopSpeaking();
      render();
      return;
    }
    state.djPlaying = true;
    render();
    const scriptToSpeak =
      state.dinnerResult.lang === state.lang
        ? state.dinnerResult.djScript
        : await freeTranslate(state.dinnerResult.djScript, state.lang);
    await playRadioJingle();
    speakText(scriptToSpeak, { lang: state.lang, djMode: true, id: 'dinner-dj' });
  }

  // -------------------- RENDERING --------------------
  function updateConfidenceStrip() {
    const count = state.completedSkills.size;
    const textEl = document.getElementById('confidenceText');
    const dotsEl = document.getElementById('confidenceDots');
    if (textEl) textEl.textContent = `🌱 AI Confidence Today: ${count} / 6 skills`;
    if (dotsEl) {
      dotsEl.innerHTML = DAILY_SLOTS.map(
        (s) => `<span class="conf-dot ${state.completedSkills.has(s.id) ? 'done' : ''}" title="${s.label}"></span>`
      ).join('');
    }
  }

  function renderNav() {
    const nav = document.getElementById('rhythmNav');
    nav.innerHTML = DAILY_SLOTS.map(
      (s) => `
      <button class="slot-btn ${state.activeSlot === s.id ? 'active' : ''}" data-slot="${s.id}">
        <span class="slot-icon">${s.icon}</span>
        <span class="slot-time">${s.time}</span>
        <span class="slot-name">${s.label}</span>
      </button>`
    ).join('');
  }

  function renderMorning() {
    return `
      <section class="hero-card">
        <div class="card-kicker">🌅 7:30 AM · Morning Warm-Up</div>
        <h2>Gentle Physio Warm-Up</h2>
        <p class="hero-sub">Pick 1 of these 3 physiotherapist-recommended warm-ups from Singapore public hospitals (TTSH, SGH, CGH). Tap below to watch the video guide!</p>
        ${PHYSIO_EXERCISES.map((ex) => {
          const videoOpen = state.openExerciseVideo === ex.id;
          const adapted = state.adaptedExercise[ex.id];
          return `
            <div class="item-card">
              <h3>${ex.emoji} ${ex.name}</h3>
              <div class="item-meta">🏥 ${ex.meta}</div>
              <p style="margin:0 0 8px;">${ex.benefit}</p>
              <ol class="step-list">${ex.steps.map((st) => `<li>${st}</li>`).join('')}</ol>
              <div class="btn-stack">
                <button class="big-btn primary" data-video-ex="${ex.id}">
                  ${videoOpen ? '✕ Hide Video Guide' : '🎬 Click for Video Guide'}
                </button>
                <a class="big-btn amber" style="text-decoration:none;" href="${ex.videoUrl}" target="_blank" rel="noopener">
                  🔗 Open ${escapeHtml(ex.hospital)} Video
                </a>
                <button class="big-btn soft" data-adapt-ex="${ex.id}">
                  🩺 Stiff knee or shoulder? Ask AI to adapt
                </button>
              </div>
              ${
                videoOpen
                  ? `<iframe class="video-frame" src="${ex.embedUrl}" title="${escapeHtml(ex.name)} — ${escapeHtml(ex.hospital)}" allowfullscreen></iframe>`
                  : ''
              }
              ${adapted ? `<div class="ai-tip-box"><strong>🩺 Gentle AI Modification</strong>${escapeHtml(adapted)}</div>` : ''}
            </div>`;
        }).join('')}
        <div class="ai-tip-box">
          <strong>🌱 Learn AI As You Go</strong>
          You can always tell AI about your body (like "my right shoulder is stiff") and it will make exercises safer for you!
        </div>
      </section>`;
  }

  function renderMidMorning() {
    const cna = state.cnaNews || FALLBACK_CNA;
    const zb = state.zaobaoNews || FALLBACK_ZAOBAO;
    const cnaPlaying = state.speakingId === 'cna-news';
    const zbPlaying = state.speakingId === 'zaobao-news';
    const cups = '💧'.repeat(Math.min(state.waterCups, 8));

    return `
      <section class="hero-card">
        <div class="card-kicker">💧 10:00 AM · Mid-Morning Check-In</div>
        <h2>Drink Water &amp; Catch Up on SG News</h2>

        <div class="water-box">
          <div><strong>💧 Mid-Morning Hydration Nudge:</strong> Have a warm glass of water now! (${state.waterCups} / 6 glasses today)</div>
          <div class="water-cups">${cups || '🥛'}</div>
          <button class="big-btn primary" id="btnDrinkWater">💧 I Drank a Glass of Water ✓</button>
        </div>

        <!-- CNA Singapore (3 Latest) -->
        <div class="news-section">
          <div class="news-header">
            <span class="source-badge cna">📺 CNA Singapore · 3 Latest</span>
            <span style="font-size:13px;font-weight:700;color:var(--ink-muted);">${state.cnaLive ? '🟢 Live' : 'Ready'}</span>
          </div>
          <p style="margin:0 0 8px;font-size:15px;color:var(--ink-muted);">Translate &amp; listen in your preferred language:</p>
          <div class="chip-row">
            ${[
              ['en', 'English'],
              ['zh', '简体中文'],
              ['ms', 'Melayu'],
              ['ta', 'தமிழ்'],
            ]
              .map(
                ([code, lbl]) =>
                  `<button class="chip ${state.cnaLang === code ? 'active' : ''}" data-cna-lang="${code}">${lbl}</button>`
              )
              .join('')}
          </div>
          <div class="btn-stack" style="margin-bottom:12px;">
            <button class="big-btn primary" id="btnPlayCna" ${state.cnaLoading ? 'disabled' : ''}>
              ${cnaPlaying ? '⏹ Stop CNA Audio' : '▶ Play CNA Summary Aloud'}
            </button>
            <button class="big-btn soft" id="btnRefreshCna" ${state.cnaLoading ? 'disabled' : ''}>
              ${state.cnaLoading ? '⏳ Fetching 3 latest from CNA...' : '🔄 Pull 3 Latest from CNA Singapore'}
            </button>
          </div>
          ${cna.stories
            .slice(0, 3)
            .map(
              (s, i) => `
              <div class="news-story">
                <h4>${i + 1}. ${escapeHtml(s.headline)}</h4>
                <p>${escapeHtml(s.summary)}</p>
              </div>`
            )
            .join('')}
        </div>

        <!-- Zaobao Singapore (2 Latest) -->
        <div class="news-section">
          <div class="news-header">
            <span class="source-badge zaobao">📰 Zaobao SG · 2 Latest</span>
            <span style="font-size:13px;font-weight:700;color:var(--ink-muted);">${state.zaobaoLive ? '🟢 Live' : 'Ready'}</span>
          </div>
          <div class="btn-stack" style="margin-bottom:12px;">
            <button class="big-btn amber" id="btnPlayZaobao" ${state.zaobaoLoading ? 'disabled' : ''}>
              ${zbPlaying ? '⏹ Stop Zaobao Audio' : '▶ Play Zaobao Summary Aloud'}
            </button>
            <button class="big-btn soft" id="btnRefreshZaobao" ${state.zaobaoLoading ? 'disabled' : ''}>
              ${state.zaobaoLoading ? '⏳ Fetching 2 latest from Zaobao...' : '🔄 Pull 2 Latest from Zaobao SG'}
            </button>
          </div>
          ${zb.stories
            .slice(0, 2)
            .map(
              (s, i) => `
              <div class="news-story">
                <h4>${i + 1}. ${escapeHtml(s.headline)}</h4>
                <p>${escapeHtml(s.summary)}</p>
              </div>`
            )
            .join('')}
        </div>

        <div class="ai-tip-box">
          <strong>🌱 Learn AI As You Go</strong>
          AI can read long news articles, shorten them to 2 sentences, and translate them into Chinese, Malay, or Tamil for you!
        </div>
      </section>`;
  }

  function renderLunch() {
    const res = state.lunchResult || FALLBACK_HAWKER;
    const playing = state.speakingId === 'lunch-read';
    return `
      <section class="hero-card">
        <div class="card-kicker">🍜 12:00 PM · Healthy Hawker Lunch</div>
        <h2>What's Good Nearby?</h2>
        <p class="hero-sub">Tap your neighbourhood and health preference — wdAI will suggest tasty, senior-friendly dishes at your nearby hawker centre or kopitiam.</p>

        <div><strong>1. Your Area:</strong></div>
        <div class="chip-row">
          ${SG_AREAS.map(
            (a) => `<button class="chip ${state.selectedArea === a ? 'active' : ''}" data-area="${a}">${a}</button>`
          ).join('')}
        </div>

        <div><strong>2. Health Preference:</strong></div>
        <div class="chip-row">
          ${DIET_OPTIONS.map(
            (d) => `<button class="chip ${state.selectedDiet === d ? 'active' : ''}" data-diet="${d}">${d}</button>`
          ).join('')}
        </div>

        <div class="btn-stack" style="margin-bottom:16px;">
          <button class="big-btn primary" id="btnGetLunch" ${state.lunchLoading ? 'disabled' : ''}>
            ${state.lunchLoading ? '⏳ Finding healthy hawker dishes...' : '🍜 Suggest Healthy Hawker Lunch'}
          </button>
          <button class="big-btn soft" id="btnSpeakLunch">
            ${playing ? '⏹ Stop Reading' : '🔊 Read Suggestions Aloud'}
          </button>
        </div>

        <p style="font-weight:700;margin-bottom:10px;">${escapeHtml(res.greeting)}</p>
        ${res.dishes
          .map(
            (d) => `
            <div class="item-card">
              <div class="hawker-row">
                ${d.img ? `<img class="hawker-thumb" src="${d.img}" alt="${escapeHtml(d.name)}" loading="lazy" />` : ''}
                <div style="flex:1;min-width:0;">
                  <h3>🥢 ${escapeHtml(d.name)}</h3>
                  <p style="margin:0 0 6px;"><strong>How to order:</strong> ${escapeHtml(d.stallTip)}</p>
                  <p style="margin:0;color:var(--ink-muted);"><strong>Why it's good:</strong> ${escapeHtml(d.whyGood)}</p>
                </div>
              </div>
            </div>`
          )
          .join('')}

        <div class="ai-tip-box">
          <strong>🌱 Learn AI As You Go</strong>
          ${escapeHtml(res.aiTip)}
        </div>
      </section>`;
  }

  function renderAfterLunch() {
    const breathPlaying = state.speakingId === 'calm-breath';
    const storyPlaying = state.speakingId === 'kopi-story';
    return `
      <section class="hero-card">
        <div class="card-kicker">🎵 2:00 PM · After-Lunch Relaxation</div>
        <h2>Calm Music &amp; Short Edutainment</h2>
        <p class="hero-sub">Rest your eyes after lunch with gentle meditation music, a 2-minute breathing guide, or a fun Singapore story.</p>

        <div class="item-card">
          <h3>🧘 Peaceful Meditation Music</h3>
          <p style="margin:0 0 10px;">Soft singing-bowl chimes &amp; warm background drone to help you unwind.</p>
          <button class="big-btn ${state.meditationOn ? 'danger' : 'primary'}" id="btnMeditationMusic">
            ${state.meditationOn ? '⏹ Stop Calm Music' : '🎵 Play Calm Meditation Music'}
          </button>
        </div>

        <div class="item-card">
          <h3>🌿 2-Minute Guided Breathing</h3>
          <p style="margin:0 0 10px;">Follow my gentle voice: breathe in slowly, let your shoulders drop.</p>
          <button class="big-btn amber" id="btnGuidedBreath">
            ${breathPlaying ? '⏹ Stop Breathing Guide' : '▶ Start Voice Breathing Guide'}
          </button>
        </div>

        <div class="item-card">
          <h3>🏮 Edutainment: Singapore Kopi Lingo</h3>
          <p style="margin:0 0 10px;">Fun 45-second story on how Malay, Hokkien &amp; Cantonese shaped our kopi!</p>
          <button class="big-btn soft" id="btnKopiStory">
            ${storyPlaying ? '⏹ Stop Story' : '▶ Listen to 45-Sec Story'}
          </button>
        </div>

        <div class="item-card">
          <h3>🎥 Short Calming Nature Video</h3>
          <button class="big-btn soft" id="btnToggleVideo">
            ${state.activeVideo ? '✕ Hide Video Clip' : '▶ Watch Short Relaxing Clip'}
          </button>
          ${
            state.activeVideo
              ? `<iframe class="video-frame" src="https://www.youtube.com/embed/1ZYbU82GVz4?rel=0" title="Calming Music Video" allowfullscreen></iframe>`
              : ''
          }
        </div>

        <div class="ai-tip-box">
          <strong>🌱 Learn AI As You Go</strong>
          AI isn't just for serious tasks — you can ask AI to tell Singapore stories or guide a peaceful breathing break anytime!
        </div>
      </section>`;
  }

  function renderAfternoon() {
    const tpl = STORY_TEMPLATES[state.storyPromptIndex] || STORY_TEMPLATES[0];
    const card = state.storyCard;
    const playingStory = state.speakingId === 'story-read';
    const waShareUrl = card
      ? `https://wa.me/?text=${encodeURIComponent(`📖 ${card.title}\n\n${card.story}\n\n${card.signoff}\n— Created with wdAI`)}`
      : '#';

    return `
      <section class="hero-card">
        <div class="card-kicker">🎬 4:00 PM · Afternoon Water &amp; Once upon a time ..</div>
        <h2>Once upon a time ..</h2>
        <p class="hero-sub">From story to video! Pick 1 of the 3 templates and speak for 20 seconds — wdAI turns your voice into a narrated keepsake video &amp; postcard to share with your grandchildren.</p>

        <div class="water-box">
          <div><strong>💧 Afternoon Hydration Nudge:</strong> Sip a cup of warm water or Chinese tea while we chat! (${state.waterCups} glasses today)</div>
          <button class="big-btn primary" id="btnDrinkWater2">💧 I Drank Water ✓</button>
        </div>

        <div class="item-card">
          <div class="item-meta">1. PICK A STORY TEMPLATE</div>
          <div class="btn-stack" style="margin-top:6px;margin-bottom:14px;">
            ${STORY_TEMPLATES.map(
              (t, idx) => `
              <button class="big-btn ${state.storyPromptIndex === idx ? 'primary' : 'soft'}" style="justify-content:flex-start;text-align:left;" data-story-tpl="${idx}">
                <span>${t.emoji}</span>
                <span>${escapeHtml(t.title)} — <small style="font-weight:600;opacity:0.9;">${escapeHtml(t.question)}</small></span>
              </button>`
            ).join('')}
          </div>

          <div class="item-meta">2. TELL YOUR STORY (FROM STORY TO VIDEO)</div>
          <p style="margin:0 0 10px;color:var(--ink-muted);font-style:italic;">${escapeHtml(tpl.starter)}</p>
          <div class="btn-stack">
            <button class="big-btn ${state.storyListening ? 'danger' : 'primary'}" id="btnRecordStory" ${state.storyLoading ? 'disabled' : ''}>
              ${state.storyListening ? '🎙️ Listening... Tell Your Story Now' : '🎙️ Press &amp; Tell My Story'}
            </button>
            <button class="big-btn amber" id="btnSampleStory" ${state.storyLoading ? 'disabled' : ''}>
              ✨ Try Sample “${escapeHtml(tpl.title)}” Story (Demo)
            </button>
          </div>

          <div style="margin-top:12px;">
            <textarea id="storyInput" class="big-textarea" placeholder="Or type a few words of your story here...">${escapeHtml(state.storyDraftText)}</textarea>
            <div class="btn-stack">
              <button class="big-btn soft" id="btnTurnIntoCard" ${state.storyLoading ? 'disabled' : ''}>
                ${state.storyLoading ? '⏳ Creating your story-to-video keepsake...' : '🎬 Turn Story Into Video &amp; Postcard'}
              </button>
            </div>
          </div>
        </div>

        <div class="item-card">
          <div class="item-meta">3. OPTIONAL · VIDEO VOICEOVER IN YOUR REAL VOICE</div>
          <p style="margin:0 0 10px;">Record a short 10-second voice sample so your grandchildren hear the video narrated in <strong>your own warm voice</strong>!</p>
          <div class="btn-stack">
            <button class="big-btn ${state.voiceSampleRecording ? 'danger' : 'primary'}" id="btnRecordVoiceSample">
              ${state.voiceSampleRecording ? '⏹ Stop Recording (Max 10s)...' : state.voiceSampleUrl ? '🎤 Re-Record My Real Voice Sample' : '🎤 Record 10-Sec Real Voice Sample'}
            </button>
          </div>
          ${
            state.voiceSampleUrl
              ? `<div style="margin-top:12px;padding:12px;background:#ecfdf5;border:2px solid #86efac;border-radius:14px;">
                   <div style="font-weight:800;color:#14532d;margin-bottom:8px;">✅ Your Real Voice Sample is Ready!</div>
                   <audio controls src="${state.voiceSampleUrl}" style="width:100%;"></audio>
                 </div>`
              : ''
          }
        </div>

        ${
          card
            ? `<div class="postcard">
                 <div class="postcard-stamp">🎬 ONCE UPON A TIME · 12-SEC VIDEO CLIP</div>
                 <h3>${escapeHtml(card.title)}</h3>
                 <div class="story-video-wrap">
                   <canvas id="storyVideoCanvas" class="story-video-canvas" width="640" height="360"></canvas>
                   <div class="story-video-bar">
                     <span>${state.voiceSampleMode === 'real' && state.voiceSampleUrl ? '🎤 Real Voice' : '🔊 Default Narration'}</span>
                     <div class="story-progress-track"><div id="storyProgressFill" class="story-progress-fill"></div></div>
                     <span id="storyVideoTimer">0:00 / 0:12</span>
                   </div>
                 </div>
                 <p class="postcard-body">${escapeHtml(card.story)}</p>
                 <div class="postcard-sign">${escapeHtml(card.signoff)}</div>
                 <div class="chip-row" style="margin-top:0;">
                   <button class="chip ${state.voiceSampleMode === 'real' ? 'active' : ''}" data-vo-mode="real">🎤 My Real Voice</button>
                   <button class="chip ${state.voiceSampleMode === 'ai' ? 'active' : ''}" data-vo-mode="ai">🔊 Default Narration</button>
                 </div>
                 <div class="btn-stack">
                   <button class="big-btn amber" id="btnSpeakStory">
                     ${state.storyVideoPlaying ? '⏹ Stop 12-Sec Video Clip' : state.voiceSampleMode === 'real' && state.voiceSampleUrl ? '▶ Play 12-Sec Video (My Real Voice)' : '▶ Play 12-Sec Video (Default Narration)'}
                   </button>
                   ${
                     state.storyVideoBlobUrl
                       ? `<a class="big-btn primary" style="text-decoration:none;" href="${state.storyVideoBlobUrl}" download="wdAI-once-upon-a-time.webm">⬇️ Download 12-Sec Video Clip (.webm)</a>`
                       : ''
                   }
                   <a class="big-btn whatsapp" style="text-decoration:none;" href="${waShareUrl}" target="_blank" rel="noopener">
                     💌 Share Story to Family on WhatsApp
                   </a>
                 </div>
               </div>
               <div class="ai-tip-box">
                 <strong>🌱 Learn AI As You Go</strong>
                 ${escapeHtml(card.aiTip)}
               </div>`
            : `<div class="ai-tip-box">
                 <strong>🌱 Learn AI As You Go</strong>
                 Go from story to video in one tap — pick a template, speak your memory aloud, and AI turns your voice into a narrated video storyboard for your family!
               </div>`
        }
      </section>`;
  }

  function renderEvening() {
    const res = state.dinnerResult;
    const sleepPlaying = state.speakingId === 'bedtime-guide';
    return `
      <section class="hero-card">
        <div class="card-kicker">🎙️ 7:00 PM · Evening Dinner &amp; Bedtime</div>
        <h2>Snap Your Dinner → Local Radio DJ Podcast!</h2>
        <p class="hero-sub">Take a photo of your dinner plate! wdAI diagnoses its nutrition and delivers a lively 30-second podcast in the voice of a Singapore local radio DJ.</p>

        <div class="btn-stack">
          <button class="big-btn radio" id="btnSnapDinner" ${state.dinnerLoading ? 'disabled' : ''}>
            📷 Snap / Upload My Dinner Photo
          </button>
          <button class="big-btn soft" id="btnSampleDinner" ${state.dinnerLoading ? 'disabled' : ''}>
            🍽️ Try Sample SG Hawker Dinner (Instant Demo)
          </button>
        </div>

        ${state.dinnerImageDataUrl ? `<img class="dinner-preview" src="${state.dinnerImageDataUrl}" alt="Dinner plate preview" />` : ''}
        ${state.dinnerLoading ? `<div class="caption-box">🎙️ DJ Kaki is looking at your dinner &amp; tuning the radio studio...</div>` : ''}

        ${
          res
            ? `<div class="ai-tip-box" style="margin-top:12px;background:#f0fdf4;border-color:#22c55e;">
                 <strong>🩺 Dietician’s 1-Line Nutrition Comment</strong>
                 ${escapeHtml(res.dieticianOneLiner || '')}
               </div>
               <div class="radio-console">
                 <div class="on-air-row">
                   <span class="on-air-pill"><span class="on-air-dot"></span> ON AIR</span>
                   <strong style="font-size:15px;">${escapeHtml(res.stationTitle)}</strong>
                 </div>
                 <h3 style="margin:0 0 6px;color:#fff;">🍽️ ${escapeHtml(res.dishDetected)}</h3>
                 <span class="nutrition-pill">✨ ${escapeHtml(res.nutritionScore)}</span>

                 <div class="waveform ${state.djPlaying ? 'playing' : ''}">
                   ${Array.from({ length: 14 }, () => '<span class="wave-bar"></span>').join('')}
                 </div>

                 <button class="big-btn" style="background:#fff;color:#9a3412;" id="btnPlayDjPodcast">
                   ${state.djPlaying ? '⏹ Stop DJ Podcast' : '🎙️ Play 30-Sec Local Radio DJ Podcast'}
                 </button>

                 <div class="dj-script-box">“${escapeHtml(res.djScript)}”</div>

                 <div style="background:rgba(255,255,255,0.95);color:#1b241e;border-radius:14px;padding:12px 14px;">
                   <strong>📋 3-Point Nutrition Check:</strong>
                   <ul class="step-list" style="margin-bottom:0;">
                     ${(res.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
                   </ul>
                 </div>
               </div>
               <div class="ai-tip-box">
                 <strong>🌱 Learn AI As You Go</strong>
                 ${escapeHtml(res.aiTip)}
               </div>`
            : `<div class="ai-tip-box">
                 <strong>🌱 Learn AI As You Go</strong>
                 AI can "see" photos! Snap your dinner plate and AI will explain what's healthy and what to watch out for — just like a friendly radio show.
               </div>`
        }

        <div class="item-card" style="margin-top:18px;background:linear-gradient(135deg,#eef2ff 0%,#f5f3ff 100%);border-color:#c7d2fe;">
          <div class="item-meta" style="color:#3730a3;">🌙 9:30 PM · BEDTIME WIND-DOWN</div>
          <h3 style="color:#1e1b4b;">Rest Easy Tonight</h3>
          <div style="background:rgba(255,255,255,0.85);border:2px solid #c7d2fe;border-radius:14px;padding:12px 14px;margin-bottom:12px;color:#312e81;font-weight:700;">
            ✨ End-of-Day Summary: ${state.waterCups} glasses of water · ${state.completedSkills.size} / 6 AI skills practiced today. Well done!
          </div>
          <p style="margin:0 0 10px;color:#312e81;">Ready for sleep? Play the gentle calming meditation music again or listen to a soft 1-minute goodnight breathing guide.</p>
          <div class="btn-stack">
            <button class="big-btn ${state.meditationOn ? 'danger' : 'primary'}" id="btnBedtimeMusic">
              ${state.meditationOn ? '⏹ Stop Calming Meditation Music' : '🎵 Play Calming Meditation Music'}
            </button>
            <button class="big-btn soft" id="btnBedtimeGuide">
              ${sleepPlaying ? '⏹ Stop Goodnight Voice' : '😴 1-Min Goodnight Breathing Guide'}
            </button>
          </div>
        </div>
      </section>`;
  }

  function render() {
    document.body.classList.toggle('large-text', state.largeText);
    document.getElementById('btnTextSize').classList.toggle('active', state.largeText);
    document.getElementById('btnVoiceSpeed').classList.toggle('active', state.slowVoice);

    document.querySelectorAll('.lang-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === state.lang);
    });

    updateConfidenceStrip();
    renderNav();

    const stage = document.getElementById('mainStage');
    const views = {
      morning: renderMorning,
      midmorning: renderMidMorning,
      lunch: renderLunch,
      afterlunch: renderAfterLunch,
      afternoon: renderAfternoon,
      evening: renderEvening,
    };
    stage.innerHTML = (views[state.activeSlot] || renderMorning)();
    bindStageEvents();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // -------------------- EVENT BINDING --------------------
  function bindStageEvents() {
    // Morning
    document.querySelectorAll('[data-video-ex]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.videoEx;
        state.openExerciseVideo = state.openExerciseVideo === id ? null : id;
        markSkill('morning');
        render();
      };
    });

    document.querySelectorAll('[data-adapt-ex]').forEach((btn) => {
      btn.onclick = () => handleAdaptExercise(btn.dataset.adaptEx, 'mild stiff knees and shoulders');
    });

    // Mid-Morning
    const waterBtn = document.getElementById('btnDrinkWater');
    if (waterBtn) {
      waterBtn.onclick = () => {
        state.waterCups += 1;
        markSkill('midmorning');
        render();
        speakInChosenLang('Well done! Drinking warm water keeps your energy steady.', { lang: state.lang, id: 'water-cheer' });
      };
    }

    document.querySelectorAll('[data-cna-lang]').forEach((btn) => {
      btn.onclick = () => loadNews('cna', btn.dataset.cnaLang);
    });

    const btnRefreshCna = document.getElementById('btnRefreshCna');
    if (btnRefreshCna) btnRefreshCna.onclick = () => loadNews('cna', state.cnaLang);

    const btnPlayCna = document.getElementById('btnPlayCna');
    if (btnPlayCna) {
      btnPlayCna.onclick = async () => {
        if (state.speakingId === 'cna-news') {
          stopSpeaking();
          render();
          return;
        }
        const cna = state.cnaNews || FALLBACK_CNA;
        markSkill('midmorning');
        speakInChosenLang(cna.spokenSummary, { lang: state.cnaLang, id: 'cna-news', translate: !state.cnaNews });
      };
    }

    const btnRefreshZaobao = document.getElementById('btnRefreshZaobao');
    if (btnRefreshZaobao) btnRefreshZaobao.onclick = () => loadNews('zaobao', state.lang);

    const btnPlayZaobao = document.getElementById('btnPlayZaobao');
    if (btnPlayZaobao) {
      btnPlayZaobao.onclick = async () => {
        if (state.speakingId === 'zaobao-news') {
          stopSpeaking();
          render();
          return;
        }
        const zb = state.zaobaoNews || FALLBACK_ZAOBAO;
        markSkill('midmorning');
        speakInChosenLang(zb.spokenSummary, { lang: state.lang, id: 'zaobao-news', translate: !state.zaobaoNews });
      };
    }

    // Lunch
    document.querySelectorAll('[data-area]').forEach((btn) => {
      btn.onclick = () => { state.selectedArea = btn.dataset.area; render(); };
    });
    document.querySelectorAll('[data-diet]').forEach((btn) => {
      btn.onclick = () => { state.selectedDiet = btn.dataset.diet; render(); };
    });
    const btnGetLunch = document.getElementById('btnGetLunch');
    if (btnGetLunch) btnGetLunch.onclick = handleSuggestLunch;
    const btnSpeakLunch = document.getElementById('btnSpeakLunch');
    if (btnSpeakLunch) {
      btnSpeakLunch.onclick = () => {
        if (state.speakingId === 'lunch-read') { stopSpeaking(); render(); return; }
        const res = state.lunchResult || FALLBACK_HAWKER;
        const text = `${res.greeting} ` + res.dishes.map((d, i) => `Option ${i + 1}: ${d.name}. ${d.stallTip}`).join(' ');
        markSkill('lunch');
        speakInChosenLang(text, { lang: state.lang, id: 'lunch-read', translate: !state.lunchResult });
      };
    }

    // After Lunch
    const btnMed = document.getElementById('btnMeditationMusic');
    if (btnMed) btnMed.onclick = toggleMeditationMusic;
    const btnBreath = document.getElementById('btnGuidedBreath');
    if (btnBreath) {
      btnBreath.onclick = () => {
        if (state.speakingId === 'calm-breath') { stopSpeaking(); render(); return; }
        markSkill('afterlunch');
        speakInChosenLang(
          'Sit back comfortably and rest your hands on your lap. Breathe in slowly through your nose... one, two, three, four. Hold gently... Now breathe out slowly like blowing on hot kopi... one, two, three, four, five, six. Feel your shoulders relax. Let us take one more calm breath together.',
          { lang: state.lang, id: 'calm-breath' }
        );
      };
    }
    const btnKopi = document.getElementById('btnKopiStory');
    if (btnKopi) {
      btnKopi.onclick = () => {
        if (state.speakingId === 'kopi-story') { stopSpeaking(); render(); return; }
        markSkill('afterlunch');
        speakInChosenLang(
          'Did you know Singapore kopi names blend three languages? Kopi comes from Malay, O means black in Hokkien, C comes from Carnation evaporated milk, and Siew Dai means less sweet in Cantonese! Ordering Kopi-O Kosong or Kopi-C Siew Dai is a great heart-healthy habit.',
          { lang: state.lang, id: 'kopi-story' }
        );
      };
    }
    const btnVid = document.getElementById('btnToggleVideo');
    if (btnVid) {
      btnVid.onclick = () => {
        state.activeVideo = !state.activeVideo;
        markSkill('afterlunch');
        render();
      };
    }

    // Afternoon (Storytelling)
    const waterBtn2 = document.getElementById('btnDrinkWater2');
    if (waterBtn2) {
      waterBtn2.onclick = () => {
        state.waterCups += 1;
        markSkill('afternoon');
        render();
      };
    }
    document.querySelectorAll('[data-story-tpl]').forEach((btn) => {
      btn.onclick = () => {
        state.storyPromptIndex = Number(btn.dataset.storyTpl);
        render();
      };
    });
    const btnRecordStory = document.getElementById('btnRecordStory');
    if (btnRecordStory) btnRecordStory.onclick = startStoryVoice;
    const btnSampleStory = document.getElementById('btnSampleStory');
    if (btnSampleStory) {
      btnSampleStory.onclick = () => {
        const tpl = STORY_TEMPLATES[state.storyPromptIndex] || STORY_TEMPLATES[0];
        handleCreateStoryCard(tpl.sample);
      };
    }
    const storyInput = document.getElementById('storyInput');
    if (storyInput) storyInput.oninput = (e) => { state.storyDraftText = e.target.value; };
    const btnTurnIntoCard = document.getElementById('btnTurnIntoCard');
    if (btnTurnIntoCard) {
      btnTurnIntoCard.onclick = () => {
        const tpl = STORY_TEMPLATES[state.storyPromptIndex] || STORY_TEMPLATES[0];
        const txt = (state.storyDraftText || '').trim() || tpl.sample;
        handleCreateStoryCard(txt);
      };
    }
    const btnRecordVoiceSample = document.getElementById('btnRecordVoiceSample');
    if (btnRecordVoiceSample) btnRecordVoiceSample.onclick = toggleVoiceSampleRecord;
    document.querySelectorAll('[data-vo-mode]').forEach((btn) => {
      btn.onclick = () => {
        state.voiceSampleMode = btn.dataset.voMode;
        render();
      };
    });
    const btnSpeakStory = document.getElementById('btnSpeakStory');
    if (btnSpeakStory) {
      btnSpeakStory.onclick = playStoryVideoClip;
    }

    // Evening Dinner DJ
    const btnSnapDinner = document.getElementById('btnSnapDinner');
    if (btnSnapDinner) btnSnapDinner.onclick = () => document.getElementById('dinnerFileInput').click();
    const btnSampleDinner = document.getElementById('btnSampleDinner');
    if (btnSampleDinner) {
      btnSampleDinner.onclick = () =>
        handleDinnerAnalyze({ imageDataUrl: SAMPLE_DINNER_SVG, isSample: true });
    }
    const btnPlayDj = document.getElementById('btnPlayDjPodcast');
    if (btnPlayDj) btnPlayDj.onclick = playDinnerPodcast;
    const btnBedtimeMusic = document.getElementById('btnBedtimeMusic');
    if (btnBedtimeMusic) btnBedtimeMusic.onclick = toggleMeditationMusic;
    const btnBedtimeGuide = document.getElementById('btnBedtimeGuide');
    if (btnBedtimeGuide) {
      btnBedtimeGuide.onclick = () => {
        if (state.speakingId === 'bedtime-guide') { stopSpeaking(); render(); return; }
        markSkill('evening');
        speakInChosenLang(
          'Goodnight! You did wonderfully today. Lie back comfortably on your pillow and close your eyes gently. Breathe in slowly... one, two, three, four. Breathe out softly... letting go of all the busy thoughts from today. Feel your hands and feet grow warm and relaxed. Have a peaceful, restful sleep, and I will see you tomorrow morning!',
          { lang: state.lang, id: 'bedtime-guide' }
        );
      };
    }
  }

  // -------------------- GLOBAL CONTROLS --------------------
  function initGlobalEvents() {
    document.getElementById('btnTextSize').onclick = () => {
      state.largeText = !state.largeText;
      render();
    };
    document.getElementById('btnVoiceSpeed').onclick = () => {
      state.slowVoice = !state.slowVoice;
      render();
    };
    document.getElementById('langRow').onclick = (e) => {
      const btn = e.target.closest('.lang-pill');
      if (!btn) return;
      state.lang = btn.dataset.lang;
      state.cnaLang = state.lang;
      render();
      if (state.activeSlot === 'midmorning') {
        loadNews('cna', state.cnaLang);
      }
    };
    document.getElementById('rhythmNav').onclick = (e) => {
      const btn = e.target.closest('.slot-btn');
      if (!btn) return;
      stopSpeaking();
      state.activeSlot = btn.dataset.slot;
      render();
      if (state.activeSlot === 'midmorning' && (!state.cnaNews || state.cnaNews.lang !== state.cnaLang)) {
        loadNews('cna', state.cnaLang);
      }
    };

    // Modals close buttons
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.onclick = () => document.getElementById(btn.dataset.close).classList.add('hidden');
    });

    // Bottom Dock: Press to Talk
    document.getElementById('btnTalkDock').onclick = () => {
      document.getElementById('voiceModal').classList.remove('hidden');
    };

    async function askKaki(question) {
      if (!question.trim()) return;
      const replyBox = document.getElementById('voiceReplyBox');
      replyBox.classList.remove('hidden');
      replyBox.innerHTML = '⏳ wdAI is thinking...';
      const q = question.toLowerCase();
      let baseReply =
        'Hello Uncle/Auntie! I heard your question clearly. Try tapping any of the 6 daily buttons on the home screen — from Morning hospital video warm-ups, live CNA & Zaobao news, healthy hawker lunch, Once upon a time storytelling, to your Evening Dinner Radio DJ! AI Tip: You can speak to me anytime instead of typing.';
      if (/scam|sms|bank|dbs|ocbc|uob|link|police|otp/.test(q)) {
        baseReply =
          'Good job checking first! Real Singapore banks and government officers will never ask for your OTP or rush you to click an SMS link. If you feel unsure, do not click — call the free ScamShield helpline at 1799 anytime. AI Tip: Always pause and verify suspicious messages before tapping.';
      } else if (/lunch|eat|food|hawker|dinner|hungry|kopi/.test(q)) {
        baseReply =
          'For a tasty, heart-healthy Singapore meal, try Sliced Fish Bee Hoon Soup (clear soup, less salt), Yong Tau Foo with 2 leafy greens, or Cai Png with steamed fish and no gravy on rice! AI Tip: Tap the Hawker Lunch tab to pick your neighbourhood and diet.';
      } else if (/exercise|stretch|knee|back|shoulder|walk/.test(q)) {
        baseReply =
          'Gentle daily movement is wonderful! Try our Morning Warm-Up tab with official physiotherapy videos from Tan Tock Seng Hospital, SGH, and Changi General Hospital — all safe and seated. Stop immediately if you feel sharp pain. AI Tip: Start slow and breathe steadily!';
      } else if (/news|cna|zaobao|singapore/.test(q)) {
        baseReply =
          'You can catch up on the 3 latest CNA Singapore stories and 2 latest Zaobao Singapore stories in the Mid-Morning Water & News tab — with free translation to Chinese, Malay, or Tamil and one-tap audio read-aloud! AI Tip: Let AI read the news aloud so your eyes can rest.';
      } else if (/sleep|tired|relax|music|bed/.test(q)) {
        baseReply =
          'Time to rest easy! Head to After Lunch or Evening Bedtime Wind-Down to play our gentle calming meditation music and 1-minute goodnight breathing guide. AI Tip: Slow, deep breaths help your body relax before sleep.';
      }
      const reply = await freeTranslate(baseReply, state.lang);
      replyBox.innerHTML = `<strong>☕ wdAI says:</strong><p style="margin:6px 0 0;">${escapeHtml(reply)}</p>`;
      speakText(reply, { lang: state.lang, id: 'voice-reply' });
    }

    document.getElementById('btnSendTextAsk').onclick = () => {
      const inp = document.getElementById('voiceFallbackInput');
      if (!inp.value.trim()) return;
      document.getElementById('voiceCaption').textContent = `“${inp.value.trim()}”`;
      askKaki(inp.value.trim());
      inp.value = '';
    };

    document.getElementById('btnStartVoice').onclick = () => {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const cap = document.getElementById('voiceCaption');
      if (!SpeechRec) {
        cap.textContent = 'Voice microphone works best in Chrome or Edge — you can type below too!';
        return;
      }
      stopSpeaking();
      const rec = new SpeechRec();
      rec.lang = LANG_CONFIG[state.lang].speechLang;
      rec.interimResults = true;
      let finalTxt = '';
      cap.textContent = '🎙️ Listening... please speak now!';
      document.getElementById('btnTalkDock').classList.add('listening');

      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const t = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) finalTxt += t;
          else interim += t;
        }
        cap.textContent = `“${finalTxt + interim}”`;
      };
      rec.onerror = (ev) => {
        cap.textContent = `Microphone note: ${ev.error}. You can also type below.`;
      };
      rec.onend = () => {
        document.getElementById('btnTalkDock').classList.remove('listening');
        if (finalTxt.trim()) askKaki(finalTxt.trim());
      };
      rec.start();
    };

    // Bottom Dock: Snap Photo
    document.getElementById('btnPhotoDock').onclick = () => {
      document.getElementById('photoModal').classList.remove('hidden');
    };
    document.getElementById('btnQuickDinnerPhoto').onclick = () => {
      document.getElementById('photoModal').classList.add('hidden');
      state.activeSlot = 'evening';
      render();
      document.getElementById('dinnerFileInput').click();
    };
    document.getElementById('btnQuickScamPhoto').onclick = () => {
      document.getElementById('photoModal').classList.add('hidden');
      state.activeSlot = 'afternoon';
      render();
      document.getElementById('scamFileInput').click();
    };

    // File inputs
    document.getElementById('dinnerFileInput').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        handleDinnerAnalyze({ imageDataUrl: reader.result, mimeType: file.type || 'image/jpeg', isSample: false });
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    };

    document.getElementById('scamFileInput').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        handleScamCheck('', reader.result, file.type || 'image/jpeg');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    };
  }

  // Preload speech voices
  if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  initGlobalEvents();
  render();
})();
