const LEITNER_INTERVALS = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16
};

let vocabList = [];
let progress = null;
let studyQueue = [];
let currentCard = null;
let isRevealed = false;
let extraNewBonus = 0;

// DOM elements
const themeToggle = document.getElementById('themeToggle');
const statDue = document.getElementById('statDue');
const statNewLeft = document.getElementById('statNewLeft');
const statLearned = document.getElementById('statLearned');
const statMastered = document.getElementById('statMastered');
const topicFilter = document.getElementById('topicFilter');
const dailyLimitInput = document.getElementById('dailyLimitInput');
const saveLimitBtn = document.getElementById('saveLimitBtn');

const queueInfo = document.getElementById('queueInfo');
const flashcardSection = document.getElementById('flashcardSection');
const doneSection = document.getElementById('doneSection');
const doneSummary = document.getElementById('doneSummary');
const extraNewBtn = document.getElementById('extraNewBtn');

const flashcard = document.getElementById('flashcard');
const cardTopic = document.getElementById('cardTopic');
const cardStatus = document.getElementById('cardStatus');
const cardWord = document.getElementById('cardWord');
const cardPos = document.getElementById('cardPos');
const cardHint = document.getElementById('cardHint');
const cardBack = document.getElementById('cardBack');
const cardMeaning = document.getElementById('cardMeaning');
const cardFamily = document.getElementById('cardFamily');
const cardExampleEn = document.getElementById('cardExampleEn');
const cardExampleVi = document.getElementById('cardExampleVi');

const revealActions = document.getElementById('revealActions');
const gradeActions = document.getElementById('gradeActions');
const revealBtn = document.getElementById('revealBtn');
const speakWordBtn = document.getElementById('speakWordBtn');
const speakExBtn = document.getElementById('speakExBtn');
const autoSpeakToggle = document.getElementById('autoSpeakToggle');
const toastEl = document.getElementById('toast');

const MNEMONIC_TYPE_LABELS = {
  sound_alike: '🔊 Âm thanh tương tự',
  root: '🌱 Gốc từ',
  context: '💼 Ngữ cảnh công sở',
  visual: '🖼️ Hình ảnh liên tưởng',
};

function renderVocabExtras(card, { ipaId, imageWrapId, imageId, collocBlockId, collocListId, mnemonicPanelId, mnemonicToggleId, mnemonicContentId }) {
  const ipaEl = document.getElementById(ipaId);
  const imageWrap = document.getElementById(imageWrapId);
  const imageEl = document.getElementById(imageId);
  const collocBlock = document.getElementById(collocBlockId);
  const collocList = document.getElementById(collocListId);
  const mnemonicPanel = document.getElementById(mnemonicPanelId);
  const mnemonicToggle = document.getElementById(mnemonicToggleId);
  const mnemonicContent = document.getElementById(mnemonicContentId);

  if (ipaEl) {
    const ipa = (card?.ipaUs || '').trim();
    ipaEl.textContent = ipa;
    ipaEl.classList.toggle('hidden', !ipa);
  }

  if (imageWrap && imageEl) {
    const imgSrc = card?.mnemonic?.image || '';
    if (imgSrc) {
      imageEl.src = imgSrc;
      imageEl.alt = `Minh họa ${card?.word || 'từ vựng'}`;
      imageWrap.classList.remove('hidden');
    } else {
      imageEl.removeAttribute('src');
      imageWrap.classList.add('hidden');
    }
  }

  if (collocBlock && collocList) {
    const collocs = Array.isArray(card?.collocations) ? card.collocations.filter(Boolean) : [];
    collocList.innerHTML = '';
    if (collocs.length > 0) {
      collocs.forEach((phrase) => {
        const chip = document.createElement('span');
        chip.className = 'collocation-chip';
        chip.textContent = phrase;
        collocList.appendChild(chip);
      });
      collocBlock.classList.remove('hidden');
    } else {
      collocBlock.classList.add('hidden');
    }
  }

  if (mnemonicPanel && mnemonicToggle && mnemonicContent) {
    mnemonicContent.classList.remove('hidden');
    mnemonicToggle.setAttribute('aria-expanded', 'true');
    mnemonicToggle.textContent = '💡 Ẩn mẹo nhớ';
    mnemonicToggle.onclick = (e) => {
      e.stopPropagation();
      const willOpen = mnemonicContent.classList.contains('hidden');
      mnemonicContent.classList.toggle('hidden', !willOpen);
      mnemonicToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      mnemonicToggle.textContent = willOpen ? '💡 Ẩn mẹo nhớ' : '💡 Xem mẹo nhớ';
    };
    const m = card?.mnemonic;
    if (!m || !m.type || m.type === 'none' || (!m.storyVi && !m.image)) {
      mnemonicPanel.classList.add('hidden');
      mnemonicContent.innerHTML = '';
    } else {
      mnemonicContent.innerHTML = '';
      const badge = document.createElement('span');
      badge.className = 'mnemonic-badge';
      badge.textContent = MNEMONIC_TYPE_LABELS[m.type] || '💡 Mẹo nhớ';
      mnemonicContent.appendChild(badge);

      if (m.type === 'sound_alike' && m.soundAlikeVi) {
        const kw = document.createElement('div');
        kw.className = 'mnemonic-keyword';
        kw.textContent = `Từ khóa gợi nhớ: ${m.soundAlikeVi}`;
        mnemonicContent.appendChild(kw);
      } else if (m.type === 'root' && m.root) {
        const rt = document.createElement('div');
        rt.className = 'mnemonic-keyword';
        rt.textContent = `Cấu tạo: ${m.root}`;
        mnemonicContent.appendChild(rt);
      } else if (m.keyword) {
        const kw = document.createElement('div');
        kw.className = 'mnemonic-keyword';
        kw.textContent = `Điểm neo: ${m.keyword}`;
        mnemonicContent.appendChild(kw);
      }

      if (m.storyVi) {
        const story = document.createElement('p');
        story.className = 'mnemonic-story';
        story.textContent = `${m.icon ? `${m.icon} ` : ''}${m.storyVi}`;
        mnemonicContent.appendChild(story);
      }

      if (m.pronunciationNoteVi) {
        const note = document.createElement('p');
        note.className = 'mnemonic-note';
        note.textContent = `Lưu ý phát âm: ${m.pronunciationNoteVi}`;
        mnemonicContent.appendChild(note);
      }
      mnemonicPanel.classList.remove('hidden');
    }
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSentenceDiffHtml(orig, fixed) {
  const a = String(orig || '').trim().split(/\s+/).filter(Boolean);
  const b = String(fixed || '').trim().split(/\s+/).filter(Boolean);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const parts = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      parts.push(escapeHtml(a[i]));
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      parts.push(`<del class="diff-del">${escapeHtml(a[i])}</del>`);
      i += 1;
    } else {
      parts.push(`<ins class="diff-add">${escapeHtml(b[j])}</ins>`);
      j += 1;
    }
  }
  while (i < m) parts.push(`<del class="diff-del">${escapeHtml(a[i++])}</del>`);
  while (j < n) parts.push(`<ins class="diff-add">${escapeHtml(b[j++])}</ins>`);
  return parts.join(' ');
}

function buildTargetWordForms(card) {
  const forms = new Set();
  const addForms = (w) => {
    const clean = String(w || '').toLowerCase().replace(/[^a-z-]/g, '');
    if (clean.length < 2) return;
    forms.add(clean);
    forms.add(`${clean}s`);
    forms.add(`${clean}es`);
    forms.add(`${clean}ed`);
    forms.add(`${clean}d`);
    forms.add(`${clean}ing`);
    if (clean.endsWith('e') && clean.length > 2) {
      forms.add(`${clean.slice(0, -1)}ing`);
    }
    if (clean.endsWith('y') && clean.length > 2) {
      forms.add(`${clean.slice(0, -1)}ies`);
      forms.add(`${clean.slice(0, -1)}ied`);
    }
  };
  addForms(card?.word);
  String(card?.wordFamily || '')
    .split(/[,;/()]+/)
    .map((part) => part.trim())
    .filter((part) => /^[a-zA-Z-]{2,}$/.test(part))
    .forEach(addForms);
  return forms;
}

function setupSentencePractice(card, { panelId, toggleId, bodyId, inputId, checkBtnId, feedbackId }) {
  const panel = document.getElementById(panelId);
  const toggleBtn = document.getElementById(toggleId);
  const body = document.getElementById(bodyId);
  const input = document.getElementById(inputId);
  const checkBtn = document.getElementById(checkBtnId);
  const fb = document.getElementById(feedbackId);
  if (!panel || !toggleBtn || !body || !input || !checkBtn || !fb || !card) return;

  body.classList.add('hidden');
  toggleBtn.setAttribute('aria-expanded', 'false');
  input.value = '';
  fb.classList.add('hidden');
  fb.classList.remove('ok', 'err');
  fb.textContent = '';

  if (!panel.dataset.boundStop) {
    panel.addEventListener('click', (e) => e.stopPropagation());
    panel.dataset.boundStop = 'true';
  }
  toggleBtn.onclick = () => {
    const isHidden = body.classList.toggle('hidden');
    toggleBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
    if (!isHidden) setTimeout(() => input.focus(), 40);
  };

  const evaluate = () => {
    const raw = input.value.trim();
    if (!raw) {
      fb.className = 'make-sentence-fb err';
      fb.textContent = 'Hãy gõ thử 1 câu tiếng Anh có chứa từ vừa học nhé.';
      return;
    }
    const words = raw.split(/\s+/).filter(Boolean);
    const tokens = raw.toLowerCase().split(/[^a-z-]+/).filter(Boolean);
    const forms = buildTargetWordForms(card);
    const usedTarget = tokens.some((t) => forms.has(t));
    const issues = [];
    if (!usedTarget) issues.push(`• Chưa thấy từ "${card.word}" (hoặc họ từ của nó) trong câu.`);
    if (words.length < 4) issues.push('• Câu hơi ngắn — thử viết đủ Chủ ngữ + Động từ (từ 4 từ trở lên).');
    if (!/^[A-Z]/.test(raw)) issues.push('• Nên viết hoa chữ cái đầu câu.');
    if (!/[.!?]$/.test(raw)) issues.push('• Nên kết thúc câu bằng dấu chấm (.).');

    const collocHit = (card.collocations || []).find((c) => c?.en && raw.toLowerCase().includes(c.en.toLowerCase()));
    const hasKey = Boolean(ToeicStorage.getGeminiKey());

    let localCorrected = raw;
    if (!/^[A-Z]/.test(localCorrected)) {
      localCorrected = localCorrected.charAt(0).toUpperCase() + localCorrected.slice(1);
    }
    if (!/[.!?]$/.test(localCorrected)) {
      localCorrected += '.';
    }

    const showDiffResult = (isOk, correctedText, noteText) => {
      fb.className = `make-sentence-fb ${isOk ? 'ok' : 'err'}`;
      const diffHtml = renderSentenceDiffHtml(raw, correctedText || raw);
      const badge = isOk ? '✅' : '✏️';
      fb.innerHTML = `<div>${badge} ${diffHtml}</div>` +
        (noteText ? `<div class="make-sentence-note">${escapeHtml(noteText)}</div>` : '');
    };

    const runLanguageToolFallback = async () => {
      const lt = await ToeicStorage.checkEnglishGrammar(raw);
      checkBtn.disabled = false;
      if (!lt.ok) {
        const offlineNote = (issues.length ? issues.join(' ') + ' ' : '') + `(${lt.error})`;
        showDiffResult(false, localCorrected, offlineNote);
        return;
      }
      const allNotes = [...issues, ...(lt.notes || [])].filter(Boolean);
      const isClean = issues.length === 0 && !lt.hasErrors;
      const noteText = isClean
        ? (collocHit ? `Ngữ pháp ổn & dùng đúng cụm "${collocHit.en}".` : `Ngữ pháp ổn theo nghĩa "${card.meaningVi || card.meaning || ''}".`)
        : allNotes.join(' • ');
      showDiffResult(isClean, lt.corrected || localCorrected, noteText);
    };

    fb.className = 'make-sentence-fb';
    fb.textContent = '🔍 AI đang kiểm tra & sửa câu...';
    checkBtn.disabled = true;

    ToeicStorage.reviewSentenceAI({
      word: card.word,
      meaning: card.meaningVi || card.meaning || '',
      sentence: raw
    }).then((res) => {
      if (res && res.ok) {
        checkBtn.disabled = false;
        showDiffResult(Boolean(res.isOk), res.corrected || localCorrected, res.note || '');
        return;
      }
      runLanguageToolFallback();
    }).catch(() => {
      runLanguageToolFallback();
    });
  };

  checkBtn.onclick = evaluate;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      evaluate();
    }
  };
}

const _wordAudioCache = new Map();
let _activeWordAudio = null;
let _cachedEnVoice = null;

function _resolveEnVoice() {
  if (_cachedEnVoice) return _cachedEnVoice;
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices && voices.length) {
    _cachedEnVoice = voices.find((v) => v.lang === 'en-US') || voices.find((v) => v.lang && v.lang.startsWith('en')) || null;
  }
  return _cachedEnVoice;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.speechSynthesis.addEventListener === 'function') {
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    _cachedEnVoice = null;
    _resolveEnVoice();
  });
}

