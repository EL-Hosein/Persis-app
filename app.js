/* زبان‌یار — منطق برنامه */
(function () {
  'use strict';

  const STORE_KEY = 'zabanyar.v1';
  const MASTERED_AT = 3; // از این درجه به بعد، واژه «یاد گرفته» حساب می‌شود
  const SESSION_SIZE = 10;
  const QUIZ_SIZE = 8;
  const RING_LEN = 2 * Math.PI * 52;
  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  const WORDS = DECKS.flatMap(function (deck) {
    return deck.words.map(function (word) {
      return Object.assign({ deckId: deck.id, deckTitle: deck.title }, word);
    });
  });
  const TOTAL = WORDS.length;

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

  /* ---------- ذخیره‌سازی پیشرفت ---------- */

  function emptyState() {
    return { words: {}, days: [], xp: 0, theme: 'classic' };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return emptyState();
      const data = JSON.parse(raw) || {};
      return {
        words: data.words && typeof data.words === 'object' ? data.words : {},
        days: Array.isArray(data.days) ? data.days : [],
        xp: Number(data.xp) || 0,
        theme: typeof data.theme === 'string' ? data.theme : 'classic'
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

  /* ---------- وضعیت هر واژه ---------- */

  function strength(en) {
    const record = state.words[en];
    return record ? Number(record.s) || 0 : 0;
  }

  function recordAnswer(en, correct) {
    const previous = state.words[en] || { s: 0, seen: 0, t: 0 };
    state.words[en] = {
      s: Math.max(0, Math.min(5, (Number(previous.s) || 0) + (correct ? 1 : -1))),
      seen: (Number(previous.seen) || 0) + 1,
      t: Date.now()
    };
    state.xp += correct ? 5 : 1;
    touchToday();
    save();
    refreshHeader();
  }

  function masteredCount() {
    return WORDS.filter(function (word) {
      return strength(word.en) >= MASTERED_AT;
    }).length;
  }

  function dueWords(deckId) {
    const pool = deckId
      ? WORDS.filter(function (word) { return word.deckId === deckId; })
      : WORDS;
    return pool
      .map(function (word) {
        const record = state.words[word.en];
        return { word: word, s: strength(word.en), t: record ? Number(record.t) || 0 : 0 };
      })
      .sort(function (a, b) {
        return a.s - b.s || a.t - b.t;
      })
      .map(function (item) { return item.word; });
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

  /* ---------- صدا و پیام ---------- */

  let toastTimer = null;

  function toast(message) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.remove(); }, 2400);
  }

  function speak(text) {
    if (!text) return;
    if (!('speechSynthesis' in window)) {
      toast('مرورگر فعلی تلفظ را پشتیبانی نمی‌کند.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      toast('پخش تلفظ ممکن نشد.');
    }
  }

  /* ---------- ناوبری ---------- */

  function go(view) {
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
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refreshHeader() {
    setText('streakCount', toFa(streak()));
  }

  /* ---------- خانه ---------- */

  function deckCard(deck) {
    const learned = deck.words.filter(function (word) {
      return strength(word.en) >= MASTERED_AT;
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
    setText('homeLearned', toFa(mastered));
    setText('homeTotal', toFa(TOTAL));
    setText('homeHeadline', headline(mastered));
    setText('statStreak', toFa(streak()));
    setText('statXp', toFa(state.xp));
    setText('statDue', toFa(TOTAL - mastered));

    const ring = $('ringFill');
    if (ring) {
      ring.style.strokeDashoffset = String(RING_LEN * (1 - percent / 100));
    }

    const container = $('homeDecks');
    if (container) container.innerHTML = DECKS.map(deckCard).join('');

    refreshHeader();
  }

  function renderDecks() {
    const container = $('deckGrid');
    if (container) container.innerHTML = DECKS.map(deckCard).join('');
  }

  /* ---------- یک درس ---------- */

  let activeDeck = null;

  function openDeck(deckId) {
    activeDeck = DECKS.find(function (deck) { return deck.id === deckId; }) || null;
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
    return '' +
      '<article class="word-row">' +
        '<div class="word-top">' +
          '<div class="word-main">' +
            '<span class="word-en">' + word.en + '</span>' +
            '<span class="word-ipa">' + (word.ipa || '') + '</span>' +
          '</div>' +
          '<button class="icon-btn" data-action="speak" data-text="' + word.en + '" aria-label="پخش تلفظ">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true">' +
              '<path d="M11 5 6 9H3v6h3l5 4V5Z"/>' +
              '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' +
              '<path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>' +
            '</svg>' +
          '</button>' +
        '</div>' +
        '<p class="word-fa">' + word.fa + '</p>' +
        '<p class="word-ex">' + word.ex + '</p>' +
        '<p class="word-ex-fa">' + word.exFa + '</p>' +
      '</article>';
  }

  /* ---------- فلش‌کارت ---------- */

  let session = null;

  function startCards(deckId) {
    const deck = deckId ? deckId : null;
    const queue = dueWords(deck).slice(0, SESSION_SIZE);
    if (!queue.length) {
      toast('فعلاً واژه‌ای برای مرور نیست.');
      return;
    }
    session = { queue: queue, index: 0, correct: 0, deckId: deck };
    go('cards');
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
      const total = session ? session.queue.length : 0;
      const correct = session ? session.correct : 0;
      setText(
        'cardsDoneText',
        total
          ? toFa(total) + ' کارت مرور شد؛ ' + toFa(correct) + ' واژه را می‌دانستی.'
          : ''
      );
      const retry = $('cardsDone').querySelector('[data-action="start-cards"]');
      if (retry && session) retry.dataset.deck = session.deckId || '';
      return;
    }

    const word = session.queue[session.index];
    const card = $('flashcard');
    card.classList.remove('flipped');
    $('cardSpeak').dataset.text = word.en;

    setText('cardsProgress', toFa(session.index + 1) + ' / ' + toFa(session.queue.length));
    setText('cardDeck', word.deckTitle);
    setText('cardEn', word.en);
    setText('cardIpa', word.ipa || '');
    setText('cardFa', word.fa);
    setText('cardEx', word.ex || '');
    setText('cardExFa', word.exFa || '');
    setText('cardsHint', 'روی کارت بزن تا معنی را ببینی، بعد خودت را بسنج.');
  }

  function flipCard() {
    if (!session || session.index >= session.queue.length) return;
    const card = $('flashcard');
    card.classList.toggle('flipped');
    setText(
      'cardsHint',
      card.classList.contains('flipped')
        ? 'اگر معنی را می‌دانستی «می‌دانستم» را بزن.'
        : 'روی کارت بزن تا معنی را ببینی، بعد خودت را بسنج.'
    );
  }

  function answerCard(correct) {
    if (!session || session.index >= session.queue.length) return;
    const word = session.queue[session.index];
    recordAnswer(word.en, correct);
    if (correct) session.correct += 1;
    session.index += 1;
    renderCard();
  }

  /* ---------- آزمون ---------- */

  let quiz = null;

  function buildOptions(word) {
    const distractors = shuffle(WORDS.filter(function (other) {
      return other.en !== word.en && other.fa !== word.fa;
    })).slice(0, 3).map(function (other) { return other.fa; });
    return shuffle([word.fa].concat(distractors));
  }

  function startQuiz(deckId) {
    const deck = deckId ? deckId : null;
    const pool = dueWords(deck);
    const picked = shuffle(pool).slice(0, Math.min(QUIZ_SIZE, pool.length));

    if (picked.length < 4) {
      toast('برای آزمون دست‌کم ۴ واژه لازم است.');
      return;
    }

    quiz = {
      deckId: deck,
      questions: picked.map(function (word) {
        return { word: word, options: buildOptions(word) };
      }),
      index: 0,
      score: 0,
      wrong: []
    };

    go('quiz');
    $('quizIntro').hidden = true;
    $('quizResult').hidden = true;
    $('quizPlay').hidden = false;
    renderQuestion();
  }

  function renderQuestion() {
    const question = quiz.questions[quiz.index];
    setText('quizProgress', toFa(quiz.index + 1) + ' / ' + toFa(quiz.questions.length));
    setText('quizScore', toFa(quiz.score) + ' درست');
    setText('quizWord', question.word.en);
    $('quizOptions').innerHTML = question.options.map(function (option, index) {
      return '<button class="option" data-action="quiz-answer" data-index="' + index + '">' +
        option + '</button>';
    }).join('');
  }

  function answerQuiz(index) {
    if (!quiz || quiz.index >= quiz.questions.length) return;
    const question = quiz.questions[quiz.index];
    const buttons = Array.prototype.slice.call(
      document.querySelectorAll('#quizOptions .option')
    );
    const correct = question.options[index] === question.word.fa;

    buttons.forEach(function (button, i) {
      button.disabled = true;
      if (question.options[i] === question.word.fa) button.classList.add('option--correct');
      else if (i === index) button.classList.add('option--wrong');
    });

    recordAnswer(question.word.en, correct);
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

    const total = quiz.questions.length;
    const ratio = quiz.score / total;

    setText('resultScore', toFa(quiz.score) + ' از ' + toFa(total));

    let message = 'شروع تازه است؛ اول درس‌ها را یک بار بخوان، بعد آزمون بده.';
    if (ratio === 1) message = 'همه را درست زدی. عالی بود!';
    else if (ratio >= 0.7) message = 'خیلی خوب بود؛ چند واژه را یک بار دیگر مرور کن.';
    else if (ratio >= 0.4) message = 'قابل قبول است؛ واژه‌های اشتباه را با فلش‌کارت مرور کن.';
    setText('resultMsg', message);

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
    state = emptyState();
    state.theme = theme;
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
        go(el.dataset.view);
        break;
      case 'speak':
        speak(el.dataset.text);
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
      case 'reset':
        resetProgress();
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
      default:
        break;
    }
  });

  $('deckSearch').addEventListener('input', function (event) {
    renderDeckWords(event.target.value);
  });

  /* ---------- شروع ---------- */

  setText('homeTotal', toFa(TOTAL));
  applyTheme(state.theme);
  refreshHeader();
  renderHome();
  go('home');
})();
