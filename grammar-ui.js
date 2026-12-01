(function () {
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function renderFormula(vis) {
    const card = el('div', 'grammar-vis-card');
    if (vis.title) card.appendChild(el('div', 'grammar-vis-title', vis.title));
    const row = el('div', 'formula-row');
    (vis.blocks || []).forEach((blk, idx) => {
      if (idx > 0) row.appendChild(el('span', 'formula-plus', '+'));
      const isKey = typeof blk === 'object' ? Boolean(blk.key) : idx === (vis.blocks.length - 1);
      const label = typeof blk === 'object' ? (blk.label || '') : String(blk);
      const sub = typeof blk === 'object' ? (blk.sub || '') : '';
      const slot = el('div', isKey ? 'formula-slot key' : 'formula-slot');
      slot.appendChild(el('span', 'formula-slot-main', label));
      if (sub) slot.appendChild(el('span', 'formula-slot-sub', sub));
      row.appendChild(slot);
    });
    card.appendChild(row);
    if (vis.caption) card.appendChild(el('div', 'grammar-vis-caption', vis.caption));
    return card;
  }

  function renderTimeline(vis) {
    const card = el('div', 'grammar-vis-card');
    if (vis.title) card.appendChild(el('div', 'grammar-vis-title', vis.title));

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 420 116');
    svg.setAttribute('class', 'timeline-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', vis.caption || 'Trục thời gian ngữ pháp');

    const axis = document.createElementNS(ns, 'line');
    axis.setAttribute('x1', '28');
    axis.setAttribute('y1', '58');
    axis.setAttribute('x2', '392');
    axis.setAttribute('y2', '58');
    axis.setAttribute('stroke', 'currentColor');
    axis.setAttribute('stroke-opacity', '0.35');
    axis.setAttribute('stroke-width', '3');
    axis.setAttribute('stroke-linecap', 'round');
    svg.appendChild(axis);

    const nowX = 320;
    const nowLine = document.createElementNS(ns, 'line');
    nowLine.setAttribute('x1', String(nowX));
    nowLine.setAttribute('y1', '36');
    nowLine.setAttribute('x2', String(nowX));
    nowLine.setAttribute('y2', '80');
    nowLine.setAttribute('stroke', '#94a3b8');
    nowLine.setAttribute('stroke-dasharray', '4 3');
    nowLine.setAttribute('stroke-width', '2');
    svg.appendChild(nowLine);

    const nowLbl = document.createElementNS(ns, 'text');
    nowLbl.setAttribute('x', String(nowX));
    nowLbl.setAttribute('y', '24');
    nowLbl.setAttribute('text-anchor', 'middle');
    nowLbl.setAttribute('font-size', '11');
    nowLbl.setAttribute('font-weight', '700');
    nowLbl.setAttribute('fill', '#64748b');
    nowLbl.textContent = 'NOW';
    svg.appendChild(nowLbl);

    (vis.events || []).forEach((ev, idx) => {
      const pct = Math.max(8, Math.min(92, Number(ev.at ?? (25 + idx * 35))));
      const cx = 28 + (pct / 100) * 364;
      const color = ev.state === 'earlier' ? '#2563eb' : ev.state === 'later' ? '#16a34a' : '#f59e0b';

      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', '58');
      dot.setAttribute('r', '8');
      dot.setAttribute('fill', color);
      svg.appendChild(dot);

      const lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', String(cx));
      lbl.setAttribute('y', idx % 2 === 0 ? '94' : '24');
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '11.5');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', 'currentColor');
      lbl.textContent = ev.label || '';
      svg.appendChild(lbl);
    });

    card.appendChild(svg);
    if (vis.caption) card.appendChild(el('div', 'grammar-vis-caption', vis.caption));
    return card;
  }

  function renderContrast(vis) {
    const card = el('div', 'grammar-vis-card');
    if (vis.title) card.appendChild(el('div', 'grammar-vis-title', vis.title));
    const table = el('table', 'contrast-table');
    if (Array.isArray(vis.headers) && vis.headers.length) {
      const thead = document.createElement('thead');
      const tr = document.createElement('tr');
      vis.headers.forEach((h) => tr.appendChild(el('th', '', h)));
      thead.appendChild(tr);
      table.appendChild(thead);
    }
    const tbody = document.createElement('tbody');
    (vis.rows || []).forEach((row) => {
      const tr = document.createElement('tr');
      (row || []).forEach((cell, idx) => {
        const td = el('td', idx === 0 ? 'contrast-key' : '', cell);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    card.appendChild(table);
    if (vis.caption) card.appendChild(el('div', 'grammar-vis-caption', vis.caption));
    return card;
  }

  function renderVisuals(container, visuals) {
    if (!container) return;
    container.innerHTML = '';
    if (!Array.isArray(visuals) || visuals.length === 0) {
      container.classList.add('hidden');
      return;
    }
    visuals.forEach((vis) => {
      if (!vis || !vis.type) return;
      if (vis.type === 'formula') container.appendChild(renderFormula(vis));
      else if (vis.type === 'timeline') container.appendChild(renderTimeline(vis));
      else if (vis.type === 'contrast') container.appendChild(renderContrast(vis));
    });
    container.classList.remove('hidden');
  }

  function renderHighlightedQuestion(targetEl, questionText, anchors) {
    if (!targetEl) return;
    const text = String(questionText || '');
    targetEl.textContent = '';
    if (!Array.isArray(anchors) || anchors.length === 0) {
      targetEl.textContent = text;
      return;
    }

    const ranges = [];
    const lower = text.toLowerCase();
    anchors.forEach((a) => {
      const needle = (a?.text || '').trim();
      if (!needle) return;
      const idx = lower.indexOf(needle.toLowerCase());
      if (idx >= 0) {
        ranges.push({ start: idx, end: idx + needle.length, role: a.role || '' });
      }
    });

    if (ranges.length === 0) {
      targetEl.textContent = text;
      return;
    }

    ranges.sort((a, b) => a.start - b.start);
    let cursor = 0;
    ranges.forEach((r) => {
      if (r.start < cursor) return;
      if (r.start > cursor) {
        targetEl.appendChild(document.createTextNode(text.slice(cursor, r.start)));
      }
      const mark = el('mark', 'anchor-mark', text.slice(r.start, r.end));
      if (r.role) mark.title = r.role;
      targetEl.appendChild(mark);
      cursor = r.end;
    });
    if (cursor < text.length) {
      targetEl.appendChild(document.createTextNode(text.slice(cursor)));
    }
  }

  function renderFeedbackExtras(container, q) {
    if (!container) return;
    container.innerHTML = '';
    const fb = q?.feedback;
    if (!fb) {
      container.classList.add('hidden');
      return;
    }

    if (Array.isArray(fb.anchors) && fb.anchors.length > 0) {
      const anchorLine = el('div', 'fast-rule-anchor');
      const labels = fb.anchors.map((a) => `${a.text}${a.role ? ` (${a.role})` : ''}`).join(' • ');
      anchorLine.textContent = `🔑 Dấu hiệu: ${labels}`;
      container.appendChild(anchorLine);
    }

    if (fb.fastRule) {
      const ruleBox = el('div', 'fast-rule-box');
      ruleBox.textContent = `⏱️ Quy tắc 5 giây: ${fb.fastRule}`;
      container.appendChild(ruleBox);
    }

    const distractors = fb.distractors && typeof fb.distractors === 'object' ? fb.distractors : null;
    const keys = distractors ? Object.keys(distractors).filter((k) => k !== q.answer && distractors[k]) : [];
    if (keys.length > 0) {
      const toggle = el('button', 'distractors-toggle', '🔍 Vì sao các đáp án khác sai?');
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', 'false');
      const list = el('div', 'distractors-list hidden');
      keys.forEach((k) => {
        const row = el('div', 'distractor-row');
        const optWord = q.options?.[k] ? `${k}. ${q.options[k]}` : k;
        row.textContent = `${optWord} → ${distractors[k]}`;
        list.appendChild(row);
      });
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = list.classList.contains('hidden');
        list.classList.toggle('hidden', !willOpen);
        toggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        toggle.textContent = willOpen ? '🔍 Ẩn phân tích đáp án nhiễu' : '🔍 Vì sao các đáp án khác sai?';
      });
      container.appendChild(toggle);
      container.appendChild(list);
    }

    container.classList.remove('hidden');
  }

  window.GrammarUI = {
    renderVisuals,
    renderHighlightedQuestion,
    renderFeedbackExtras,
  };
})();