function prefetchWordAudio(word) {
  const clean = String(word || '').trim().toLowerCase();
  if (!clean || clean.length > 40 || clean.split(/\s+/).length > 3 || _wordAudioCache.has(clean)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    if (_wordAudioCache.size >= 40) {
      const oldestKey = _wordAudioCache.keys().next().value;
      _wordAudioCache.delete(oldestKey);
    }
    const audio = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=2`);
    audio.preload = 'auto';
    audio.load();
    _wordAudioCache.set(clean, audio);
  } catch (_) {}
}

function speakViaTTS(text) {
  if (window.AndroidTTS && typeof window.AndroidTTS.speak === 'function') {
    try {
      if (typeof window.AndroidTTS.isReady === 'function' && !window.AndroidTTS.isReady()) {
        showToast('Chưa có giọng đọc English (US) — hãy bật Speech Services by Google trong Cài đặt máy');
        return;
      }
      window.AndroidTTS.speak(text);
      return;
    } catch (_) {}
  }
  if (!('speechSynthesis' in window)) {
    showToast('Thiết bị chưa hỗ trợ phát âm tiếng Anh');
    return;
  }
  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    const enVoice = _resolveEnVoice();
    if (enVoice) utter.voice = enVoice;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  } catch (_) {}
}

function speakEn(text) {
  if (!text) return;
  if (_activeWordAudio) {
    try {
      _activeWordAudio.pause();
      _activeWordAudio.currentTime = 0;
    } catch (_) {}
    _activeWordAudio = null;
  }
  const clean = String(text).trim().toLowerCase();
  const cached = _wordAudioCache.get(clean);
  if (cached && cached.readyState >= 2) {
    try {
      cached.currentTime = 0;
      _activeWordAudio = cached;
      const p = cached.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => speakViaTTS(text));
      }
      return;
    } catch (_) {}
  }
  if (clean && clean.length <= 40 && clean.split(/\s+/).length <= 3) {
    prefetchWordAudio(clean);
  }
  speakViaTTS(text);
}

function formatIntervalLabel(val) {
  if (typeof val === 'string') return val;
  return val === 1 ? '1 ngày' : `${val} ngày`;
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2400);
}

function applyTheme(isDark) {
  document.documentElement.classList.toggle('dark', isDark);
  themeToggle.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('toeic_dark_mode', String(isDark));
}

function ensureDailyStats() {
  const today = getTodayStr();
  if (!progress.dailyStats || progress.dailyStats.date !== today) {
    progress.dailyStats = {
      date: today,
      newWordsLearned: 0,
      reviewedCount: 0
    };
  }
}

function updateStreakOnActivity() {
  const today = getTodayStr();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);
  if (!progress.streak) {
    progress.streak = { current: 0, lastActiveDate: null, freezeUsedDates: [], goal30Days: [] };
  }
  if (!Array.isArray(progress.streak.freezeUsedDates)) progress.streak.freezeUsedDates = [];
  if (!Array.isArray(progress.streak.goal30Days)) progress.streak.goal30Days = [];

  if (progress.streak.lastActiveDate !== today) {
    if (progress.streak.lastActiveDate === yesterday) {
      progress.streak.current += 1;
    } else if (progress.streak.lastActiveDate === twoDaysAgo) {
      const weekAgo = addDays(today, -7);
      const usedThisWeek = progress.streak.freezeUsedDates.some((d) => d > weekAgo);
      if (!usedThisWeek && progress.streak.current > 0) {
        progress.streak.freezeUsedDates.push(yesterday);
        progress.streak.current += 1;
      } else {
        progress.streak.current = 1;
      }
    } else {
      progress.streak.current = 1;
    }
    progress.streak.lastActiveDate = today;
  }
  if ((progress.dailyStats?.minutesToday || 0) >= 30 && !progress.streak.goal30Days.includes(today)) {
    progress.streak.goal30Days.push(today);
  }
  window.dispatchEvent(new window.CustomEvent('toeic:study-activity'));
}

async function saveProgress() {
  progress = await ToeicStorage.saveProgress(progress);
}

function populateTopics() {
  const topics = Array.from(new Set(vocabList.map((v) => v.topic)));
  topics.forEach((topic) => {
    const opt = document.createElement('option');
    opt.value = topic;
    opt.textContent = topic;
    topicFilter.appendChild(opt);
  });
}

function buildQueue() {
  ensureDailyStats();
  const today = getTodayStr();
  const selectedTopic = topicFilter.value;
  const filtered = selectedTopic === 'all'
    ? vocabList
    : selectedTopic === '__pilot__'
      ? vocabList.filter((v) => String(v.mnemonic?.image || '').endsWith('.webp'))
      : vocabList.filter((v) => v.topic === selectedTopic);

  const dueCards = [];
  const newCards = [];

  const nowMs = Date.now();
  for (const item of filtered) {
    const record = progress.vocab[item.id];
    if (record) {
      if (ToeicStorage.isVocabDue(record, today, nowMs)) {
        const dueMs = record.dueAt ? Date.parse(record.dueAt) : NaN;
        dueCards.push({ ...item, isNew: false, box: record.box || 1, _dueAtNow: !Number.isNaN(dueMs) && dueMs <= nowMs });
      }
    } else {
      newCards.push({ ...item, isNew: true, box: 0 });
    }
  }

  // Sắp xếp thẻ đến hạn: ưu tiên thẻ 1m/10m đã tới hạn trước, rồi tới hộp thấp
  dueCards.sort((a, b) => (b._dueAtNow ? 1 : 0) - (a._dueAtNow ? 1 : 0) || a.box - b.box);

  const dailyLimit = (progress.settings?.dailyNewWords || 20) + extraNewBonus;
  const remainingNewQuota = Math.max(0, dailyLimit - progress.dailyStats.newWordsLearned);
  const selectedNew = newCards.slice(0, remainingNewQuota);

  // Luôn ôn thẻ đến hạn trước, rồi mới tới từ mới
  studyQueue = [...dueCards, ...selectedNew];
  currentCard = studyQueue[0] || null;
}

function renderStats() {
  ensureDailyStats();
  const today = getTodayStr();
  const boxCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalDue = 0;
  let learnedCount = 0;

  const nowMs = Date.now();
  for (const item of vocabList) {
    const rec = progress.vocab[item.id];
    if (rec) {
      learnedCount += 1;
      const b = Math.min(5, Math.max(1, rec.box || 1));
      boxCounts[b] += 1;
      if (ToeicStorage.isVocabDue(rec, today, nowMs)) {
        totalDue += 1;
      }
    }
  }

  const dailyLimit = (progress.settings?.dailyNewWords || 20) + extraNewBonus;
  const unlearnedTotal = vocabList.length - learnedCount;
  const newLeftToday = Math.min(unlearnedTotal, Math.max(0, dailyLimit - progress.dailyStats.newWordsLearned));

  statDue.textContent = totalDue;
  statNewLeft.textContent = newLeftToday;
  statLearned.textContent = `${learnedCount}/${vocabList.length}`;
  statMastered.textContent = boxCounts[4] + boxCounts[5];

  for (let b = 1; b <= 5; b++) {
    document.getElementById(`boxCount${b}`).textContent = boxCounts[b];
  }
}

function renderCard() {
  renderStats();

  if (!currentCard) {
    flashcardSection.classList.add('hidden');
    doneSection.classList.remove('hidden');

    const totalLearned = Object.keys(progress.vocab).length;
    if (totalLearned >= vocabList.length) {
      extraNewBtn.classList.add('hidden');
      doneSummary.textContent = `Bạn đã học qua toàn bộ ${vocabList.length} từ hiện có và hoàn thành hết thẻ đến hạn hôm nay.`;
    } else {
      extraNewBtn.classList.remove('hidden');
      doneSummary.textContent = 'Tất cả thẻ đến hạn và từ mới trong mục tiêu hôm nay đã xong.';
    }
    return;
  }

  flashcardSection.classList.remove('hidden');
  doneSection.classList.add('hidden');

  const dueLeft = studyQueue.filter((c) => !c.isNew).length;
  const newLeft = studyQueue.filter((c) => c.isNew).length;
  queueInfo.textContent = `Còn lại trong phiên: ${dueLeft} thẻ ôn tập • ${newLeft} từ mới`;

  cardTopic.textContent = currentCard.topic;
  cardStatus.textContent = currentCard.isNew ? 'Từ mới' : `Hộp ${currentCard.box}`;
  cardWord.textContent = currentCard.word;
  cardPos.textContent = `(${currentCard.pos})`;

  cardMeaning.textContent = currentCard.meaning;
  cardFamily.textContent = currentCard.wordFamily;
  cardExampleEn.textContent = currentCard.exampleEn;
  cardExampleVi.textContent = currentCard.exampleVi;
  renderVocabExtras(currentCard, {
    ipaId: 'cardIpa',
    imageWrapId: 'cardImageWrap',
    imageId: 'cardImage',
    collocBlockId: 'cardCollocBlock',
    collocListId: 'cardCollocs',
    mnemonicPanelId: 'mnemonicPanel',
    mnemonicToggleId: 'mnemonicToggleBtn',
    mnemonicContentId: 'mnemonicContent',
  });
  setupSentencePractice(currentCard, {
    panelId: 'vocabSentencePanel',
    toggleId: 'vocabSentenceToggleBtn',
    bodyId: 'vocabSentenceBody',
    inputId: 'vocabSentenceInput',
    checkBtnId: 'vocabSentenceCheckBtn',
    feedbackId: 'vocabSentenceFeedback',
  });

  const existing = progress.vocab?.[currentCard.id];
  const previews = ToeicStorage.previewAnkiIntervals(existing);
  document.getElementById('ankiAgainHint').textContent = formatIntervalLabel(previews.again);
  document.getElementById('ankiHardHint').textContent = formatIntervalLabel(previews.hard);
  document.getElementById('ankiGoodHint').textContent = formatIntervalLabel(previews.good);
  document.getElementById('ankiEasyHint').textContent = formatIntervalLabel(previews.easy);

  // Reset trạng thái mặt sau
  isRevealed = false;
  cardBack.classList.add('hidden');
  cardHint.classList.remove('hidden');
  revealActions.classList.remove('hidden');
  gradeActions.classList.add('hidden');

  if (progress.settings?.autoSpeak) {
    speakEn(currentCard.word);
  } else {
    prefetchWordAudio(currentCard.word);
  }
}

function revealCard() {
  if (!currentCard || isRevealed) return;
  isRevealed = true;
  cardBack.classList.remove('hidden');
  cardHint.classList.add('hidden');
  revealActions.classList.add('hidden');
  gradeActions.classList.remove('hidden');
}

function genAttemptId() {
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

let isGradingCard = false;

async function gradeCurrentCard(rating = 'good') {
  if (!currentCard || isGradingCard) return;
  isGradingCard = true;
  const gradeBtns = document.querySelectorAll('[data-vocab-anki]');
  gradeBtns.forEach((b) => { b.disabled = true; });

  try {
    const data = await ToeicStorage.recordAttempt({
      attemptId: genAttemptId(),
      type: 'vocab',
      itemId: currentCard.id,
      rating,
      correct: rating !== 'again'
    });
    if (data.ok && data.progress) {
      progress = data.progress;
    }
  } catch (err) {
    showToast('Không thể lưu tiến độ!');
  } finally {
    isGradingCard = false;
    gradeBtns.forEach((b) => { b.disabled = false; });
  }

  buildQueue();
  renderCard();
}

// Sự kiện
themeToggle.addEventListener('click', async () => {
  const isDark = !document.documentElement.classList.contains('dark');
  applyTheme(isDark);
  if (progress) {
    progress.settings.darkMode = isDark;
    try {
      await saveProgress();
    } catch (_) {}
  }
});

topicFilter.addEventListener('change', () => {
  buildQueue();
  renderCard();
});

saveLimitBtn.addEventListener('click', async () => {
  const val = parseInt(dailyLimitInput.value, 10);
  if (Number.isNaN(val) || val < 1 || val > 100) {
    showToast('Vui lòng nhập số từ 1 đến 100');
    return;
  }
  progress.settings.dailyNewWords = val;
  extraNewBonus = 0;
  try {
    await saveProgress();
    showToast(`Đã lưu mục tiêu ${val} từ mới/ngày`);
  } catch (_) {
    showToast('Lỗi khi lưu cài đặt');
  }
  buildQueue();
  renderCard();
});

flashcard.addEventListener('click', revealCard);
flashcard.addEventListener('keydown', (e) => {
  if (e.target.closest('details, summary, button')) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    revealCard();
  }
});
revealBtn.addEventListener('click', revealCard);
document.querySelectorAll('[data-vocab-anki]').forEach((btn) => {
  btn.addEventListener('click', () => gradeCurrentCard(btn.dataset.vocabAnki));
});

if (speakWordBtn) {
  speakWordBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentCard) speakEn(currentCard.word);
  });
}
if (speakExBtn) {
  speakExBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentCard) speakEn(currentCard.exampleEn);
  });
}
if (autoSpeakToggle) {
  autoSpeakToggle.addEventListener('click', async (e) => {
    e.stopPropagation();
    const next = !progress.settings?.autoSpeak;
    progress.settings.autoSpeak = next;
    autoSpeakToggle.textContent = next ? '🔊 Tự đọc: Bật' : '🔇 Tự đọc: Tắt';
    try { await saveProgress(); } catch (_) {}
  });
}

extraNewBtn.addEventListener('click', () => {
  extraNewBonus += 10;
  buildQueue();
  renderCard();
});

// ================== TAB NAVIGATION & GRAMMAR PART 5 ==================
const navTabs = document.querySelectorAll('.nav-tab');
const tabDashboard = document.getElementById('tabDashboard');
const tabVocab = document.getElementById('tabVocab');
const tabGrammar = document.getElementById('tabGrammar');
const tabMistakes = document.getElementById('tabMistakes');
const tabMinitest = document.getElementById('tabMinitest');
const tabResources = document.getElementById('tabResources');

const grammarListView = document.getElementById('grammarListView');
const grammarDetailView = document.getElementById('grammarDetailView');
const grammarTopicList = document.getElementById('grammarTopicList');
const backToTopicsBtn = document.getElementById('backToTopicsBtn');
const quizTimerBadge = document.getElementById('quizTimerBadge');
const grammarTopicTitle = document.getElementById('grammarTopicTitle');
const theoryBox = document.getElementById('theoryBox');
const theoryList = document.getElementById('theoryList');
const tipsList = document.getElementById('tipsList');
const grammarModeBox = document.getElementById('grammarModeBox');
const grammarTopicMeta = document.getElementById('grammarTopicMeta');
const startPracticeBtn = document.getElementById('startPracticeBtn');
const startTimedBtn = document.getElementById('startTimedBtn');

const quizArea = document.getElementById('quizArea');
const quizCounter = document.getElementById('quizCounter');
const quitQuizBtn = document.getElementById('quitQuizBtn');
const quizQuestionText = document.getElementById('quizQuestionText');
const quizOptions = document.getElementById('quizOptions');
const quizInstantFeedback = document.getElementById('quizInstantFeedback');
const feedbackTitle = document.getElementById('feedbackTitle');
const feedbackExplain = document.getElementById('feedbackExplain');
const prevQuestionBtn = document.getElementById('prevQuestionBtn');
const nextQuestionBtn = document.getElementById('nextQuestionBtn');
const submitQuizBtn = document.getElementById('submitQuizBtn');

const quizResultBox = document.getElementById('quizResultBox');
const resultScore = document.getElementById('resultScore');
const resultMeta = document.getElementById('resultMeta');
const retryTopicBtn = document.getElementById('retryTopicBtn');
const resultBackBtn = document.getElementById('resultBackBtn');
const resultReviewList = document.getElementById('resultReviewList');

let grammarTopicsSummary = [];
let activeTopic = null;
let quizState = null;

function switchTab(tabName) {
  navTabs.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.getElementById('sessionPlayerView').classList.add('hidden');
  tabDashboard.classList.toggle('hidden', tabName !== 'dashboard');
  tabVocab.classList.toggle('hidden', tabName !== 'vocab');
  tabGrammar.classList.toggle('hidden', tabName !== 'grammar');
  tabMistakes.classList.toggle('hidden', tabName !== 'mistakes');
  tabMinitest.classList.toggle('hidden', tabName !== 'minitest');
  tabResources.classList.toggle('hidden', tabName !== 'resources');

  if (tabName === 'dashboard') {
    renderDashboard();
    window.ToeicReminders?.updateDashboard();
  } else if (tabName === 'vocab') {
    buildQueue();
    renderCard();
  } else if (tabName === 'grammar') {
    loadGrammarTopics();
  } else if (tabName === 'mistakes') {
    renderMistakes();
  } else if (tabName === 'minitest') {
    renderMinitestHome();
  }
}

navTabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

async function loadGrammarTopics() {
  try {
    grammarTopicsSummary = await ToeicStorage.loadGrammarIndex();
    renderGrammarList();
  } catch (err) {
    grammarTopicList.innerHTML = '<p class="muted-text">Không thể tải danh sách chủ điểm.</p>';
  }
}

function renderGrammarList() {
  grammarTopicList.innerHTML = '';
  for (const t of grammarTopicsSummary) {
    const gProg = progress.grammar?.[t.id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'topic-item';

    const info = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'topic-item-title';
    title.textContent = `Chủ điểm ${t.number}: ${t.title}`;

    const sub = document.createElement('div');
    sub.className = 'topic-item-sub';
    if (gProg && gProg.attempts > 0) {
      sub.textContent = `Gần nhất: ${gProg.lastScore}/${gProg.totalQuestions} (${gProg.lastAccuracy}%) • Cao nhất: ${gProg.bestScore}/${gProg.totalQuestions}`;
    } else {
      sub.textContent = t.questionCount > 0 ? 'Chưa làm bài' : 'Đã có lý thuyết & mẹo (câu hỏi bổ sung sau)';
    }

    info.appendChild(title);
    info.appendChild(sub);

    const badge = document.createElement('span');
    badge.className = t.questionCount > 0 ? 'topic-badge ready' : 'topic-badge';
    badge.textContent = t.questionCount > 0 ? `${t.questionCount} câu` : 'Sắp có';

    btn.appendChild(info);
    btn.appendChild(badge);
    btn.addEventListener('click', () => openGrammarTopic(t.id));
    grammarTopicList.appendChild(btn);
  }
}

async function openGrammarTopic(topicId) {
  try {
    activeTopic = await ToeicStorage.loadGrammarTopic(topicId);
  } catch (err) {
    showToast('Không thể tải chủ điểm này');
    return;
  }

  stopQuizTimer();
  grammarListView.classList.add('hidden');
  grammarDetailView.classList.remove('hidden');
  quizArea.classList.add('hidden');
  quizResultBox.classList.add('hidden');
  quizTimerBadge.classList.add('hidden');
  grammarModeBox.classList.remove('hidden');
  theoryBox.open = true;

  grammarTopicTitle.textContent = `Chủ điểm ${activeTopic.number}: ${activeTopic.title}`;

  const grammarVisuals = document.getElementById('grammarVisuals');
  if (window.GrammarUI && grammarVisuals) {
    window.GrammarUI.renderVisuals(grammarVisuals, activeTopic.learning?.visuals);
  }

  theoryList.innerHTML = '';
  (activeTopic.theory || []).forEach((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    theoryList.appendChild(li);
  });

  tipsList.innerHTML = '';
  (activeTopic.tips || []).forEach((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    tipsList.appendChild(li);
  });

  const qCount = activeTopic.questions ? activeTopic.questions.length : 0;
  if (qCount === 0) {
    grammarTopicMeta.textContent = 'Chủ điểm này hiện mới có phần lý thuyết và mẹo nhận biết. Bộ câu hỏi trắc nghiệm sẽ được sinh ở đợt học tiếp theo.';
    startPracticeBtn.disabled = true;
    startTimedBtn.disabled = true;
  } else {
    grammarTopicMeta.textContent = `Bộ đề gồm ${qCount} câu trắc nghiệm A–D kiểu Part 5 (bối cảnh công sở).`;
    startPracticeBtn.disabled = false;
    startTimedBtn.disabled = false;
  }
}

function stopQuizTimer() {
  if (quizState && quizState.timerId) {
    clearInterval(quizState.timerId);
    quizState.timerId = null;
  }
}

function formatSeconds(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function startQuiz(mode) {
  if (!activeTopic || !activeTopic.questions || activeTopic.questions.length === 0) return;
  stopQuizTimer();

  const limit = mode === 'mini15' ? 15 : 30;
  const questions = activeTopic.questions.slice(0, limit);
  quizState = {
    mode, // 'practice' | 'mini15' | 'timed'
    questions,
    answers: new Array(questions.length).fill(null),
    responseMs: new Array(questions.length).fill(0),
    questionShownAt: Date.now(),
    currentIndex: 0,
    secondsLeft: mode === 'timed' ? 20 * 60 : 0,
    startedAt: Date.now(),
    timerId: null
  };

  theoryBox.open = false;
  grammarModeBox.classList.add('hidden');
  quizResultBox.classList.add('hidden');
  quizArea.classList.remove('hidden');

  if (mode === 'timed') {
    quizTimerBadge.classList.remove('hidden');
    quizTimerBadge.textContent = formatSeconds(quizState.secondsLeft);
    quizState.timerId = setInterval(() => {
      quizState.secondsLeft -= 1;
      quizTimerBadge.textContent = formatSeconds(Math.max(0, quizState.secondsLeft));
      if (quizState.secondsLeft <= 0) {
        stopQuizTimer();
        showToast('Hết giờ! Hệ thống tự động nộp bài.');
        finishQuiz(true);
      }
    }, 1000);
  } else if (mode === 'mini15') {
    quizTimerBadge.classList.remove('hidden');
    quizTimerBadge.textContent = '00:00';
    quizState.timerId = setInterval(() => {
      const elapsed = Math.round((Date.now() - quizState.startedAt) / 1000);
      quizTimerBadge.textContent = formatSeconds(elapsed);
    }, 1000);
  } else {
    quizTimerBadge.classList.add('hidden');
  }

  renderQuizQuestion();
}

function renderQuizQuestion() {
  const idx = quizState.currentIndex;
  const q = quizState.questions[idx];
  const total = quizState.questions.length;
  const chosen = quizState.answers[idx];
  quizState.questionShownAt = Date.now();

  quizCounter.textContent = `Câu ${idx + 1}/${total}`;
  if (quizState.mode === 'practice' && chosen !== null && window.GrammarUI) {
    window.GrammarUI.renderHighlightedQuestion(quizQuestionText, q.question, q.feedback?.anchors);
  } else {
    quizQuestionText.textContent = q.question;
  }

  quizOptions.innerHTML = '';
  ['A', 'B', 'C', 'D'].forEach((letter) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.innerHTML = `<strong>${letter}.</strong> <span>${q.options[letter]}</span>`;

    if (chosen === letter) {
      btn.classList.add('selected');
    }

    if (quizState.mode === 'practice' && chosen !== null) {
      if (letter === q.answer) {
        btn.classList.add('correct');
      } else if (letter === chosen && chosen !== q.answer) {
        btn.classList.add('wrong');
      }
    }

    btn.addEventListener('click', () => selectOption(letter));
    quizOptions.appendChild(btn);
  });

  const quizFeedbackExtras = document.getElementById('quizFeedbackExtras');
  if (quizState.mode === 'practice' && chosen !== null) {
    const isOk = chosen === q.answer;
    quizInstantFeedback.classList.remove('hidden', 'ok', 'err');
    quizInstantFeedback.classList.add(isOk ? 'ok' : 'err');
    feedbackTitle.textContent = isOk ? 'Chính xác!' : `Chưa đúng — Đáp án đúng là ${q.answer}`;
    feedbackExplain.textContent = q.explanation;
    if (window.GrammarUI && quizFeedbackExtras) {
      window.GrammarUI.renderFeedbackExtras(quizFeedbackExtras, q);
    }
  } else {
    quizInstantFeedback.classList.add('hidden');
    if (quizFeedbackExtras) quizFeedbackExtras.classList.add('hidden');
  }

  prevQuestionBtn.disabled = idx === 0;
  const isLast = idx === total - 1;
  nextQuestionBtn.classList.toggle('hidden', isLast);
  submitQuizBtn.classList.toggle('hidden', !isLast);
}

function selectOption(letter) {
  if (!quizState) return;
  if (quizState.mode === 'practice' && quizState.answers[quizState.currentIndex] !== null) {
    return;
  }
  const idx = quizState.currentIndex;
  quizState.answers[idx] = letter;
  if (quizState.responseMs && !quizState.responseMs[idx]) {
    quizState.responseMs[idx] = Math.max(500, Date.now() - (quizState.questionShownAt || Date.now()));
  }
  renderQuizQuestion();
}

async function finishQuiz(isTimeout = false) {
  if (!quizState) return;
  stopQuizTimer();
  quizTimerBadge.classList.add('hidden');
  quizArea.classList.add('hidden');
  quizResultBox.classList.remove('hidden');

  const total = quizState.questions.length;
  let score = 0;
  const today = getTodayStr();
  if (!Array.isArray(progress.mistakes)) progress.mistakes = [];

  resultReviewList.innerHTML = '';
  const reviewFrag = document.createDocumentFragment();

  quizState.questions.forEach((q, idx) => {
    const userAns = quizState.answers[idx];
    const isCorrect = userAns === q.answer;
    if (isCorrect) {
      score += 1;
    } else {
      const existsIdx = progress.mistakes.findIndex((m) => m.questionId === q.id && !m.resolved);
      const mistakeRecord = {
        id: `m-${q.id}-${Date.now()}`,
        topicId: activeTopic.id,
        topicTitle: activeTopic.title,
        questionId: q.id,
        question: q.question,
        options: q.options,
        userAnswer: userAns || (isTimeout ? 'Hết giờ' : 'Chưa chọn'),
        correctAnswer: q.answer,
        explanation: q.explanation,
        reason: isTimeout && !userAns ? 'Hết giờ' : '',
        rule: '',
        date: today,
        resolved: false
      };
      if (existsIdx >= 0) {
        progress.mistakes[existsIdx] = { ...progress.mistakes[existsIdx], ...mistakeRecord, id: progress.mistakes[existsIdx].id };
      } else {
        progress.mistakes.push(mistakeRecord);
      }
    }

    const item = document.createElement('div');
    item.className = `review-item ${isCorrect ? 'correct-item' : 'wrong-item'}`;
    item.innerHTML = `
      <div class="quiz-progress-row" style="margin-bottom:6px;">
        <span>Câu ${idx + 1}</span>
        <span>${isCorrect ? '✅ Đúng' : `❌ Bạn chọn: ${userAns || 'Trống'} | Đúng: ${q.answer}`}</span>
      </div>
      <p style="margin:0 0 6px;font-weight:600;">${q.question}</p>
      <p class="muted-text" style="margin:0;"><strong>Giải thích:</strong> ${q.explanation}</p>
    `;
    reviewFrag.appendChild(item);
  });
  resultReviewList.appendChild(reviewFrag);

  const accuracy = Math.round((score / total) * 100);
  const elapsedSec = Math.round((Date.now() - quizState.startedAt) / 1000);
  const timesSec = (quizState.responseMs || []).filter((ms) => ms > 0).map((ms) => Math.round(ms / 1000)).sort((a, b) => a - b);
  const medianSec = timesSec.length ? timesSec[Math.floor(timesSec.length / 2)] : Math.round(elapsedSec / Math.max(1, total));
  const fastCorrectCount = quizState.questions.filter((q, idx) => quizState.answers[idx] === q.answer && ((quizState.responseMs?.[idx] || 0) <= 25000)).length;
  const fastCorrectPct = Math.round((fastCorrectCount / Math.max(1, total)) * 100);

  if (!progress.grammar) progress.grammar = {};
  const prev = progress.grammar[activeTopic.id] || { attempts: 0, bestScore: 0 };
  progress.grammar[activeTopic.id] = {
    attempts: prev.attempts + 1,
    bestScore: Math.max(prev.bestScore, score),
    lastScore: score,
    totalQuestions: total,
    lastAccuracy: accuracy,
    lastAttemptDate: today
  };

  resultScore.textContent = `${score}/${total} (${accuracy}%)`;
  const modeLabel = quizState.mode === 'timed'
    ? 'Thi bấm giờ'
    : quizState.mode === 'mini15'
      ? 'Mini-test 15 câu'
      : 'Luyện tập';
  resultMeta.textContent = `${modeLabel} • Tổng: ${formatSeconds(elapsedSec)} • Trung vị: ${medianSec}s/câu • Đúng ≤25s: ${fastCorrectPct}%`;

  updateStreakOnActivity();
  try {
    await saveProgress();
  } catch (_) {
    showToast('Không thể lưu kết quả lên server!');
  }
}

backToTopicsBtn.addEventListener('click', () => {
  stopQuizTimer();
  grammarDetailView.classList.add('hidden');
  grammarListView.classList.remove('hidden');
  loadGrammarTopics();
});

resultBackBtn.addEventListener('click', () => {
  grammarDetailView.classList.add('hidden');
  grammarListView.classList.remove('hidden');
  loadGrammarTopics();
});

retryTopicBtn.addEventListener('click', () => {
  quizResultBox.classList.add('hidden');
  grammarModeBox.classList.remove('hidden');
});

quitQuizBtn.addEventListener('click', () => {
  stopQuizTimer();
  quizTimerBadge.classList.add('hidden');
  quizArea.classList.add('hidden');
  grammarModeBox.classList.remove('hidden');
});

startPracticeBtn.addEventListener('click', () => startQuiz('practice'));
const startMini15Btn = document.getElementById('startMini15Btn');
if (startMini15Btn) startMini15Btn.addEventListener('click', () => startQuiz('mini15'));
startTimedBtn.addEventListener('click', () => startQuiz('timed'));

prevQuestionBtn.addEventListener('click', () => {
  if (quizState && quizState.currentIndex > 0) {
    quizState.currentIndex -= 1;
    renderQuizQuestion();
  }
});

nextQuestionBtn.addEventListener('click', () => {
  if (quizState && quizState.currentIndex < quizState.questions.length - 1) {
    quizState.currentIndex += 1;
    renderQuizQuestion();
  }
});

submitQuizBtn.addEventListener('click', () => finishQuiz(false));

// ================== DASHBOARD, SỔ LỖI & MINI TEST ==================
const dashStreak = document.getElementById('dashStreak');
const dashStageBadge = document.getElementById('dashStageBadge');
const dashTodoList = document.getElementById('dashTodoList');
const dashVocabLearned = document.getElementById('dashVocabLearned');
const dashVocabBar = document.getElementById('dashVocabBar');
const dashVocabMastered = document.getElementById('dashVocabMastered');
const dashGrammarDone = document.getElementById('dashGrammarDone');
const dashGrammarBar = document.getElementById('dashGrammarBar');
const dashGrammarSub = document.getElementById('dashGrammarSub');
const critMiniTest = document.getElementById('critMiniTest');
const critFlashcard = document.getElementById('critFlashcard');
const critFlashPct = document.getElementById('critFlashPct');

document.getElementById('goFlashcardBtn').addEventListener('click', () => switchTab('vocab'));
document.getElementById('goGrammarBtn').addEventListener('click', () => switchTab('grammar'));
document.getElementById('goMistakesBtn').addEventListener('click', () => switchTab('mistakes'));

function updateTaskBadges({ vocabPending, activeMistakes, needsDailyStudy, needsPart5Today }) {
  const navBadgeDash = document.getElementById('navBadgeDash');
  const navBadgeVocab = document.getElementById('navBadgeVocab');
  const navBadgePart5 = document.getElementById('navBadgePart5');
  const navBadgeMistakes = document.getElementById('navBadgeMistakes');
  const startDailyBtn = document.getElementById('startDailyBtn');
  const goFlashcardBtn = document.getElementById('goFlashcardBtn');
  const goGrammarBtn = document.getElementById('goGrammarBtn');
  const goMistakesBtn = document.getElementById('goMistakesBtn');

  if (navBadgeDash) navBadgeDash.classList.toggle('hidden', !needsDailyStudy);
  if (navBadgePart5) navBadgePart5.classList.add('hidden');

  if (navBadgeVocab) {
    if (vocabPending > 0) {
      navBadgeVocab.textContent = vocabPending > 99 ? '99+' : String(vocabPending);
      navBadgeVocab.classList.remove('hidden');
    } else {
      navBadgeVocab.classList.add('hidden');
    }
  }
  if (navBadgeMistakes) {
    if (activeMistakes > 0) {
      navBadgeMistakes.textContent = activeMistakes > 99 ? '99+' : String(activeMistakes);
      navBadgeMistakes.classList.remove('hidden');
    } else {
      navBadgeMistakes.classList.add('hidden');
    }
  }

  if (startDailyBtn) startDailyBtn.dataset.hasTask = needsDailyStudy ? 'true' : 'false';
  if (goFlashcardBtn) goFlashcardBtn.dataset.hasTask = vocabPending > 0 ? 'true' : 'false';
  if (goGrammarBtn) goGrammarBtn.dataset.hasTask = needsPart5Today ? 'true' : 'false';
  if (goMistakesBtn) goMistakesBtn.dataset.hasTask = activeMistakes > 0 ? 'true' : 'false';

  // Badge số trên icon màn hình chính iPhone PWA (iOS 16.4+) / trình duyệt hỗ trợ Badging API
  const totalTasks = (needsDailyStudy ? 1 : 0) + (vocabPending > 0 ? 1 : 0) + (activeMistakes > 0 ? 1 : 0);
  if (typeof navigator !== 'undefined') {
    if (totalTasks > 0 && typeof navigator.setAppBadge === 'function') {
      navigator.setAppBadge(totalTasks).catch(() => {});
    } else if (totalTasks === 0 && typeof navigator.clearAppBadge === 'function') {
      navigator.clearAppBadge().catch(() => {});
    }
  }
}

function renderDashboard() {
  if (!progress) return;
  ensureDailyStats();
  const today = getTodayStr();

  const streak = progress.streak?.current || 0;
  dashStreak.textContent = `${streak} ngày`;

  // Tính số ngày học trong 7 ngày gần nhất & lỗi đã nắm
  const weekCutoff = addDays(today, -6);
  const activeDaysSet = new Set(
    (progress.attempts || [])
      .map((a) => (a.answeredAt ? ToeicStorage.localDateStr(a.answeredAt) : ''))
      .filter((d) => d >= weekCutoff)
  );
  if (progress.streak?.lastActiveDate >= weekCutoff) {
    activeDaysSet.add(progress.streak.lastActiveDate);
  }
  const resolvedCount = (progress.mistakes || []).filter((m) => m.resolved).length;
  const dashWeeklySummary = document.getElementById('dashWeeklySummary');
  if (dashWeeklySummary) {
    dashWeeklySummary.textContent = `Tuần này học ${activeDaysSet.size} ngày • Đã sửa ${resolvedCount} câu cũ`;
  }

  const dashWeekTargetBadge = document.getElementById('dashWeekTargetBadge');
  if (dashWeekTargetBadge) {
    dashWeekTargetBadge.textContent = `${activeDaysSet.size}/5 ngày`;
  }

  const dashWeekDots = document.getElementById('dashWeekDots');
  if (dashWeekDots) {
    const dayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const dotsHtml = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dateStr = addDays(today, offset);
      const dObj = new Date(`${dateStr}T12:00:00`);
      const label = dayLabels[dObj.getDay()] || '';
      const isDone = activeDaysSet.has(dateStr);
      const isTodayDot = offset === 0;
      dotsHtml.push(
        `<div class="week-day-col${isTodayDot ? ' is-today' : ''}">` +
          `<span class="week-dot${isDone ? ' done' : ''}" aria-label="${label}: ${isDone ? 'đã học' : 'chưa học'}">${isDone ? '●' : '○'}</span>` +
          `<span class="week-day-label">${label}</span>` +
        `</div>`
      );
    }
    dashWeekDots.innerHTML = dotsHtml.join('');
  }

  // Mục tiêu 30 phút/ngày (dùng chung realSecondsToday giữa Đồng hồ & Thanh tiến độ)
  const isTodayStats = progress.dailyStats?.date === today;
  const realSec = isTodayStats ? (progress.dailyStats?.realSecondsToday || 0) : 0;
  const realMins = Math.floor(realSec / 60);
  const remainMins = Math.max(0, 30 - realMins);
  const estOld = isTodayStats ? (progress.dailyStats?.estimatedMinutesToday || 0) : 0;

  const dashMinutesBar = document.getElementById('dashMinutesBar');
  const dashMinutesText = document.getElementById('dashMinutesText');
  if (dashMinutesBar && dashMinutesText) {
    dashMinutesBar.style.width = `${Math.min(100, Math.round((realSec / 1800) * 100))}%`;
    dashMinutesBar.classList.toggle('done', realMins >= 30);
    let text = `${realMins}/30 phút · còn ${remainMins} phút`;
    if (realMins >= 30) text = `${realMins}/30 phút · ✅ Đạt mục tiêu hôm nay!`;
    else if (realSec === 0 && estOld > 0) text += ` (ước lượng cũ: ${estOld}p)`;
    dashMinutesText.textContent = text;
  }

  const focusClockEl = document.getElementById('focusClock');
  if (focusClockEl && !focusTimerId) {
    const remSec = Math.max(0, 30 * 60 - realSec);
    focusClockEl.textContent = formatSeconds(remSec);
  }

  const dashStreakSub = document.getElementById('dashStreakSub');
  if (dashStreakSub) {
    const goal30Count = (progress.streak?.goal30Days || []).length;
    const weekAgo = addDays(today, -7);
    const usedFreeze = (progress.streak?.freezeUsedDates || []).some((d) => d > weekAgo);
    dashStreakSub.textContent = `Đủ 30p: ${goal30Count} ngày • 🛡️ Bảo vệ chuỗi: ${usedFreeze ? 'Đã dùng tuần này' : 'Còn 1/tuần'}`;
  }

  // Tính thống kê từ vựng
  let dueCount = 0;
  let learnedCount = 0;
  let masteredCount = 0;
  const nowMs = Date.now();
  for (const item of vocabList) {
    const rec = progress.vocab?.[item.id];
    if (rec) {
      learnedCount += 1;
      if ((rec.box || 1) >= 4) masteredCount += 1;
      if (ToeicStorage.isVocabDue(rec, today, nowMs)) dueCount += 1;
    }
  }
  const totalVocab = vocabList.length || 600;
  const dailyLimit = progress.settings?.dailyNewWords || 20;
  const newLeft = Math.min(totalVocab - learnedCount, Math.max(0, dailyLimit - progress.dailyStats.newWordsLearned));
  const masteredPct = Math.round((masteredCount / totalVocab) * 100);

  dashVocabLearned.textContent = `${learnedCount}/${totalVocab}`;
  dashVocabBar.style.width = `${Math.round((learnedCount / totalVocab) * 100)}%`;
  dashVocabMastered.textContent = `Đã thuộc (Hộp 4-5): ${masteredCount}/${totalVocab} (${masteredPct}%)`;

  // Tính thống kê ngữ pháp
  const grammarEntries = Object.entries(progress.grammar || {}).filter(([, g]) => g.attempts > 0);
  const grammarDoneCount = grammarEntries.length;
  dashGrammarDone.textContent = `${grammarDoneCount}/12`;
  dashGrammarBar.style.width = `${Math.round((grammarDoneCount / 12) * 100)}%`;

  // Đếm chủ điểm ngữ pháp cần ôn / gợi ý và câu cần làm lại duy nhất
  let weakTopicsCount = 0;
  let suggestedTopic = 'Chủ điểm 1 (Từ loại và dạng từ)';
  if (grammarTopicsSummary.length > 0) {
    const weakTopics = grammarTopicsSummary.filter((t) => {
      const g = progress.grammar?.[t.id];
      return g && g.attempts > 0 && g.lastAccuracy < 70;
    });
    weakTopicsCount = weakTopics.length;
    const weak = weakTopics[0];
    const nextNew = grammarTopicsSummary.find((t) => !progress.grammar?.[t.id]?.attempts);
    const picked = weak || nextNew;
    if (picked) {
      suggestedTopic = `Chủ điểm ${picked.number}: ${picked.title}` + (weak ? ` (cần ôn lại, ${progress.grammar[picked.id].lastAccuracy}%)` : '');
    } else {
      suggestedTopic = 'Đã luyện qua 12/12 chủ điểm — hãy làm Mini Test!';
    }
  }
  const grammarDueCount = weakTopicsCount > 0 ? weakTopicsCount : (grammarDoneCount < 12 ? 1 : 0);

  const pendingMistakeIds = new Set(
    (progress.mistakes || [])
      .filter((m) => ToeicStorage.isMistakeDueToday(m, today))
      .map((m) => m.questionId || m.itemId || m.id)
  );
  const activeMistakes = pendingMistakeIds.size;
  const totalReviewDue = dueCount + activeMistakes + grammarDueCount;

  // Cập nhật Hero "HỌC HÔM NAY"
  const dashWeekBadge = document.getElementById('dashWeekBadge');
  if (dashWeekBadge) {
    const stageRatio = (learnedCount / totalVocab) * 0.6 + (grammarDoneCount / 12) * 0.4;
    const weekNum = Math.min(5, Math.max(1, Math.ceil(Math.max(0.01, stageRatio) * 5)));
    dashWeekBadge.textContent = `Tuần ${weekNum}/5`;
  }

  const dashReviewHeadline = document.getElementById('dashReviewHeadline');
  const dashReviewSub = document.getElementById('dashReviewSub');

  if (dashReviewHeadline && dashReviewSub) {
    if (totalReviewDue === 0) {
      dashReviewHeadline.textContent = 'Bạn đã ôn xong hôm nay';
      dashReviewSub.textContent = newLeft > 0
        ? `🎉 Pao vỗ tay! Có ${newLeft} từ mới sẵn sàng học thêm`
        : '🎉 Pao vỗ tay! Mọi mục đến hạn đều đã hoàn thành';
    } else {
      dashReviewHeadline.textContent = `Hôm nay còn ${totalReviewDue} mục cần ôn`;
      dashReviewSub.textContent = totalReviewDue <= 1
        ? 'Khoảng 1 phút'
        : `Khoảng ${Math.max(2, Math.round(totalReviewDue * 0.6))} phút`;
    }
  }

  const goFlashcardChip = document.getElementById('goFlashcardBtn');
  const goMistakesChip = document.getElementById('goMistakesBtn');
  const goGrammarChip = document.getElementById('goGrammarBtn');
  if (goFlashcardChip) goFlashcardChip.textContent = `${dueCount} từ vựng`;
  if (goMistakesChip) goMistakesChip.textContent = `${activeMistakes} câu cần làm lại`;
  if (goGrammarChip) goGrammarChip.textContent = `${grammarDueCount} chủ điểm`;

  // Cập nhật nút chính trong thẻ Hero
  const startDailyBtn = document.getElementById('startDailyBtn');
  const sess = progress.activeSession;
  if (startDailyBtn) {
    const twoDaysAgo = addDays(today, -2);
    const hasFamiliar = Object.values(progress.vocab || {}).some((v) => (v.box || 1) >= 3 || (v.correctCount || 0) > 0);
    const isReturningAfterBreak = Boolean(progress.streak?.lastActiveDate && progress.streak.lastActiveDate <= twoDaysAgo && hasFamiliar);

    if (sess && Array.isArray(sess.items) && sess.currentIndex < sess.items.length) {
      startDailyBtn.textContent = `Tiếp tục học (${sess.currentIndex + 1}/${sess.items.length}) →`;
      startDailyBtn.dataset.nextMode = 'resume';
    } else if (isReturningAfterBreak) {
      startDailyBtn.textContent = 'Ôn 3 từ quen · ~2 phút →';
      startDailyBtn.dataset.nextMode = 'familiar3';
    } else if (totalReviewDue > 0) {
      startDailyBtn.textContent = 'Bắt đầu ôn tập →';
      startDailyBtn.dataset.nextMode = 'daily';
    } else if (newLeft > 0) {
      startDailyBtn.textContent = 'Học từ mới hôm nay →';
      startDailyBtn.dataset.nextMode = 'daily';
    } else {
      startDailyBtn.textContent = 'Làm nhanh 1 câu →';
      startDailyBtn.dataset.nextMode = 'one';
    }
  }

  if (dashTodoList) {
    dashTodoList.innerHTML = `
      <li>Ôn <strong>${dueCount}</strong> thẻ flashcard đến hạn + học <strong>${newLeft}</strong> từ mới.</li>
      <li>Ngữ pháp Part 5 gợi ý: <strong>${suggestedTopic}</strong>.</li>
      <li>Câu cần làm lại: còn <strong>${activeMistakes}</strong> câu đang chờ ôn.</li>
    `;
  }

  // Điều kiện qua Giai đoạn 2
  const tests = progress.miniTests || [];
  const lastTwoPass = tests.length >= 2 && tests[tests.length - 1].score >= 22 && tests[tests.length - 2].score >= 22;
  const flashPass = masteredPct >= 80;

  critMiniTest.innerHTML = `${lastTwoPass ? '✅' : '⬜'} Mini test đạt từ 22/30 trở lên <strong>hai lần liên tiếp</strong> (${tests.length > 0 ? `gần nhất: ${tests[tests.length - 1].score}/30` : 'chưa làm'})`;
  critFlashcard.innerHTML = `${flashPass ? '✅' : '⬜'} Nhớ khoảng <strong>80% flashcard</strong> (từ Hộp 4–5 trở lên: <span id="critFlashPct">${masteredPct}%</span>)`;

  if (lastTwoPass && flashPass) {
    dashStageBadge.textContent = 'Đủ điều kiện qua Giai đoạn 2!';
  } else {
    dashStageBadge.textContent = 'Đang học Giai đoạn 1';
  }

  const studiedGrammarToday = (progress.attempts || []).some(
    (a) => a && a.itemType !== 'vocab' && a.answeredAt && ToeicStorage.localDateStr(a.answeredAt) === today
  );
  const needsDailyStudy = realMins < 30 && progress.streak?.lastActiveDate !== today;
  updateTaskBadges({
    vocabPending: dueCount + newLeft,
    activeMistakes,
    needsDailyStudy,
    needsPart5Today: !studiedGrammarToday
  });

  if (typeof renderPetCard === 'function') renderPetCard();
  if (typeof updateSyncStatusUI === 'function') updateSyncStatusUI();
}

// ---------- SỔ LỖI ----------
const mistakeFilter = document.getElementById('mistakeFilter');
const retryMistakesBtn = document.getElementById('retryMistakesBtn');
const mistakesList = document.getElementById('mistakesList');
const mistakeRetryArea = document.getElementById('mistakeRetryArea');
const mistakeRetryCounter = document.getElementById('mistakeRetryCounter');
const quitMistakeRetryBtn = document.getElementById('quitMistakeRetryBtn');
const mistakeRetryQuestion = document.getElementById('mistakeRetryQuestion');
const mistakeRetryOptions = document.getElementById('mistakeRetryOptions');
const mistakeRetryFeedback = document.getElementById('mistakeRetryFeedback');
const mistakeRetryFbTitle = document.getElementById('mistakeRetryFbTitle');
const mistakeRetryFbExplain = document.getElementById('mistakeRetryFbExplain');
const nextMistakeRetryBtn = document.getElementById('nextMistakeRetryBtn');

let mistakeRetryQueue = [];
let mistakeRetryIdx = 0;

function renderMistakes() {
  if (!Array.isArray(progress.mistakes)) progress.mistakes = [];
  const today = getTodayStr();
  const filter = mistakeFilter.value;
  const items = progress.mistakes.filter((m) => {
    if (filter === 'due') return ToeicStorage.isMistakeDueToday(m, today);
    if (filter === 'active') return !m.resolved;
    if (filter === 'resolved') return Boolean(m.resolved);
    return true;
  });

  const dueCount = progress.mistakes.filter((m) => ToeicStorage.isMistakeDueToday(m, today)).length;
  retryMistakesBtn.disabled = dueCount === 0;
  retryMistakesBtn.textContent = `Ôn câu sẵn sàng (${dueCount})`;

  mistakesList.innerHTML = '';
  if (items.length === 0) {
    const emptyMsg = filter === 'due'
      ? '🎉 Không có câu nào cần ôn hôm nay. Các câu đúng 1/2 sẽ tự mở lại vào ngày mai!'
      : 'Không có câu nào trong mục này.';
    mistakesList.innerHTML = `<div class="dash-card"><p class="muted-text" style="margin:0;">${emptyMsg}</p></div>`;
    return;
  }

  items.forEach((m) => {
    const isDue = ToeicStorage.isMistakeDueToday(m, today);
    const card = document.createElement('div');
    card.className = `review-item mistake-card-modern ${m.resolved ? 'correct-item' : 'wrong-item'}`;
    const streak = m.retryCorrectStreak || 0;
    let statusBadgeClass = 'is-due';
    let statusText = '🟢 Sẵn sàng ôn';
    if (m.resolved) {
      statusBadgeClass = 'is-done';
      statusText = '✅ Đã nắm';
    } else if (!isDue && streak >= 1) {
      statusBadgeClass = 'is-wait';
      statusText = '⏳ Đúng 1/2 · hẹn ngày mai';
    }

    card.innerHTML = `
      <div class="mistake-card-top">
        <span class="muted-text mistake-meta">${m.topicTitle || m.topicId || 'Part 5'} • ${m.date || ''}</span>
        <span class="mistake-status-pill ${statusBadgeClass}">${statusText}</span>
      </div>
      <p class="mistake-question">${m.question}</p>
      <p class="muted-text mistake-answer-row">Bạn chọn: <strong>${m.userAnswer}</strong> • Đáp án đúng: <strong>${m.correctAnswer}</strong></p>
      <p class="muted-text mistake-explain"><strong>Giải thích:</strong> ${m.explanation}</p>
    `;

    const actionRow = document.createElement('div');
    actionRow.className = 'mistake-action-row';

    if (isDue) {
      const singleRetryBtn = document.createElement('button');
      singleRetryBtn.type = 'button';
      singleRetryBtn.className = 'btn btn-primary btn-sm';
      singleRetryBtn.textContent = '🎯 Ôn câu này';
      singleRetryBtn.addEventListener('click', () => {
        mistakeRetryQueue = [m];
        mistakeRetryIdx = 0;
        mistakeRetryArea.classList.remove('hidden');
        renderMistakeRetryQuestion();
        mistakeRetryArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      actionRow.appendChild(singleRetryBtn);
    }

    if (!m.resolved) {
      const resolveBtn = document.createElement('button');
      resolveBtn.type = 'button';
      resolveBtn.className = 'btn btn-secondary btn-sm';
      resolveBtn.textContent = '✓ Đã nắm';
      resolveBtn.addEventListener('click', async () => {
        m.resolved = true;
        m.retryCorrectStreak = 2;
        m.pinnedForTomorrow = false;
        try {
          await saveProgress();
          renderMistakes();
          renderDashboard();
          showToast('Đã chuyển sang Đã nắm');
        } catch (_) {
          showToast('Lỗi khi cập nhật trạng thái');
        }
      });
      actionRow.appendChild(resolveBtn);
    }

    const controls = document.createElement('div');
    const hasNote = Boolean((m.reason && m.reason !== 'Đoán đúng') || m.rule);
    controls.className = `mistake-controls${hasNote ? '' : ' hidden'}`;

    const noteToggleBtn = document.createElement('button');
    noteToggleBtn.type = 'button';
    noteToggleBtn.className = 'btn btn-secondary btn-sm';
    noteToggleBtn.textContent = hasNote ? '📝 Sửa ghi chú' : '📝 Ghi chú';
    noteToggleBtn.addEventListener('click', () => {
      controls.classList.toggle('hidden');
    });
    actionRow.appendChild(noteToggleBtn);

    const reasonSelect = document.createElement('select');
    reasonSelect.name = 'mistakeReason';
    ['', 'Thiếu từ vựng', 'Sai ngữ pháp', 'Hiểu sai đề', 'Đoán đúng', 'Hết giờ'].forEach((optVal) => {
      const opt = document.createElement('option');
      opt.value = optVal;
      opt.textContent = optVal || '-- Chọn nguyên nhân --';
      if ((m.reason || '') === optVal) opt.selected = true;
      reasonSelect.appendChild(opt);
    });

    const ruleInput = document.createElement('input');
    ruleInput.type = 'text';
    ruleInput.name = 'mistakeRule';
    ruleInput.placeholder = 'Ghi quy tắc rút ra để lần sau không sai...';
    ruleInput.value = m.rule || '';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-secondary btn-sm';
    saveBtn.textContent = 'Lưu ghi chú';
    saveBtn.addEventListener('click', async () => {
      m.reason = reasonSelect.value;
      m.rule = ruleInput.value.trim();
      try {
        await saveProgress();
        showToast('Đã lưu nguyên nhân & quy tắc');
      } catch (_) {
        showToast('Lỗi khi lưu ghi chú');
      }
    });

    controls.appendChild(reasonSelect);
    controls.appendChild(ruleInput);
    controls.appendChild(saveBtn);
    card.appendChild(actionRow);
    card.appendChild(controls);
    mistakesList.appendChild(card);
  });
}

mistakeFilter.addEventListener('change', renderMistakes);

retryMistakesBtn.addEventListener('click', () => {
  const today = getTodayStr();
  const dueItems = (progress.mistakes || []).filter((m) => ToeicStorage.isMistakeDueToday(m, today));
  if (dueItems.length === 0) return;
  mistakeRetryQueue = dueItems;
  mistakeRetryIdx = 0;
  mistakeRetryArea.classList.remove('hidden');
  renderMistakeRetryQuestion();
});

quitMistakeRetryBtn.addEventListener('click', () => {
  mistakeRetryArea.classList.add('hidden');
  renderMistakes();
  renderDashboard();
});

function renderMistakeRetryQuestion() {
  const m = mistakeRetryQueue[mistakeRetryIdx];
  mistakeRetryCounter.textContent = `Câu ${mistakeRetryIdx + 1}/${mistakeRetryQueue.length}`;
  mistakeRetryQuestion.textContent = m.question;
  mistakeRetryFeedback.classList.add('hidden');
  nextMistakeRetryBtn.classList.add('hidden');
  mistakeRetryOptions.innerHTML = '';

  let answered = false;
  ['A', 'B', 'C', 'D'].forEach((letter) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.innerHTML = `<strong>${letter}.</strong> <span>${m.options[letter]}</span>`;
    btn.addEventListener('click', async () => {
      if (answered) return;
      answered = true;
      const isOk = letter === m.correctAnswer;
      btn.classList.add(isOk ? 'correct' : 'wrong');
      if (!isOk) {
        const rightBtn = Array.from(mistakeRetryOptions.children)[['A', 'B', 'C', 'D'].indexOf(m.correctAnswer)];
        if (rightBtn) rightBtn.classList.add('correct');
      }

      const res = await ToeicStorage.recordAttempt({
        attemptId: genAttemptId(),
        type: 'mistake',
        itemId: m.questionId,
        correct: isOk
      });
      if (res.ok && res.progress) {
        progress = res.progress;
      }
      const updated = (progress.mistakes || []).find((x) => x.id === m.id)
        || (progress.mistakes || []).find((x) => x.questionId === m.questionId && !x.resolved);
      const isResolvedNow = Boolean(updated?.resolved);
      const streakNow = updated?.retryCorrectStreak || 0;

      mistakeRetryFeedback.classList.remove('hidden', 'ok', 'err');
      mistakeRetryFeedback.classList.add(isOk ? 'ok' : 'err');
      mistakeRetryFbTitle.textContent = isOk
        ? (isResolvedNow ? 'Chính xác! Đã đúng ở 2 ngày khác nhau — Đã nắm!' : `Chính xác! (Đúng ${streakNow}/2 — hẹn ngày mai kiểm tra lại)`)
        : `Chưa đúng — Đáp án đúng là ${m.correctAnswer}`;
      mistakeRetryFbExplain.textContent = m.explanation;

      nextMistakeRetryBtn.textContent = mistakeRetryIdx < mistakeRetryQueue.length - 1 ? 'Câu tiếp theo →' : 'Hoàn tất';
      nextMistakeRetryBtn.classList.remove('hidden');
    });
    mistakeRetryOptions.appendChild(btn);
  });
}

nextMistakeRetryBtn.addEventListener('click', () => {
  if (mistakeRetryIdx < mistakeRetryQueue.length - 1) {
    mistakeRetryIdx += 1;
    renderMistakeRetryQuestion();
  } else {
    mistakeRetryArea.classList.add('hidden');
    renderMistakes();
    renderDashboard();
    showToast('Đã hoàn thành lượt ôn lại!');
  }
});

// ---------- MINI TEST CUỐI TUẦN ----------
const minitestHint = document.getElementById('minitestHint');
const minitestStartBox = document.getElementById('minitestStartBox');
const startMinitestBtn = document.getElementById('startMinitestBtn');
const minitestHistory = document.getElementById('minitestHistory');
const minitestQuizArea = document.getElementById('minitestQuizArea');
const mtCounter = document.getElementById('mtCounter');
const mtTimerBadge = document.getElementById('mtTimerBadge');
const mtQuestionText = document.getElementById('mtQuestionText');
const mtOptions = document.getElementById('mtOptions');
const mtPrevBtn = document.getElementById('mtPrevBtn');
const mtNextBtn = document.getElementById('mtNextBtn');
const mtSubmitBtn = document.getElementById('mtSubmitBtn');
const minitestResultBox = document.getElementById('minitestResultBox');
const mtResultScore = document.getElementById('mtResultScore');
const mtResultMeta = document.getElementById('mtResultMeta');
const mtBackBtn = document.getElementById('mtBackBtn');
const mtReviewList = document.getElementById('mtReviewList');

let mtState = null;

function stopMtTimer() {
  if (mtState && mtState.timerId) {
    clearInterval(mtState.timerId);
    mtState.timerId = null;
  }
}

function renderMinitestHome() {
  stopMtTimer();
  minitestStartBox.classList.remove('hidden');
  minitestQuizArea.classList.add('hidden');
  minitestResultBox.classList.add('hidden');

  const studiedIds = Object.keys(progress.grammar || {}).filter((k) => progress.grammar[k]?.attempts > 0);
  if (studiedIds.length > 0) {
    minitestHint.textContent = `Trộn 30 câu từ ${studiedIds.length} chủ điểm bạn đã học. Đạt từ 22/30 trở lên hai lần liên tiếp để qua Giai đoạn 2.`;
  } else {
    minitestHint.textContent = 'Bạn chưa học chủ điểm Part 5 nào nên Mini Test sẽ trộn ngẫu nhiên từ toàn bộ 12 chủ điểm.';
  }

  const tests = progress.miniTests || [];
  minitestHistory.innerHTML = '';
  if (tests.length === 0) {
    minitestHistory.innerHTML = '<p class="muted-text">Chưa có lần làm Mini Test nào.</p>';
    return;
  }

  tests.slice().reverse().forEach((t, i) => {
    const div = document.createElement('div');
    const pass = t.score >= 22;
    div.className = `review-item ${pass ? 'correct-item' : 'wrong-item'}`;
    div.innerHTML = `
      <div class="quiz-progress-row" style="margin-bottom:0;">
        <span>Lần ${tests.length - i} • ${t.date}</span>
        <strong>${t.score}/${t.total} (${t.accuracy}%) ${pass ? '✅ Đạt mốc' : ''}</strong>
      </div>
    `;
    minitestHistory.appendChild(div);
  });
}

startMinitestBtn.addEventListener('click', async () => {
  const studiedIds = Object.keys(progress.grammar || {}).filter((k) => progress.grammar[k]?.attempts > 0);
  try {
    const data = await ToeicStorage.buildMiniTest(studiedIds);
    if (!data.questions || data.questions.length === 0) {
      showToast('Chưa có đủ câu hỏi để tạo Mini Test');
      return;
    }
    mtState = {
      questions: data.questions,
      topicIds: data.topicIds,
      answers: new Array(data.questions.length).fill(null),
      currentIndex: 0,
      secondsLeft: 20 * 60,
      startedAt: Date.now(),
      timerId: null
    };
    minitestStartBox.classList.add('hidden');
    minitestQuizArea.classList.remove('hidden');
    mtTimerBadge.textContent = formatSeconds(mtState.secondsLeft);
    mtState.timerId = setInterval(() => {
      mtState.secondsLeft -= 1;
      mtTimerBadge.textContent = formatSeconds(Math.max(0, mtState.secondsLeft));
      if (mtState.secondsLeft <= 0) {
        stopMtTimer();
        showToast('Hết giờ Mini Test! Tự động nộp bài.');
        finishMinitest(true);
      }
    }, 1000);
    renderMtQuestion();
  } catch (err) {
    showToast('Lỗi tải đề Mini Test');
  }
});

function renderMtQuestion() {
  const idx = mtState.currentIndex;
  const q = mtState.questions[idx];
  const total = mtState.questions.length;
  const chosen = mtState.answers[idx];

  mtCounter.textContent = `Câu ${idx + 1}/${total}`;
  mtQuestionText.textContent = q.question;
  mtOptions.innerHTML = '';

  ['A', 'B', 'C', 'D'].forEach((letter) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    if (chosen === letter) btn.classList.add('selected');
    btn.innerHTML = `<strong>${letter}.</strong> <span>${q.options[letter]}</span>`;
    btn.addEventListener('click', () => {
      mtState.answers[idx] = letter;
      renderMtQuestion();
    });
    mtOptions.appendChild(btn);
  });

  mtPrevBtn.disabled = idx === 0;
  const isLast = idx === total - 1;
  mtNextBtn.classList.toggle('hidden', isLast);
  mtSubmitBtn.classList.toggle('hidden', !isLast);
}

mtPrevBtn.addEventListener('click', () => {
  if (mtState && mtState.currentIndex > 0) {
    mtState.currentIndex -= 1;
    renderMtQuestion();
  }
});

mtNextBtn.addEventListener('click', () => {
  if (mtState && mtState.currentIndex < mtState.questions.length - 1) {
    mtState.currentIndex += 1;
    renderMtQuestion();
  }
});

mtSubmitBtn.addEventListener('click', () => finishMinitest(false));
mtBackBtn.addEventListener('click', renderMinitestHome);

async function finishMinitest(isTimeout = false) {
  if (!mtState) return;
  stopMtTimer();
  minitestQuizArea.classList.add('hidden');
  minitestResultBox.classList.remove('hidden');

  const total = mtState.questions.length;
  let score = 0;
  const today = getTodayStr();
  if (!Array.isArray(progress.mistakes)) progress.mistakes = [];
  if (!Array.isArray(progress.miniTests)) progress.miniTests = [];

  mtReviewList.innerHTML = '';
  const mtFrag = document.createDocumentFragment();

  mtState.questions.forEach((q, idx) => {
    const userAns = mtState.answers[idx];
    const isOk = userAns === q.answer;
    if (isOk) {
      score += 1;
    } else {
      const existsIdx = progress.mistakes.findIndex((m) => m.questionId === q.id && !m.resolved);
      const rec = {
        id: `m-${q.id}-${Date.now()}`,
        topicId: q.topicId,
        topicTitle: q.topicTitle,
        questionId: q.id,
        question: q.question,
        options: q.options,
        userAnswer: userAns || (isTimeout ? 'Hết giờ' : 'Chưa chọn'),
        correctAnswer: q.answer,
        explanation: q.explanation,
        reason: isTimeout && !userAns ? 'Hết giờ' : '',
        rule: '',
        retryCorrectStreak: 0,
        date: today,
        resolved: false
      };
      if (existsIdx >= 0) {
        progress.mistakes[existsIdx] = { ...progress.mistakes[existsIdx], ...rec, id: progress.mistakes[existsIdx].id, retryCorrectStreak: 0 };
      } else {
        progress.mistakes.push(rec);
      }
    }

    const item = document.createElement('div');
    item.className = `review-item ${isOk ? 'correct-item' : 'wrong-item'}`;
    item.innerHTML = `
      <div class="quiz-progress-row" style="margin-bottom:6px;">
        <span>Câu ${idx + 1} (${q.topicTitle || q.topicId})</span>
        <span>${isOk ? '✅ Đúng' : `❌ Bạn chọn: ${userAns || 'Trống'} | Đúng: ${q.answer}`}</span>
      </div>
      <p style="margin:0 0 6px;font-weight:600;">${q.question}</p>
      <p class="muted-text" style="margin:0;"><strong>Giải thích:</strong> ${q.explanation}</p>
    `;
    mtFrag.appendChild(item);
  });
  mtReviewList.appendChild(mtFrag);

  const accuracy = Math.round((score / total) * 100);
  const elapsedSec = Math.round((Date.now() - mtState.startedAt) / 1000);
  progress.miniTests.push({
    date: today,
    score,
    total,
    accuracy,
    elapsedSec,
    topicIds: mtState.topicIds
  });

  mtResultScore.textContent = `${score}/${total} (${accuracy}%)`;
  mtResultMeta.textContent = `Thời gian: ${formatSeconds(elapsedSec)} • ${score >= 22 ? 'Đạt mốc ≥ 22/30!' : 'Cần ≥ 22/30 hai lần liên tiếp để qua Giai đoạn 2.'}`;

  updateStreakOnActivity();
  try {
    await saveProgress();
  } catch (_) {
    showToast('Không thể lưu kết quả Mini Test');
  }
}

// ---------- TRÌNH HỌC THEO PHIÊN (1 CHẠM TỪ HÔM NAY) ----------
const sessionPlayerView = document.getElementById('sessionPlayerView');
const exitSessionBtn = document.getElementById('exitSessionBtn');
const sessionTimerBadge = document.getElementById('sessionTimerBadge');
const sessionProgressBadge = document.getElementById('sessionProgressBadge');
const sessionTimeMilestoneBanner = document.getElementById('sessionTimeMilestoneBanner');
const sessionTimeMilestoneText = document.getElementById('sessionTimeMilestoneText');
const sessionTimeFinishBtn = document.getElementById('sessionTimeFinishBtn');
const sessionTimeDismissBtn = document.getElementById('sessionTimeDismissBtn');
const sessVocabBox = document.getElementById('sessVocabBox');
const sessFlashcard = document.getElementById('sessFlashcard');
const sessCardTopic = document.getElementById('sessCardTopic');
const sessCardBox = document.getElementById('sessCardBox');
const sessCardWord = document.getElementById('sessCardWord');
const sessCardPos = document.getElementById('sessCardPos');
const sessCardHint = document.getElementById('sessCardHint');
const sessCardBack = document.getElementById('sessCardBack');
const sessCardMeaning = document.getElementById('sessCardMeaning');
const sessCardFamily = document.getElementById('sessCardFamily');
const sessCardExEn = document.getElementById('sessCardExEn');
const sessCardExVi = document.getElementById('sessCardExVi');
const sessVocabRevealDock = document.getElementById('sessVocabRevealDock');
const sessVocabGradeDock = document.getElementById('sessVocabGradeDock');
const sessRevealBtn = document.getElementById('sessRevealBtn');
const sessSpeakWordBtn = document.getElementById('sessSpeakWordBtn');
const sessSpeakExBtn = document.getElementById('sessSpeakExBtn');

const sessQuestionBox = document.getElementById('sessQuestionBox');
const sessQLabel = document.getElementById('sessQLabel');
const sessQText = document.getElementById('sessQText');
const sessQOptions = document.getElementById('sessQOptions');
const sessQFeedback = document.getElementById('sessQFeedback');
const sessQFbTitle = document.getElementById('sessQFbTitle');
const sessQFbExplain = document.getElementById('sessQFbExplain');
const sessQNextDock = document.getElementById('sessQNextDock');
const sessQNextBtn = document.getElementById('sessQNextBtn');

const sessDoneBox = document.getElementById('sessDoneBox');
const sessDoneTitle = document.getElementById('sessDoneTitle');
const sessDoneSummary = document.getElementById('sessDoneSummary');
const sessDoneStats = document.getElementById('sessDoneStats');
const sessDonePao = document.getElementById('sessDonePao');
const sessStoryActionWrap = document.getElementById('sessStoryActionWrap');
const sessStoryBtn = document.getElementById('sessStoryBtn');
const sessStoryBox = document.getElementById('sessStoryBox');
const sessStoryCount = document.getElementById('sessStoryCount');
const sessStoryWords = document.getElementById('sessStoryWords');
const sessStoryEn = document.getElementById('sessStoryEn');
const sessStoryVi = document.getElementById('sessStoryVi');
const sessStoryNote = document.getElementById('sessStoryNote');
const sessStorySpeakBtn = document.getElementById('sessStorySpeakBtn');
let sessCurrentStoryEn = '';
const sessFinishBtn = document.getElementById('sessFinishBtn');
const sessMoreBtn = document.getElementById('sessMoreBtn');

let sessRevealed = false;
let sessQAnswered = false;
let sessIsGuessing = false;
let sessRetryUsed = false;
let sessCombo = 0;
let sessLastQuestionId = null;
let sessSpellCurrentWord = '';
let sessRuntime = {
  sessionId: null,
  mode: 'daily',
  elapsedBeforeMs: 0,
  resumedAtMs: 0,
  answeredQuestions: 0,
  correctQuestions: 0,
  vocabRemembered: 0,
  vocabToReview: 0,
  mistakesResolvedInSession: 0,
  milestoneShown: false,
  milestoneDismissed: false,
  studiedVocab: []
};
let dailyGoalCelebratedDate = null;

function getSessionTargetSeconds(mode) {
  if (mode === 'busy') return 5 * 60;
  if (mode === 'boost') return 30 * 60;
  return 0;
}

function getSessionModeLabel(mode) {
  if (mode === 'busy') return 'Chỉ có 5 phút';
  if (mode === 'boost') return 'Tăng tốc 30 phút';
  if (mode === 'one') return 'Làm 1 câu';
  if (mode === 'familiar3') return 'Ôn 3 từ quen';
  return 'Bài học hôm nay';
}

function getCurrentSessionElapsedSeconds() {
  const runningMs = sessRuntime.resumedAtMs ? Math.max(0, Date.now() - sessRuntime.resumedAtMs) : 0;
  return Math.floor((sessRuntime.elapsedBeforeMs + runningMs) / 1000);
}

function updateSessionTimerUI() {
  if (!sessionTimerBadge) return;
  if (sessionPlayerView.classList.contains('hidden')) {
    sessionTimerBadge.classList.add('hidden');
    return;
  }
  const mode = progress.activeSession?.mode || sessRuntime.mode || 'daily';
  const elapsedSec = getCurrentSessionElapsedSeconds();
  const targetSec = getSessionTargetSeconds(mode);
  sessionTimerBadge.classList.remove('hidden');

  if (targetSec > 0) {
    const icon = mode === 'busy' ? '⚡' : '🔥';
    const reached = elapsedSec >= targetSec;
    sessionTimerBadge.textContent = `${icon} ${formatSeconds(elapsedSec)} / ${formatSeconds(targetSec)}`;
    sessionTimerBadge.classList.toggle('done', reached);
    if (reached && !sessRuntime.milestoneShown && !sessRuntime.milestoneDismissed && sessDoneBox.classList.contains('hidden')) {
      sessRuntime.milestoneShown = true;
      if (progress.activeSession) {
        progress.activeSession.milestoneShown = true;
        progress.activeSession.elapsedMs = getCurrentSessionElapsedSeconds() * 1000;
        ToeicStorage.saveProgress(progress).catch(() => {});
      }
      if (sessionTimeMilestoneText) {
        sessionTimeMilestoneText.textContent = mode === 'busy'
          ? '🎉 Chúc mừng! Bạn đã học đủ 5 phút rồi — bấm để kết thúc ngay hoặc làm nốt câu này.'
          : '🔥 Chúc mừng! Bạn đã học đủ 30 phút Tăng tốc rồi — bấm để kết thúc hoặc làm tiếp!';
      }
      if (sessionTimeMilestoneBanner) sessionTimeMilestoneBanner.classList.remove('hidden');
    }
  } else {
    sessionTimerBadge.classList.remove('done');
    sessionTimerBadge.textContent = `⏱ ${formatSeconds(elapsedSec)}`;
  }
}

function setSessionNextBtnState(btn, isLast, normalText) {
  if (!btn) return;
  btn.textContent = isLast ? '🎉 Hoàn thành & Chúc mừng (Enter) →' : normalText;
  btn.classList.toggle('btn-primary', !isLast);
  btn.classList.toggle('btn-success', isLast);
}

function recordSessionStudiedVocab(v) {
  if (!v || !v.word) return;
  if (!Array.isArray(sessRuntime.studiedVocab)) sessRuntime.studiedVocab = [];
  const key = String(v.word).trim().toLowerCase();
  if (!sessRuntime.studiedVocab.some((x) => x.word.toLowerCase() === key)) {
    sessRuntime.studiedVocab.push({
      id: v.id,
      word: v.word,
      meaning: v.meaning,
      pos: v.pos,
      exampleEn: v.exampleEn,
      exampleVi: v.exampleVi
    });
  }
  if (progress?.activeSession) {
    progress.activeSession.studiedVocab = sessRuntime.studiedVocab;
  }
}

function getSessionStoryWords() {
  if (Array.isArray(sessRuntime.studiedVocab) && sessRuntime.studiedVocab.length > 0) {
    return sessRuntime.studiedVocab.slice(0, 25);
  }
  const today = getTodayStr();
  const out = [];
  const seen = new Set();
  if (progress?.vocab && Array.isArray(vocabList)) {
    for (const v of vocabList) {
      const st = progress.vocab[v.id];
      if (st && st.lastReviewed === today && !seen.has(v.word.toLowerCase())) {
        seen.add(v.word.toLowerCase());
        out.push({
          id: v.id,
          word: v.word,
          meaning: v.meaning,
          pos: v.pos,
          exampleEn: v.exampleEn,
          exampleVi: v.exampleVi
        });
        if (out.length >= 25) break;
      }
    }
  }
  return out;
}

function renderStoryHighlightedHtml(text, words) {
  let html = escapeHtml(text || '');
  const sorted = [...words].sort((a, b) => b.word.length - a.word.length);
  for (const w of sorted) {
    const escaped = String(w.word || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!escaped) continue;
    const re = new RegExp(`\\b(${escaped}[a-z]*)\\b`, 'gi');
    html = html.replace(re, '<mark class="story-word-hl">$1</mark>');
  }
  return html;
}

if (sessStoryBtn) {
  sessStoryBtn.addEventListener('click', async () => {
    const words = getSessionStoryWords();
    if (!words.length) {
      showToast('Chưa có từ vựng nào trong phiên để ghép.');
      return;
    }
    sessStoryBtn.disabled = true;
    sessStoryBtn.textContent = `⏳ Đang ghép ${words.length} từ thành đoạn văn...`;
    try {
      const res = await ToeicStorage.generateSessionStory(words);
      if (!res || !res.ok) {
        showToast(res?.error || 'Không thể tạo đoạn văn lúc này.');
        sessStoryBtn.disabled = false;
        sessStoryBtn.textContent = `📖 AI ghép ${words.length} từ thành đoạn văn`;
        return;
      }
      sessCurrentStoryEn = res.en || '';
      if (sessStoryCount) sessStoryCount.textContent = String(words.length);
      if (sessStoryWords) {
        sessStoryWords.innerHTML = words.map((w) => `<span class="sess-story-word-pill">${escapeHtml(w.word)}</span>`).join('');
      }
      if (sessStoryEn) sessStoryEn.innerHTML = renderStoryHighlightedHtml(res.en, words);
      if (sessStoryVi) sessStoryVi.textContent = res.vi || '';
      if (sessStoryNote) {
        if (res.note) {
          sessStoryNote.textContent = res.note;
          sessStoryNote.classList.remove('hidden');
        } else {
          sessStoryNote.classList.add('hidden');
        }
      }
      if (sessStoryBox) sessStoryBox.classList.remove('hidden');
      sessStoryBtn.textContent = '🔄 Tạo đoạn văn khác';
      sessStoryBtn.disabled = false;
    } catch (_) {
      showToast('Lỗi khi ghép đoạn văn.');
      sessStoryBtn.disabled = false;
      sessStoryBtn.textContent = `📖 AI ghép ${words.length} từ thành đoạn văn`;
    }
  });
}

if (sessStorySpeakBtn) {
  sessStorySpeakBtn.addEventListener('click', () => {
    if (sessCurrentStoryEn) speakEn(sessCurrentStoryEn);
  });
}

function showSessionCompletionScreen(modeOverride) {
  const mode = modeOverride || progress.activeSession?.mode || sessRuntime.mode || 'daily';
  if (sessRuntime.resumedAtMs) {
    sessRuntime.elapsedBeforeMs += Math.max(0, Date.now() - sessRuntime.resumedAtMs);
    sessRuntime.resumedAtMs = 0;
  }
  const sessionSec = getCurrentSessionElapsedSeconds();
  stopFocusTracking(true);
  sessVocabBox.classList.add('hidden');
  sessQuestionBox.classList.add('hidden');
  if (sessSpellBox) sessSpellBox.classList.add('hidden');
  if (sessionTimeMilestoneBanner) sessionTimeMilestoneBanner.classList.add('hidden');
  sessDoneBox.classList.remove('hidden');
  sessionProgressBadge.textContent = '🎉 Hoàn thành';
  if (sessStoryBox) sessStoryBox.classList.add('hidden');
  sessCurrentStoryEn = '';
  const storyWords = getSessionStoryWords();
  if (sessStoryActionWrap && sessStoryBtn) {
    sessStoryActionWrap.classList.toggle('hidden', storyWords.length === 0);
    sessStoryBtn.disabled = false;
    sessStoryBtn.textContent = `📖 AI ghép ${storyWords.length} từ thành đoạn văn`;
  }
  if (sessionTimerBadge) {
    sessionTimerBadge.classList.add('done');
  }

  const modeLabel = getSessionModeLabel(mode);
  if (sessDoneTitle) {
    sessDoneTitle.textContent = mode === 'busy'
      ? '🎉 Chúc mừng! Xong bài nhanh 5 phút!'
      : mode === 'boost'
        ? '🔥 Chúc mừng! Xong Tăng tốc 30 phút!'
        : '🎉 Chúc mừng! Hoàn thành lượt học!';
  }

  const today = getTodayStr();
  const realSecToday = progress.dailyStats?.date === today ? (progress.dailyStats?.realSecondsToday || 0) : 0;
  const minsToday = Math.floor(realSecToday / 60);
  const streakDays = progress.streak?.current || 1;
  sessDoneSummary.textContent = `Hoàn thành "${modeLabel}" trong ${formatSeconds(sessionSec)} • Hôm nay: ${minsToday}/30 phút • Chuỗi: ${streakDays} ngày`;

  if (sessDoneStats) {
    const pills = [];
    if (sessRuntime.vocabRemembered > 0 || sessRuntime.vocabToReview > 0) {
      pills.push(`<span class="sess-done-pill">✅ Nhớ tốt: ${sessRuntime.vocabRemembered} từ</span>`);
      if (sessRuntime.vocabToReview > 0) {
        pills.push(`<span class="sess-done-pill">🔁 Cần ôn lại: ${sessRuntime.vocabToReview} từ</span>`);
      }
    }
    if (sessRuntime.answeredQuestions > 0) {
      const acc = Math.round((sessRuntime.correctQuestions / sessRuntime.answeredQuestions) * 100);
      pills.push(`<span class="sess-done-pill">🎯 Đúng ${sessRuntime.correctQuestions}/${sessRuntime.answeredQuestions} câu (${acc}%)</span>`);
    }
    if (sessRuntime.mistakesResolvedInSession > 0) {
      pills.push(`<span class="sess-done-pill">🧹 Sửa xong ${sessRuntime.mistakesResolvedInSession} lỗi cũ</span>`);
    }
    sessDoneStats.innerHTML = pills.join('');
    sessDoneStats.classList.toggle('hidden', pills.length === 0);
  }

  if (sessDonePao) {
    const acc = sessRuntime.answeredQuestions > 0
      ? Math.round((sessRuntime.correctQuestions / sessRuntime.answeredQuestions) * 100)
      : 100;
    let paoMsg = `🐼 Pao: Tuyệt lắm! Bạn vừa giữ vững chuỗi ${streakDays} ngày — mỗi ngày một chút là lên 600+ thôi~`;
    if (sessRuntime.mistakesResolvedInSession > 0) {
      paoMsg = `🐼 Pao: Quá đỉnh! Bạn vừa dọn sạch ${sessRuntime.mistakesResolvedInSession} câu trong Sổ lỗi hôm nay luôn đó!`;
    } else if (acc >= 85 && sessRuntime.vocabToReview === 0) {
      paoMsg = '🐼 Pao: Phong độ xuất sắc! Bạn nhớ rất chắc và trả lời cực chuẩn trong lượt này~';
    } else if (sessRuntime.vocabToReview > 0) {
      paoMsg = `🐼 Pao: Làm tốt lắm! ${sessRuntime.vocabToReview} từ còn phân vân mình đã xếp lịch để mai bạn gặp lại nhé~`;
    }
    sessDonePao.textContent = paoMsg;
    sessDonePao.classList.remove('hidden');
  }

  showToast(`🎉 Chúc mừng! Hoàn thành "${modeLabel}"!`);
}

const sessVocabExtraHint = document.getElementById('sessVocabExtraHint');
const sessComboBadge = document.getElementById('sessComboBadge');
const sessGuessBtn = document.getElementById('sessGuessBtn');
const sessRevealExplainBtn = document.getElementById('sessRevealExplainBtn');
const sessPinMistakeBtn = document.getElementById('sessPinMistakeBtn');

const sessSpellBox = document.getElementById('sessSpellBox');
const sessSpellPos = document.getElementById('sessSpellPos');
const sessSpellMeaning = document.getElementById('sessSpellMeaning');
const sessSpellImgWrap = document.getElementById('sessSpellImgWrap');
const sessSpellImg = document.getElementById('sessSpellImg');
const sessSpellHint = document.getElementById('sessSpellHint');
const sessSpellSpeakBtn = document.getElementById('sessSpellSpeakBtn');
const sessSpellInput = document.getElementById('sessSpellInput');
const sessSpellCheckBtn = document.getElementById('sessSpellCheckBtn');
const sessSpellFeedback = document.getElementById('sessSpellFeedback');
const sessSpellFbTitle = document.getElementById('sessSpellFbTitle');
const sessSpellFbDetail = document.getElementById('sessSpellFbDetail');
const sessSpellNextDock = document.getElementById('sessSpellNextDock');
const sessSpellNextBtn = document.getElementById('sessSpellNextBtn');
let sessSpellAnswered = false;

function maskWordHint(word) {
  const clean = String(word || '').trim();
  const letters = clean.split('').map((ch, idx) => {
    if (ch === ' ' || ch === '-') return ch;
    if (idx === 0 || idx === clean.length - 1) return ch;
    return '_';
  });
  return `${letters.join(' ')} (${clean.replace(/[\s-]/g, '').length} chữ)`;
}

function buildClozeItem(v, allVocab) {
  if (!v?.exampleEn) return null;
  const escaped = v.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${escaped}\\b`, 'i');
  if (!re.test(v.exampleEn)) return null;
  const masked = v.exampleEn.replace(re, '_______');
  const pool = allVocab.filter((x) => x.id !== v.id && x.word.toLowerCase() !== v.word.toLowerCase());
  const samePos = pool.filter((x) => x.pos === v.pos);
  const distractors = (samePos.length >= 3 ? samePos : pool)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map((x) => x.word);
  if (distractors.length < 3) return null;
  const choices = [v.word, ...distractors].sort(() => Math.random() - 0.5);
  const letters = ['A', 'B', 'C', 'D'];
  const options = {};
  let answer = 'A';
  choices.forEach((w, i) => {
    options[letters[i]] = w;
    if (w === v.word) answer = letters[i];
  });
  return {
    type: 'vocab_cloze',
    id: `cloze-${v.id}`,
    data: {
      topicTitle: `Điền từ TOEIC • ${v.topic}`,
      question: masked,
      options,
      answer,
      explanation: `${v.word} ${v.ipaUs || ''}: ${v.meaning}. (${v.exampleVi || ''})`,
    },
  };
}

