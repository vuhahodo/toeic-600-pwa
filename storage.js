// Lớp dữ liệu & đồng bộ dùng chung cho Web (Express) và Android (Capacitor Offline + Wi-Fi Sync)
(function (global) {
  const PROGRESS_KEY = 'toeic_progress_v2';
  const PENDING_KEY = 'toeic_pending_attempts_v1';
  const PENDING_BLOCKS_KEY = 'toeic_pending_timeblocks_v1';
  const PC_URL_KEY = 'toeic_pc_url';
  const LEITNER = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };

  const DEFAULT_PROGRESS = {
    schemaVersion: 2,
    settings: { dailyNewWords: 20, darkMode: false, autoSpeak: false },
    streak: { current: 0, lastActiveDate: null, freezeUsedDates: [], goal30Days: [] },
    dailyStats: { date: null, newWordsLearned: 0, reviewedCount: 0, minutesToday: 0, estimatedMinutesToday: 0, realSecondsToday: 0 },
    activeSession: null,
    attempts: [],
    timeBlocks: [],
    pet: { enabled: true, current: null, collection: [] },
    vocab: {},
    grammar: {},
    mistakes: [],
    miniTests: []
  };

  function intervalToBox(days) {
    if (days >= 14) return 5;
    if (days >= 7) return 4;
    if (days >= 4) return 3;
    if (days >= 2) return 2;
    return 1;
  }

  function previewAnkiIntervals(existing) {
    const curState = existing?.state || (existing?.reps > 0 ? 'review' : 'learning');
    if (curState === 'learning' || curState === 'relearning') {
      return {
        again: '1 phút',
        hard: '10 phút',
        good: '1 ngày',
        easy: '4 ngày'
      };
    }
    const prevInterval = existing?.intervalDays || LEITNER[existing?.box || 1] || 1;
    const ef = existing?.easeFactor || 2.5;
    const hardDays = Math.max(1, Math.round(prevInterval * 1.2));
    const goodDays = Math.max(prevInterval + 1, Math.round(prevInterval * ef));
    const easyDays = Math.max(prevInterval + 2, Math.round(prevInterval * ef * 1.3));
    return {
      again: '1 phút',
      hard: `${hardDays} ngày`,
      good: `${goodDays} ngày`,
      easy: `${easyDays} ngày`
    };
  }

  function computeAnkiNext(existing, rating, today, nowMs = Date.now()) {
    const curState = existing?.state || (existing?.reps > 0 ? 'review' : 'learning');
    const prevInterval = existing?.intervalDays || LEITNER[existing?.box || 1] || 1;
    let ef = existing?.easeFactor || 2.5;
    let reps = existing?.reps || 0;
    let state = curState;
    let intervalDays = 1;
    let dueAt = null;

    if (rating === 'again') {
      if (curState === 'review') {
        ef = Math.max(1.3, +(ef - 0.2).toFixed(2));
        state = 'relearning';
      } else {
        state = 'learning';
      }
      reps = 0;
      intervalDays = 1;
      dueAt = new Date(nowMs + 60 * 1000).toISOString();
    } else if (rating === 'hard') {
      if (curState === 'learning' || curState === 'relearning') {
        state = curState;
        intervalDays = 1;
        dueAt = new Date(nowMs + 10 * 60 * 1000).toISOString();
      } else {
        reps += 1;
        intervalDays = Math.max(1, Math.round(prevInterval * 1.2));
        ef = Math.max(1.3, +(ef - 0.15).toFixed(2));
      }
    } else if (rating === 'easy') {
      state = 'review';
      reps += 1;
      intervalDays = reps === 1 ? 4 : Math.max(prevInterval + 2, Math.round(prevInterval * ef * 1.3));
      ef = +(ef + 0.15).toFixed(2);
    } else {
      state = 'review';
      reps += 1;
      if (reps === 1) intervalDays = 1;
      else if (reps === 2) intervalDays = 6;
      else intervalDays = Math.max(prevInterval + 1, Math.round(prevInterval * ef));
    }

    return {
      state,
      box: intervalToBox(intervalDays),
      intervalDays,
      easeFactor: ef,
      reps,
      nextReview: addDays(today, intervalDays),
      dueAt
    };
  }

  const DEFAULT_PC_URL = 'http://172.16.0.46:3000';
  const FIREBASE_DB_URL = 'https://toeic-ha-nhung-default-rtdb.asia-southeast1.firebasedatabase.app';
  const FIREBASE_PROJECT_ID = 'toeic-ha-nhung';
  const FIREBASE_AI_API_KEY = 'AIzaSyDQs9Kw2L-JfMjAn_erSy-tG-kHKh-USzs';
  const GEMINI_KEY_STORAGE = 'toeic_gemini_key_v1';
  const CLOUD_PROFILE_KEY = 'toeic_cloud_profile_v1';
  const CLOUD_LAST_SYNC_KEY = 'toeic_cloud_last_sync_v1';
  let cloudSyncTimer = null;

  function isNative() {
    return Boolean(global.Capacitor && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform());
  }

  function normalizeServerUrl(raw) {
    let s = (raw || '').trim().replace(/\/+$/, '');
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) {
      s = `http://${s}`;
    }
    try {
      const u = new URL(s);
      if (!u.port && u.protocol === 'http:') {
        u.port = '3000';
      }
      return u.origin;
    } catch (_) {
      return s;
    }
  }

  function getServerUrl() {
    const saved = normalizeServerUrl(localStorage.getItem(PC_URL_KEY) || '');
    if (saved) return saved;
    if (!isNative() && global.location && global.location.protocol.startsWith('http') && !global.location.hostname.endsWith('github.io')) {
      return global.location.origin;
    }
    return DEFAULT_PC_URL;
  }

  function setServerUrl(url) {
    const cleaned = normalizeServerUrl(url);
    if (cleaned) localStorage.setItem(PC_URL_KEY, cleaned);
    else localStorage.removeItem(PC_URL_KEY);
    return cleaned || DEFAULT_PC_URL;
  }

  function todayStr(dateInput = null) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const dt = Number.isNaN(d.getTime()) ? new Date() : d;
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function isVocabDue(rec, today = todayStr(), nowMs = Date.now()) {
    if (!rec) return false;
    if (rec.dueAt) {
      const dueMs = Date.parse(rec.dueAt);
      if (!Number.isNaN(dueMs) && dueMs <= nowMs) return true;
    }
    return Boolean(rec.nextReview && rec.nextReview <= today);
  }

  function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function normalizeProgress(p) {
    return {
      ...DEFAULT_PROGRESS,
      ...(p || {}),
      schemaVersion: 2,
      settings: { ...DEFAULT_PROGRESS.settings, ...(p?.settings || {}) },
      streak: { ...DEFAULT_PROGRESS.streak, ...(p?.streak || {}) },
      dailyStats: { ...DEFAULT_PROGRESS.dailyStats, ...(p?.dailyStats || {}) },
      attempts: Array.isArray(p?.attempts) ? p.attempts : [],
      timeBlocks: Array.isArray(p?.timeBlocks) ? p.timeBlocks : [],
      pet: p?.pet && typeof p.pet === 'object'
        ? { enabled: p.pet.enabled !== false, current: p.pet.current || null, collection: Array.isArray(p.pet.collection) ? p.pet.collection : [] }
        : { enabled: true, current: null, collection: [] },
      vocab: p?.vocab && typeof p.vocab === 'object' ? p.vocab : {},
      grammar: p?.grammar && typeof p.grammar === 'object' ? p.grammar : {},
      mistakes: Array.isArray(p?.mistakes) ? p.mistakes : [],
      miniTests: Array.isArray(p?.miniTests) ? p.miniTests : []
    };
  }

  function readLocalProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) return normalizeProgress(JSON.parse(raw));
    } catch (_) {}
    return normalizeProgress(DEFAULT_PROGRESS);
  }

  function writeLocalProgress(p) {
    const norm = normalizeProgress(p);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(norm));
    if (global.Capacitor?.Plugins?.Preferences) {
      global.Capacitor.Plugins.Preferences.set({ key: PROGRESS_KEY, value: JSON.stringify(norm) }).catch(() => {});
    }
    return norm;
  }

  function readPendingQueue() {
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function writePendingQueue(arr) {
    localStorage.setItem(PENDING_KEY, JSON.stringify(arr));
  }

  function readPendingBlocks() {
    try {
      const raw = localStorage.getItem(PENDING_BLOCKS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function writePendingBlocks(arr) {
    localStorage.setItem(PENDING_BLOCKS_KEY, JSON.stringify(arr));
  }

  function mergeAndComputeRealSeconds(timeBlocks, targetDate) {
    const [y, m, d] = targetDate.split('-').map(Number);
    const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    const dayEnd = new Date(y, m - 1, d + 1, 0, 0, 0, 0).getTime();

    const dayBlocks = (timeBlocks || [])
      .filter((b) => b && typeof b.startMs === 'number' && typeof b.endMs === 'number' && b.endMs > b.startMs)
      .map((b) => ({ startMs: Math.max(b.startMs, dayStart), endMs: Math.min(b.endMs, dayEnd) }))
      .filter((b) => b.endMs > b.startMs)
      .sort((a, b) => a.startMs - b.startMs);
    if (dayBlocks.length === 0) return 0;
    const merged = [dayBlocks[0]];
    for (let i = 1; i < dayBlocks.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = dayBlocks[i];
      if (cur.startMs <= prev.endMs) prev.endMs = Math.max(prev.endMs, cur.endMs);
      else merged.push(cur);
    }
    return Math.round(merged.reduce((s, b) => s + (b.endMs - b.startMs), 0) / 1000);
  }

  function recordTimeBlock(block) {
    if (!block || !block.blockId || typeof block.startMs !== 'number' || typeof block.endMs !== 'number' || block.endMs <= block.startMs) {
      return readLocalProgress();
    }
    const today = block.date || todayStr();
    const local = readLocalProgress();
    if (!Array.isArray(local.timeBlocks)) local.timeBlocks = [];
    const idx = local.timeBlocks.findIndex((x) => x.blockId === block.blockId);
    if (idx >= 0) {
      local.timeBlocks[idx] = {
        ...local.timeBlocks[idx],
        date: today,
        startMs: Math.min(local.timeBlocks[idx].startMs, block.startMs),
        endMs: Math.max(local.timeBlocks[idx].endMs, block.endMs)
      };
    } else {
      local.timeBlocks.push({ blockId: block.blockId, date: today, startMs: block.startMs, endMs: block.endMs });
    }
    if (!local.dailyStats || local.dailyStats.date !== today) {
      local.dailyStats = { date: today, newWordsLearned: 0, reviewedCount: 0, minutesToday: 0, estimatedMinutesToday: 0, realSecondsToday: 0 };
    }
    const realSec = mergeAndComputeRealSeconds(local.timeBlocks, today);
    local.dailyStats.realSecondsToday = realSec;
    local.dailyStats.minutesToday = Math.floor(realSec / 60);
    if (local.dailyStats.minutesToday >= 30 && !local.streak.goal30Days.includes(today)) {
      local.streak.goal30Days.push(today);
    }
    writeLocalProgress(local);

    const pending = readPendingBlocks();
    const pIdx = pending.findIndex((x) => x.blockId === block.blockId);
    if (pIdx >= 0) pending[pIdx] = { ...pending[pIdx], ...block, date: today };
    else pending.push({ ...block, date: today });
    writePendingBlocks(pending);

    return local;
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 2500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // Tải nội dung học từ bundle cục bộ (hoạt động 100% offline trên APK & Web)
  async function loadVocab() {
    try {
      const res = await fetch('./content/vocab.json');
      if (res.ok) return await res.json();
    } catch (_) {}
    const serverUrl = getServerUrl();
    if (serverUrl) {
      const res = await fetchWithTimeout(`${serverUrl}/api/vocab`);
      if (res.ok) return await res.json();
    }
    return [];
  }

  async function loadGrammarIndex() {
    try {
      const res = await fetch('./content/grammar/index.json');
      if (res.ok) return await res.json();
    } catch (_) {}
    const serverUrl = getServerUrl();
    if (serverUrl) {
      const res = await fetchWithTimeout(`${serverUrl}/api/grammar`);
      if (res.ok) return await res.json();
    }
    return [];
  }

  async function loadGrammarTopic(topicId) {
    try {
      const res = await fetch(`./content/grammar/${topicId}.json`);
      if (res.ok) return await res.json();
    } catch (_) {}
    const serverUrl = getServerUrl();
    if (serverUrl) {
      const res = await fetchWithTimeout(`${serverUrl}/api/grammar/${topicId}`);
      if (res.ok) return await res.json();
    }
    throw new Error('Không tìm thấy chủ điểm');
  }

  async function buildMiniTest(topicIds) {
    const list = await loadGrammarIndex();
    const targets = topicIds && topicIds.length > 0 ? topicIds : list.map((t) => t.id);
    const pool = [];
    for (const tid of targets) {
      try {
        const topic = await loadGrammarTopic(tid);
        if (Array.isArray(topic.questions)) {
          pool.push(...topic.questions.map((q) => ({ ...q, topicId: topic.id, topicTitle: topic.title })));
        }
      } catch (_) {}
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return { topicIds: targets, questions: pool.slice(0, 30) };
  }

  function applyAttemptLocally(progress, payload) {
    const { attemptId, type, itemId, correct, userAnswer, topicId, topicTitle, skillTag, guessing, selfCorrected, question, options, correctAnswer, explanation, sessionId, itemIndex, nextIndex, answeredAt } = payload;
    if (progress.attempts.some((a) => a.attemptId === attemptId)) return progress;

    const today = answeredAt ? todayStr(answeredAt) : todayStr();
    if (!progress.dailyStats || progress.dailyStats.date !== today) {
      progress.dailyStats = { date: today, newWordsLearned: 0, reviewedCount: 0, minutesToday: 0, estimatedMinutesToday: 0, realSecondsToday: 0 };
    }
    progress.dailyStats.estimatedMinutesToday = +((progress.dailyStats.estimatedMinutesToday || 0) + (type === 'vocab' ? 0.5 : 1)).toFixed(1);

    const rating = payload.rating || (correct ? 'good' : 'again');
    const isSuccess = rating !== 'again' && Boolean(correct !== false);

    const isFirstTry = !progress.attempts.some((a) => a.questionId === itemId);
    progress.attempts.push({
      attemptId,
      questionId: itemId,
      itemType: type,
      skill: skillTag || topicId || 'vocab',
      mode: isFirstTry ? 'first_try' : 'review',
      correct: isSuccess,
      guessing: Boolean(guessing),
      selfCorrected: Boolean(selfCorrected),
      rating: type === 'vocab' ? rating : null,
      sessionId: sessionId || null,
      itemIndex: typeof itemIndex === 'number' ? itemIndex : null,
      answeredAt: answeredAt || new Date().toISOString()
    });

    if (type === 'vocab') {
      const existing = progress.vocab[itemId];
      const anki = computeAnkiNext(existing, rating, today);
      if (!existing) progress.dailyStats.newWordsLearned += 1;
      else progress.dailyStats.reviewedCount += 1;
      progress.vocab[itemId] = {
        state: anki.state,
        box: anki.box,
        intervalDays: anki.intervalDays,
        easeFactor: anki.easeFactor,
        reps: anki.reps,
        nextReview: anki.nextReview,
        dueAt: anki.dueAt,
        lastReviewed: today,
        correctCount: (existing?.correctCount || 0) + (rating !== 'again' ? 1 : 0),
        wrongCount: (existing?.wrongCount || 0) + (rating === 'again' ? 1 : 0)
      };
    } else if (type === 'grammar') {
      if ((!correct || guessing) && question && options && correctAnswer) {
        const idx = progress.mistakes.findIndex((m) => m.questionId === itemId && !m.resolved);
        const rec = {
          id: `m-${itemId}-${Date.now()}`,
          topicId,
          topicTitle,
          skillTag: skillTag || topicId || 'general',
          questionId: itemId,
          question,
          options,
          userAnswer: guessing && correct ? `Đoán đúng (${userAnswer})` : (userAnswer || 'Chưa chọn'),
          correctAnswer,
          explanation: explanation || '',
          reason: guessing && correct ? 'Đoán đúng' : '',
          rule: '',
          retryCorrectStreak: 0,
          lastCorrectDate: null,
          pinnedForTomorrow: false,
          date: today,
          resolved: false
        };
        if (idx >= 0) progress.mistakes[idx] = { ...progress.mistakes[idx], ...rec, id: progress.mistakes[idx].id, retryCorrectStreak: 0, lastCorrectDate: null };
        else progress.mistakes.push(rec);
      }
    } else if (type === 'mistake') {
      const m = progress.mistakes.find((x) => x.questionId === itemId && !x.resolved);
      if (m) {
        if (correct) {
          if ((m.retryCorrectStreak || 0) === 0) {
            m.retryCorrectStreak = 1;
            m.lastCorrectDate = today;
          } else if (m.lastCorrectDate !== today) {
            m.retryCorrectStreak = 2;
            m.resolved = true;
            m.pinnedForTomorrow = false;
          }
        } else {
          m.retryCorrectStreak = 0;
          m.lastCorrectDate = null;
        }
      }
    }

    if (progress.activeSession && (!sessionId || progress.activeSession.id === sessionId) && typeof nextIndex === 'number') {
      progress.activeSession.currentIndex = nextIndex;
      if (nextIndex >= (progress.activeSession.items || []).length) {
        progress.activeSession = null;
      }
    }

    const yesterday = addDays(today, -1);
    const twoDaysAgo = addDays(today, -2);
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
    if (progress.dailyStats.minutesToday >= 30 && !progress.streak.goal30Days.includes(today)) {
      progress.streak.goal30Days.push(today);
    }

    scheduleCloudSync();
    return writeLocalProgress(progress);
  }

  async function loadProgress() {
    let local = readLocalProgress();
    const serverUrl = getServerUrl();
    if (!serverUrl) return local;

    try {
      // Nếu có lượt chờ gửi, đồng bộ trước rồi lấy tiến độ mới nhất từ PC
      if (readPendingQueue().length > 0 || readPendingBlocks().length > 0) {
        const synced = await syncPendingNow();
        if (synced.ok && synced.progress) return synced.progress;
      }
      const res = await fetchWithTimeout(`${serverUrl}/api/progress`, {}, 2000);
      if (res.ok) {
        const remote = await res.json();
        // Nếu bản local có activeSession chưa xong mà remote không có, giữ lại local activeSession
        if (local.activeSession && !remote.activeSession) {
          remote.activeSession = local.activeSession;
        }
        return writeLocalProgress(remote);
      }
    } catch (_) {}
    return local;
  }

  async function saveProgress(progress) {
    const saved = writeLocalProgress(progress);
    scheduleCloudSync();
    const serverUrl = getServerUrl();
    if (serverUrl) {
      fetchWithTimeout(`${serverUrl}/api/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saved)
      }, 2000).catch(() => {});
    }
    return saved;
  }

  async function startSession(mode = 'daily', forceNew = false, vocabList = []) {
    const local = readLocalProgress();
    if (!forceNew && local.activeSession && Array.isArray(local.activeSession.items) && local.activeSession.currentIndex < local.activeSession.items.length) {
      return { activeSession: local.activeSession, resumed: true };
    }

    const serverUrl = getServerUrl();
    if (serverUrl) {
      try {
        const res = await fetchWithTimeout(`${serverUrl}/api/session/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, forceNew })
        }, 2500);
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.activeSession) {
            local.activeSession = data.activeSession;
            writeLocalProgress(local);
            return data;
          }
        }
      } catch (_) {}
    }

    // Fallback tạo phiên hoàn toàn offline trên điện thoại (kể cả lần đầu ở chế độ máy bay)
    const today = todayStr();
    const nowMs = Date.now();
    const dueVocab = [];
    const newVocab = [];
    for (const v of vocabList) {
      const rec = local.vocab[v.id];
      if (rec) {
        if (isVocabDue(rec, today, nowMs)) {
          const dueMs = rec.dueAt ? Date.parse(rec.dueAt) : NaN;
          dueVocab.push({ ...v, box: rec.box || 1, isNew: false, _dueAtNow: !Number.isNaN(dueMs) && dueMs <= nowMs });
        }
      } else {
        newVocab.push({ ...v, box: 0, isNew: true });
      }
    }
    dueVocab.sort((a, b) => (b._dueAtNow ? 1 : 0) - (a._dueAtNow ? 1 : 0) || a.box - b.box);
    if (mode === 'familiar3') {
      const familiar = vocabList
        .filter((v) => local.vocab[v.id] && ((local.vocab[v.id].box || 1) >= 3 || (local.vocab[v.id].correctCount || 0) > 0))
        .slice(0, 3)
        .map((v) => ({ ...v, box: local.vocab[v.id].box || 3, isNew: false }));
      if (familiar.length > 0) {
        const activeSession = {
          id: `sess-${Date.now()}`,
          mode,
          date: today,
          currentIndex: 0,
          items: familiar.map((v) => ({ type: 'vocab', id: v.id, data: v })),
          createdAt: new Date().toISOString()
        };
        local.activeSession = activeSession;
        writeLocalProgress(local);
        return { activeSession, resumed: false };
      }
    }

    const vocabLimit = mode === 'one' ? 0 : (mode === 'busy' ? 3 : (mode === 'boost' ? 15 : 5));
    const selectedVocab = vocabLimit > 0 ? (dueVocab.length > 0 ? dueVocab : newVocab).slice(0, vocabLimit) : [];

    const topicsIdx = await loadGrammarIndex();
    let chosenTopic = null;
    for (const t of topicsIdx) {
      const g = local.grammar[t.id];
      if ((!g || g.attempts === 0 || g.lastAccuracy < 70) && t.questionCount > 0) {
        chosenTopic = await loadGrammarTopic(t.id);
        break;
      }
    }
    if (!chosenTopic && topicsIdx.length > 0) {
      chosenTopic = await loadGrammarTopic(topicsIdx[0].id);
    }

    const activeMistakes = (local.mistakes || [])
      .filter((m) => isMistakeDueToday(m, today))
      .sort((a, b) => (b.pinnedForTomorrow ? 1 : 0) - (a.pinnedForTomorrow ? 1 : 0));
    const mistakeLimit = mode === 'one' ? 0 : (mode === 'boost' ? 5 : 2);
    const selectedMistakes = mistakeLimit > 0 ? activeMistakes.slice(0, mistakeLimit) : [];
    const mistakeQIds = new Set(selectedMistakes.map((m) => m.questionId));
    const grammarCount = mode === 'one' ? 1 : (mode === 'busy' ? (selectedMistakes.length === 0 ? 2 : 0) : (mode === 'boost' ? 10 : 5));

    let selectedGrammar = [];
    if (chosenTopic && Array.isArray(chosenTopic.questions) && grammarCount > 0) {
      const recentIds = new Set((local.attempts || []).slice(-60).map((a) => a.questionId));
      const fresh = chosenTopic.questions.filter((q) => !recentIds.has(q.id) && !mistakeQIds.has(q.id));
      const pool = fresh.length >= grammarCount ? fresh : chosenTopic.questions.filter((q) => !mistakeQIds.has(q.id));
      selectedGrammar = pool.slice(0, grammarCount).map((q) => ({ ...q, topicId: chosenTopic.id, topicTitle: chosenTopic.title }));
    }

    const activeSession = {
      id: `sess-${Date.now()}`,
      mode,
      date: today,
      currentIndex: 0,
      items: [
        ...selectedVocab.map((v) => ({ type: 'vocab', id: v.id, data: v })),
        ...selectedGrammar.map((q) => ({ type: 'grammar', id: q.id, data: q })),
        ...selectedMistakes.map((m) => ({ type: 'mistake', id: m.questionId, data: m }))
      ],
      createdAt: new Date().toISOString()
    };

    local.activeSession = activeSession;
    writeLocalProgress(local);
    return { activeSession, resumed: false };
  }

  async function recordAttempt(payload) {
    const attemptPayload = {
      ...payload,
      attemptId: payload.attemptId || `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      answeredAt: payload.answeredAt || new Date().toISOString()
    };

    // 1. Lưu cục bộ & đưa vào hàng đợi chờ gửi TRƯỚC khi gọi mạng
    let local = readLocalProgress();
    local = applyAttemptLocally(local, attemptPayload);
    const queue = readPendingQueue();
    queue.push(attemptPayload);
    writePendingQueue(queue);

    // 2. Thử gửi ngầm ở nền nếu có địa chỉ PC (không chặn UI bấm kết quả)
    const serverUrl = getServerUrl();
    if (serverUrl) {
      fetchWithTimeout(`${serverUrl}/api/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attemptPayload)
      }, 2500).then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (data.ok) {
          const nextQueue = readPendingQueue().filter((x) => x.attemptId !== attemptPayload.attemptId);
          writePendingQueue(nextQueue);
        }
      }).catch(() => {});
    }

    global.dispatchEvent(new global.CustomEvent('toeic:study-activity'));
    return { ok: true, progress: local, pendingCount: readPendingQueue().length };
  }

  async function checkConnection(url) {
    const target = (url || getServerUrl() || '').trim().replace(/\/+$/, '');
    if (!target) return { ok: false, error: 'Chưa nhập địa chỉ PC' };
    try {
      const res = await fetchWithTimeout(`${target}/api/ping`, {}, 2500);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data = await res.json();
      return { ok: Boolean(data.ok), url: target };
    } catch (err) {
      return { ok: false, error: 'Không kết nối được tới PC (kiểm tra Wi-Fi / Firewall)' };
    }
  }

  async function syncPendingNow() {
    const serverUrl = getServerUrl();
    if (!serverUrl) return { ok: false, error: 'Chưa cấu hình địa chỉ PC' };

    const queue = readPendingQueue();
    const pendingBlocks = readPendingBlocks();
    const local = readLocalProgress();
    const mistakeNotes = (local.mistakes || [])
      .filter((m) => m.reason || m.rule)
      .map((m) => ({ questionId: m.questionId, reason: m.reason, rule: m.rule }));

    try {
      const res = await fetchWithTimeout(`${serverUrl}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attempts: queue,
          timeBlocks: pendingBlocks,
          activeSession: local.activeSession,
          pet: local.pet,
          grammar: local.grammar || {},
          miniTests: local.miniTests || [],
          mistakeNotes
        })
      }, 4000);

      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data = await res.json();
      if (data.ok) {
        const sentIds = new Set(queue.map((x) => x.attemptId));
        const remaining = readPendingQueue().filter((x) => !sentIds.has(x.attemptId));
        writePendingQueue(remaining);

        const sentBlockIds = new Set(pendingBlocks.map((b) => b.blockId));
        const remainingBlocks = readPendingBlocks().filter((b) => !sentBlockIds.has(b.blockId));
        writePendingBlocks(remainingBlocks);

        if (data.progress) {
          writeLocalProgress(data.progress);
        }
        return {
          ok: true,
          appliedCount: data.appliedCount || 0,
          skippedCount: data.skippedCount || 0,
          pendingCount: remaining.length + remainingBlocks.length,
          progress: data.progress
        };
      }
      return { ok: false, error: 'Server từ chối đồng bộ' };
    } catch (err) {
      return { ok: false, error: 'Không thể kết nối tới PC để đồng bộ' };
    }
  }

  function isMistakeDueToday(m, today = todayStr()) {
    if (!m || m.resolved) return false;
    return !((m.retryCorrectStreak || 0) >= 1 && m.lastCorrectDate === today);
  }

  async function autoDetectServer(extraCandidates = []) {
    const rawList = [
      getServerUrl(),
      DEFAULT_PC_URL,
      'http://127.0.0.1:3000',
      'http://localhost:3000',
      'http://100.79.231.57:3000',
      ...extraCandidates
    ];
    const unique = Array.from(new Set(rawList.map(normalizeServerUrl).filter(Boolean)));
    const checks = unique.map(async (url) => {
      const res = await checkConnection(url);
      if (res.ok) return url;
      throw new Error('unreachable');
    });
    try {
      const foundUrl = await Promise.any(checks);
      setServerUrl(foundUrl);
      return { ok: true, url: foundUrl };
    } catch (_) {
      return { ok: false, error: 'Không tìm thấy PC đang chạy server (cổng 3000) trong cùng Wi-Fi' };
    }
  }

  function importProgressBackup(raw) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('File sao lưu không hợp lệ');
    }
    const payload = raw.progress && typeof raw.progress === 'object' ? raw.progress : raw;
    if (!payload.vocab && !payload.grammar && !Array.isArray(payload.attempts)) {
      throw new Error('File không chứa dữ liệu học TOEIC');
    }
    const normalized = normalizeProgress(payload);
    writeLocalProgress(normalized);
    return normalized;
  }

  function getCloudProfile() {
    return (localStorage.getItem(CLOUD_PROFILE_KEY) || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  }

  function setCloudProfile(profileId) {
    const cleaned = (profileId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (cleaned) localStorage.setItem(CLOUD_PROFILE_KEY, cleaned);
    else localStorage.removeItem(CLOUD_PROFILE_KEY);
    return cleaned;
  }

  function getLastCloudSyncAt() {
    return localStorage.getItem(CLOUD_LAST_SYNC_KEY) || '';
  }

  function mergeProgress(localRaw, remoteRaw) {
    const local = normalizeProgress(localRaw || {});
    if (!remoteRaw || typeof remoteRaw !== 'object') return local;
    const remote = normalizeProgress(remoteRaw);

    const vocab = { ...remote.vocab };
    for (const [id, lRec] of Object.entries(local.vocab || {})) {
      const rRec = vocab[id];
      if (!rRec) {
        vocab[id] = lRec;
        continue;
      }
      const lScore = (lRec.correctCount || 0) + (lRec.wrongCount || 0);
      const rScore = (rRec.correctCount || 0) + (rRec.wrongCount || 0);
      if (lScore > rScore || (lScore === rScore && ((lRec.box || 1) > (rRec.box || 1) || (lRec.lastReview || '') >= (rRec.lastReview || '')))) {
        vocab[id] = lRec;
      }
    }

    const grammar = { ...remote.grammar };
    for (const [tid, lG] of Object.entries(local.grammar || {})) {
      const rG = grammar[tid];
      if (!rG || (lG.attempts || 0) > (rG.attempts || 0) || ((lG.attempts || 0) === (rG.attempts || 0) && (lG.bestScore || 0) >= (rG.bestScore || 0))) {
        grammar[tid] = lG;
      }
    }

    const attMap = new Map();
    [...(remote.attempts || []), ...(local.attempts || [])].forEach((a) => {
      if (!a) return;
      const key = a.attemptId || `${a.answeredAt || ''}|${a.itemId || ''}|${a.questionId || ''}`;
      if (!attMap.has(key)) attMap.set(key, a);
    });
    const attempts = Array.from(attMap.values())
      .sort((a, b) => String(a.answeredAt || '').localeCompare(String(b.answeredAt || '')))
      .slice(-1200);

    const mistakeMap = new Map();
    [...(remote.mistakes || []), ...(local.mistakes || [])].forEach((m) => {
      if (!m) return;
      const key = m.questionId || m.id;
      const prev = mistakeMap.get(key);
      if (!prev) {
        mistakeMap.set(key, m);
      } else if (m.resolved && !prev.resolved) {
        mistakeMap.set(key, m);
      } else if (!prev.resolved && !m.resolved && (m.retryCorrectStreak || 0) >= (prev.retryCorrectStreak || 0)) {
        mistakeMap.set(key, { ...prev, ...m });
      }
    });
    const mistakes = Array.from(mistakeMap.values());

    const mtMap = new Map();
    [...(remote.miniTests || []), ...(local.miniTests || [])].forEach((mt) => {
      if (!mt) return;
      const key = `${mt.date || ''}|${mt.score || 0}|${mt.total || 0}`;
      if (!mtMap.has(key)) mtMap.set(key, mt);
    });
    const miniTests = Array.from(mtMap.values()).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

    let dailyStats = local.dailyStats;
    if (remote.dailyStats?.date && local.dailyStats?.date) {
      if (remote.dailyStats.date === local.dailyStats.date) {
        dailyStats = {
          ...local.dailyStats,
          newWordsLearned: Math.max(local.dailyStats.newWordsLearned || 0, remote.dailyStats.newWordsLearned || 0),
          reviewedCount: Math.max(local.dailyStats.reviewedCount || 0, remote.dailyStats.reviewedCount || 0),
          realSecondsToday: Math.max(local.dailyStats.realSecondsToday || 0, remote.dailyStats.realSecondsToday || 0),
          estimatedMinutesToday: Math.max(local.dailyStats.estimatedMinutesToday || 0, remote.dailyStats.estimatedMinutesToday || 0)
        };
      } else if (remote.dailyStats.date > local.dailyStats.date) {
        dailyStats = remote.dailyStats;
      }
    }

    const lLast = local.streak?.lastActiveDate || '';
    const rLast = remote.streak?.lastActiveDate || '';
    const streakCurrent = lLast === rLast
      ? Math.max(local.streak?.current || 0, remote.streak?.current || 0)
      : (rLast > lLast ? (remote.streak?.current || 0) : (local.streak?.current || 0));
    const streak = {
      current: streakCurrent,
      longest: Math.max(local.streak?.longest || 0, remote.streak?.longest || 0, streakCurrent),
      lastActiveDate: rLast > lLast ? rLast : lLast || null,
      goal30Days: Array.from(new Set([...(remote.streak?.goal30Days || []), ...(local.streak?.goal30Days || [])])).sort(),
      freezeUsedDates: Array.from(new Set([...(remote.streak?.freezeUsedDates || []), ...(local.streak?.freezeUsedDates || [])])).sort()
    };

    const isCustomPet = (p) => p && p.current && ((p.collection && p.collection.length > 0) || p.current.name !== 'Pao' || p.current.species !== 'panda');
    const pet = isCustomPet(local.pet) ? local.pet : (isCustomPet(remote.pet) ? remote.pet : (local.pet || remote.pet));

    return normalizeProgress({
      ...local,
      vocab,
      grammar,
      attempts,
      mistakes,
      miniTests,
      dailyStats,
      streak,
      pet,
      activeSession: local.activeSession || remote.activeSession || null
    });
  }

  function emitCloudSyncEvent(detail) {
    try {
      global.dispatchEvent(new CustomEvent('toeic:cloud-sync', { detail }));
    } catch (_) {}
  }

  async function syncCloudNow(profileOverride = null) {
    const profileId = profileOverride ? setCloudProfile(profileOverride) : getCloudProfile();
    if (!profileId) {
      return { ok: false, error: 'Chưa chọn hồ sơ đồng bộ (Hà / Nhung)' };
    }
    emitCloudSyncEvent({ syncing: true, profileId });
    const endpoint = `${FIREBASE_DB_URL}/profiles/${encodeURIComponent(profileId)}.json`;
    try {
      const getRes = await fetchWithTimeout(endpoint, { method: 'GET' }, 6000);
      if (!getRes.ok) {
        const fail = { ok: false, profileId, error: `Cloud trả về lỗi (${getRes.status})` };
        emitCloudSyncEvent(fail);
        return fail;
      }
      const remoteWrapper = await getRes.json();
      const local = readLocalProgress();
      const merged = mergeProgress(local, remoteWrapper?.progress || remoteWrapper || null);
      writeLocalProgress(merged);

      const syncedAt = new Date().toISOString();
      const putRes = await fetchWithTimeout(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: merged, updatedAt: syncedAt })
      }, 6000);
      if (!putRes.ok) {
        const fail = { ok: false, profileId, error: `Không thể lưu lên Cloud (${putRes.status})` };
        emitCloudSyncEvent(fail);
        return fail;
      }
      localStorage.setItem(CLOUD_LAST_SYNC_KEY, syncedAt);
      const okRes = { ok: true, profileId, progress: merged, syncedAt };
      emitCloudSyncEvent(okRes);
      return okRes;
    } catch (_) {
      const fail = { ok: false, profileId, error: 'Không có mạng hoặc không kết nối được Cloud' };
      emitCloudSyncEvent(fail);
      return fail;
    }
  }

  function scheduleCloudSync() {
    if (!getCloudProfile()) return;
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      syncCloudNow().catch(() => {});
    }, 1500);
  }

  function getGeminiKey() {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  }

  function setGeminiKey(key) {
    const cleaned = (key || '').trim();
    if (cleaned) localStorage.setItem(GEMINI_KEY_STORAGE, cleaned);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
    return cleaned;
  }

  async function askPaoAI(promptText) {
    const customKey = getGeminiKey();
    const endpoint = customKey
      ? `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(customKey)}`
      : `https://firebasevertexai.googleapis.com/v1beta/projects/${FIREBASE_PROJECT_ID}/locations/global/publishers/google/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(FIREBASE_AI_API_KEY)}`;
    try {
      const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 320 }
        })
      }, 12000);
      if (!res.ok) {
        return {
          ok: false,
          needsKey: res.status === 403 || res.status === 401,
          error: res.status === 403
            ? 'Cần dán Gemini API Key miễn phí (từ aistudio.google.com/apikey) vào mục Đồng bộ Cloud & AI.'
            : `AI tạm bận (HTTP ${res.status})`
        };
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) return { ok: false, error: 'AI chưa trả về nội dung.' };
      return { ok: true, text };
    } catch (_) {
      return { ok: false, error: 'Không có mạng hoặc AI không phản hồi.' };
    }
  }

  function getPartnerId(myId) {
    if (myId === 'ha') return 'nhung';
    if (myId === 'nhung') return 'ha';
    return '';
  }

  async function publishBuddyStatus(progress) {
    const myId = getCloudProfile();
    if (!myId || !progress) return;
    const today = todayStr();
    const todayMins = progress.dailyStats?.date === today
      ? Math.floor((progress.dailyStats?.realSecondsToday || 0) / 60)
      : 0;
    const payload = {
      id: myId,
      todayMinutes: todayMins,
      streak: Number(progress.streak?.current || 0),
      petName: progress.pet?.current?.name || 'Pao',
      updatedAt: new Date().toISOString()
    };
    try {
      await fetchWithTimeout(`${FIREBASE_DB_URL}/buddy/${encodeURIComponent(myId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 4000);
    } catch (_) {}
  }

  async function fetchBuddyStatus() {
    const myId = getCloudProfile();
    const partnerId = getPartnerId(myId);
    if (!myId || !partnerId) return null;
    try {
      const [bRes, cRes] = await Promise.all([
        fetchWithTimeout(`${FIREBASE_DB_URL}/buddy/${encodeURIComponent(partnerId)}.json`, {}, 4000),
        fetchWithTimeout(`${FIREBASE_DB_URL}/cheers/${encodeURIComponent(myId)}.json`, {}, 4000)
      ]);
      const buddy = bRes.ok ? await bRes.json() : null;
      const cheer = cRes.ok ? await cRes.json() : null;
      return { myId, partnerId, buddy, cheer };
    } catch (_) {
      return null;
    }
  }

  async function sendBuddyCheer(message = 'Cố lên nhé! Hôm nay giữ chuỗi cùng Pao nào 🔥🐼') {
    const myId = getCloudProfile();
    const partnerId = getPartnerId(myId);
    if (!myId || !partnerId) return { ok: false };
    try {
      const res = await fetchWithTimeout(`${FIREBASE_DB_URL}/cheers/${encodeURIComponent(partnerId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: myId, message, sentAt: new Date().toISOString() })
      }, 4000);
      return { ok: res.ok };
    } catch (_) {
      return { ok: false };
    }
  }

  async function clearBuddyCheer() {
    const myId = getCloudProfile();
    if (!myId) return;
    try {
      await fetchWithTimeout(`${FIREBASE_DB_URL}/cheers/${encodeURIComponent(myId)}.json`, { method: 'DELETE' }, 3000);
    } catch (_) {}
  }

  async function fetchRemoteConfig() {
    try {
      const res = await fetchWithTimeout(`${FIREBASE_DB_URL}/config.json`, {}, 4000);
      if (!res.ok) return null;
      const cfg = await res.json();
      if (cfg && typeof cfg === 'object') {
        if (cfg.geminiKey && !getGeminiKey()) {
          setGeminiKey(cfg.geminiKey);
        }
        return cfg;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  async function reviewSentenceAI({ word, meaning, sentence }) {
    const cleanSentence = String(sentence || '').trim();
    if (!cleanSentence) return { ok: false };
    const prompt = [
      `Target word: "${word || ''}" (meaning: ${meaning || ''}).`,
      `User sentence: "${cleanSentence}".`,
      'Keep the user\'s intended context and meaning (do NOT switch to a different topic). Check if it is grammatically correct and natural.',
      'If there are grammar/word-choice/spelling/missing-verb errors, rewrite it into ONE complete, natural English sentence using the target word.',
      'Return ONLY valid JSON (no markdown): {"ok": true/false, "corrected": "complete corrected English sentence", "note": "1 short Vietnamese sentence explaining what was fixed, or brief praise if correct"}'
    ].join('\n');

    const parseReviewJson = (rawText) => {
      const cleaned = String(rawText || '').replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const slice = (firstBrace >= 0 && lastBrace > firstBrace) ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed.corrected === 'string' && parsed.corrected.trim()) {
        return {
          ok: true,
          isOk: Boolean(parsed.ok),
          corrected: parsed.corrected.trim(),
          note: String(parsed.note || '').trim()
        };
      }
      return null;
    };

    const key = getGeminiKey();
    if (key) {
      try {
        const res = await fetchWithTimeout(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 320 }
          })
        }, 12000);
        if (res.ok) {
          const data = await res.json();
          const parsed = parseReviewJson(data?.candidates?.[0]?.content?.parts?.[0]?.text);
          if (parsed) return parsed;
        }
      } catch (_) {}
    }

    try {
      const res = await fetchWithTimeout('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'openai',
          jsonMode: true,
          messages: [
            { role: 'system', content: 'You are a concise, helpful English grammar tutor for Vietnamese learners. Always return ONLY valid JSON with keys "ok", "corrected", "note".' },
            { role: 'user', content: prompt }
          ]
        })
      }, 15000);
      if (res.ok) {
        const data = await res.json();
        const parsed = parseReviewJson(data?.choices?.[0]?.message?.content);
        if (parsed) return parsed;
      }
    } catch (_) {}

    return { ok: false };
  }

  async function checkEnglishGrammar(text) {
    const raw = String(text || '').trim();
    if (!raw) return { ok: false, error: 'Câu trống' };
    try {
      const body = `text=${encodeURIComponent(raw)}&language=en-US`;
      const res = await fetchWithTimeout('https://api.languagetool.org/v2/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      }, 7000);
      if (!res.ok) {
        return { ok: false, error: `LanguageTool HTTP ${res.status}` };
      }
      const data = await res.json();
      const matches = Array.isArray(data?.matches) ? data.matches : [];
      let corrected = raw;
      const sorted = matches
        .filter((m) => Array.isArray(m.replacements) && m.replacements.length > 0 && typeof m.offset === 'number' && typeof m.length === 'number')
        .slice()
        .sort((a, b) => b.offset - a.offset);
      let lastStart = corrected.length + 1;
      for (const m of sorted) {
        if (m.offset + m.length <= lastStart) {
          corrected = corrected.slice(0, m.offset) + m.replacements[0].value + corrected.slice(m.offset + m.length);
          lastStart = m.offset;
        }
      }
      if (!/^[A-Z]/.test(corrected)) {
        corrected = corrected.charAt(0).toUpperCase() + corrected.slice(1);
      }
      if (!/[.!?]$/.test(corrected)) {
        corrected += '.';
      }
      const notes = matches.slice(0, 2).map((m) => m.shortMessage || m.message).filter(Boolean);
      return {
        ok: true,
        hasErrors: matches.length > 0 || corrected !== raw,
        corrected,
        notes
      };
    } catch (_) {
      return { ok: false, error: 'Không có mạng để kiểm tra ngữ pháp' };
    }
  }

  async function generateSessionStory(words = []) {
    const cleanWords = [];
    const seen = new Set();
    for (const item of words) {
      const w = String(item?.word || '').trim();
      if (!w || seen.has(w.toLowerCase())) continue;
      seen.add(w.toLowerCase());
      cleanWords.push({
        word: w,
        meaning: String(item?.meaning || '').trim(),
        pos: String(item?.pos || '').trim(),
        exampleEn: String(item?.exampleEn || '').trim(),
        exampleVi: String(item?.exampleVi || '').trim()
      });
      if (cleanWords.length >= 25) break;
    }
    if (!cleanWords.length) {
      return { ok: false, error: 'Chưa có từ vựng nào trong phiên để ghép.' };
    }

    const key = getGeminiKey();
    const wordListText = cleanWords.map((w) => `- ${w.word}${w.pos ? ` (${w.pos})` : ''}: ${w.meaning}`).join('\n');
    const storyPrompt = [
      'Write ONE cohesive, natural, engaging short workplace/daily-life story paragraph in English (around 80-170 words) with a clear character and plot that weaves ALL of the following English vocabulary words naturally (base form or natural inflection):',
      wordListText,
      '',
      'Make the story flow smoothly from beginning to end—do NOT list sentences mechanically.',
      'Return ONLY valid JSON with keys "en" (the English story paragraph) and "vi" (natural Vietnamese translation of that story). Do not add markdown fences or extra text.'
    ].join('\n');

    const parseStoryJson = (rawText) => {
      const cleaned = String(rawText || '').replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      const slice = (firstBrace >= 0 && lastBrace > firstBrace) ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
      const parsed = JSON.parse(slice);
      if (parsed?.en && parsed?.vi) {
        return { en: String(parsed.en).trim(), vi: String(parsed.vi).trim() };
      }
      return null;
    };

    if (key) {
      try {
        const res = await fetchWithTimeout(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: storyPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 900 }
          })
        }, 16000);
        if (res.ok) {
          const data = await res.json();
          const parsed = parseStoryJson(data?.candidates?.[0]?.content?.parts?.[0]?.text);
          if (parsed) {
            return { ok: true, source: 'gemini', en: parsed.en, vi: parsed.vi, words: cleanWords };
          }
        }
      } catch (_) {}
    }

    // AI miễn phí không cần API key (Pollinations OpenAI-compatible)
    try {
      const res = await fetchWithTimeout('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'openai',
          jsonMode: true,
          seed: Math.floor(Math.random() * 1000000),
          messages: [
            { role: 'system', content: 'You are a creative TOEIC English teacher who writes smooth, natural, cohesive short stories and translates them into natural Vietnamese. Always return ONLY valid JSON with keys "en" and "vi".' },
            { role: 'user', content: storyPrompt }
          ]
        })
      }, 22000);
      if (res.ok) {
        const data = await res.json();
        const parsed = parseStoryJson(data?.choices?.[0]?.message?.content);
        if (parsed) {
          return { ok: true, source: 'ai-free', en: parsed.en, vi: parsed.vi, words: cleanWords };
        }
      }
    } catch (_) {}

    // Fallback offline khi mất mạng hoàn toàn
    const enParts = [];
    const viParts = [];
    cleanWords.forEach((w) => {
      const rawEn = w.exampleEn || `The team needed to ${w.word} before the deadline.`;
      const rawVi = w.exampleVi || `Nhóm cần xử lý "${w.meaning || w.word}" trước hạn.`;
      enParts.push(`${rawEn.replace(/[.!?]+$/, '')}.`);
      viParts.push(`${rawVi.replace(/[.!?]+$/, '')}.`);
    });

    return {
      ok: true,
      source: 'offline',
      en: enParts.join(' '),
      vi: viParts.join(' '),
      words: cleanWords,
      note: 'Đang offline hoặc AI tạm bận nên hiển thị tạm các câu ví dụ chuẩn.'
    };
  }

  global.ToeicStorage = {
    isNative,
    DEFAULT_PC_URL,
    normalizeServerUrl,
    getServerUrl,
    setServerUrl,
    autoDetectServer,
    importProgressBackup,
    getCloudProfile,
    setCloudProfile,
    getLastCloudSyncAt,
    syncCloudNow,
    scheduleCloudSync,
    fetchRemoteConfig,
    getGeminiKey,
    setGeminiKey,
    askPaoAI,
    reviewSentenceAI,
    generateSessionStory,
    checkEnglishGrammar,
    publishBuddyStatus,
    fetchBuddyStatus,
    sendBuddyCheer,
    clearBuddyCheer,
    getPendingCount: () => readPendingQueue().length + readPendingBlocks().length,
    previewAnkiIntervals,
    isVocabDue,
    isMistakeDueToday,
    localDateStr: todayStr,
    recordTimeBlock,
    loadVocab,
    loadGrammarIndex,
    loadGrammarTopic,
    buildMiniTest,
    loadProgress,
    saveProgress,
    startSession,
    recordAttempt,
    checkConnection,
    syncPendingNow
  };
})(window);
