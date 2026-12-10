/* پرسس — منطق برنامه: مرور هوشمند، تلفظ، آزمون‌های متنوع، گزارش پیشرفت */
(function () {
  'use strict';

  const STORE_KEY = 'zabanyar.v1';
  const MASTERED_AT = 3; // از این درجه به بعد، واژه «یاد گرفته» حساب می‌شود
  const SESSION_SIZE = 10;
  const QUIZ_SIZE = 8;
  const RING_LEN = 2 * Math.PI * 52;
  const DAY = 86400000;
  const MINUTE = 60000;
  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  const SPEAKER_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M11 5 6 9H3v6h3l5 4V5Z"/>' +
      '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' +
      '<path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>' +
    '</svg>';

  const QUIZ_TYPES = [
    { id: 'en2fa', label: 'انگلیسی → فارسی' },
    { id: 'fa2en', label: 'فارسی → انگلیسی' },
    { id: 'blank', label: 'جای خالی' },
    { id: 'spell', label: 'املای درست' },
    { id: 'listen', label: 'شنیداری' }
  ];

  const speechOk = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const recordOk = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia &&
    window.MediaRecorder);

  const QUIZ_SECONDS = 20;

  const TRACKS = [
    { id: 'school', title: 'انگلیسی مدرسه', note: 'کتاب هفتم، درس به درس', intro: 'درس‌های کتاب هفتم؛ هر درس واژه‌های همان درس را دارد.', ready: true },
    { id: 'general', title: 'انگلیسی عمومی', note: 'واژه‌های پرکاربرد زبان', intro: '', ready: false },
    { id: 'immigration', title: 'انگلیسی مهاجرت', note: 'اداری، شغلی و مصاحبه', intro: '', ready: false },
    { id: 'daily', title: 'انگلیسی روزمره', note: 'گفت‌وگوهای روزانه', intro: 'چهار دستهٔ واژهٔ پرکاربرد، هر دسته ۱۰ واژه با تلفظ و مثال.', ready: true }
  ];

  const TRACK_DECKS = { daily: DECKS, school: SCHOOL_DECKS };

  // هر واژه کلید پیشرفت خودش را دارد تا واژه‌های دو مسیر روی هم نیفتند
  function prepareDecks(decks, prefix) {
    decks.forEach(function (deck) {
      deck.words.forEach(function (word) {
        word.key = prefix + word.en;
        word.deckId = deck.id;
        word.deckTitle = deck.title;
      });
    });
  }
  prepareDecks(DECKS, '');
  prepareDecks(SCHOOL_DECKS, 'g7:');

  let DECK_LIST = [];
  let WORDS = [];
  let TOTAL = 0;

  function $(id) {
    return document.getElementById(id);
  }

  function toFa(value) {
    return String(value).replace(/\d/g, function (digit) {
      return FA_DIGITS[Number(digit)];
    });
  }

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  function attr(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function faTime(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    if (total < 60) return toFa(total) + ' ثانیه';
    return toFa(Math.round(total / 60)) + ' دقیقه';
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /* ---------- مرور فاصله‌دار ---------- */

  const INTERVALS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY];

  function clampLevel(value) {
    return Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  }

  function nextInterval(level) {
    return INTERVALS[clampLevel(level)] || INTERVALS[0];
  }

  function emptyState() {
    return {
      version: 2,
      words: {},
      days: [],
      history: {},
      xp: 0,
      theme: 'classic',
      voiceName: '',
      rate: 0.95,
      sound: true,
      motion: true,
      quizMode: 'untimed',
      track: null,
      quizTypes: QUIZ_TYPES.map(function (type) { return type.id; })
    };
  }

  function newRecord() {
    return { level: 0, due: 0, seen: 0, lapses: 0, t: 0 };
  }

  function normalizeRecord(raw) {
    if (!raw || typeof raw !== 'object') return newRecord();
    if (typeof raw.level === 'number') {
      return {
        level: clampLevel(raw.level),
        due: Number(raw.due) || 0,
        seen: Number(raw.seen) || 0,
        lapses: Number(raw.lapses) || 0,
        t: Number(raw.t) || 0
      };
    }
    // پیشرفت نسخهٔ قدیمی: درجه با نام s ذخیره می‌شد
    const level = clampLevel(raw.s);
    const t = Number(raw.t) || 0;
    return {
      level: level,
      due: t ? t + nextInterval(level) : 0,
      seen: Number(raw.seen) || 0,
      lapses: 0,
      t: t
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return emptyState();
      const data = JSON.parse(raw) || {};

      const words = {};
      if (data.words && typeof data.words === 'object') {
        Object.keys(data.words).forEach(function (key) {
          words[key] = normalizeRecord(data.words[key]);
        });
      }

      const knownTypes = QUIZ_TYPES.map(function (type) { return type.id; });
      const savedTypes = Array.isArray(data.quizTypes)
        ? data.quizTypes.filter(function (id) { return knownTypes.indexOf(id) !== -1; })
        : knownTypes;

      return {
        version: 2,
        words: words,
        days: Array.isArray(data.days) ? data.days : [],
        history: data.history && typeof data.history === 'object' ? data.history : {},
        xp: Number(data.xp) || 0,
        theme: typeof data.theme === 'string' ? data.theme : 'classic',
        voiceName: typeof data.voiceName === 'string' ? data.voiceName : '',
        rate: Number(data.rate) || 0.95,
        sound: data.sound !== false,
        motion: data.motion !== false,
        quizTypes: savedTypes.length ? savedTypes : knownTypes,
        quizMode: data.quizMode === 'timed' ? 'timed' : 'untimed',
        // پیشرفت قدیمی همان واژه‌های روزمره است
        track: typeof data.track === 'string' ? data.track : (Object.keys(words).length ? 'daily' : null)
      };
    } catch (err) {
      return emptyState();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      /* حافظهٔ مرورگر در دسترس نیست؛ پیشرفت ذخیره نمی‌شود */
    }
  }

  function dayKey(date) {
    const d = date || new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function touchToday() {
    const key = dayKey();
    if (state.days.indexOf(key) === -1) {
      state.days.push(key);
      if (state.days.length > 400) state.days = state.days.slice(-400);
    }
  }

  function streak() {
    const days = new Set(state.days);
    const cursor = new Date();
    if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (days.has(dayKey(cursor))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function recordOf(en) {
    return state.words[en] || null;
  }

  function bumpHistory(reviews, correct) {
    const key = dayKey();
    const day = state.history[key] || { reviews: 0, correct: 0, seconds: 0 };
    day.reviews = (Number(day.reviews) || 0) + reviews;
    day.correct = (Number(day.correct) || 0) + correct;
    day.seconds = Number(day.seconds) || 0;
    state.history[key] = day;

    const keep = 60;
    const keys = Object.keys(state.history).sort();
    if (keys.length > keep) {
      keys.slice(0, keys.length - keep).forEach(function (oldKey) {
        delete state.history[oldKey];
      });
    }
  }

  function addSeconds(seconds) {
    if (seconds <= 0) return;
    const key = dayKey();
    const day = state.history[key] || { reviews: 0, correct: 0, seconds: 0 };
    day.seconds = (Number(day.seconds) || 0) + seconds;
    day.reviews = Number(day.reviews) || 0;
    day.correct = Number(day.correct) || 0;
    state.history[key] = day;
  }

  function historyOf(date) {
    const day = state.history[dayKey(date)];
    return {
      reviews: (day && Number(day.reviews)) || 0,
      correct: (day && Number(day.correct)) || 0,
      seconds: (day && Number(day.seconds)) || 0
    };
  }

  function masteredCount() {
    return WORDS.filter(function (word) {
      const record = recordOf(word.key);
      return record && record.level >= MASTERED_AT;
    }).length;
  }

  function dueCount() {
    const now = Date.now();
    return WORDS.filter(function (word) {
      const record = recordOf(word.key);
      return !record || record.due <= now;
    }).length;
  }

  function difficultCount() {
    return WORDS.filter(function (word) {
      const record = recordOf(word.key);
      return record && record.seen > 0 && record.level < 2;
    }).length;
  }

  // واژه‌های سررسیده اول می‌آیند؛ اگر کم بودند، نزدیک‌ترین موعدها هم اضافه می‌شوند
  function pickWords(deckId, count) {
    const pool = deckId
      ? WORDS.filter(function (word) { return word.deckId === deckId; })
      : WORDS;
    return pool.map(function (word) {
      const record = recordOf(word.key);
      return { word: word, due: record ? record.due : 0, level: record ? record.level : 0 };
    }).sort(function (a, b) {
      return a.due - b.due || a.level - b.level;
    }).slice(0, count).map(function (item) { return item.word; });
  }

  function reviewLabel(record) {
    if (!record || !record.seen) return 'تازه';
    const diff = record.due - Date.now();
    if (diff <= 0) return 'مرور: امروز';
    if (diff < DAY) {
      const hours = Math.max(1, Math.round(diff / (60 * MINUTE)));
      return 'مرور: ' + toFa(hours) + ' ساعت دیگر';
    }
    return 'مرور: ' + toFa(Math.max(1, Math.round(diff / DAY))) + ' روز دیگر';
  }

  function reviewWord(key, correct) {
    const previous = recordOf(key) || newRecord();
    const level = correct ? clampLevel(previous.level + 1) : clampLevel(previous.level - 2);

    state.words[key] = {
      level: level,
      due: Date.now() + nextInterval(correct ? level : 0),
      seen: previous.seen + 1,
      lapses: previous.lapses + (correct ? 0 : 1),
      t: Date.now()
    };

    state.xp += correct ? 5 : 1;
    bumpHistory(1, correct ? 1 : 0);
    touchToday();
    flushStudyTimer();
    save();
    refreshHeader();
  }

  /* ---------- صدا ---------- */

  const AUDIO_API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
  const AUDIO_STORE = 'persis.audio.v1';
  const VOICE_HINTS = [
    'premium', 'enhanced', 'neural', 'natural', 'siri', 'samantha', 'ava',
    'allison', 'susan', 'serena', 'daniel', 'karen', 'moira', 'tessa',
    'google', 'microsoft'
  ];

  let voices = [];
  let audioUrls = loadAudioStore();
  const audioPending = {};

  function loadAudioStore() {
    try {
      const raw = localStorage.getItem(AUDIO_STORE);
      const data = raw ? JSON.parse(raw) : null;
      return data && typeof data === 'object' ? data : {};
    } catch (err) {
      return {};
    }
  }

  function saveAudioStore() {
    try {
      localStorage.setItem(AUDIO_STORE, JSON.stringify(audioUrls));
    } catch (err) {
      /* حافظهٔ مرورگر در دسترس نیست */
    }
  }

  function loadVoices() {
    if (!speechOk) return;
    try {
      voices = window.speechSynthesis.getVoices() || [];
    } catch (err) {
      voices = [];
    }
    const sheet = $('voiceSheet');
    if (sheet && !sheet.classList.contains('hidden')) renderVoiceOptions();
  }

  if (speechOk) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function englishVoices() {
    return voices.filter(function (voice) {
      return voice.lang && voice.lang.toLowerCase().indexOf('en') === 0;
    });
  }

  function voiceScore(voice) {
    const name = (voice.name || '').toLowerCase();
    let score = 0;
    VOICE_HINTS.forEach(function (hint, index) {
      if (name.indexOf(hint) !== -1) score = Math.max(score, 100 - index * 5);
    });
    if (voice.localService) score += 1;
    return score;
  }

  function pickVoice(lang) {
    const list = englishVoices();
    if (!list.length) return null;

    const wanted = (lang || 'en-US').replace('_', '-').toLowerCase().slice(0, 5);
    const chosen = list.find(function (voice) { return voice.name === state.voiceName; });

    if (chosen) {
      const chosenLang = chosen.lang.replace('_', '-').toLowerCase();
      if (!lang || chosenLang.indexOf(wanted) === 0) return chosen;
    }

    const matching = list.filter(function (voice) {
      return voice.lang.replace('_', '-').toLowerCase().indexOf(wanted) === 0;
    });
    const pool = matching.length ? matching : list;
    return pool.slice().sort(function (a, b) { return voiceScore(b) - voiceScore(a); })[0];
  }

  // تلفظ‌های ضبط‌شدهٔ انسانی از Free Dictionary API (ویکشنری، CC BY-SA 3.0)
  function lookupAudio(text) {
    if (Object.prototype.hasOwnProperty.call(audioUrls, text)) {
      return Promise.resolve(audioUrls[text]);
    }
    if (audioPending[text]) return audioPending[text];
    if (!navigator.onLine || typeof fetch !== 'function') return Promise.resolve([]);

    audioPending[text] = fetch(AUDIO_API + encodeURIComponent(text))
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        const urls = [];
        if (Array.isArray(data)) {
          data.forEach(function (entry) {
            (entry.phonetics || []).forEach(function (item) {
              if (item && item.audio && urls.indexOf(item.audio) === -1) urls.push(item.audio);
            });
          });
        }
        audioUrls[text] = urls;
        saveAudioStore();
        delete audioPending[text];
        return urls;
      })
      .catch(function () {
        delete audioPending[text];
        return [];
      });

    return audioPending[text];
  }

  function pickAudio(urls, accent) {
    if (!urls || !urls.length) return null;
    const want = accent === 'en-GB' ? '-uk' : '-us';
    const exact = urls.find(function (url) { return url.indexOf(want) !== -1; });
    if (exact) return exact;
    return urls.find(function (url) { return /-(uk|us)\./.test(url); }) || urls[0];
  }

  function playAudioUrl(url, text, lang) {
    let fellBack = false;
    const fallback = function () {
      if (fellBack) return;
      fellBack = true;
      tts(text, lang);
    };
    try {
      const audio = new Audio(url);
      audio.onerror = fallback;
      const played = audio.play();
      if (played && played.catch) played.catch(fallback);
    } catch (err) {
      fallback();
    }
  }

  function tts(text, lang) {
    if (!speechOk) {
      toast('پخش تلفظ در این مرورگر ممکن نیست.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.lang = voice ? voice.lang : (lang || 'en-US');
      utterance.rate = Number(state.rate) || 0.95;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      toast('پخش تلفظ ممکن نشد.');
    }
  }

  function isLookupWord(text) {
    const clean = String(text).trim();
    return /^[A-Za-z][A-Za-z\s'-]{0,39}$/.test(clean) && clean.split(/\s+/).length <= 4;
  }

  function speak(text, accent) {
    if (!text) return;
    const lang = accent || 'en-US';

    if (speechOk) {
      try { window.speechSynthesis.cancel(); } catch (err) { /* ignore */ }
    }

    if (!isLookupWord(text)) {
      tts(text, lang);
      return;
    }

    lookupAudio(text).then(function (urls) {
      const url = pickAudio(urls, lang);
      if (url) playAudioUrl(url, text, lang);
      else tts(text, lang);
    });
  }

  // گرفتن بی‌سروصدای تلفظ‌های انسانی در پس‌زمینه
  function prefetchAudio() {
    if (!navigator.onLine || typeof fetch !== 'function') return;
    const words = WORDS.map(function (word) { return word.en; });
    let index = 0;

    const step = function () {
      if (index >= words.length) return;
      const word = words[index];
      index += 1;
      if (Object.prototype.hasOwnProperty.call(audioUrls, word)) {
        setTimeout(step, 30);
        return;
      }
      lookupAudio(word).then(function () { setTimeout(step, 140); });
    };

    setTimeout(step, 900);
  }

  /* ---------- تنظیم تلفظ ---------- */

  function renderVoiceOptions() {
    const select = $('voiceSelect');
    if (!select) return;

    const list = englishVoices().slice().sort(function (a, b) {
      return voiceScore(b) - voiceScore(a);
    });

    let html = '<option value="">خودکار — بهترین صدای دستگاه</option>';
    list.forEach(function (voice) {
      html += '<option value="' + attr(voice.name) + '"' +
        (state.voiceName === voice.name ? ' selected' : '') + '>' +
        attr(voice.name + ' · ' + voice.lang) + '</option>';
    });
    select.innerHTML = html;

    if (!list.length) {
      setText('voiceHint', 'صدای انگلیسی روی این دستگاه پیدا نشد؛ مرورگر با صدای پیش‌فرض می‌خواند.');
    }
  }

  function rateLabel(rate) {
    return toFa(Number(rate).toFixed(2).replace('.', '٫'));
  }

  function openVoiceSheet() {
    renderVoiceOptions();
    renderToggles();
    const rate = Number(state.rate) || 0.95;
    const range = $('rateRange');
    if (range) range.value = String(rate);
    setText('rateValue', rateLabel(rate));
    $('voiceSheet').classList.remove('hidden');
  }

  /* ---------- ضبط صدای زبان‌آموز ---------- */

  let recording = { active: false, word: null, media: null, chunks: [], urls: {} };

  function recordButton(word) {
    const list = document.querySelectorAll('[data-action="record"]');
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].dataset.word === word) return list[i];
    }
    return null;
  }

  function playRecordingButton(word) {
    const list = document.querySelectorAll('[data-action="play-recording"]');
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].dataset.word === word) return list[i];
    }
    return null;
  }

  function updateRecordUi(word) {
    const recordBtn = recordButton(word);
    if (recordBtn) {
      if (recording.active && recording.word === word) recordBtn.textContent = 'توقف';
      else recordBtn.textContent = recording.urls[word] ? 'ضبط دوباره' : 'ضبط';
    }
    const playBtn = playRecordingButton(word);
    if (playBtn) playBtn.classList.toggle('hidden', !recording.urls[word]);
  }

  function startRecording(word) {
    if (!recordOk) {
      toast('ضبط صدا در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    if (recording.active) return;

    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      const media = new MediaRecorder(stream);
      const chunks = [];
      const urls = recording.urls;
      recording = { active: true, word: word, media: media, chunks: chunks, urls: urls };

      media.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };

      media.onstop = function () {
        stream.getTracks().forEach(function (track) { track.stop(); });
        const blob = new Blob(chunks, { type: 'audio/webm' });
        if (recording.urls[word]) URL.revokeObjectURL(recording.urls[word]);
        recording.urls[word] = URL.createObjectURL(blob);
        recording.active = false;
        recording.word = null;
        updateRecordUi(word);
        toast('ضبط شد؛ حالا با نمونه مقایسه کن.');
      };

      media.start();
      updateRecordUi(word);
    }).catch(function () {
      toast('دسترسی به میکروفون داده نشد.');
    });
  }

  function stopRecording() {
    if (recording.active && recording.media && recording.media.state !== 'inactive') {
      recording.media.stop();
    }
  }

  function toggleRecording(word) {
    if (recording.active) {
      if (recording.word === word) stopRecording();
      else toast('اول ضبط فعلی را متوقف کن.');
      return;
    }
    startRecording(word);
  }

  function playRecording(word) {
    const url = recording.urls[word];
    if (!url) return;
    try {
      new Audio(url).play();
    } catch (err) {
      toast('پخش ضبط ممکن نشد.');
    }
  }

  /* ---------- زمان مطالعه ---------- */

  let studyStartedAt = null;

  function startStudyTimer() {
    if (!studyStartedAt) studyStartedAt = Date.now();
  }

  function flushStudyTimer() {
    if (!studyStartedAt) return;
    const seconds = Math.round((Date.now() - studyStartedAt) / 1000);
    studyStartedAt = Date.now();
    if (seconds > 0) {
      addSeconds(seconds);
      save();
    }
  }

  function stopStudyTimer() {
    if (!studyStartedAt) return;
    flushStudyTimer();
    studyStartedAt = null;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) flushStudyTimer();
  });

  /* ---------- پیام کوتاه ---------- */

  let toastTimer = null;

  function toast(message) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.remove(); }, 2600);
  }

  /* ---------- افکت صوتی و حرکت ---------- */

  let audioCtx = null;

  function getAudio() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch (err) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function tone(freq, delay, duration, type, volume) {
    const ctx = getAudio();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.09, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function sfx(name) {
    if (!state.sound) return;
    const ctx = getAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();

    if (name === 'correct') {
      tone(659, 0, 0.16, 'sine', 0.1);
      tone(988, 0.09, 0.22, 'sine', 0.09);
    } else if (name === 'wrong') {
      tone(233, 0, 0.18, 'triangle', 0.09);
      tone(175, 0.11, 0.26, 'triangle', 0.08);
    } else if (name === 'flip') {
      tone(587, 0, 0.07, 'sine', 0.05);
      tone(880, 0.05, 0.09, 'sine', 0.04);
    } else if (name === 'tap') {
      tone(1046, 0, 0.045, 'sine', 0.03);
    } else if (name === 'done') {
      [523, 659, 784].forEach(function (freq, index) {
        tone(freq, index * 0.1, 0.24, 'sine', 0.08);
      });
    } else if (name === 'level') {
      [784, 1047, 1319, 1568].forEach(function (freq, index) {
        tone(freq, index * 0.08, 0.28, 'triangle', 0.075);
      });
    }
  }

  function countUp(el, value) {
    if (!el) return;
    const target = Math.max(0, Math.round(Number(value) || 0));
    const start = Number(el.dataset.value) || 0;
    el.dataset.value = String(target);

    if (!state.motion || start === target) {
      el.textContent = toFa(target);
      return;
    }

    const begin = performance.now();
    const duration = 520;

    const step = function (now) {
      const progress = Math.min(1, (now - begin) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = toFa(Math.round(start + (target - start) * eased));
      if (progress < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  }

  function pulse(el, correct) {
    if (!el || !state.motion) return;
    const cls = correct ? 'flash-correct' : 'flash-wrong';
    el.classList.remove('flash-correct', 'flash-wrong');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, 620);
  }

  function celebrate() {
    if (!state.motion) return;
    const wrap = document.createElement('div');
    wrap.className = 'confetti';
    const colors = ['#d98324', '#0e6b5b', '#c93f68', '#4d8bff', '#e2a413'];

    for (let i = 0; i < 30; i += 1) {
      const piece = document.createElement('i');
      piece.style.left = Math.round(Math.random() * 100) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.4).toFixed(2) + 's';
      piece.style.animationDuration = (1.1 + Math.random() * 0.8).toFixed(2) + 's';
      wrap.appendChild(piece);
    }

    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 2600);
  }

  function applyMotion() {
    document.documentElement.classList.toggle('reduced-motion', !state.motion);
  }

  function renderToggles() {
    const sound = $('soundToggle');
    if (sound) sound.setAttribute('aria-checked', state.sound ? 'true' : 'false');
    const motion = $('motionToggle');
    if (motion) motion.setAttribute('aria-checked', state.motion ? 'true' : 'false');
  }

  /* ---------- ناوبری ---------- */

  function go(view) {
    stopStudyTimer();
    stopQuizTimer();

    document.querySelectorAll('.view').forEach(function (el) {
      el.classList.toggle('active', el.id === 'view-' + view);
    });
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.view === view);
    });

    if (view === 'home') renderHome();
    if (view === 'decks') renderDecks();
    if (view === 'league') renderLeague();
    if (view === 'quiz') {
      const running = quiz && quiz.index < quiz.questions.length;
      $('quizPlay').hidden = !running;
      $('quizIntro').hidden = Boolean(running);
      $('quizResult').hidden = true;
      if (running && quiz.timed) startQuizTimer();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refreshHeader() {
    setText('streakCount', toFa(streak()));
  }

  /* ---------- خانه ---------- */

  function deckCard(deck) {
    const learned = deck.words.filter(function (word) {
      const record = recordOf(word.key);
      return record && record.level >= MASTERED_AT;
    }).length;
    const percent = Math.round((learned / deck.words.length) * 100);
    return '' +
      '<button class="deck-card" data-action="open-deck" data-deck="' + deck.id + '">' +
        '<span class="deck-emoji" aria-hidden="true">' + deck.icon + '</span>' +
        '<span class="deck-title">' + deck.title + '</span>' +
        '<span class="deck-sub">' + deck.subtitle + '</span>' +
        '<span class="deck-meter"><i style="width:' + percent + '%"></i></span>' +
        '<span class="deck-meta">' + toFa(learned) + ' از ' + toFa(deck.words.length) + ' واژه</span>' +
      '</button>';
  }

  function headline(mastered) {
    if (mastered === 0) return 'از همین امروز شروع کن؛ ۱۰ واژه در روز کافی است.';
    if (mastered < TOTAL / 2) return 'خوب پیش می‌روی؛ چند واژهٔ دیگر تا نیمهٔ راه.';
    if (mastered < TOTAL) return 'نزدیک پایان واژه‌ها هستی؛ ادامه بده.';
    return 'همهٔ واژه‌ها را یاد گرفته‌ای؛ مرور کن تا فراموش نشوند.';
  }

  function renderHome() {
    const mastered = masteredCount();
    const percent = Math.round((mastered / TOTAL) * 100);

    setText('homePercent', toFa(percent) + '٪');
    countUp($('homeLearned'), mastered);
    countUp($('homeTotal'), TOTAL);
    setText('homeHeadline', headline(mastered));
    countUp($('statStreak'), streak());
    countUp($('statXp'), state.xp);
    countUp($('statDue'), dueCount());

    const ring = $('ringFill');
    if (ring) ring.style.strokeDashoffset = String(RING_LEN * (1 - percent / 100));

    const container = $('homeDecks');
    if (container) container.innerHTML = DECK_LIST.map(deckCard).join('');

    renderReport();
    refreshHeader();
  }

  function renderReport() {
    const today = historyOf(new Date());
    let levels = 0;
    WORDS.forEach(function (word) {
      const record = recordOf(word.key);
      if (record) levels += record.level;
    });
    const mastery = Math.round((levels / (TOTAL * 5)) * 100);

    countUp($('repToday'), today.reviews);
    setText('repTime', faTime(today.seconds));
    setText('repMastery', toFa(mastery) + '٪');
    setText('repWeak', toFa(difficultCount()));

    renderWeekChart();
    renderWeak();
  }

  function renderWeekChart() {
    const container = $('weekChart');
    if (!container) return;

    const weekdays = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      days.push(date);
    }

    const values = days.map(function (date) { return historyOf(date).reviews; });
    const max = Math.max.apply(null, values.concat([1]));

    container.innerHTML = days.map(function (date, index) {
      const value = values[index];
      const height = Math.max(8, Math.round((value / max) * 100));
      return '<div class="bar' + (index === days.length - 1 ? ' bar--today' : '') + '">' +
        '<span class="bar-value">' + (value ? toFa(value) : '') + '</span>' +
        '<span class="bar-track"><i style="height:' + height + '%"></i></span>' +
        '<span class="bar-label">' + weekdays[date.getDay()] + '</span>' +
      '</div>';
    }).join('');
  }

  function renderWeak() {
    const container = $('weakList');
    if (!container) return;

    const weak = WORDS.map(function (word) {
      return { word: word, record: recordOf(word.key) };
    }).filter(function (item) {
      return item.record && item.record.level < MASTERED_AT;
    }).sort(function (a, b) {
      return b.record.lapses - a.record.lapses || a.record.level - b.record.level;
    }).slice(0, 4);

    container.innerHTML = weak.length
      ? weak.map(function (item) {
        return '<button class="weak-item" data-action="say" data-text="' + attr(item.word.en) + '">' +
          '<span class="weak-main">' +
            '<span class="weak-en">' + item.word.en + '</span>' +
            '<span class="weak-fa">' + item.word.fa + '</span>' +
          '</span>' +
          '<span class="weak-meta">' + reviewLabel(item.record) + '</span>' +
        '</button>';
      }).join('')
      : '<p class="muted">هنوز واژه‌ای مرور نشده؛ با فلش‌کارت شروع کن.</p>';
  }

  /* ---------- درس‌ها ---------- */

  function renderDecks() {
    const container = $('deckGrid');
    if (container) container.innerHTML = DECK_LIST.map(deckCard).join('');
  }

  let activeDeck = null;

  function openDeck(deckId) {
    activeDeck = DECK_LIST.find(function (deck) { return deck.id === deckId; }) || null;
    if (!activeDeck) return;

    setText('deckTitle', activeDeck.title);
    setText('deckSub', activeDeck.subtitle + ' — ' + toFa(activeDeck.words.length) + ' واژه');
    $('deckCardsBtn').dataset.deck = activeDeck.id;
    $('deckQuizBtn').dataset.deck = activeDeck.id;
    $('deckSearch').value = '';
    renderDeckWords('');

    go('deck');
  }

  function renderDeckWords(query) {
    if (!activeDeck) return;
    const q = (query || '').trim().toLowerCase();
    const list = activeDeck.words.filter(function (word) {
      if (!q) return true;
      return word.en.toLowerCase().indexOf(q) !== -1 || word.fa.indexOf(q) !== -1;
    });
    $('deckWordList').innerHTML = list.length
      ? list.map(wordRow).join('')
      : '<p class="muted">واژه‌ای با این جست‌وجو پیدا نشد.</p>';
  }

  function wordRow(word) {
    const record = recordOf(word.key);
    const hasClip = Boolean(recording.urls[word.en]);
    const recordLabel = recording.active && recording.word === word.en
      ? 'توقف'
      : (hasClip ? 'ضبط دوباره' : 'ضبط');

    return '' +
      '<article class="word-row">' +
        '<div class="word-top">' +
          '<div class="word-main">' +
            '<span class="word-en">' + word.en + '</span>' +
            '<span class="word-ipa">' + (word.ipa || '') + '</span>' +
          '</div>' +
          '<button class="icon-btn" data-action="say" data-text="' + attr(word.en) + '" aria-label="پخش تلفظ">' +
            SPEAKER_ICON +
          '</button>' +
        '</div>' +
        '<p class="word-fa">' + word.fa + '</p>' +
        '<p class="word-ex">' + word.ex + '</p>' +
        '<p class="word-ex-fa">' + word.exFa + '</p>' +
        '<div class="word-tools">' +
          '<button class="mini" data-action="say" data-accent="en-US" data-text="' + attr(word.en) + '">US</button>' +
          '<button class="mini" data-action="say" data-accent="en-GB" data-text="' + attr(word.en) + '">UK</button>' +
          '<button class="mini" data-action="say" data-text="' + attr(word.ex) + '">مثال</button>' +
          '<button class="mini" data-action="record" data-word="' + attr(word.en) + '">' + recordLabel + '</button>' +
          '<button class="mini mini--play' + (hasClip ? '' : ' hidden') + '" data-action="play-recording" data-word="' +
            attr(word.en) + '">پخش صدا</button>' +
          '<span class="word-review">' + reviewLabel(record) + '</span>' +
        '</div>' +
      '</article>';
  }

  /* ---------- فلش‌کارت ---------- */

  let session = null;

  function startCards(deckId) {
    const deck = deckId || null;
    const queue = pickWords(deck, SESSION_SIZE);
    if (!queue.length) {
      toast('فعلاً واژه‌ای برای مرور نیست.');
      return;
    }
    session = { queue: queue, index: 0, correct: 0, deckId: deck, celebrated: false };
    go('cards');
    startStudyTimer();
    renderCard();
  }

  function renderCard() {
    const done = !session || session.index >= session.queue.length;

    $('cardsDone').hidden = !done;
    $('flashcard').classList.toggle('hidden', done);
    $('cardActions').classList.toggle('hidden', done);
    $('cardsHint').classList.toggle('hidden', done);

    if (done) {
      setText('cardsProgress', 'پایان');
      const doneBar = $('cardsBar');
      if (doneBar) doneBar.style.width = '100%';
      if (session && !session.celebrated) {
        session.celebrated = true;
        sfx('done');
        celebrate();
      }
      const total = session ? session.queue.length : 0;
      const correct = session ? session.correct : 0;
      setText('cardsDoneText', total
        ? toFa(total) + ' کارت مرور شد؛ ' + toFa(correct) + ' واژه را می‌دانستی.'
        : '');
      const retry = $('cardsDone').querySelector('[data-action="start-cards"]');
      if (retry && session) retry.dataset.deck = session.deckId || '';
      return;
    }

    const word = session.queue[session.index];
    $('flashcard').classList.remove('flipped');

    setText('cardsProgress', toFa(session.index + 1) + ' / ' + toFa(session.queue.length));
    const cardsBar = $('cardsBar');
    if (cardsBar) {
      cardsBar.style.width = Math.round((session.index / session.queue.length) * 100) + '%';
    }
    setText('cardDeck', word.deckTitle);
    setText('cardEn', word.en);
    setText('cardIpa', word.ipa || '');
    setText('cardFa', word.fa);
    setText('cardEx', word.ex || '');
    setText('cardExFa', word.exFa || '');
    setText('cardsHint', 'روی کارت بزن تا معنی را ببینی، بعد خودت را بسنج.');

    $('cardUs').dataset.text = word.en;
    $('cardUk').dataset.text = word.en;
    $('cardExampleSay').dataset.text = word.ex || '';
  }

  function flipCard() {
    if (!session || session.index >= session.queue.length) return;
    const card = $('flashcard');
    card.classList.toggle('flipped');
    sfx('flip');
    setText('cardsHint', card.classList.contains('flipped')
      ? 'اگر معنی را می‌دانستی «می‌دانستم» را بزن.'
      : 'روی کارت بزن تا معنی را ببینی، بعد خودت را بسنج.');
  }

  function answerCard(correct) {
    if (!session || session.index >= session.queue.length) return;
    const word = session.queue[session.index];

    reviewWord(word.key, correct);
    sfx(correct ? 'correct' : 'wrong');
    pulse($('flashcard'), correct);
    const record = recordOf(word.key);
    if (correct && record && record.level === 5) sfx('level');
    if (correct) {
      session.correct += 1;
    } else if (session.queue.length < SESSION_SIZE + 8) {
      // واژهٔ فراموش‌شده در همین جلسه یک بار دیگر می‌آید
      session.queue.push(word);
    }
    session.index += 1;
    renderCard();
  }

  /* ---------- آزمون ---------- */

  let quiz = null;

  function availableTypes() {
    return state.quizTypes.filter(function (id) {
      return id !== 'listen' || speechOk;
    });
  }

  function renderQuizModes() {
    const container = $('quizModes');
    if (!container) return;
    const modes = [
      { id: 'untimed', label: 'بدون زمان' },
      { id: 'timed', label: 'با زمان (' + toFa(QUIZ_SECONDS) + ' ثانیه هر پرسش)' }
    ];
    container.innerHTML = modes.map(function (mode) {
      return '<button class="type-chip' + (state.quizMode === mode.id ? ' type-chip--active' : '') +
        '" data-action="set-quiz-mode" data-mode="' + mode.id + '">' + mode.label + '</button>';
    }).join('');
  }

  function setQuizMode(mode) {
    state.quizMode = mode === 'timed' ? 'timed' : 'untimed';
    save();
    renderQuizModes();
  }

  function renderQuizTypes() {
    const container = $('quizTypes');
    if (!container) return;
    container.innerHTML = QUIZ_TYPES.map(function (type) {
      const active = state.quizTypes.indexOf(type.id) !== -1;
      return '<button class="type-chip' + (active ? ' type-chip--active' : '') +
        '" data-action="toggle-type" data-type="' + type.id + '">' + type.label + '</button>';
    }).join('');
  }

  function toggleType(id) {
    const types = state.quizTypes.slice();
    const index = types.indexOf(id);
    if (index === -1) types.push(id);
    else if (types.length > 1) types.splice(index, 1);
    else {
      toast('دست‌کم یک نوع پرسش لازم است.');
      return;
    }
    state.quizTypes = QUIZ_TYPES.map(function (type) { return type.id; })
      .filter(function (typeId) { return types.indexOf(typeId) !== -1; });
    save();
    renderQuizTypes();
  }

  function otherWords(word, count, key) {
    const used = [word[key]];
    const picked = [];
    shuffle(WORDS).forEach(function (candidate) {
      if (picked.length >= count) return;
      const value = candidate[key];
      if (value && used.indexOf(value) === -1) {
        used.push(value);
        picked.push(value);
      }
    });
    return picked;
  }

  function blankOut(word) {
    const escaped = word.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let pattern;
    try {
      pattern = new RegExp('\\b' + escaped + '\\b', 'i');
    } catch (err) {
      return null;
    }
    if (!pattern.test(word.ex)) return null;
    return word.ex.replace(pattern, '____');
  }

  function spellVariants(word) {
    const letters = word.split('');
    const isLetter = function (ch) { return /[a-z]/i.test(ch); };
    const candidates = [];

    for (let i = 0; i < letters.length - 1; i += 1) {
      if (isLetter(letters[i]) && isLetter(letters[i + 1]) && letters[i] !== letters[i + 1]) {
        const copy = letters.slice();
        const tmp = copy[i];
        copy[i] = copy[i + 1];
        copy[i + 1] = tmp;
        candidates.push(copy.join(''));
      }
    }
    for (let i = 1; i < letters.length; i += 1) {
      if (!isLetter(letters[i])) continue;
      candidates.push(word.slice(0, i) + word.slice(i + 1));
      candidates.push(word.slice(0, i) + letters[i] + word.slice(i));
    }

    const unique = [];
    candidates.forEach(function (candidate) {
      if (candidate && candidate !== word && unique.indexOf(candidate) === -1) {
        unique.push(candidate);
      }
    });
    return shuffle(unique).slice(0, 3);
  }

  function withoutType(types, type) {
    return types.filter(function (item) { return item !== type; });
  }

  function buildQuestion(word, types, depth) {
    const round = depth || 0;
    if (round > 4 || !types.length) return null;

    const type = types[Math.floor(Math.random() * types.length)];

    if (type === 'blank') {
      const sentence = blankOut(word);
      if (!sentence) return buildQuestion(word, withoutType(types, 'blank'), round + 1);
      return {
        type: type, word: word,
        hint: 'جای خالی را کامل کن',
        prompt: sentence, promptLang: 'en',
        options: shuffle([word.en].concat(otherWords(word, 3, 'en'))),
        answer: word.en, optionLang: 'en'
      };
    }

    if (type === 'spell') {
      const variants = spellVariants(word.en);
      if (variants.length < 2) return buildQuestion(word, withoutType(types, 'spell'), round + 1);
      return {
        type: type, word: word,
        hint: 'املای درست کدام است؟',
        prompt: word.fa, promptLang: 'fa',
        options: shuffle([word.en].concat(variants)),
        answer: word.en, optionLang: 'en'
      };
    }

    if (type === 'fa2en') {
      return {
        type: type, word: word,
        hint: 'کدام واژه این معنی را دارد؟',
        prompt: word.fa, promptLang: 'fa',
        options: shuffle([word.en].concat(otherWords(word, 3, 'en'))),
        answer: word.en, optionLang: 'en'
      };
    }

    if (type === 'listen') {
      if (!speechOk) return buildQuestion(word, withoutType(types, 'listen'), round + 1);
      return {
        type: type, word: word,
        hint: 'گوش کن و واژه را انتخاب کن',
        prompt: '', promptLang: 'none', listen: true,
        options: shuffle([word.en].concat(otherWords(word, 3, 'en'))),
        answer: word.en, optionLang: 'en'
      };
    }

    return {
      type: 'en2fa', word: word,
      hint: 'معنی این واژه چیست؟',
      prompt: word.en, promptLang: 'en',
      options: shuffle([word.fa].concat(otherWords(word, 3, 'fa'))),
      answer: word.fa, optionLang: 'fa'
    };
  }

  function startQuiz(deckId) {
    const deck = deckId || null;
    const types = availableTypes();
    if (!types.length) {
      toast('دست‌کم یک نوع پرسش انتخاب کن.');
      return;
    }

    const picked = shuffle(pickWords(deck, QUIZ_SIZE));
    if (picked.length < 4) {
      toast('برای آزمون دست‌کم ۴ واژه لازم است.');
      return;
    }

    const questions = [];
    picked.forEach(function (word) {
      const question = buildQuestion(word, types, 0) || buildQuestion(word, ['en2fa'], 0);
      if (question) questions.push(question);
    });
    if (!questions.length) {
      toast('ساختن پرسش ممکن نشد.');
      return;
    }

    quiz = { deckId: deck, questions: questions, index: 0, score: 0, wrong: [], timed: state.quizMode === 'timed' };

    go('quiz');
    $('quizIntro').hidden = true;
    $('quizResult').hidden = true;
    $('quizPlay').hidden = false;
    startStudyTimer();
    renderQuestion();
  }

  let quizTimer = null;

  function stopQuizTimer() {
    if (quizTimer) clearInterval(quizTimer);
    quizTimer = null;
  }

  // پرسش زمان‌دار: وقتی زمان تمام شود، پاسخ نادرست حساب می‌شود
  function startQuizTimer() {
    stopQuizTimer();
    const wrap = $('quizTimer');
    if (!wrap) return;
    const timed = Boolean(quiz && quiz.timed && quiz.index < quiz.questions.length);
    wrap.classList.toggle('hidden', !timed);
    wrap.classList.remove('quiz-timer--low');
    if (!timed) return;

    const limit = QUIZ_SECONDS * 1000;
    const endAt = Date.now() + limit;
    const fill = $('quizTimerFill');
    const text = $('quizTimerText');
    const tick = function () {
      const left = Math.max(0, endAt - Date.now());
      fill.style.width = Math.round((left / limit) * 100) + '%';
      text.textContent = toFa(Math.ceil(left / 1000)) + ' ثانیه';
      wrap.classList.toggle('quiz-timer--low', left <= 5000);
      if (left <= 0) {
        stopQuizTimer();
        answerQuiz(-1);
      }
    };
    tick();
    quizTimer = setInterval(tick, 200);
  }

  function renderQuestion() {
    const question = quiz.questions[quiz.index];
    const promptEl = $('quizWord');

    setText('quizProgress', toFa(quiz.index + 1) + ' / ' + toFa(quiz.questions.length));
    const quizBar = $('quizBar');
    if (quizBar) {
      quizBar.style.width = Math.round((quiz.index / quiz.questions.length) * 100) + '%';
    }
    setText('quizScore', toFa(quiz.score) + ' درست');
    setText('quizHint', question.hint);

    promptEl.textContent = question.prompt;
    promptEl.classList.toggle('quiz-word--en', question.promptLang === 'en');
    promptEl.classList.toggle('quiz-word--fa', question.promptLang === 'fa');
    promptEl.classList.toggle('quiz-word--listen', question.promptLang === 'none');

    $('quizListen').classList.toggle('hidden', !question.listen);

    $('quizOptions').innerHTML = question.options.map(function (option, index) {
      return '<button class="option' + (question.optionLang === 'en' ? ' option--en' : '') +
        '" data-action="quiz-answer" data-index="' + index + '">' + option + '</button>';
    }).join('');

    if (question.listen) speak(question.word.en, state.voice);
    startQuizTimer();
  }

  function replayQuizAudio() {
    if (!quiz || quiz.index >= quiz.questions.length) return;
    speak(quiz.questions[quiz.index].word.en, state.voice);
  }

  function answerQuiz(index) {
    if (!quiz || quiz.index >= quiz.questions.length) return;
    const question = quiz.questions[quiz.index];
    stopQuizTimer();
    const buttons = Array.prototype.slice.call(document.querySelectorAll('#quizOptions .option'));
    const correct = question.options[index] === question.answer;

    buttons.forEach(function (button, i) {
      button.disabled = true;
      if (question.options[i] === question.answer) button.classList.add('option--correct');
      else if (i === index) button.classList.add('option--wrong');
    });

    reviewWord(question.word.key, correct);
    sfx(correct ? 'correct' : 'wrong');
    pulse(document.querySelector('.quiz-card'), correct);
    if (correct) quiz.score += 1;
    else quiz.wrong.push(question.word);

    setTimeout(function () {
      quiz.index += 1;
      if (quiz.index < quiz.questions.length) renderQuestion();
      else renderQuizResult();
    }, 850);
  }

  function renderQuizResult() {
    $('quizPlay').hidden = true;
    $('quizResult').hidden = false;
    stopStudyTimer();
    stopQuizTimer();

    const quizBar = $('quizBar');
    if (quizBar) quizBar.style.width = '100%';

    const total = quiz.questions.length;
    const ratio = quiz.score / total;

    setText('resultScore', toFa(quiz.score) + ' از ' + toFa(total));

    let message = 'شروع تازه است؛ اول درس‌ها را یک بار بخوان، بعد آزمون بده.';
    if (ratio === 1) message = 'همه را درست زدی. عالی بود!';
    else if (ratio >= 0.7) message = 'خیلی خوب بود؛ چند واژه را یک بار دیگر مرور کن.';
    else if (ratio >= 0.4) message = 'قابل قبول است؛ واژه‌های اشتباه را با فلش‌کارت مرور کن.';
    setText('resultMsg', message);

    sfx(ratio === 1 ? 'level' : 'done');
    if (ratio === 1) celebrate();

    const hasWrong = quiz.wrong.length > 0;
    $('quizReviewWrap').hidden = !hasWrong;
    $('quizReview').innerHTML = hasWrong ? quiz.wrong.map(wordRow).join('') : '';

    const retry = $('quizResult').querySelector('[data-action="start-quiz"]');
    if (retry) retry.dataset.deck = quiz.deckId || '';
  }

  /* ---------- پاک کردن پیشرفت ---------- */

  function resetProgress() {
    const ok = window.confirm('همهٔ پیشرفت پاک شود و از نو شروع کنیم؟');
    if (!ok) return;
    const theme = state.theme;
    const trackId = state.track;
    const mode = state.quizMode;
    state = emptyState();
    state.theme = theme;
    state.track = trackId;
    state.quizMode = mode;
    save();
    quiz = null;
    session = null;
    go('home');
    toast('پیشرفت پاک شد.');
  }

  /* ---------- تم‌ها ---------- */

  const THEMES = [
    { id: 'classic', name: 'کلاسیک', note: 'همان تم اولیه', dots: ['#0e6b5b', '#f6f2ec', '#d98324'] },
    { id: 'tootfarangi', name: 'توت‌فرنگی', note: 'روشن و دخترونه', dots: ['#c93f68', '#fff1f3', '#f07f3c'] },
    { id: 'dragon', name: 'اژدها', note: 'شبانه و پسرونه', dots: ['#0d1220', '#2f6bff', '#b6f04a'] },
    { id: 'honey', name: 'عسلی', note: 'گرم و طلایی', dots: ['#b3701b', '#fdf6e6', '#e2a413'] }
  ];

  function themeName(id) {
    const theme = THEMES.find(function (item) { return item.id === id; });
    return theme ? theme.name : '';
  }

  function renderThemeSheet() {
    const grid = $('themeGrid');
    if (!grid) return;
    grid.innerHTML = THEMES.map(function (theme) {
      const dots = theme.dots.map(function (color) {
        return '<i style="background:' + color + '"></i>';
      }).join('');
      return '<button class="theme-card' +
        (state.theme === theme.id ? ' theme-card--active' : '') + '"' +
        ' data-action="set-theme" data-theme="' + theme.id + '">' +
        '<span class="theme-dots">' + dots + '</span>' +
        '<span class="theme-name">' + theme.name + '</span>' +
        '<span class="theme-note">' + theme.note + '</span>' +
        '</button>';
    }).join('');
  }

  function applyTheme(id) {
    const next = THEMES.some(function (theme) { return theme.id === id; }) ? id : 'classic';
    document.documentElement.dataset.theme = next;
    state.theme = next;
    save();
    renderThemeSheet();
  }

  function openThemeSheet() {
    renderThemeSheet();
    $('themeSheet').classList.remove('hidden');
  }

  function closeThemeSheet() {
    $('themeSheet').classList.add('hidden');
  }

  /* ---------- مسیر یادگیری ---------- */

  function setTrackData(id) {
    DECK_LIST = TRACK_DECKS[id] || DECKS;
    WORDS = [];
    DECK_LIST.forEach(function (deck) {
      WORDS = WORDS.concat(deck.words);
    });
    TOTAL = WORDS.length;

    const info = TRACKS.find(function (item) { return item.id === id; });
    setText('trackLabel', 'مسیر: ' + (info ? info.title : 'انگلیسی روزمره'));
    setText('decksIntro', info ? info.intro : '');
  }

  function renderTrackSheet() {
    const grid = $('trackGrid');
    if (!grid) return;
    grid.innerHTML = TRACKS.map(function (item) {
      const active = state.track === item.id;
      return '<button class="theme-card' + (active ? ' theme-card--active' : '') + '"' +
        (item.ready ? ' data-action="set-track" data-track="' + item.id + '"' : ' disabled') + '>' +
        '<span class="theme-name">' + item.title + '</span>' +
        '<span class="theme-note">' + (item.ready ? item.note : 'به‌زودی') + '</span>' +
        '</button>';
    }).join('');
  }

  function openTrackSheet() {
    renderTrackSheet();
    $('trackSheet').classList.remove('hidden');
  }

  function closeTrackSheet() {
    $('trackSheet').classList.add('hidden');
  }

  function chooseTrack(id) {
    const info = TRACKS.find(function (item) { return item.id === id; });
    if (!info || !info.ready) return;
    state.track = id;
    save();
    quiz = null;
    session = null;
    setTrackData(id);
    closeTrackSheet();
    go('home');
    prefetchAudio();
    toast('مسیر «' + info.title + '» انتخاب شد.');
  }

  /* ---------- رقابت ---------- */

  const RIVALS = [
    { name: 'آوا', xp: 420 },
    { name: 'سام', xp: 360 },
    { name: 'نیلا', xp: 300 },
    { name: 'بردیا', xp: 240 },
    { name: 'سوگند', xp: 180 },
    { name: 'کیان', xp: 130 },
    { name: 'مهسا', xp: 90 },
    { name: 'رهام', xp: 55 }
  ];

  function renderLeague() {
    const rows = RIVALS.map(function (rival) {
      return { name: rival.name, xp: rival.xp, me: false };
    });
    rows.push({ name: 'تو', xp: state.xp, me: true });
    rows.sort(function (a, b) {
      return b.xp - a.xp || (a.me ? -1 : 1);
    });

    const myIndex = rows.findIndex(function (row) { return row.me; });
    const above = myIndex > 0 ? rows[myIndex - 1] : null;
    const percent = above ? Math.min(100, Math.round((state.xp / above.xp) * 100)) : 100;

    setText('myRank', toFa(myIndex + 1));
    setText('myRankTitle', myIndex === 0
      ? 'صدر جدول'
      : 'جایگاه ' + toFa(myIndex + 1) + ' از ' + toFa(rows.length));
    setText('myXp', toFa(state.xp) + ' امتیاز');
    setText('myTarget', above
      ? 'برای گذشتن از ' + above.name + '، ' +
        toFa(Math.max(0, above.xp - state.xp + 5)) + ' امتیاز دیگر لازم داری.'
      : 'صدر جدول را نگه دار؛ رقیبان در تعقیب‌اند.');
    $('myBar').style.width = percent + '%';

    $('leagueList').innerHTML = rows.map(function (row, index) {
      return '<div class="league-row' + (row.me ? ' league-row--me' : '') + '">' +
        '<span class="league-no">' + toFa(index + 1) + '</span>' +
        '<span class="league-name">' + row.name + '</span>' +
        '<span class="league-xp">' + toFa(row.xp) + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------- رویدادها ---------- */

  document.addEventListener('click', function (event) {
    const el = event.target.closest('[data-action]');
    if (!el) return;

    switch (el.dataset.action) {
      case 'go':
        sfx('tap');
        go(el.dataset.view);
        break;
      case 'say':
      case 'speak':
        speak(el.dataset.text, el.dataset.accent);
        break;
      case 'open-deck':
        openDeck(el.dataset.deck);
        break;
      case 'start-cards':
        startCards(el.dataset.deck || null);
        break;
      case 'start-quiz':
        startQuiz(el.dataset.deck || null);
        break;
      case 'flip':
        flipCard();
        break;
      case 'answered':
        answerCard(el.dataset.correct === '1');
        break;
      case 'quiz-answer':
        answerQuiz(Number(el.dataset.index));
        break;
      case 'quiz-listen':
        replayQuizAudio();
        break;
      case 'toggle-type':
        toggleType(el.dataset.type);
        break;
      case 'record':
        toggleRecording(el.dataset.word);
        break;
      case 'play-recording':
        playRecording(el.dataset.word);
        break;
      case 'reset':
        resetProgress();
        break;
      case 'open-track':
        openTrackSheet();
        break;
      case 'close-track':
        if (el.classList.contains('sheet-backdrop') && event.target !== el) break;
        closeTrackSheet();
        break;
      case 'set-track':
        chooseTrack(el.dataset.track);
        break;
      case 'set-quiz-mode':
        setQuizMode(el.dataset.mode);
        break;
      case 'open-theme':
        openThemeSheet();
        break;
      case 'close-theme':
        if (el.classList.contains('sheet-backdrop') && event.target !== el) break;
        closeThemeSheet();
        break;
      case 'set-theme':
        applyTheme(el.dataset.theme);
        closeThemeSheet();
        toast('تم «' + themeName(el.dataset.theme) + '» انتخاب شد.');
        break;
      case 'open-voice':
        openVoiceSheet();
        break;
      case 'close-voice':
        if (el.classList.contains('sheet-backdrop') && event.target !== el) break;
        $('voiceSheet').classList.add('hidden');
        break;
      case 'test-voice':
        speak('Natural voices make English easier to learn.');
        break;
      case 'reload-audio':
        Object.keys(audioUrls).forEach(function (key) { delete audioUrls[key]; });
        saveAudioStore();
        prefetchAudio();
        toast('تلفظ‌های انسانی از نو گرفته می‌شوند.');
        break;
      case 'toggle-sound':
        state.sound = !state.sound;
        save();
        renderToggles();
        if (state.sound) sfx('correct');
        break;
      case 'toggle-motion':
        state.motion = !state.motion;
        save();
        applyMotion();
        renderToggles();
        break;
      default:
        break;
    }
  });

  $('deckSearch').addEventListener('input', function (event) {
    renderDeckWords(event.target.value);
  });

  $('voiceSelect').addEventListener('change', function (event) {
    state.voiceName = event.target.value;
    save();
    speak('This is how I sound.');
    toast('صدا ذخیره شد.');
  });

  $('rateRange').addEventListener('input', function (event) {
    state.rate = Number(event.target.value) || 0.95;
    setText('rateValue', rateLabel(state.rate));
    save();
  });

  /* ---------- شروع ---------- */

  setTrackData(state.track || 'daily');
  applyTheme(state.theme);
  applyMotion();
  renderQuizTypes();
  renderQuizModes();
  renderToggles();
  refreshHeader();
  renderHome();
  go('home');
  prefetchAudio();
  if (!state.track) openTrackSheet();
})();