function injectRecallCheckpoints(items, allVocab) {
  const out = [];
  let vocabBatch = [];
  const flushBatch = () => {
    if (vocabBatch.length < 3) {
      vocabBatch = [];
      return;
    }
    const spellTarget = vocabBatch[0].data;
    out.push({ type: 'vocab_spell', id: `spell-${spellTarget.id}`, data: spellTarget });
    const clozeCandidate = vocabBatch.slice(1).map((x) => buildClozeItem(x.data, allVocab)).find(Boolean)
      || buildClozeItem(spellTarget, allVocab);
    if (clozeCandidate) out.push(clozeCandidate);
    vocabBatch = [];
  };

  for (const it of items) {
    out.push(it);
    if (it.type === 'vocab') {
      vocabBatch.push(it);
      if (vocabBatch.length === 5) flushBatch();
    } else if (vocabBatch.length > 0) {
      flushBatch();
    }
  }
  if (vocabBatch.length > 0) flushBatch();
  return out;
}

async function startGuidedSession(mode = 'daily', forceNew = false) {
  try {
    const data = await ToeicStorage.startSession(mode, forceNew, vocabList);
    if (!data || !data.activeSession) {
      showToast('Không thể mở bài học hôm nay');
      return;
    }
    if (!data.resumed && Array.isArray(data.activeSession.items)) {
      data.activeSession.items = injectRecallCheckpoints(data.activeSession.items, vocabList);
      progress.activeSession = data.activeSession;
      await ToeicStorage.saveProgress(progress);
    } else {
      progress.activeSession = data.activeSession;
    }
    if (!data.activeSession.items || data.activeSession.items.length === 0) {
      showToast('Hiện không có mục nào cần học thêm!');
      return;
    }

    const activeSess = data.activeSession;
    sessRuntime = {
      sessionId: activeSess.id,
      mode: activeSess.mode || mode || 'daily',
      elapsedBeforeMs: Number(activeSess.elapsedMs || 0),
      resumedAtMs: Date.now(),
      answeredQuestions: Number(activeSess.answeredQuestions || 0),
      correctQuestions: Number(activeSess.correctQuestions || 0),
      vocabRemembered: Number(activeSess.vocabRemembered || 0),
      vocabToReview: Number(activeSess.vocabToReview || 0),
      mistakesResolvedInSession: Number(activeSess.mistakesResolvedInSession || 0),
      milestoneShown: Boolean(activeSess.milestoneShown),
      milestoneDismissed: Boolean(activeSess.milestoneDismissed),
      studiedVocab: Array.isArray(activeSess.studiedVocab) ? [...activeSess.studiedVocab] : []
    };
    if (sessionTimeMilestoneBanner) {
      if (sessRuntime.milestoneShown && !sessRuntime.milestoneDismissed && getSessionTargetSeconds(sessRuntime.mode) > 0) {
        sessionTimeMilestoneBanner.classList.remove('hidden');
      } else {
        sessionTimeMilestoneBanner.classList.add('hidden');
      }
    }

    tabDashboard.classList.add('hidden');
    sessionPlayerView.classList.remove('hidden');
    startFocusTracking();
    updateSessionTimerUI();
    renderSessionItem();
  } catch (err) {
    showToast('Lỗi khi mở bài học');
  }
}

