// Study Companion — Bạn đồng hành học tập (tính XP thuần túy từ attempts đã dedupe)
(function (global) {
  const PET_CONFIG = {
    xp: { newQuestion: 2, dueReview: 2, correctedError: 3, dailyGoal: 5 },
    dailyBaseCap: 60,
    dailyGoalBonus: 5,
    stages: { egg: 0, crack: 25, hatch: 60, juvenile: 150, growing: 350, scholar: 650, completed: 1000 },
    sleepAfterDays: 2,
    species: [
      { id: 'panda', name: 'Gấu trúc', emoji: '🐼', defaultNick: 'Pao' },
      { id: 'cat', name: 'Mèo', emoji: '🐱', defaultNick: 'Mít' },
      { id: 'dog', name: 'Chó', emoji: '🐶', defaultNick: 'Bông' },
      { id: 'rabbit', name: 'Thỏ', emoji: '🐰', defaultNick: 'Bánh Bao' },
      { id: 'hamster', name: 'Hamster', emoji: '🐹', defaultNick: 'Hạt Dẻ' },
      { id: 'fox', name: 'Cáo', emoji: '🦊', defaultNick: 'Cam' },
      { id: 'penguin', name: 'Chim cánh cụt', emoji: '🐧', defaultNick: 'Băng' },
      { id: 'turtle', name: 'Rùa', emoji: '🐢', defaultNick: 'Cốm' },
      { id: 'capybara', name: 'Capybara', emoji: '🦫', defaultNick: 'Capy' }
    ]
  };

  function getSpeciesMeta(id) {
    return PET_CONFIG.species.find((s) => s.id === id) || PET_CONFIG.species[0];
  }

  function pickRandomSpecies() {
    const idx = Math.floor(Math.random() * PET_CONFIG.species.length);
    return PET_CONFIG.species[idx];
  }

  function ensurePetProfile(progress) {
    if (!progress.pet || typeof progress.pet !== 'object') {
      progress.pet = { enabled: true, current: null, collection: [] };
    }
    if (typeof progress.pet.enabled !== 'boolean') progress.pet.enabled = true;
    if (!Array.isArray(progress.pet.collection)) progress.pet.collection = [];

    if (!progress.pet.current) {
      const sp = PET_CONFIG.species[0];
      progress.pet.current = {
        id: `pet-${Date.now()}`,
        species: sp.id,
        name: sp.defaultNick,
        startedAt: new Date(0).toISOString() // Tính cả các lượt học đã có ở giai đoạn 1
      };
    } else if (progress.pet.current.name === 'Mochi') {
      progress.pet.current.species = 'panda';
      progress.pet.current.name = 'Pao';
    }
    return progress.pet;
  }

  function toLocalDateStr(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).slice(0, 10);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function buildStageVisualHtml(stage, sp, isSleeping) {
    const sleepBadge = isSleeping ? '<span class="pet-sleep-badge" aria-hidden="true">💤</span>' : '';
    const wrapImg = (src, alt, extraClass = '') =>
      `<span class="pet-stage-wrap"><img class="pet-stage-img${extraClass ? ' ' + extraClass : ''}" src="${src}" alt="${alt}" />${sleepBadge}</span>`;

    if (stage === 'egg') {
      return wrapImg('assets/pet/pao-egg.webp', 'Trứng đồng hành');
    }
    if (stage === 'crack') {
      return wrapImg('assets/pet/pao-crack.webp', 'Trứng bắt đầu nứt');
    }
    if (sp.id === 'panda') {
      if (stage === 'hatch' || stage === 'juvenile' || stage === 'growing') {
        return wrapImg('assets/pet/pao-hatch.webp', sp.defaultNick);
      }
      return wrapImg('assets/pet/pao-scholar.webp', sp.defaultNick, 'is-scholar');
    }

    const zzz = isSleeping ? '<text x="34" y="13" font-size="11">💤</text>' : '';
    if (stage === 'hatch') {
      // Ló đầu ra từ vỏ trứng vỡ
      return `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
        <text x="24" y="25" text-anchor="middle" font-size="18">${sp.emoji}</text>
        <path d="M11 26 L16 29 L21 25 L26 30 L31 25 L37 28 C37 37 31 42 24 42 C17 42 11 37 11 26 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2" stroke-linejoin="round"/>
        ${zzz}
      </svg>`;
    }
    if (stage === 'juvenile') {
      // Bé con nhỏ nhắn trên thảm cỏ
      return `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
        <ellipse cx="24" cy="40" rx="12" ry="3.5" fill="#bbf7d0"/>
        <text x="24" y="33" text-anchor="middle" font-size="22">${sp.emoji}</text>
        ${zzz}
      </svg>`;
    }
    if (stage === 'growing') {
      // Đang lớn + lấp lánh
      return `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="25" r="19" fill="#e0e7ff" opacity="0.55"/>
        <text x="24" y="34" text-anchor="middle" font-size="27">${sp.emoji}</text>
        <text x="9" y="15" font-size="11">✨</text>
        <text x="34" y="39" font-size="10">✨</text>
        ${zzz}
      </svg>`;
    }
    if (stage === 'scholar') {
      // Học giả nhỏ đội mũ tốt nghiệp
      return `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="26" r="20" fill="#dbeafe" opacity="0.7"/>
        <text x="24" y="36" text-anchor="middle" font-size="29">${sp.emoji}</text>
        <text x="24" y="14" text-anchor="middle" font-size="14">🎓</text>
        ${zzz}
      </svg>`;
    }
    // completed: Huyền thoại đội vương miện vàng + hào quang
    return `<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="26" r="21" fill="#fef08a" stroke="#eab308" stroke-width="1.8" opacity="0.85"/>
      <text x="24" y="37" text-anchor="middle" font-size="31">${sp.emoji}</text>
      <text x="24" y="13" text-anchor="middle" font-size="14">👑</text>
      ${zzz}
    </svg>`;
  }

  function computePetState(progress, todayStr) {
    const petData = ensurePetProfile(progress);
    const cur = petData.current;
    const startIso = cur.startedAt || new Date(0).toISOString();

    // Sắp xếp attempts theo thời gian tăng dần để tính XP xác định (deterministic)
    const sorted = (progress.attempts || [])
      .filter((a) => a && a.answeredAt && a.answeredAt >= startIso)
      .slice()
      .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));

    const seenNewQuestions = new Set();
    const lastVocabReviewDate = {};
    const dailyBaseXp = {};
    const activeDates = new Set();
    let newQuestionsCount = 0;
    let mistakesFixedCount = 0;

    for (const att of sorted) {
      const day = toLocalDateStr(att.answeredAt);
      if (!day) continue;
      activeDates.add(day);
      if (!dailyBaseXp[day]) dailyBaseXp[day] = 0;

      let earned = 0;
      if (att.itemType === 'mistake' && att.correct) {
        earned = PET_CONFIG.xp.correctedError;
        mistakesFixedCount += 1;
      } else if (att.mode === 'first_try' && !seenNewQuestions.has(att.questionId)) {
        seenNewQuestions.add(att.questionId);
        earned = PET_CONFIG.xp.newQuestion;
        newQuestionsCount += 1;
      } else if (att.itemType === 'vocab' && att.mode === 'review') {
        const prevDay = lastVocabReviewDate[att.questionId];
        if (prevDay && prevDay < day) {
          earned = PET_CONFIG.xp.dueReview;
        }
        lastVocabReviewDate[att.questionId] = day;
      }

      if (att.itemType === 'vocab' && !lastVocabReviewDate[att.questionId]) {
        lastVocabReviewDate[att.questionId] = day;
      }

      if (earned > 0) {
        dailyBaseXp[day] = Math.min(PET_CONFIG.dailyBaseCap, dailyBaseXp[day] + earned);
      }
    }

    const startDay = toLocalDateStr(startIso);
    let totalXp = 0;
    for (const day of Object.keys(dailyBaseXp)) {
      totalXp += dailyBaseXp[day];
    }
    const goalDays = (progress.streak?.goal30Days || []).filter((d) => !startDay || d >= startDay);
    for (const gd of goalDays) {
      if (activeDates.has(gd)) totalXp += PET_CONFIG.dailyGoalBonus;
    }

    const todayXp = (dailyBaseXp[todayStr] || 0) + (goalDays.includes(todayStr) && activeDates.has(todayStr) ? PET_CONFIG.dailyGoalBonus : 0);

    // Xác định giai đoạn (nứt trứng ~15p, ló đầu ~30p ngày đầu, rồi lớn dần tới 1000 XP)
    let stage = 'egg';
    let stageLabel = 'Trứng đồng hành';
    let nextTarget = PET_CONFIG.stages.crack;
    let prevFloor = 0;
    const sp = getSpeciesMeta(cur.species);
    let displayEmoji = '🥚';
    let displayHtml = null;

    if (totalXp >= PET_CONFIG.stages.completed) {
      stage = 'completed';
      stageLabel = `${sp.name} • Hoàn thành hành trình!`;
      nextTarget = PET_CONFIG.stages.completed;
      prevFloor = PET_CONFIG.stages.scholar;
      displayEmoji = `${sp.emoji}👑`;
    } else if (totalXp >= PET_CONFIG.stages.scholar) {
      stage = 'scholar';
      stageLabel = `${sp.name} • Học giả nhỏ`;
      nextTarget = PET_CONFIG.stages.completed;
      prevFloor = PET_CONFIG.stages.scholar;
      displayEmoji = `${sp.emoji}🎓`;
    } else if (totalXp >= PET_CONFIG.stages.growing) {
      stage = 'growing';
      stageLabel = `${sp.name} • Đang lớn`;
      nextTarget = PET_CONFIG.stages.scholar;
      prevFloor = PET_CONFIG.stages.growing;
      displayEmoji = `${sp.emoji}✨`;
    } else if (totalXp >= PET_CONFIG.stages.juvenile) {
      stage = 'juvenile';
      stageLabel = `${sp.name} • Bé con`;
      nextTarget = PET_CONFIG.stages.growing;
      prevFloor = PET_CONFIG.stages.juvenile;
      displayEmoji = sp.emoji;
    } else if (totalXp >= PET_CONFIG.stages.hatch) {
      stage = 'hatch';
      stageLabel = `${sp.name} • Vừa ló đầu ra!`;
      nextTarget = PET_CONFIG.stages.juvenile;
      prevFloor = PET_CONFIG.stages.hatch;
      displayEmoji = '🐣';
    } else if (totalXp >= PET_CONFIG.stages.crack) {
      stage = 'crack';
      stageLabel = 'Trứng bắt đầu nứt!';
      nextTarget = PET_CONFIG.stages.hatch;
      prevFloor = PET_CONFIG.stages.crack;
      displayEmoji = '🥚';
    }

    // Kiểm tra trạng thái ngủ (nghỉ >= 2 ngày, không phạt)
    let isSleeping = false;
    const lastActive = progress.streak?.lastActiveDate;
    if (lastActive && todayStr) {
      const diffMs = new Date(todayStr) - new Date(lastActive);
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays >= PET_CONFIG.sleepAfterDays) {
        isSleeping = true;
      }
    }

    displayHtml = buildStageVisualHtml(stage, sp, isSleeping);

    return {
      enabled: petData.enabled,
      current: cur,
      speciesMeta: sp,
      totalXp,
      todayXp,
      stage,
      stageLabel,
      displayEmoji: isSleeping ? `${displayEmoji}💤` : displayEmoji,
      displayHtml,
      isSleeping,
      prevFloor,
      nextTarget,
      stats: {
        daysStudied: activeDates.size,
        newQuestions: newQuestionsCount,
        mistakesFixed: mistakesFixedCount
      },
      collection: petData.collection
    };
  }

  global.ToeicPet = {
    PET_CONFIG,
    getSpeciesMeta,
    pickRandomSpecies,
    ensurePetProfile,
    computePetState
  };
})(window);