function renderSessionItem() {
  const sess = progress.activeSession;
  if (!sess || sess.currentIndex >= sess.items.length) {
    const finishedMode = sess?.mode || sessRuntime.mode;
    if (progress.activeSession) {
      progress.activeSession = null;
      ToeicStorage.saveProgress(progress).catch(() => {});
    }
    showSessionCompletionScreen(finishedMode);
    return;
  }

  sessDoneBox.classList.add('hidden');
  const item = sess.items[sess.currentIndex];
  sessionProgressBadge.textContent = `Mục ${sess.currentIndex + 1}/${sess.items.length}`;

  if (item.type === 'vocab_spell' && sessSpellBox) {
    sessVocabBox.classList.add('hidden');
    sessQuestionBox.classList.add('hidden');
    sessSpellBox.classList.remove('hidden');
    const v = item.data;
    sessSpellAnswered = false;
    sessSpellCurrentWord = v.word || '';
    sessSpellPos.textContent = `(${v.pos})`;
    sessSpellMeaning.textContent = v.meaning;
    sessSpellHint.textContent = maskWordHint(v.word);
    // Ẩn ảnh minh họa khi đang tự nhớ/gõ từ để tránh lộ đáp án nếu ảnh có chữ; sẽ mở lại sau khi bấm Kiểm tra
    sessSpellImg.removeAttribute('src');
    sessSpellImgWrap.classList.add('hidden');
    sessSpellInput.value = '';
    sessSpellInput.disabled = false;
    sessSpellCheckBtn.disabled = false;
    sessSpellFeedback.classList.add('hidden');
    sessSpellFeedback.classList.remove('ok', 'err');
    sessSpellNextDock.classList.add('hidden');
    return;
  }

  if (item.type === 'vocab') {
    if (sessSpellBox) sessSpellBox.classList.add('hidden');
    sessQuestionBox.classList.add('hidden');
    sessVocabBox.classList.remove('hidden');
    const v = item.data;
    sessCardTopic.textContent = v.topic;
    sessCardBox.textContent = v.isNew ? 'Từ mới' : `Hộp ${v.box || 1}`;
    sessCardWord.textContent = v.word;
    sessCardPos.textContent = `(${v.pos})`;
    sessCardMeaning.textContent = v.meaning;
    sessCardFamily.textContent = v.wordFamily;
    sessCardExEn.textContent = v.exampleEn;
    sessCardExVi.textContent = v.exampleVi;
    renderVocabExtras(v, {
      ipaId: 'sessCardIpa',
      imageWrapId: 'sessCardImageWrap',
      imageId: 'sessCardImage',
      collocBlockId: 'sessCardCollocBlock',
      collocListId: 'sessCardCollocs',
      mnemonicPanelId: 'sessMnemonicPanel',
      mnemonicToggleId: 'sessMnemonicToggleBtn',
      mnemonicContentId: 'sessMnemonicContent',
    });
    setupSentencePractice(v, {
      panelId: 'sessSentencePanel',
      toggleId: 'sessSentenceToggleBtn',
      bodyId: 'sessSentenceBody',
      inputId: 'sessSentenceInput',
      checkBtnId: 'sessSentenceCheckBtn',
      feedbackId: 'sessSentenceFeedback',
    });

    const previews = ToeicStorage.previewAnkiIntervals(progress.vocab?.[v.id]);
    document.getElementById('sessAnkiAgain').textContent = formatIntervalLabel(previews.again);
    document.getElementById('sessAnkiHard').textContent = formatIntervalLabel(previews.hard);
    document.getElementById('sessAnkiGood').textContent = formatIntervalLabel(previews.good);
    document.getElementById('sessAnkiEasy').textContent = formatIntervalLabel(previews.easy);

    sessRevealed = false;
    sessCardBack.classList.add('hidden');
    sessCardHint.classList.remove('hidden');
    sessVocabRevealDock.classList.remove('hidden');
    sessVocabGradeDock.classList.add('hidden');

    if (sessVocabExtraHint) {
      if ((item.sessionForgetCount || 0) >= 2) {
        sessVocabExtraHint.classList.remove('hidden');
        sessVocabExtraHint.innerHTML = `<strong>💡 Gợi ý nhớ nhanh (quên 2 lần):</strong> Họ từ: <em>${v.wordFamily}</em><br/><span class="muted-text">${v.exampleEn}</span>`;
      } else {
        sessVocabExtraHint.classList.add('hidden');
      }
    }

    if (progress.settings?.autoSpeak) {
      speakEn(v.word);
    } else {
      prefetchWordAudio(v.word);
    }
  } else {
    if (sessSpellBox) sessSpellBox.classList.add('hidden');
    sessVocabBox.classList.add('hidden');
    sessQuestionBox.classList.remove('hidden');
    const q = item.data;
    sessQAnswered = false;
    sessIsGuessing = false;
    sessRetryUsed = Boolean(item.retryUsed);
    if (sessGuessBtn) {
      sessGuessBtn.classList.toggle('hidden', item.type === 'vocab_cloze');
      sessGuessBtn.classList.remove('active-guess');
      sessGuessBtn.textContent = '🤔 Mình đang đoán';
    }
    if (sessComboBadge) {
      sessComboBadge.classList.toggle('hidden', item.type === 'vocab_cloze' || sessCombo < 5 || sessCombo % 5 !== 0);
    }
    sessQFeedback.classList.add('hidden');
    const sessQFbExtras = document.getElementById('sessQFbExtras');
    if (sessQFbExtras) sessQFbExtras.classList.add('hidden');
    sessQNextDock.classList.add('hidden');
    if (sessRevealExplainBtn) sessRevealExplainBtn.classList.add('hidden');
    if (sessPinMistakeBtn) {
      sessPinMistakeBtn.classList.add('hidden');
      sessPinMistakeBtn.classList.remove('is-pinned');
      sessPinMistakeBtn.disabled = false;
    }

    sessQLabel.textContent = item.type === 'mistake'
      ? `Sổ lỗi • ${q.topicTitle || 'Part 5'}`
      : item.type === 'vocab_cloze'
        ? `🧠 ${q.topicTitle}`
        : `Part 5 • ${q.topicTitle || ''}`;
    sessQText.textContent = q.question;
    sessQOptions.innerHTML = '';

    const correctLetter = item.type === 'mistake' ? q.correctAnswer : q.answer;

    ['A', 'B', 'C', 'D'].forEach((letter, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.innerHTML = `<strong>${letter}.</strong> <span>${q.options[letter]}</span>`;
      btn.addEventListener('click', () => handleSessionQuestionChoice(letter, correctLetter, item, idx));
      sessQOptions.appendChild(btn);
    });
  }
}

function revealSessionVocab() {
  if (sessRevealed) return;
  sessRevealed = true;
  sessCardBack.classList.remove('hidden');
  sessCardHint.classList.add('hidden');
  sessVocabRevealDock.classList.add('hidden');
  sessVocabGradeDock.classList.remove('hidden');
}

let isGradingSessionVocab = false;

async function gradeSessionVocab(rating = 'good') {
  const sess = progress.activeSession;
  if (!sess || isGradingSessionVocab) return;
  isGradingSessionVocab = true;
  const gradeBtns = document.querySelectorAll('[data-anki]');
  gradeBtns.forEach((b) => { b.disabled = true; });
  const item = sess.items[sess.currentIndex];
  const nextIndex = sess.currentIndex + 1;

  // Nếu bấm Quên (1m) hoặc Khó (10m) ở thẻ đang học, xếp lại thẻ vào cuối/sau ít nhất 2 mục trong phiên
  const curState = progress.vocab?.[item.id]?.state || 'learning';
  const shouldRequeue = (rating === 'again' || (rating === 'hard' && curState !== 'review')) && (item.sessionRequeues || 0) < 2;

  if (rating === 'again') {
    sessRuntime.vocabToReview += 1;
  } else {
    sessRuntime.vocabRemembered += 1;
  }
  if (progress.activeSession) {
    progress.activeSession.vocabRemembered = sessRuntime.vocabRemembered;
    progress.activeSession.vocabToReview = sessRuntime.vocabToReview;
  }
  recordSessionStudiedVocab(item.data);

  try {
    const data = await ToeicStorage.recordAttempt({
      attemptId: genAttemptId(),
      type: 'vocab',
      itemId: item.id,
      rating,
      correct: rating !== 'again',
      sessionId: sess.id,
      itemIndex: sess.currentIndex,
      nextIndex: shouldRequeue ? nextIndex : nextIndex
    });
    if (data.ok && data.progress) progress = data.progress;

    if (shouldRequeue && progress.activeSession) {
      const copy = {
        ...item,
        sessionForgetCount: (item.sessionForgetCount || 0) + (rating === 'again' ? 1 : 0),
        sessionRequeues: (item.sessionRequeues || 0) + 1
      };
      const insertAt = Math.min(progress.activeSession.items.length, nextIndex + 2);
      progress.activeSession.items.splice(insertAt, 0, copy);
      await ToeicStorage.saveProgress(progress);
    }
  } catch (_) {
    showToast('Lỗi lưu lượt học');
  } finally {
    isGradingSessionVocab = false;
    gradeBtns.forEach((b) => { b.disabled = false; });
  }
  renderSessionItem();
}

async function handleSessionQuestionChoice(letter, correctLetter, item, btnIdx) {
  if (sessQAnswered) return;
  const q = item.data;
  const isOk = letter === correctLetter;
  const btns = Array.from(sessQOptions.children);

  if (item.type === 'vocab_cloze') {
    sessQAnswered = true;
    const sess = progress.activeSession;
    const nextIndex = sess ? sess.currentIndex + 1 : 0;
    const isLastItem = !sess || nextIndex >= sess.items.length;

    sessRuntime.answeredQuestions += 1;
    if (isOk) sessRuntime.correctQuestions += 1;

    btns.forEach((b, i) => {
      b.disabled = true;
      const optLetter = ['A', 'B', 'C', 'D'][i];
      if (optLetter === correctLetter) b.classList.add('correct');
      else if (i === btnIdx && !isOk) b.classList.add('wrong');
    });

    sessQFeedback.classList.remove('hidden', 'ok', 'err');
    sessQFeedback.classList.add(isOk ? 'ok' : 'err');
    sessQFbTitle.textContent = isOk
      ? (isLastItem ? 'Chính xác! 🎉 (Câu cuối — bấm bên dưới để hoàn thành!)' : 'Chính xác! 🎉')
      : `Chưa đúng — Đáp án là ${correctLetter}. ${q.options[correctLetter]}${isLastItem ? ' (Câu cuối)' : ''}`;
    sessQFbExplain.textContent = q.explanation || '';
    setSessionNextBtnState(sessQNextBtn, isLastItem, 'Câu tiếp (Enter) →');
    sessQNextDock.classList.remove('hidden');

    if (sess) {
      sess.currentIndex = nextIndex;
      sess.answeredQuestions = sessRuntime.answeredQuestions;
      sess.correctQuestions = sessRuntime.correctQuestions;
      if (isLastItem) {
        progress.activeSession = null;
      }
      await ToeicStorage.saveProgress(progress);
      window.dispatchEvent(new window.CustomEvent('toeic:study-activity'));
    }
    return;
  }

  // Cho tự sửa 1 lần khi chọn sai lần đầu (trước khi hiện đáp án)
  if (!isOk && !sessRetryUsed) {
    sessRetryUsed = true;
    item.retryUsed = true;
    sessCombo = 0;
    btns[btnIdx].classList.add('wrong');
    btns[btnIdx].disabled = true;
    sessQFeedback.classList.remove('hidden', 'ok', 'err');
    sessQFeedback.classList.add('err');
    sessQFbTitle.textContent = 'Chưa đúng — Thử tự sửa lại 1 lần!';
    sessQFbExplain.textContent = 'Gợi ý: Hãy nhìn kỹ từ đứng ngay trước và ngay sau chỗ trống (_______) để xác định loại từ, thì hoặc dấu hiệu ngữ pháp.';
    if (sessRevealExplainBtn) sessRevealExplainBtn.classList.remove('hidden');

    // Ghi nhận kết quả lần đầu (first_try sai) ngay
    await ToeicStorage.recordAttempt({
      attemptId: genAttemptId(),
      type: item.type,
      itemId: item.id,
      correct: false,
      guessing: sessIsGuessing,
      selfCorrected: false,
      userAnswer: letter,
      topicId: q.topicId,
      topicTitle: q.topicTitle,
      skillTag: q.skillTag || q.topicId,
      question: q.question,
      options: q.options,
      correctAnswer: correctLetter,
      explanation: q.explanation,
      sessionId: progress.activeSession?.id,
      itemIndex: progress.activeSession?.currentIndex
    });
    await ToeicStorage.saveProgress(progress);
    return;
  }

  sessQAnswered = true;
  if (sessRevealExplainBtn) sessRevealExplainBtn.classList.add('hidden');
  btns[btnIdx].classList.add(isOk ? 'correct' : 'wrong');
  if (!isOk) {
    const rightIdx = ['A', 'B', 'C', 'D'].indexOf(correctLetter);
    if (btns[rightIdx]) btns[rightIdx].classList.add('correct');
  }

  if (isOk && !sessRetryUsed && !sessIsGuessing) {
    sessCombo += 1;
    if (sessCombo >= 5 && sessCombo % 5 === 0 && sessComboBadge) {
      sessComboBadge.classList.remove('hidden');
    }
  } else {
    sessCombo = 0;
  }

  const sess = progress.activeSession;
  const nextIndex = sess.currentIndex + 1;
  const isLastItem = nextIndex >= sess.items.length;

  sessRuntime.answeredQuestions += 1;
  if (isOk) sessRuntime.correctQuestions += 1;
  sess.answeredQuestions = sessRuntime.answeredQuestions;
  sess.correctQuestions = sessRuntime.correctQuestions;

  const wasMistakeActive = item.type === 'mistake'
    && (progress.mistakes || []).some((m) => m.questionId === item.id && !m.resolved);

  try {
    const data = await ToeicStorage.recordAttempt({
      attemptId: genAttemptId(),
      type: item.type,
      itemId: item.id,
      correct: isOk,
      guessing: sessIsGuessing,
      selfCorrected: sessRetryUsed && isOk,
      userAnswer: letter,
      topicId: q.topicId,
      topicTitle: q.topicTitle,
      skillTag: q.skillTag || q.topicId,
      question: q.question,
      options: q.options,
      correctAnswer: correctLetter,
      explanation: q.explanation,
      sessionId: sess.id,
      itemIndex: sess.currentIndex,
      nextIndex
    });
    if (data.ok && data.progress) progress = data.progress;
    if (wasMistakeActive && (progress.mistakes || []).some((m) => m.questionId === item.id && m.resolved)) {
      sessRuntime.mistakesResolvedInSession += 1;
      if (progress.activeSession) {
        progress.activeSession.mistakesResolvedInSession = sessRuntime.mistakesResolvedInSession;
      }
    }
  } catch (_) {
    showToast('Lỗi lưu câu trả lời');
  }

  sessQFeedback.classList.remove('hidden', 'ok', 'err');
  sessQFeedback.classList.add(isOk ? 'ok' : 'err');
  if (isOk && sessRetryUsed) {
    sessQFbTitle.textContent = sessIsGuessing
      ? 'Chính xác sau khi tự sửa (đã lưu vào Sổ lỗi để ôn lại)!'
      : 'Chính xác sau khi tự sửa!';
  } else if (isOk && sessIsGuessing) {
    sessQFbTitle.textContent = 'Đúng (nhưng bạn đánh dấu đang đoán — đã lưu để ôn lại!)';
  } else {
    sessQFbTitle.textContent = isOk ? 'Chính xác!' : `Chưa đúng — Đáp án đúng là ${correctLetter}`;
  }
  if (isLastItem) {
    sessQFbTitle.textContent += ' • Đã xong câu cuối!';
  }
  sessQFbExplain.textContent = q.explanation;
  if (window.GrammarUI) {
    window.GrammarUI.renderHighlightedQuestion(sessQText, q.question, q.feedback?.anchors);
    window.GrammarUI.renderFeedbackExtras(document.getElementById('sessQFbExtras'), q);
  }
  sessLastQuestionId = item.id;
  if (sessPinMistakeBtn && (!isOk || sessIsGuessing || sessRetryUsed)) {
    sessPinMistakeBtn.classList.remove('hidden', 'is-pinned');
    sessPinMistakeBtn.disabled = false;
    sessPinMistakeBtn.textContent = '📌 Mai hỏi lại mình câu này';
  }
  setSessionNextBtnState(sessQNextBtn, isLastItem, 'Câu tiếp (Enter) →');
  sessQNextDock.classList.remove('hidden');
}

if (sessGuessBtn) {
  sessGuessBtn.addEventListener('click', () => {
    if (sessQAnswered) return;
    sessIsGuessing = !sessIsGuessing;
    sessGuessBtn.classList.toggle('active-guess', sessIsGuessing);
    sessGuessBtn.textContent = sessIsGuessing ? '🤔 Đang đoán (Đã đánh dấu)' : '🤔 Mình đang đoán';
  });
}

if (sessRevealExplainBtn) {
  sessRevealExplainBtn.addEventListener('click', async () => {
    const sess = progress.activeSession;
    if (!sess || sessQAnswered) return;
    const item = sess.items[sess.currentIndex];
    const q = item.data;
    const correctLetter = item.type === 'mistake' ? q.correctAnswer : q.answer;
    sessQAnswered = true;
    sessRevealExplainBtn.classList.add('hidden');
    const rightIdx = ['A', 'B', 'C', 'D'].indexOf(correctLetter);
    if (sessQOptions.children[rightIdx]) sessQOptions.children[rightIdx].classList.add('correct');
    sessQFbTitle.textContent = `Đáp án đúng là ${correctLetter}`;
    sessQFbExplain.textContent = q.explanation;
    sessRuntime.answeredQuestions += 1;
    sess.currentIndex += 1;
    const isLastItem = sess.currentIndex >= sess.items.length;
    if (isLastItem) {
      sessQFbTitle.textContent += ' • Đã xong câu cuối!';
      progress.activeSession = null;
    }
    sessLastQuestionId = item.id;
    await ToeicStorage.saveProgress(progress);
    if (sessPinMistakeBtn) {
      sessPinMistakeBtn.classList.remove('hidden', 'is-pinned');
      sessPinMistakeBtn.disabled = false;
      sessPinMistakeBtn.textContent = '📌 Mai hỏi lại mình câu này';
    }
    setSessionNextBtnState(sessQNextBtn, isLastItem, 'Câu tiếp (Enter) →');
    sessQNextDock.classList.remove('hidden');
  });
}

if (sessPinMistakeBtn) {
  sessPinMistakeBtn.addEventListener('click', async () => {
    if (!sessLastQuestionId) return;
    if (!Array.isArray(progress.mistakes)) progress.mistakes = [];
    let m = progress.mistakes.find((x) => x.questionId === sessLastQuestionId && !x.resolved);
    if (!m) {
      const existingAny = progress.mistakes.find((x) => x.questionId === sessLastQuestionId);
      if (existingAny) {
        existingAny.resolved = false;
        existingAny.pinnedForTomorrow = true;
        m = existingAny;
      } else {
        const sessItems = progress.activeSession?.items || [];
        const matched = sessItems.find((it) => it.id === sessLastQuestionId);
        const q = matched?.data;
        if (q) {
          m = {
            id: `m-${sessLastQuestionId}-${Date.now()}`,
            topicId: q.topicId || 'grammar',
            topicTitle: q.topicTitle || 'Part 5',
            questionId: sessLastQuestionId,
            question: q.question,
            options: q.options,
            userAnswer: 'Ghim ôn lại',
            correctAnswer: q.correctAnswer || q.answer,
            explanation: q.explanation || '',
            reason: 'Tự ghim để ôn lại',
            rule: '',
            retryCorrectStreak: 0,
            date: getTodayStr(),
            resolved: false,
            pinnedForTomorrow: true
          };
          progress.mistakes.push(m);
        }
      }
    } else {
      m.pinnedForTomorrow = true;
    }

    sessPinMistakeBtn.textContent = '✅ Đã ghim cho ngày mai';
    sessPinMistakeBtn.classList.add('is-pinned');
    sessPinMistakeBtn.disabled = true;
    showToast('Đã ghim câu này vào đầu bài ngày mai!');
    await ToeicStorage.saveProgress(progress);
  });
}

document.getElementById('startDailyBtn').addEventListener('click', () => {
  const nextMode = document.getElementById('startDailyBtn').dataset.nextMode || 'one';
  if (nextMode === 'resume') startGuidedSession('daily', false);
  else startGuidedSession(nextMode, true);
});
document.getElementById('startBusyBtn').addEventListener('click', () => startGuidedSession('busy', true));
document.getElementById('startBoostBtn').addEventListener('click', () => startGuidedSession('boost', true));
const startOneBtn = document.getElementById('startOneBtn');
if (startOneBtn) startOneBtn.addEventListener('click', () => startGuidedSession('one', true));
const heroPaoPill = document.getElementById('heroPaoPill');
if (heroPaoPill) {
  heroPaoPill.addEventListener('click', () => {
    const petCard = document.getElementById('petCard');
    if (petCard) petCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}
exitSessionBtn.addEventListener('click', () => {
  if (sessRuntime.resumedAtMs) {
    sessRuntime.elapsedBeforeMs += Math.max(0, Date.now() - sessRuntime.resumedAtMs);
    sessRuntime.resumedAtMs = 0;
  }
  if (progress.activeSession) {
    progress.activeSession.elapsedMs = sessRuntime.elapsedBeforeMs;
    ToeicStorage.saveProgress(progress).catch(() => {});
  }
  stopFocusTracking(true);
  sessionPlayerView.classList.add('hidden');
  switchTab('dashboard');
});
if (sessionTimeFinishBtn) {
  sessionTimeFinishBtn.addEventListener('click', async () => {
    const mode = progress.activeSession?.mode || sessRuntime.mode || 'daily';
    if (progress.activeSession) {
      progress.activeSession = null;
      await ToeicStorage.saveProgress(progress);
    }
    showSessionCompletionScreen(mode);
  });
}
if (sessionTimeDismissBtn) {
  sessionTimeDismissBtn.addEventListener('click', () => {
    sessRuntime.milestoneDismissed = true;
    if (progress.activeSession) {
      progress.activeSession.milestoneDismissed = true;
      ToeicStorage.saveProgress(progress).catch(() => {});
    }
    if (sessionTimeMilestoneBanner) sessionTimeMilestoneBanner.classList.add('hidden');
  });
}
sessFlashcard.addEventListener('click', revealSessionVocab);
sessRevealBtn.addEventListener('click', revealSessionVocab);
document.querySelectorAll('[data-anki]').forEach((btn) => {
  btn.addEventListener('click', () => gradeSessionVocab(btn.dataset.anki));
});
if (sessSpeakWordBtn) {
  sessSpeakWordBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = progress.activeSession?.items?.[progress.activeSession.currentIndex];
    if (item?.data?.word) speakEn(item.data.word);
  });
}
if (sessSpeakExBtn) {
  sessSpeakExBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = progress.activeSession?.items?.[progress.activeSession.currentIndex];
    if (item?.data?.exampleEn) speakEn(item.data.exampleEn);
  });
}

async function checkSessionSpell() {
  if (sessSpellAnswered) return;
  const sess = progress.activeSession;
  const item = sess?.items?.[sess.currentIndex];
  if (!item || item.type !== 'vocab_spell') return;
  const v = item.data;
  const typed = (sessSpellInput.value || '').trim().toLowerCase();
  if (!typed) {
    sessSpellInput.focus();
    return;
  }
  sessSpellAnswered = true;
  sessSpellInput.disabled = true;
  sessSpellCheckBtn.disabled = true;
  const isOk = typed === v.word.trim().toLowerCase();
  sessRuntime.answeredQuestions += 1;
  if (isOk) sessRuntime.correctQuestions += 1;
  const nextIndex = sess.currentIndex + 1;
  const isLastItem = nextIndex >= sess.items.length;

  sess.currentIndex = nextIndex;
  sess.answeredQuestions = sessRuntime.answeredQuestions;
  sess.correctQuestions = sessRuntime.correctQuestions;
  if (isLastItem) {
    progress.activeSession = null;
  }
  await ToeicStorage.saveProgress(progress);
  window.dispatchEvent(new window.CustomEvent('toeic:study-activity'));

  const imgSrc = v.mnemonic?.image || '';
  if (imgSrc) {
    sessSpellImg.src = imgSrc;
    sessSpellImgWrap.classList.remove('hidden');
  }
  sessSpellFeedback.classList.remove('hidden', 'ok', 'err');
  sessSpellFeedback.classList.add(isOk ? 'ok' : 'err');
  sessSpellFbTitle.textContent = isOk
    ? `Chính xác! (${v.word})${isLastItem ? ' • Câu cuối!' : ''}`
    : `Chưa đúng — Đáp án: ${v.word}${isLastItem ? ' (Câu cuối)' : ''}`;
  sessSpellFbDetail.textContent = `${v.ipaUs || ''} • ${v.meaning}`;
  setSessionNextBtnState(sessSpellNextBtn, isLastItem, 'Tiếp tục (Enter) →');
  sessSpellNextDock.classList.remove('hidden');
  speakEn(v.word);
}

if (sessSpellSpeakBtn) {
  sessSpellSpeakBtn.addEventListener('click', () => {
    const word = sessSpellCurrentWord || progress.activeSession?.items?.[progress.activeSession.currentIndex]?.data?.word;
    if (word) speakEn(word);
  });
}
if (sessSpellCheckBtn) sessSpellCheckBtn.addEventListener('click', checkSessionSpell);
if (sessSpellInput) {
  sessSpellInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!sessSpellAnswered) checkSessionSpell();
      else if (sessSpellNextBtn) sessSpellNextBtn.click();
    }
  });
}
if (sessSpellNextBtn) {
  sessSpellNextBtn.addEventListener('click', () => {
    if (!progress.activeSession || progress.activeSession.currentIndex >= progress.activeSession.items.length) {
      showSessionCompletionScreen();
      return;
    }
    renderSessionItem();
  });
}

// Đồng hồ tập trung 30:00 dùng chung realSecondsToday & tự dừng khi xuống nền
let focusTimerId = null;
let activeTimeBlock = null;
let lastFlushMs = 0;
const focusClockEl = document.getElementById('focusClock');
const focusToggleBtn = document.getElementById('focusToggleBtn');
const focusResetBtn = document.getElementById('focusResetBtn');

function getDeviceTag() {
  let tag = localStorage.getItem('toeic_device_tag');
  if (!tag) {
    tag = Math.random().toString(36).slice(2, 7);
    localStorage.setItem('toeic_device_tag', tag);
  }
  return tag;
}

function flushActiveTimeBlock() {
  if (!activeTimeBlock) return;
  const now = Date.now();
  if (now <= activeTimeBlock.startMs) return;
  activeTimeBlock.endMs = now;
  progress = ToeicStorage.recordTimeBlock({ ...activeTimeBlock });
  lastFlushMs = now;
}

function startFocusTracking() {
  if (focusTimerId) return;
  const now = Date.now();
  const today = getTodayStr();
  const initialSec = progress.dailyStats?.date === today ? (progress.dailyStats?.realSecondsToday || 0) : 0;
  if (initialSec >= 1800) dailyGoalCelebratedDate = today;
  if (!sessionPlayerView.classList.contains('hidden') && sessDoneBox.classList.contains('hidden') && !sessRuntime.resumedAtMs) {
    sessRuntime.resumedAtMs = now;
  }
  activeTimeBlock = {
    blockId: `blk-${getDeviceTag()}-${now}`,
    date: today,
    startMs: now,
    endMs: now
  };
  lastFlushMs = now;
  if (focusToggleBtn) focusToggleBtn.textContent = 'Tạm dừng';

  focusTimerId = setInterval(() => {
    if (document.hidden) return;
    const curNow = Date.now();
    const curToday = getTodayStr();
    if (activeTimeBlock && activeTimeBlock.date !== curToday) {
      flushActiveTimeBlock();
      activeTimeBlock = {
        blockId: `blk-${getDeviceTag()}-${curNow}`,
        date: curToday,
        startMs: curNow,
        endMs: curNow
      };
      lastFlushMs = curNow;
    }
    const liveDeltaSec = activeTimeBlock ? Math.floor((curNow - activeTimeBlock.startMs) / 1000) : 0;
    const baseSec = (progress.dailyStats?.date === curToday ? (progress.dailyStats?.realSecondsToday || 0) : 0);
    // Tính ước lượng trực tiếp trước khi flush
    const committedBlockSec = activeTimeBlock && lastFlushMs > activeTimeBlock.startMs ? Math.floor((lastFlushMs - activeTimeBlock.startMs) / 1000) : 0;
    const totalTodaySec = baseSec + Math.max(0, liveDeltaSec - committedBlockSec);
    const displaySec = Math.max(0, 30 * 60 - totalTodaySec);
    if (focusClockEl) focusClockEl.textContent = formatSeconds(displaySec);

    if (totalTodaySec >= 1800 && dailyGoalCelebratedDate !== curToday) {
      dailyGoalCelebratedDate = curToday;
      showToast('🎉 Chúc mừng! Bạn đã đạt mục tiêu 30 phút học hôm nay!');
    }

    updateSessionTimerUI();

    if (curNow - lastFlushMs >= 10000) {
      flushActiveTimeBlock();
      renderDashboard();
    }
  }, 1000);
}

function stopFocusTracking(shouldSync = false) {
  if (focusTimerId) {
    clearInterval(focusTimerId);
    focusTimerId = null;
  }
  if (sessRuntime.resumedAtMs) {
    sessRuntime.elapsedBeforeMs += Math.max(0, Date.now() - sessRuntime.resumedAtMs);
    sessRuntime.resumedAtMs = 0;
  }
  flushActiveTimeBlock();
  if (progress.activeSession) {
    progress.activeSession.elapsedMs = sessRuntime.elapsedBeforeMs;
    progress.activeSession.milestoneShown = sessRuntime.milestoneShown;
    progress.activeSession.milestoneDismissed = sessRuntime.milestoneDismissed;
    ToeicStorage.saveProgress(progress).catch(() => {});
  }
  activeTimeBlock = null;
  if (focusToggleBtn) focusToggleBtn.textContent = 'Bật 30p';
  renderDashboard();
  if (shouldSync && ToeicStorage.getServerUrl()) {
    ToeicStorage.syncPendingNow().then((r) => {
      if (r.ok && r.progress) {
        progress = r.progress;
        renderDashboard();
      }
    }).catch(() => {});
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && focusTimerId) {
    stopFocusTracking(false);
  } else if (!document.hidden && !sessionPlayerView.classList.contains('hidden') && sessDoneBox.classList.contains('hidden')) {
    startFocusTracking();
  }
});
window.addEventListener('pagehide', () => {
  if (focusTimerId) stopFocusTracking(false);
});

if (focusToggleBtn && focusResetBtn && focusClockEl) {
  focusToggleBtn.addEventListener('click', () => {
    if (focusTimerId) {
      stopFocusTracking(true);
    } else {
      startFocusTracking();
    }
  });
  focusResetBtn.addEventListener('click', () => {
    stopFocusTracking(false);
    showToast('Đồng hồ luôn đồng bộ theo tổng phút thực hôm nay.');
  });
}
sessQNextBtn.addEventListener('click', renderSessionItem);
sessFinishBtn.addEventListener('click', () => {
  stopFocusTracking(true);
  sessionPlayerView.classList.add('hidden');
  switchTab('dashboard');
});
sessMoreBtn.addEventListener('click', () => startGuidedSession('daily', true));

// ---------- PHÍM TẮT PC ----------
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  // 1. Đang ở Session Player
  if (!sessionPlayerView.classList.contains('hidden')) {
    if (!sessVocabBox.classList.contains('hidden')) {
      const ankiMap = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
      if (e.code === 'Space') {
        e.preventDefault();
        revealSessionVocab();
      } else if (sessRevealed && ankiMap[e.key]) {
        gradeSessionVocab(ankiMap[e.key]);
      }
    } else if (!sessQuestionBox.classList.contains('hidden')) {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0 && !sessQAnswered) {
        const btn = sessQOptions.children[idx];
        if (btn) btn.click();
      } else if (e.key === 'Enter' && sessQAnswered) {
        e.preventDefault();
        renderSessionItem();
      }
    } else if (sessSpellBox && !sessSpellBox.classList.contains('hidden')) {
      if (e.key === 'Enter' && sessSpellAnswered && sessSpellNextBtn) {
        e.preventDefault();
        sessSpellNextBtn.click();
      }
    }
    return;
  }

  // 2. Đang ở Dashboard
  if (!tabDashboard.classList.contains('hidden')) {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('startDailyBtn').click();
    }
    return;
  }

  // 3. Đang ở Flashcard
  if (!tabVocab.classList.contains('hidden') && currentCard) {
    const ankiMap = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
    if (e.code === 'Space') {
      e.preventDefault();
      revealCard();
    } else if (isRevealed && ankiMap[e.key]) {
      gradeCurrentCard(ankiMap[e.key]);
    }
    return;
  }

  // 4. Đang ở Part 5 quiz
  if (!tabGrammar.classList.contains('hidden') && !quizArea.classList.contains('hidden')) {
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx >= 0) {
      const btn = quizOptions.children[idx];
      if (btn) btn.click();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!nextQuestionBtn.classList.contains('hidden')) nextQuestionBtn.click();
      else if (!submitQuizBtn.classList.contains('hidden')) submitQuizBtn.click();
    }
    return;
  }

  // 5. Đang ở Mini Test quiz
  if (!tabMinitest.classList.contains('hidden') && !minitestQuizArea.classList.contains('hidden')) {
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx >= 0) {
      const btn = mtOptions.children[idx];
      if (btn) btn.click();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!mtNextBtn.classList.contains('hidden')) mtNextBtn.click();
      else if (!mtSubmitBtn.classList.contains('hidden')) mtSubmitBtn.click();
    }
  }
});

// ---------- STUDY COMPANION (BẠN ĐỒNG HÀNH HỌC TẬP) ----------
const petCard = document.getElementById('petCard');
const petDisabledBar = document.getElementById('petDisabledBar');
const petEmoji = document.getElementById('petEmoji');
const petNameTitle = document.getElementById('petNameTitle');
const petXpBadge = document.getElementById('petXpBadge');
const petXpBar = document.getElementById('petXpBar');
const petSubText = document.getElementById('petSubText');
const petManageBtn = document.getElementById('petManageBtn');
const petManagePanel = document.getElementById('petManagePanel');
const petDoneActions = document.getElementById('petDoneActions');
const petNewEggBtn = document.getElementById('petNewEggBtn');
const petRenameInput = document.getElementById('petRenameInput');
const petRenameBtn = document.getElementById('petRenameBtn');
const petSpeciesSelect = document.getElementById('petSpeciesSelect');
const petSwitchSpeciesBtn = document.getElementById('petSwitchSpeciesBtn');
const petCollectionBox = document.getElementById('petCollectionBox');
const petToggleEnableBtn = document.getElementById('petToggleEnableBtn');
const petRestoreBtn = document.getElementById('petRestoreBtn');

let lastRenderedPetXp = null;

function renderPetCard() {
  if (!progress || !window.ToeicPet || !petCard) return;
  const st = ToeicPet.computePetState(progress, getTodayStr());

  petCard.classList.toggle('hidden', !st.enabled);
  if (petDisabledBar) petDisabledBar.classList.toggle('hidden', st.enabled);
  if (!st.enabled) return;

  if (st.displayHtml) {
    petEmoji.innerHTML = st.displayHtml;
  } else {
    petEmoji.textContent = st.displayEmoji;
  }
  const heroPaoEmojiEl = document.getElementById('heroPaoEmoji');
  const heroPaoNameEl = document.getElementById('heroPaoName');
  if (heroPaoEmojiEl) {
    if (st.displayHtml) heroPaoEmojiEl.innerHTML = st.displayHtml;
    else heroPaoEmojiEl.textContent = st.displayEmoji;
  }
  if (heroPaoNameEl) {
    heroPaoNameEl.textContent = (st.stage === 'egg' || st.stage === 'crack') ? 'Trứng' : (st.current.name || 'Pao');
  }
  if (lastRenderedPetXp !== null && st.totalXp > lastRenderedPetXp) {
    petEmoji.classList.add('bounce');
    setTimeout(() => petEmoji.classList.remove('bounce'), 450);
  }
  lastRenderedPetXp = st.totalXp;

  petNameTitle.textContent = (st.stage === 'egg' || st.stage === 'crack') ? st.stageLabel : `${st.current.name} (${st.stageLabel})`;
  petXpBadge.textContent = `${st.totalXp}/${st.nextTarget} XP`;

  const span = Math.max(1, st.nextTarget - st.prevFloor);
  const pct = st.stage === 'completed' ? 100 : Math.min(100, Math.round(((st.totalXp - st.prevFloor) / span) * 100));
  petXpBar.style.width = `${pct}%`;

  if (st.isSleeping) {
    petSubText.textContent = 'Mừng bạn quay lại! Trả lời 1 câu để bạn đồng hành thức dậy nhé.';
  } else if (st.stage === 'completed') {
    petSubText.textContent = `Đồng hành ${st.stats.daysStudied} ngày • ${st.stats.newQuestions} câu mới • ${st.stats.mistakesFixed} lỗi đã sửa`;
  } else {
    const need = Math.max(0, st.nextTarget - st.totalXp);
    petSubText.textContent = `Còn ${need} XP lên cấp • Hôm nay: +${st.todayXp}/65 XP`;
  }

  petDoneActions.classList.toggle('hidden', st.stage !== 'completed');

  if (petSpeciesSelect && petSpeciesSelect.options.length === 0) {
    ToeicPet.PET_CONFIG.species.forEach((sp) => {
      const opt = document.createElement('option');
      opt.value = sp.id;
      opt.textContent = `${sp.emoji} ${sp.name}`;
      petSpeciesSelect.appendChild(opt);
    });
  }
  if (petSpeciesSelect) petSpeciesSelect.value = st.current.species;
  if (petRenameInput && document.activeElement !== petRenameInput) {
    petRenameInput.value = st.current.name || '';
  }

  if (petCollectionBox) {
    if (st.collection.length === 0) {
      petCollectionBox.textContent = 'Bộ sưu tập: Chưa có bạn đồng hành nào hoàn thành hành trình (1.000 XP).';
    } else {
      petCollectionBox.innerHTML = '<strong>Bộ sưu tập:</strong> ' + st.collection
        .map((c) => `${ToeicPet.getSpeciesMeta(c.species).emoji} ${c.name} (${c.daysStudied} ngày)`)
        .join(' • ');
    }
  }
}

if (petManageBtn) {
  petManageBtn.addEventListener('click', () => {
    petManagePanel.classList.toggle('hidden');
  });
}

if (petRenameBtn) {
  petRenameBtn.addEventListener('click', async () => {
    const name = (petRenameInput.value || '').trim();
    if (!name) return;
    ToeicPet.ensurePetProfile(progress).current.name = name;
    await saveProgress();
    renderPetCard();
    showToast(`Đã đổi tên thành ${name}`);
  });
}

if (petSwitchSpeciesBtn) {
  petSwitchSpeciesBtn.addEventListener('click', async () => {
    const sp = ToeicPet.getSpeciesMeta(petSpeciesSelect.value);
    const prof = ToeicPet.ensurePetProfile(progress);
    prof.current.species = sp.id;
    await saveProgress();
    renderPetCard();
    showToast(`Đã đổi sang ${sp.emoji} ${sp.name} (giữ nguyên XP!)`);
  });
}

if (petNewEggBtn) {
  petNewEggBtn.addEventListener('click', async () => {
    const st = ToeicPet.computePetState(progress, getTodayStr());
    if (st.stage !== 'completed') return;
    const prof = ToeicPet.ensurePetProfile(progress);
    if (!prof.collection.some((c) => c.id === prof.current.id)) {
      prof.collection.push({
        id: prof.current.id,
        species: prof.current.species,
        name: prof.current.name,
        daysStudied: st.stats.daysStudied,
        newQuestions: st.stats.newQuestions,
        mistakesFixed: st.stats.mistakesFixed,
        completedAt: new Date().toISOString()
      });
    }
    const nextSp = ToeicPet.pickRandomSpecies();
    prof.current = {
      id: `pet-${Date.now()}`,
      species: nextSp.id,
      name: nextSp.defaultNick,
      startedAt: new Date().toISOString()
    };
    await saveProgress();
    renderPetCard();
    showToast('Đã lưu vào Bộ sưu tập và nhận Trứng mới!');
  });
}

if (petToggleEnableBtn) {
  petToggleEnableBtn.addEventListener('click', async () => {
    ToeicPet.ensurePetProfile(progress).enabled = false;
    petManagePanel.classList.add('hidden');
    await saveProgress();
    renderPetCard();
  });
}

if (petRestoreBtn) {
  petRestoreBtn.addEventListener('click', async () => {
    ToeicPet.ensurePetProfile(progress).enabled = true;
    await saveProgress();
    renderPetCard();
  });
}

// ---------- ĐỒNG BỘ WI-FI VỚI PC ----------
const pcUrlInput = document.getElementById('pcUrlInput');
const testPcConnBtn = document.getElementById('testPcConnBtn');
const syncNowBtn = document.getElementById('syncNowBtn');
const autoDetectPcBtn = document.getElementById('autoDetectPcBtn');
const syncStatusText = document.getElementById('syncStatusText');
const toggleSyncCardBtn = document.getElementById('toggleSyncCardBtn');
const pcSyncBody = document.getElementById('pcSyncBody');
const exportBackupBtn = document.getElementById('exportBackupBtn');
const importBackupBtn = document.getElementById('importBackupBtn');
const importBackupInput = document.getElementById('importBackupInput');
const cloudProfileBanner = document.getElementById('cloudProfileBanner');
const syncCompactSummary = document.getElementById('syncCompactSummary');
const cloudSyncStatusText = document.getElementById('cloudSyncStatusText');
const syncCloudNowBtn = document.getElementById('syncCloudNowBtn');
const headerProfilePill = document.getElementById('headerProfilePill');

if (headerProfilePill) {
  headerProfilePill.addEventListener('click', () => {
    if (pcSyncBody && toggleSyncCardBtn) {
      pcSyncBody.classList.remove('hidden');
      toggleSyncCardBtn.setAttribute('aria-expanded', 'true');
      toggleSyncCardBtn.textContent = 'Thu gọn';
    }
    const card = document.getElementById('pcSyncCard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function formatProfileLabel(id) {
  if (id === 'ha') return 'Hà';
  if (id === 'nhung') return 'Nhung';
  return id || '';
}

function updateCloudSyncUI(statusMsg = '', syncState = '') {
  const profile = ToeicStorage.getCloudProfile();
  const label = formatProfileLabel(profile);
  if (headerProfilePill) {
    if (!profile) {
      headerProfilePill.textContent = '☁️ Chọn tên';
    } else if (syncState === 'syncing') {
      headerProfilePill.textContent = `⏳ ${label}`;
    } else if (syncState === 'error') {
      headerProfilePill.textContent = `⚠️ ${label}`;
    } else if (syncState === 'ok' || ToeicStorage.getLastCloudSyncAt()) {
      headerProfilePill.textContent = `✅ ${label}`;
    } else {
      headerProfilePill.textContent = `☁️ ${label}`;
    }
    headerProfilePill.classList.toggle('is-active-profile', Boolean(profile));
    headerProfilePill.classList.toggle('is-sync-ok', syncState === 'ok');
    headerProfilePill.classList.toggle('is-sync-err', syncState === 'error');
  }
  if (cloudProfileBanner) {
    cloudProfileBanner.classList.toggle('hidden', Boolean(profile));
  }
  document.querySelectorAll('.cloud-profile-pick').forEach((btn) => {
    const active = btn.dataset.cloudProfile === profile;
    btn.classList.toggle('is-active-profile', active);
  });
  const lastAt = ToeicStorage.getLastCloudSyncAt();
  const timeText = lastAt ? new Date(lastAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
  if (syncCompactSummary) {
    if (!profile) {
      syncCompactSummary.textContent = 'Chưa chọn hồ sơ (Hà / Nhung) • Tự lưu trên máy';
    } else if (syncState === 'error') {
      syncCompactSummary.textContent = `⚠️ ${label}: ${statusMsg || 'Đồng bộ thất bại'}`;
    } else if (syncState === 'ok') {
      syncCompactSummary.textContent = `✅ ${label} • Đã đồng bộ lúc ${timeText || 'vừa xong'}`;
    } else {
      syncCompactSummary.textContent = `☁️ Hồ sơ: ${label}` + (statusMsg ? ` • ${statusMsg}` : (timeText ? ` • Đã đồng bộ lúc ${timeText}` : ' • Tự đồng bộ 24/7'));
    }
  }
  if (cloudSyncStatusText) {
    if (!profile) {
      cloudSyncStatusText.textContent = 'Chọn Hà hoặc Nhung để tự đồng bộ giữa Android, iPhone và Web.';
    } else if (syncState === 'error') {
      cloudSyncStatusText.textContent = `⚠️ Lỗi đồng bộ (${label}): ${statusMsg || 'Không kết nối được Cloud'}`;
    } else if (syncState === 'ok') {
      cloudSyncStatusText.textContent = `✅ Đã đồng bộ hồ sơ ${label} lúc ${timeText || 'vừa xong'}.`;
    } else {
      cloudSyncStatusText.textContent = `Đang dùng hồ sơ ${label}` + (statusMsg ? ` • ${statusMsg}` : (timeText ? ` • Đồng bộ gần nhất: ${timeText}` : ''));
    }
  }
}

let lastCloudToastAt = 0;
let suppressNextCloudToast = false;

window.addEventListener('toeic:cloud-sync', (e) => {
  const detail = e?.detail;
  if (!detail) return;
  if (detail.syncing) {
    updateCloudSyncUI('Đang đồng bộ...', 'syncing');
    return;
  }
  if (detail.ok) {
    if (detail.progress) progress = detail.progress;
    updateCloudSyncUI('Đã đồng bộ xong', 'ok');
    if (!suppressNextCloudToast && Date.now() - lastCloudToastAt > 20000) {
      lastCloudToastAt = Date.now();
      showToast(`✅ Đã đồng bộ ${formatProfileLabel(detail.profileId)} lên Cloud`);
    }
  } else {
    updateCloudSyncUI(detail.error || 'Lỗi đồng bộ', 'error');
    if (!suppressNextCloudToast && Date.now() - lastCloudToastAt > 12000) {
      lastCloudToastAt = Date.now();
      showToast(`⚠️ Chưa đồng bộ được: ${detail.error || 'Kiểm tra lại mạng'}`);
    }
  }
  suppressNextCloudToast = false;
});

async function runCloudSync(profileOverride = null, silent = false) {
  updateCloudSyncUI('Đang đồng bộ...', 'syncing');
  suppressNextCloudToast = true;
  const res = await ToeicStorage.syncCloudNow(profileOverride);
  if (res.ok) {
    if (res.progress) progress = res.progress;
    ToeicStorage.publishBuddyStatus(progress).catch(() => {});
    renderDashboard();
    renderMistakes();
    renderVocabView();
    renderBuddyCard().catch(() => {});
    updateCloudSyncUI('Đã đồng bộ xong', 'ok');
    lastCloudToastAt = Date.now();
    if (!silent) showToast(`✅ Đã đồng bộ xong hồ sơ ${formatProfileLabel(res.profileId)}!`);
  } else {
    updateCloudSyncUI(res.error, 'error');
    lastCloudToastAt = Date.now();
    showToast(`⚠️ Đồng bộ thất bại: ${res.error}`);
  }
}

async function renderBuddyCard() {
  const card = document.getElementById('buddyCard');
  const titleEl = document.getElementById('buddyTitle');
  const statsEl = document.getElementById('buddyStatsText');
  const cheerBanner = document.getElementById('buddyCheerBanner');
  const cheerText = document.getElementById('buddyCheerText');
  if (!card || !titleEl || !statsEl) return;

  const myProfile = ToeicStorage.getCloudProfile();
  if (myProfile !== 'ha' && myProfile !== 'nhung') {
    card.classList.add('hidden');
    return;
  }
  card.classList.remove('hidden');
  const partnerLabel = myProfile === 'ha' ? 'Nhung' : 'Hà';
  titleEl.textContent = `Bạn học cùng: ${partnerLabel}`;

  const data = await ToeicStorage.fetchBuddyStatus();
  if (!data || !data.buddy) {
    statsEl.textContent = `${partnerLabel} chưa đồng bộ hôm nay.`;
  } else {
    const mins = data.buddy.todayMinutes || 0;
    const st = data.buddy.streak || 0;
    statsEl.textContent = `Hôm nay: ${mins} phút • 🔥 Chuỗi ${st} ngày`;
  }
  if (cheerBanner && cheerText) {
    if (data?.cheer?.message) {
      cheerText.textContent = `💌 ${partnerLabel}: "${data.cheer.message}"`;
      cheerBanner.classList.remove('hidden');
    } else {
      cheerBanner.classList.add('hidden');
    }
  }
}

const sendBuddyCheerBtn = document.getElementById('sendBuddyCheerBtn');
if (sendBuddyCheerBtn) {
  sendBuddyCheerBtn.addEventListener('click', async () => {
    sendBuddyCheerBtn.disabled = true;
    const res = await ToeicStorage.sendBuddyCheer();
    sendBuddyCheerBtn.disabled = false;
    showToast(res.ok ? 'Đã gửi lời cổ vũ!' : 'Không gửi được lời cổ vũ');
  });
}

const dismissCheerBtn = document.getElementById('dismissCheerBtn');
if (dismissCheerBtn) {
  dismissCheerBtn.addEventListener('click', async () => {
    const banner = document.getElementById('buddyCheerBanner');
    if (banner) banner.classList.add('hidden');
    await ToeicStorage.clearBuddyCheer();
  });
}

const geminiKeyInput = document.getElementById('geminiKeyInput');
const saveGeminiKeyBtn = document.getElementById('saveGeminiKeyBtn');
if (geminiKeyInput) {
  geminiKeyInput.value = ToeicStorage.getGeminiKey();
}
if (saveGeminiKeyBtn && geminiKeyInput) {
  saveGeminiKeyBtn.addEventListener('click', () => {
    ToeicStorage.setGeminiKey(geminiKeyInput.value);
    showToast(geminiKeyInput.value.trim() ? 'Đã lưu Gemini API Key!' : 'Đã xóa Gemini API Key');
  });
}

// ---------- TRỢ LÝ PAO COACH (GIAI ĐOẠN 1) ----------
const paoCoachFab = document.getElementById('paoCoachFab');
const paoCoachModal = document.getElementById('paoCoachModal');
const closePaoCoachBtn = document.getElementById('closePaoCoachBtn');
const paoCoachOutput = document.getElementById('paoCoachOutput');
const coachStubbornWordsBtn = document.getElementById('coachStubbornWordsBtn');
const coachTrapPart5Btn = document.getElementById('coachTrapPart5Btn');
const coachWeeklyPlanBtn = document.getElementById('coachWeeklyPlanBtn');
const paoCoachQuickAction = document.getElementById('paoCoachQuickAction');
const paoCoachJumpBtn = document.getElementById('paoCoachJumpBtn');
let paoCoachJumpTarget = 'dashboard';

if (paoCoachJumpBtn && paoCoachModal) {
  paoCoachJumpBtn.addEventListener('click', () => {
    paoCoachModal.classList.add('hidden');
    switchTab(paoCoachJumpTarget || 'dashboard');
  });
}

if (paoCoachFab && paoCoachModal) {
  paoCoachFab.addEventListener('click', () => {
    paoCoachModal.classList.remove('hidden');
  });
}
if (closePaoCoachBtn && paoCoachModal) {
  closePaoCoachBtn.addEventListener('click', () => {
    paoCoachModal.classList.add('hidden');
  });
}
if (paoCoachModal) {
  paoCoachModal.addEventListener('click', (e) => {
    if (e.target === paoCoachModal) paoCoachModal.classList.add('hidden');
  });
}

async function runPaoCoach(mode) {
  if (!paoCoachOutput || !progress) return;
  if (paoCoachQuickAction) paoCoachQuickAction.classList.add('hidden');

  const showJump = (tab, label) => {
    if (!paoCoachQuickAction || !paoCoachJumpBtn) return;
    paoCoachJumpTarget = tab;
    paoCoachJumpBtn.textContent = label;
    paoCoachQuickAction.classList.remove('hidden');
  };

  if (mode === 'stubborn') {
    const stubborn = Object.entries(progress.vocab || {})
      .filter(([, r]) => (r.wrongCount || 0) > 0 || (r.box || 1) <= 2)
      .sort((a, b) => (b[1].wrongCount || 0) - (a[1].wrongCount || 0) || (a[1].box || 1) - (b[1].box || 1))
      .slice(0, 4)
      .map(([id, r]) => {
        const w = vocabList.find((v) => v.id === id);
        return w ? { word: w.word, meaning: w.meaningVi || w.meaning || '', mnemonic: w.mnemonic || '', wrong: r.wrongCount || 0, box: r.box || 1 } : null;
      })
      .filter(Boolean);

    if (stubborn.length === 0) {
      paoCoachOutput.textContent = '🎉 Hiện chưa có từ nào bị sai nhiều ở Hộp 1–2! Bạn cứ học tiếp từ mới hôm nay nhé.';
      return;
    }

    const localLines = stubborn.map((s) => `• ${s.word} (${s.meaning}) — Hộp ${s.box}${s.mnemonic ? ` • Mẹo: ${s.mnemonic}` : ''}`).join('\n');
    paoCoachOutput.textContent = `🧠 Top từ cần chú ý nhất của bạn:\n${localLines}`;
    showJump('vocab', '👉 Ôn Flashcard ngay →');
    return;
  }

  if (mode === 'traps') {
    const today = getTodayStr();
    const dueMistakes = (progress.mistakes || []).filter((m) => ToeicStorage.isMistakeDueToday(m, today));
    if (dueMistakes.length === 0) {
      paoCoachOutput.textContent = '✅ Hôm nay bạn không còn câu Part 5 nào cần làm lại!';
      return;
    }
    const topicCounts = {};
    dueMistakes.forEach((m) => {
      const t = m.topicTitle || m.topicId || 'Part 5';
      topicCounts[t] = (topicCounts[t] || 0) + 1;
    });
    const topTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const sample = dueMistakes[0];
    paoCoachOutput.textContent = `🎯 Bạn đang có ${dueMistakes.length} câu cần làm lại, nhiều nhất ở:\n${topTopics.map(([t, c]) => `• ${t}: ${c} câu`).join('\n')}\n\nVí dụ câu cần chú ý:\n"${sample.question}"\n→ Bạn chọn: ${sample.userAnswer} | Đúng: ${sample.correctAnswer}`;
    showJump('mistakes', '👉 Vào mục Cần ôn ngay →');
    return;
  }

  // mode === 'plan'
  const totalVocab = vocabList.length || 600;
  let mastered = 0;
  Object.values(progress.vocab || {}).forEach((r) => {
    if ((r.box || 1) >= 4) mastered += 1;
  });
  const masteredPct = Math.round((mastered / totalVocab) * 100);
  const weakTopics = (grammarTopicsSummary || [])
    .filter((t) => {
      const g = progress.grammar?.[t.id];
      return g && g.attempts > 0 && g.lastAccuracy < 70;
    })
    .map((t) => `${t.title} (${progress.grammar[t.id].lastAccuracy}%)`);
  const tests = progress.miniTests || [];
  const lastTest = tests.length > 0 ? `${tests[tests.length - 1].score}/30` : 'chưa làm';

  const localPlan = `📈 Tình hình Giai đoạn 1:\n• Từ thuộc (Hộp 4–5): ${mastered}/${totalVocab} (${masteredPct}% / mục tiêu 80%)\n• Mini Test gần nhất: ${lastTest} (mục tiêu ≥ 22/30 × 2 lần)\n• Chủ điểm yếu: ${weakTopics.length ? weakTopics.join(', ') : 'Chưa có chủ điểm dưới 70%'}`;
  paoCoachOutput.textContent = `${localPlan}\n\n👉 Gợi ý 3 ngày tới:\n1. Dọn hết câu Cần ôn mỗi ngày.\n2. Ôn chủ điểm yếu nhất trong Part 5.\n3. Khi tự tin làm lại Mini Test 30 câu.`;
}

if (coachStubbornWordsBtn) coachStubbornWordsBtn.addEventListener('click', () => runPaoCoach('stubborn'));
if (coachTrapPart5Btn) coachTrapPart5Btn.addEventListener('click', () => runPaoCoach('traps'));
if (coachWeeklyPlanBtn) coachWeeklyPlanBtn.addEventListener('click', () => runPaoCoach('plan'));

document.querySelectorAll('.cloud-profile-pick').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.cloudProfile;
    if (!id) return;
    runCloudSync(id, false);
  });
});

if (syncCloudNowBtn) {
  syncCloudNowBtn.addEventListener('click', () => runCloudSync(null, false));
}

if (toggleSyncCardBtn && pcSyncBody) {
  toggleSyncCardBtn.addEventListener('click', () => {
    const isHidden = pcSyncBody.classList.toggle('hidden');
    toggleSyncCardBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
    toggleSyncCardBtn.textContent = isHidden ? 'Mở rộng' : 'Thu gọn';
  });
}

if (exportBackupBtn) {
  exportBackupBtn.addEventListener('click', () => {
    try {
      const payload = {
        app: 'toeic-600-plus',
        exportedAt: new Date().toISOString(),
        progress: progress || {}
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `toeic-600-backup-${getTodayStr()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Đã tải file sao lưu tiến độ!');
    } catch (_) {
      showToast('Không thể tạo file sao lưu');
    }
  });
}

if (importBackupBtn && importBackupInput) {
  importBackupBtn.addEventListener('click', () => importBackupInput.click());
  importBackupInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      progress = ToeicStorage.importProgressBackup(parsed);
      renderDashboard();
      renderMistakes();
      renderVocabView();
      showToast('Đã khôi phục tiến độ từ file sao lưu!');
    } catch (err) {
      showToast(err?.message || 'File sao lưu không hợp lệ');
    } finally {
      importBackupInput.value = '';
    }
  });
}

function updateSyncStatusUI(extraMsg = '') {
  if (!syncStatusText) return;
  const pending = ToeicStorage.getPendingCount();
  const base = `Còn ${pending} lượt học đang chờ gửi.`;
  syncStatusText.textContent = extraMsg ? `${base} • ${extraMsg}` : base;
}

if (pcUrlInput) {
  pcUrlInput.value = ToeicStorage.getServerUrl();
  pcUrlInput.addEventListener('change', () => {
    const normalized = ToeicStorage.setServerUrl(pcUrlInput.value);
    pcUrlInput.value = normalized;
  });
}

document.querySelectorAll('.sync-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const presetUrl = btn.dataset.pcUrl || '';
    const saved = ToeicStorage.setServerUrl(presetUrl);
    if (pcUrlInput) pcUrlInput.value = saved;
    updateSyncStatusUI('Đã chọn địa chỉ, bấm Đồng bộ ngay');
  });
});

if (autoDetectPcBtn) {
  autoDetectPcBtn.addEventListener('click', async () => {
    updateSyncStatusUI('Đang tự dò PC...');
    const res = await ToeicStorage.autoDetectServer(pcUrlInput ? [pcUrlInput.value] : []);
    if (res.ok) {
      if (pcUrlInput) pcUrlInput.value = res.url;
      updateSyncStatusUI(`Đã tìm thấy PC (${res.url})`);
      showToast('Đã tự kết nối tới PC!');
    } else {
      updateSyncStatusUI(res.error);
      showToast(res.error);
    }
  });
}

if (testPcConnBtn) {
  testPcConnBtn.addEventListener('click', async () => {
    const url = ToeicStorage.setServerUrl(pcUrlInput.value);
    if (pcUrlInput) pcUrlInput.value = url;
    updateSyncStatusUI('Đang kiểm tra...');
    const res = await ToeicStorage.checkConnection(url);
    if (res.ok) {
      updateSyncStatusUI('Kết nối PC thành công!');
      showToast('Đã kết nối được với PC!');
    } else {
      updateSyncStatusUI(res.error);
      showToast(res.error);
    }
  });
}

if (syncNowBtn) {
  syncNowBtn.addEventListener('click', async () => {
    const url = ToeicStorage.setServerUrl(pcUrlInput.value);
    if (pcUrlInput) pcUrlInput.value = url;
    updateSyncStatusUI('Đang đồng bộ...');
    let res = await ToeicStorage.syncPendingNow();
    if (!res.ok) {
      const detected = await ToeicStorage.autoDetectServer([url]);
      if (detected.ok) {
        if (pcUrlInput) pcUrlInput.value = detected.url;
        res = await ToeicStorage.syncPendingNow();
      }
    }
    if (res.ok) {
      if (res.progress) progress = res.progress;
      renderDashboard();
      updateSyncStatusUI(`Đã đồng bộ (${res.appliedCount} lượt mới, ${res.skippedCount} bỏ qua)`);
      showToast('Đồng bộ thành công!');
    } else {
      updateSyncStatusUI(res.error);
      showToast(res.error);
    }
  });
}

(function registerStudyReminders(global) {
  const SETTINGS_KEY = 'toeic_study_reminders_v1';
  const ICS_TIME_KEY = 'toeic_study_ics_time_v1';
  const CHANNEL_ID = 'toeic_pao_reminders_v3';
  const HORIZON_DAYS = 14;
  const DEFAULT_SETTINGS = {
    enabled: false,
    time: '20:00',
    days: [2, 3, 4, 5, 6],
    rescueEnabled: true,
    rescueTime: '21:30',
    scheduledIds: []
  };

  let appReady = false;
  let pendingQuickStart = false;
  let lastActivityRefreshDate = null;
  let lastLocalStudyDate = null;
  let channelReady = false;

  function isNativeApp() {
    return Boolean(global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform());
  }

  function notificationsPlugin() {
    return global.ToeicLocalNotifications || null;
  }

  function nativeRemindersBridge() {
    return global.AndroidReminders || null;
  }

  async function ensureNotificationChannel(plugin) {
    if (channelReady || !plugin || typeof plugin.createChannel !== 'function') return;
    try {
      await plugin.createChannel({
        id: CHANNEL_ID,
        name: 'Nhắc học TOEIC cùng Gấu trúc Pao',
        description: 'Thông báo nhắc giờ học hằng ngày và nhắc cứu chuỗi',
        importance: 4,
        visibility: 1,
        vibration: true
      });
      channelReady = true;
    } catch (_) {}
  }

  function normalizeTime(value, fallback) {
    if (!/^\d{2}:\d{2}$/.test(value || '')) return fallback;
    const parts = value.split(':').map(Number);
    return parts[0] < 24 && parts[1] < 60 ? value : fallback;
  }

  function readSettings() {
    try {
      const stored = JSON.parse(global.localStorage.getItem(SETTINGS_KEY) || '{}');
      return {
        enabled: stored.enabled === true,
        time: normalizeTime(stored.time, DEFAULT_SETTINGS.time),
        days: Array.isArray(stored.days)
          ? [...new Set(stored.days.map(Number).filter((day) => day >= 1 && day <= 7))]
          : DEFAULT_SETTINGS.days.slice(),
        rescueEnabled: stored.rescueEnabled !== false,
        rescueTime: normalizeTime(stored.rescueTime, DEFAULT_SETTINGS.rescueTime),
        scheduledIds: Array.isArray(stored.scheduledIds)
          ? [...new Set(stored.scheduledIds.map(Number).filter((id) => Number.isInteger(id) && id > 0 && id <= 2147483647))]
          : []
      };
    } catch (_) {
      return { ...DEFAULT_SETTINGS, days: DEFAULT_SETTINGS.days.slice(), scheduledIds: [] };
    }
  }

  function writeSettings(settings) {
    global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function dateKeyOffset(date, offset) {
    return localDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset));
  }

  function getStudiedDates(studyProgress) {
    const studied = new Set();
    (studyProgress?.attempts || []).forEach((attempt) => {
      if (!attempt?.answeredAt) return;
      const date = new Date(attempt.answeredAt);
      if (!Number.isNaN(date.getTime())) studied.add(localDateKey(date));
    });
    if (studyProgress?.streak?.lastActiveDate) studied.add(studyProgress.streak.lastActiveDate);
    const daily = studyProgress?.dailyStats;
    if (daily?.date && ((daily.realSecondsToday || 0) > 0 || (daily.estimatedMinutesToday || 0) > 0)) {
      studied.add(daily.date);
    }
    return studied;
  }

  function notificationIdFor(date, kind) {
    const dateId = Number(localDateKey(date).replace(/-/g, ''));
    return dateId * 10 + (kind === 'rescue' ? 2 : 1);
  }

  function setStatus(message) {
    const status = global.document.getElementById('studyReminderStatus');
    if (status) status.textContent = message;
  }

  function setWebStatus(message) {
    const status = global.document.getElementById('reminderIcsStatus');
    if (status) status.textContent = message;
  }

  function refreshFieldsVisibility() {
    const enabled = global.document.getElementById('reminderEnabled');
    const fields = global.document.getElementById('reminderScheduleFields');
    const rescueEnabled = global.document.getElementById('reminderRescueEnabled');
    const rescueFields = global.document.getElementById('reminderRescueFields');
    if (enabled && fields) fields.classList.toggle('hidden', !enabled.checked);
    if (rescueEnabled && rescueFields) rescueFields.classList.toggle('hidden', !rescueEnabled.checked);
  }

  function updateDashboardNudge() {
    const nudge = global.document.getElementById('dashReminderNudge');
    if (!nudge) return;
    const nativeReady = isNativeApp() && Boolean(notificationsPlugin());
    nudge.classList.toggle('hidden', !(nativeReady && !readSettings().enabled));
  }

  function updateDashboardRescueBanner() {
    const banner = global.document.getElementById('dashStreakRescueBanner');
    const message = global.document.getElementById('dashStreakRescueText');
    if (!banner || !message || !progress) return;

    const now = new Date();
    const today = localDateKey(now);
    const studiedToday = lastLocalStudyDate === today || getStudiedDates(progress).has(today);
    const streak = Number(progress.streak?.current || 0);
    const lastActiveDate = progress.streak?.lastActiveDate;
    const graceWindowStart = dateKeyOffset(now, -2);
    const streakStillAtRisk = streak > 0 && (!lastActiveDate || lastActiveDate >= graceWindowStart);
    const hasStudyHistory = Array.isArray(progress.attempts) && progress.attempts.length > 0;
    const shouldShow = now.getHours() >= 20 && !studiedToday && (streakStillAtRisk || hasStudyHistory);

    banner.classList.toggle('hidden', !shouldShow);
    if (shouldShow) {
      message.textContent = streakStillAtRisk
        ? 'Sắp mất chuỗi ' + streak + ' ngày rồi! Dành 3 phút ôn nhanh giữ lửa nha~'
        : 'Tối rồi nè, ôn nhẹ 3 phút với Pao để bắt đầu chuỗi mới nhé~';
    }
  }

  const REMINDER_CARD_COLLAPSED_KEY = 'toeic_reminder_card_collapsed';

  function isCardCollapsed() {
    try {
      const saved = global.localStorage.getItem(REMINDER_CARD_COLLAPSED_KEY);
      return saved === null ? true : saved === 'true';
    } catch (_) {
      return true;
    }
  }

  function formatReminderSummary() {
    const plugin = notificationsPlugin();
    if (isNativeApp() && Boolean(plugin)) {
      const settings = readSettings();
      if (!settings.enabled) return 'Đang tắt · Bấm Mở rộng để cài giờ nhắc';
      const dayNames = { 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T5', 6: 'T6', 7: 'T7', 1: 'CN' };
      const daysText = settings.days.length === 7
        ? 'Mỗi ngày'
        : settings.days.map((d) => dayNames[d]).filter(Boolean).join(', ');
      const rescueText = settings.rescueEnabled ? ' (+ cứu chuỗi ' + settings.rescueTime + ')' : '';
      return 'Đang bật ' + settings.time + (daysText ? ' · ' + daysText : '') + rescueText;
    }
    const icsTime = global.document.getElementById('reminderIcsTime')?.value || '20:00';
    return 'Lịch iPhone (.ics) · ' + icsTime + ' mỗi ngày';
  }

  function syncReminderCardCollapse() {
    const body = global.document.getElementById('studyReminderBody');
    const toggleBtn = global.document.getElementById('toggleReminderCardBtn');
    const summary = global.document.getElementById('reminderCompactSummary');
    if (!body || !toggleBtn) return;

    const collapsed = isCardCollapsed();
    body.classList.toggle('hidden', collapsed);
    toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    toggleBtn.textContent = collapsed ? 'Mở rộng' : 'Thu gọn';
    if (summary) {
      summary.textContent = formatReminderSummary();
      summary.classList.toggle('hidden', !collapsed);
    }
  }

  function setCardCollapsed(collapsed) {
    try {
      global.localStorage.setItem(REMINDER_CARD_COLLAPSED_KEY, collapsed ? 'true' : 'false');
    } catch (_) {}
    syncReminderCardCollapse();
  }

  function updateDashboard() {
    updateDashboardNudge();
    updateDashboardRescueBanner();
    syncReminderCardCollapse();
  }

  function scrollToReminderCard() {
    setCardCollapsed(false);
    const card = global.document.getElementById('studyReminderCard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function maybeStartQuickSession() {
    if (!appReady || !pendingQuickStart) return;
    pendingQuickStart = false;
    global.setTimeout(() => {
      const active = progress?.activeSession;
      const hasUnfinishedSession = active && Array.isArray(active.items) && active.currentIndex < active.items.length;
      const target = global.document.getElementById(hasUnfinishedSession ? 'startDailyBtn' : 'startBusyBtn');
      if (target) target.click();
    }, 100);
  }

  async function cancelNotifications(plugin, ids) {
    if (!ids.length) return;
    const bridge = nativeRemindersBridge();
    if (bridge && typeof bridge.cancelIds === 'function') {
      try {
        bridge.cancelIds(JSON.stringify(ids));
      } catch (_) {}
    }
    const notifications = ids.map((id) => ({ id }));
    try {
      await plugin.cancel({ notifications });
    } catch (_) {}
    if (typeof plugin.removeDeliveredNotifications === 'function') {
      try {
        await plugin.removeDeliveredNotifications({ notifications });
      } catch (_) {}
    }
  }

  function getPendingBadgeCount(studyProgress, dateKey) {
    const dueMistakes = (studyProgress?.mistakes || []).filter((m) => !m.resolved).length;
    const dueVocabulary = (Array.isArray(vocabList) ? vocabList : []).filter((item) => {
      const record = studyProgress?.vocab?.[item.id];
      return Boolean(record?.nextReview && record.nextReview <= dateKey);
    }).length;
    return Math.max(1, dueMistakes + dueVocabulary);
  }

  function getReminderContent(studyProgress, date, rotationIndex, kind) {
    const dateKey = localDateKey(date);
    const streak = Number(studyProgress?.streak?.current || 0);
    const lastActiveDate = studyProgress?.streak?.lastActiveDate;
    const streakStillAlive = streak > 0 && (!lastActiveDate || lastActiveDate >= dateKeyOffset(new Date(), -2));
    const dueMistakes = (studyProgress?.mistakes || []).filter((mistake) => {
      if (mistake.resolved) return false;
      return !mistake.lastCorrectDate || mistake.lastCorrectDate < dateKey || (mistake.retryCorrectStreak || 0) === 0;
    }).length;
    const dueVocabulary = (Array.isArray(vocabList) ? vocabList : []).filter((item) => {
      const record = studyProgress?.vocab?.[item.id];
      return Boolean(record?.nextReview && record.nextReview <= dateKey);
    }).length;

    if (kind === 'rescue') {
      const rescueChoices = [];
      if (streakStillAlive) {
        rescueChoices.push(
          {
            title: '🔥🐼 Pao cứu chuỗi!',
            body: '🔥 Gấu trúc Pao nhắc nhẹ: Sắp mất chuỗi ' + streak + ' ngày rồi! Dành 3 phút ôn nhanh giữ lửa nha~'
          },
          {
            title: '⏳ Sắp hết ngày rồi!',
            body: '⏳ Cả ngày nay bạn chưa vào học, mở app cùng Pao làm 3 câu kẻo đứt chuỗi ' + streak + ' ngày nhé~'
          }
        );
      } else {
        rescueChoices.push(
          {
            title: '🐼 Cuối ngày rồi nè',
            body: '🐼 Pao nhắc nhỏ: Dành 3 phút ôn nhanh trước khi ngủ để mở chuỗi mới nha~'
          },
          {
            title: '🌙 Pao chờ bạn xíu',
            body: '🌙 Trước khi đi ngủ, ôn 5 thẻ từ vựng cùng gấu trúc Pao nhé!'
          }
        );
      }
      return rescueChoices[rotationIndex % rescueChoices.length];
    }

    const choices = [];
    if (dueMistakes > 0) {
      choices.push({
        title: '📒 Pao nhắc Sổ lỗi',
        body: '📒 Pao thấy Sổ lỗi còn ' + dueMistakes + ' câu đến lượt ôn. Cùng xử lý vài câu nhé~'
      });
    }
    if (dueVocabulary > 0) {
      choices.push({
        title: '📚 Pao nhắc từ vựng',
        body: '📚 Pao thấy có ' + dueVocabulary + ' từ đến hạn. Mình ôn vài phút nhé~'
      });
    }
    choices.push({
      title: '🐼 Đến giờ hẹn với Pao',
      body: '🐼 Bài ôn TOEIC 5 phút đang chờ bạn. Cùng gấu trúc Pao giữ phong độ nào~'
    });
    return choices[rotationIndex % choices.length];
  }

  async function refreshSchedule() {
    const plugin = notificationsPlugin();
    if (!isNativeApp() || !plugin) return;

    const settings = readSettings();
    await cancelNotifications(plugin, settings.scheduledIds);
    settings.scheduledIds = [];

    if (!settings.enabled) {
      writeSettings(settings);
      setStatus('Chưa bật lịch nhắc.');
      updateDashboard();
      return;
    }

    const mainMinutes = settings.time.split(':').map(Number).reduce((hour, minute) => hour * 60 + minute, 0);
    const rescueMinutes = settings.rescueTime.split(':').map(Number).reduce((hour, minute) => hour * 60 + minute, 0);
    if (settings.rescueEnabled && rescueMinutes <= mainMinutes) {
      writeSettings(settings);
      setStatus('Giờ cứu chuỗi cần muộn hơn giờ nhắc chính.');
      updateDashboard();
      return;
    }

    const permission = await plugin.checkPermissions();
    if (permission.display !== 'granted') {
      writeSettings(settings);
      setStatus('Quyền thông báo đang tắt. Bật quyền cho app trong Cài đặt Android rồi lưu lại lịch.');
      updateDashboard();
      return;
    }

    const studyProgress = await ToeicStorage.loadProgress();
    const studiedDates = getStudiedDates(studyProgress);
    const selectedDays = new Set(settings.days);
    const [hour, minute] = settings.time.split(':').map(Number);
    const [rescueHour, rescueMinute] = settings.rescueTime.split(':').map(Number);
    const now = new Date();
    const notifications = [];
    let rotationIndex = 0;

    for (let offset = 0; offset < HORIZON_DAYS; offset += 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const dayOfWeek = date.getDay() + 1; // Capacitor: Sunday=1, Monday=2, ... Saturday=7
      const dateKey = localDateKey(date);
      if (!selectedDays.has(dayOfWeek) || studiedDates.has(dateKey)) continue;

      const mainAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
      if (mainAt.getTime() > now.getTime()) {
        const content = getReminderContent(studyProgress, date, rotationIndex, 'main');
        notifications.push({
          id: notificationIdFor(date, 'main'),
          channelId: CHANNEL_ID,
          title: content.title,
          body: content.body,
          schedule: { at: mainAt },
          extra: { mode: 'busy', reminder: 'main' }
        });
        rotationIndex += 1;
      }

      if (settings.rescueEnabled) {
        const rescueAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), rescueHour, rescueMinute, 0, 0);
        if (rescueAt.getTime() > now.getTime()) {
          const content = getReminderContent(studyProgress, date, rotationIndex, 'rescue');
          notifications.push({
            id: notificationIdFor(date, 'rescue'),
            channelId: CHANNEL_ID,
            title: content.title,
            body: content.body,
            schedule: { at: rescueAt },
            extra: { mode: 'busy', reminder: 'rescue' }
          });
          rotationIndex += 1;
        }
      }
    }

    let scheduledCount = notifications.length;
    if (notifications.length > 0) {
      const badgeCount = getPendingBadgeCount(studyProgress, localDateKey(now));
      const bridge = nativeRemindersBridge();
      if (bridge && typeof bridge.scheduleExact === 'function') {
        const payload = notifications.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          atMs: n.schedule.at.getTime(),
          mode: n.extra?.mode || 'busy',
          count: badgeCount
        }));
        scheduledCount = Number(bridge.scheduleExact(JSON.stringify(payload)) || 0);
      } else {
        await ensureNotificationChannel(plugin);
        const capNotifications = notifications.map((n) => ({
          ...n,
          schedule: { at: n.schedule.at, allowWhileIdle: true }
        }));
        await plugin.schedule({ notifications: capNotifications });
      }
    }
    settings.scheduledIds = notifications.map((notification) => notification.id);
    writeSettings(settings);

    const bridge = nativeRemindersBridge();
    const isExactGranted = bridge && typeof bridge.canScheduleExactAlarms === 'function'
      ? Boolean(bridge.canScheduleExactAlarms())
      : true;
    const nextAt = notifications.length > 0 ? notifications[0].schedule.at : null;
    const nextLabel = nextAt
      ? `${String(nextAt.getHours()).padStart(2, '0')}:${String(nextAt.getMinutes()).padStart(2, '0')} (${nextAt.getDate()}/${nextAt.getMonth() + 1})`
      : '';
    const exactHint = isExactGranted
      ? 'Báo đúng giờ chính xác.'
      : 'Lưu ý: Quyền Báo thức chính xác (Alarms & reminders) chưa bật nên có thể trễ vài phút khi máy ngủ.';

    setStatus(
      scheduledCount > 0
        ? `Đã lên lịch ${scheduledCount} lời nhắc (gần nhất: ${nextLabel}). ${exactHint}`
        : 'Lịch đã bật. Không còn lời nhắc nào cần đặt trong 14 ngày tới.'
    );
    updateDashboard();
    return { scheduledCount, nextLabel, isExactGranted };
  }

  async function saveFromForm() {
    const plugin = notificationsPlugin();
    if (!plugin || !isNativeApp()) return;

    const enabledInput = global.document.getElementById('reminderEnabled');
    const timeInput = global.document.getElementById('reminderTime');
    const rescueEnabledInput = global.document.getElementById('reminderRescueEnabled');
    const rescueTimeInput = global.document.getElementById('reminderRescueTime');
    const dayInputs = Array.from(global.document.querySelectorAll('.reminder-day'));
    const oldSettings = readSettings();
    const settings = {
      enabled: Boolean(enabledInput?.checked),
      time: normalizeTime(timeInput?.value, DEFAULT_SETTINGS.time),
      days: dayInputs.filter((input) => input.checked).map((input) => Number(input.dataset.reminderDay)),
      rescueEnabled: Boolean(rescueEnabledInput?.checked),
      rescueTime: normalizeTime(rescueTimeInput?.value, DEFAULT_SETTINGS.rescueTime),
      scheduledIds: oldSettings.scheduledIds
    };

    if (settings.enabled && settings.days.length === 0) {
      setStatus('Chọn ít nhất một ngày học để bật lời nhắc.');
      return;
    }
    const mainMinutes = settings.time.split(':').map(Number).reduce((hour, minute) => hour * 60 + minute, 0);
    const rescueMinutes = settings.rescueTime.split(':').map(Number).reduce((hour, minute) => hour * 60 + minute, 0);
    if (settings.enabled && settings.rescueEnabled && rescueMinutes <= mainMinutes) {
      setStatus('Giờ cứu chuỗi cần muộn hơn giờ nhắc chính.');
      return;
    }

    writeSettings(settings);
    if (settings.enabled) {
      let permission = await plugin.checkPermissions();
      if (permission.display !== 'granted') {
        permission = await plugin.requestPermissions();
      }
      if (permission.display !== 'granted') {
        settings.enabled = false;
        writeSettings(settings);
        enabledInput.checked = false;
        refreshFieldsVisibility();
        setStatus('Chưa cấp quyền thông báo. Bạn có thể bật quyền trong Cài đặt Android rồi lưu lịch lại.');
        updateDashboard();
        return;
      }
    }

    const res = await refreshSchedule();
    updateDashboard();
    if (!settings.enabled) {
      showToast('Đã tắt lịch nhắc học.');
    } else if (res && res.scheduledCount > 0) {
      showToast(`✅ Đã lưu ${res.scheduledCount} lịch nhắc (gần nhất: ${res.nextLabel})`);
    } else {
      showToast('✅ Đã lưu lịch nhắc!');
    }
    return true;
  }

  async function testNotification() {
    const plugin = notificationsPlugin();
    if (!plugin || !isNativeApp()) return;

    let permission = await plugin.checkPermissions();
    if (permission.display !== 'granted') {
      permission = await plugin.requestPermissions();
    }
    if (permission.display !== 'granted') {
      setStatus('Chưa có quyền thông báo để thử. Hãy bật quyền thông báo cho app trong Cài đặt Android.');
      return;
    }

    const id = Math.floor(Date.now() / 1000);
    const title = '🐼 Pao gửi lời nhắn thử';
    const body = 'Thông báo cam Gấu trúc Pao đã đến! Chấm đỏ ngoài icon cũng bật lên rồi nhé~';
    const triggerMs = Date.now() + 5000;
    const bridge = nativeRemindersBridge();

    if (bridge && typeof bridge.scheduleExact === 'function') {
      bridge.scheduleExact(JSON.stringify([{
        id,
        title,
        body,
        atMs: triggerMs,
        mode: 'test',
        count: 1
      }]));
      setStatus('Gấu trúc Pao sẽ gửi thông báo thử sau 5 giây.');
      return;
    }

    await ensureNotificationChannel(plugin);
    global.setTimeout(() => {
      plugin.schedule({
        notifications: [{
          id,
          channelId: CHANNEL_ID,
          title,
          body,
          extra: { mode: 'test' }
        }]
      }).catch((err) => console.warn('Fallback immediate test notification failed:', err));
    }, 5000);
    setStatus('Gấu trúc Pao sẽ gửi thông báo thử sau 5 giây.');
  }

  function escapeIcs(value) {
    return String(value).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }

  function formatIcsLocalDate(date) {
    return date.getFullYear()
      + String(date.getMonth() + 1).padStart(2, '0')
      + String(date.getDate()).padStart(2, '0')
      + 'T'
      + String(date.getHours()).padStart(2, '0')
      + String(date.getMinutes()).padStart(2, '0')
      + '00';
  }

  function downloadCalendarReminder() {
    const input = global.document.getElementById('reminderIcsTime');
    const time = normalizeTime(input?.value, '');
    if (!time) {
      setWebStatus('Chọn giờ nhắc hợp lệ trước khi tạo lịch.');
      return;
    }

    try {
      global.localStorage.setItem(ICS_TIME_KEY, time);
    } catch (_) {}

    const [hour, minute] = time.split(':').map(Number);
    const now = new Date();
    const startsAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    if (startsAt.getTime() <= now.getTime()) startsAt.setDate(startsAt.getDate() + 1);

    const dtstamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const uid = 'toeic-study-reminder-' + time.replace(':', '') + '@toeic-personal';
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TOEIC 600 Plus//Study Reminder//VI',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + uid,
      'DTSTAMP:' + dtstamp,
      'DTSTART:' + formatIcsLocalDate(startsAt),
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      'SUMMARY:' + escapeIcs('🐼 Pao nhắc bạn ôn TOEIC 5 phút'),
      'DESCRIPTION:' + escapeIcs('Gấu trúc Pao chờ bạn ôn từ vựng đến hạn và câu sai nhé~'),
      'BEGIN:VALARM',
      'TRIGGER:PT0M',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + escapeIcs('🐼 Pao nhắc bạn học TOEIC'),
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = global.document.createElement('a');
    anchor.href = url;
    anchor.download = 'toeic-pao-reminder.ics';
    anchor.style.display = 'none';
    global.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 3000);
    setWebStatus('Đã tạo lịch hằng ngày lúc ' + time + '. Mở tệp .ics để thêm vào Lịch iPhone.');
  }

  async function testWebNotification() {
    if (typeof global.Notification === 'undefined') {
      setWebStatus('iPhone cần thêm app ra Màn hình chính (Chia sẻ → Thêm vào MH chính, iOS 16.4+) mới thử được thông báo; hoặc dùng Lịch (.ics) bên cạnh.');
      return;
    }

    let perm = global.Notification.permission;
    if (perm !== 'granted') {
      perm = await global.Notification.requestPermission();
    }
    if (perm !== 'granted') {
      setWebStatus('Chưa cấp quyền thông báo. Vào Cài đặt → TOEIC 600+ → Thông báo để bật cho phép.');
      return;
    }

    setWebStatus('Gấu trúc Pao sẽ gửi thông báo thử sau 5 giây (giữ app mở trong 5s nhé)...');
    global.setTimeout(async () => {
      const title = '🐼 Pao gửi lời nhắn thử';
      const opts = {
        body: 'Thông báo iPhone đã đến! Dùng kèm Lịch (.ics) để Pao nhắc mỗi ngày ngay cả khi đóng app nhé~',
        icon: 'assets/icons/icon-192.png',
        badge: 'assets/icons/icon-192.png',
        tag: 'toeic-pao-test'
      };
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, opts);
            setWebStatus('Đã gửi thông báo thử qua Gấu trúc Pao!');
            return;
          }
        }
        new global.Notification(title, opts);
        setWebStatus('Đã gửi thông báo thử qua Gấu trúc Pao!');
      } catch (err) {
        console.warn('Web test notification failed:', err);
        setWebStatus('Không hiện được thông báo trên trình duyệt này. Hãy dùng Lịch iPhone (.ics) để nhắc chuẩn nhất.');
      }
    }, 5000);
  }

  async function markStudiedToday() {
    lastLocalStudyDate = localDateKey(new Date());
    updateDashboard();
    if (!isNativeApp()) return;

    const plugin = notificationsPlugin();
    if (!plugin) return;
    const now = new Date();
    const today = localDateKey(now);
    const todayIds = [notificationIdFor(now, 'main'), notificationIdFor(now, 'rescue')];
    await cancelNotifications(plugin, todayIds);

    const settings = readSettings();
    settings.scheduledIds = settings.scheduledIds.filter((id) => !todayIds.includes(id));
    writeSettings(settings);

    if (settings.enabled) {
      setStatus('Bạn đã học hôm nay; lời nhắc hôm nay của Pao đã được bỏ qua.');
      if (lastActivityRefreshDate !== today) {
        lastActivityRefreshDate = today;
        await refreshSchedule();
      }
    }
    updateDashboard();
  }

  const plugin = notificationsPlugin();
  if (isNativeApp() && plugin?.addListener) {
    plugin.addListener('localNotificationActionPerformed', (event) => {
      if (event?.notification?.extra?.mode !== 'busy') return;
      pendingQuickStart = true;
      maybeStartQuickSession();
    }).catch((error) => console.warn('Study reminder action listener failed:', error));
  }

  const icsTimeInput = global.document.getElementById('reminderIcsTime');
  if (icsTimeInput) {
    try {
      icsTimeInput.value = normalizeTime(global.localStorage.getItem(ICS_TIME_KEY), icsTimeInput.value || '20:00');
    } catch (_) {}
  }
  const icsButton = global.document.getElementById('downloadReminderIcsBtn');
  if (icsButton && !icsButton.dataset.bound) {
    icsButton.addEventListener('click', downloadCalendarReminder);
    icsButton.dataset.bound = 'true';
  }
  const webTestButton = global.document.getElementById('testWebReminderBtn');
  if (webTestButton && !webTestButton.dataset.bound) {
    webTestButton.addEventListener('click', () => {
      testWebNotification().catch(() => {
        setWebStatus('Không thử được thông báo trên thiết bị này.');
      });
    });
    webTestButton.dataset.bound = 'true';
  }

  const toggleReminderCardBtn = global.document.getElementById('toggleReminderCardBtn');
  if (toggleReminderCardBtn && !toggleReminderCardBtn.dataset.bound) {
    toggleReminderCardBtn.addEventListener('click', () => {
      setCardCollapsed(!isCardCollapsed());
    });
    toggleReminderCardBtn.dataset.bound = 'true';
  }
  const reminderIcsTimeInput = global.document.getElementById('reminderIcsTime');
  if (reminderIcsTimeInput && !reminderIcsTimeInput.dataset.boundCollapse) {
    reminderIcsTimeInput.addEventListener('change', syncReminderCardCollapse);
    reminderIcsTimeInput.dataset.boundCollapse = 'true';
  }

  const nudgeButton = global.document.getElementById('openReminderSettingsBtn');
  if (nudgeButton && !nudgeButton.dataset.bound) {
    nudgeButton.addEventListener('click', scrollToReminderCard);
    nudgeButton.dataset.bound = 'true';
  }
  const rescueStartButton = global.document.getElementById('dashStreakRescueStartBtn');
  if (rescueStartButton && !rescueStartButton.dataset.bound) {
    rescueStartButton.addEventListener('click', () => {
      const startButton = global.document.getElementById('startDailyBtn');
      if (startButton) startButton.click();
    });
    rescueStartButton.dataset.bound = 'true';
  }

  global.addEventListener('toeic:study-activity', () => {
    markStudiedToday().catch((error) => console.warn('Study reminder update failed:', error));
  });
  global.ToeicReminders = {
    initialize,
    refreshSchedule,
    updateDashboard,
    handleNativeLaunch(mode) {
      if (mode !== 'busy') return;
      pendingQuickStart = true;
      maybeStartQuickSession();
    },
    isEnabled() {
      return readSettings().enabled;
    },
    setAppReady() {
      appReady = true;
      const bridge = nativeRemindersBridge();
      if (bridge && typeof bridge.consumeLaunchMode === 'function') {
        const mode = bridge.consumeLaunchMode();
        if (mode === 'busy') pendingQuickStart = true;
      }
      maybeStartQuickSession();
    }
  };

  async function initialize() {
    const nativeControls = global.document.getElementById('reminderNativeControls');
    const webInfo = global.document.getElementById('reminderWebInfo');
    const plugin = notificationsPlugin();
    const nativeReady = isNativeApp() && Boolean(plugin);

    if (nativeControls) nativeControls.classList.toggle('hidden', !nativeReady);
    if (webInfo) webInfo.classList.toggle('hidden', nativeReady);
    updateDashboard();

    if (!nativeReady) return;

    const settings = readSettings();
    const enabledInput = global.document.getElementById('reminderEnabled');
    const timeInput = global.document.getElementById('reminderTime');
    const rescueEnabledInput = global.document.getElementById('reminderRescueEnabled');
    const rescueTimeInput = global.document.getElementById('reminderRescueTime');
    const dayInputs = Array.from(global.document.querySelectorAll('.reminder-day'));

    if (enabledInput) enabledInput.checked = settings.enabled;
    if (timeInput) timeInput.value = settings.time;
    if (rescueEnabledInput) rescueEnabledInput.checked = settings.rescueEnabled;
    if (rescueTimeInput) rescueTimeInput.value = settings.rescueTime;
    dayInputs.forEach((input) => {
      input.checked = settings.days.includes(Number(input.dataset.reminderDay));
    });
    refreshFieldsVisibility();

    const saveButton = global.document.getElementById('saveStudyReminderBtn');
    if (enabledInput && !enabledInput.dataset.bound) {
      enabledInput.addEventListener('change', refreshFieldsVisibility);
      enabledInput.dataset.bound = 'true';
    }
    if (rescueEnabledInput && !rescueEnabledInput.dataset.bound) {
      rescueEnabledInput.addEventListener('change', refreshFieldsVisibility);
      rescueEnabledInput.dataset.bound = 'true';
    }
    if (saveButton && !saveButton.dataset.bound) {
      saveButton.addEventListener('click', () => {
        const origText = 'Lưu lịch nhắc';
        saveButton.disabled = true;
        saveButton.textContent = '⏳ Đang lưu...';
        saveFromForm().then((ok) => {
          if (ok) {
            saveButton.textContent = '✅ Đã lưu lịch';
            setTimeout(() => {
              saveButton.textContent = origText;
              saveButton.disabled = false;
            }, 1600);
          } else {
            saveButton.textContent = origText;
            saveButton.disabled = false;
          }
        }).catch((error) => {
          console.warn('Study reminder could not be saved:', error);
          setStatus('Không lưu được lịch nhắc. Thử lại sau nhé.');
          showToast('Không lưu được lịch nhắc!');
          saveButton.textContent = origText;
          saveButton.disabled = false;
        });
      });
      saveButton.dataset.bound = 'true';
    }

    const testButton = global.document.getElementById('testStudyReminderBtn');
    if (testButton && !testButton.dataset.bound) {
      testButton.addEventListener('click', () => {
        testNotification().catch((error) => {
          console.warn('Test reminder could not be scheduled:', error);
          setStatus('Không gửi được thông báo thử. Kiểm tra quyền thông báo rồi thử lại nhé.');
        });
      });
      testButton.dataset.bound = 'true';
    }

    await refreshSchedule();
  }
})(window);

async function init() {
  try {
    vocabList = await ToeicStorage.loadVocab();
    progress = await ToeicStorage.loadProgress();

    if (!progress.settings) progress.settings = { dailyNewWords: 20, darkMode: false };
    if (!progress.vocab) progress.vocab = {};

    applyTheme(Boolean(progress.settings.darkMode));
    if (autoSpeakToggle) {
      autoSpeakToggle.textContent = progress.settings.autoSpeak ? '🔊 Tự đọc: Bật' : '🔇 Tự đọc: Tắt';
    }
    dailyLimitInput.value = progress.settings.dailyNewWords || 20;

    populateTopics();
    buildQueue();
    renderCard();
    await loadGrammarTopics();
    renderDashboard();
    updateSyncStatusUI();
    updateCloudSyncUI();
    ToeicStorage.fetchRemoteConfig().catch(() => {});
    if (ToeicStorage.getCloudProfile()) {
      runCloudSync(null, false);
    }
    window.ToeicReminders?.initialize().catch((err) => console.warn('Study reminder initialization failed:', err));
    window.ToeicReminders?.setAppReady();
  } catch (err) {
    queueInfo.textContent = 'Lỗi tải dữ liệu.';
    console.error(err);
  }
}

init();
