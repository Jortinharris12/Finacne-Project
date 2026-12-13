/* Router, events, dialogs. */
(function () {
  const FW = window.FW;
  const { esc, fmt, num, calc } = FW;
  const ui = FW.ui;
  const $ = (s, r) => (r || document).querySelector(s);
  const view = $('#view');
  const S = () => FW.S();

  /* ---------- toast + tooltip ---------- */
  FW.toast = function (msg, kind) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  };
  const tip = $('#tip');
  function showTip(el, x, y) {
    tip.innerHTML = el.getAttribute('data-tip');
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14)) + 'px';
    tip.style.top = Math.max(8, y - h - 10) + 'px';
  }
  document.addEventListener('mousemove', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true; });
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && 'ontouchstart' in window) { showTip(el, e.clientX, e.clientY); } });
  document.addEventListener('scroll', () => (tip.hidden = true), true);

  /* ---------- dialog ---------- */
  FW.dialog = function (title, body, okLabel, onOk) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" class="dlg"><h3>${esc(title)}</h3><div class="dlg-b">${body}</div><div class="row end"><button class="ghost btn" value="cancel" formnovalidate>Cancel</button><button class="btn" value="ok">${esc(okLabel)}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => { if (d.returnValue === 'ok') onOk(d.querySelector('form')); d.remove(); });
    d.showModal();
    const first = d.querySelector('input,select'); if (first) first.focus();
  };

  /* ---------- rendering ---------- */
  function buildNav() {
    $('#nav').innerHTML = FW.NAV.map(([k, l]) => `<a href="#/${k}" data-v="${k}" ${ui.view === k ? 'aria-current="page"' : ''}>${FW.icon(k)}<span>${l}</span></a>`).join('');
    const nn = S().settings.names; $('#brandName').textContent = nn[0] === 'Person 1' && nn[1] === 'Person 2' ? 'Our household' : nn.join(' & ');
    $('#brandYear').textContent = 'Budget ' + S().settings.year;
  }
  function render(keepScroll) {
    const y = window.scrollY;
    const v = FW.views[ui.view] || FW.views.overview;
    const out = v();
    buildNav();
    $('#viewTitle').textContent = out.title;
    $('#viewSub').textContent = out.sub;
    $('#topTools').innerHTML = out.tools || '';
    view.innerHTML = out.html;
    document.title = out.title + ' · Household Finance';
    FW.afterRender(view, ui.view);
    if (FW.syncOn()) hideStructure();
    if (!FW.canEdit()) lockView(out);
    paintMode();
    if (keepScroll) window.scrollTo(0, y);
    FW.hydrateCharts();
  }
  function lockView() {
    const keep = (el) => el.closest('.stepper') || el.closest('.tabs') || el.closest('.filters') || /^(syncUrl|syncToken)$/.test(el.id) || /^(go|syncSave|syncNow|syncOff|tab|mprev|mnext|edit|export|csv)$/.test(el.dataset.act || '');
    view.querySelectorAll('input, select, button, textarea').forEach((el) => { if (!keep(el)) { el.disabled = true; el.title = 'Switch to Edit mode to change this'; } });
    const entry = $('#entry'); if (entry) entry.remove();
    $('#topTools').querySelectorAll('button').forEach((b) => { if (!b.closest('.stepper')) b.remove(); });
    view.querySelectorAll('[data-act="addLine"],[data-act="addInc"],[data-act="addGoal"],[data-act="addBasket"]').forEach((b) => b.remove());
    const msg = FW.role === 'viewer' ? 'View only on this device. Edit in the Google Sheet or on the device that uses the edit secret.' : 'View mode: nothing can be changed by accident.';
    view.insertAdjacentHTML('afterbegin', `<p class="ro-banner"><span>${msg}</span>${FW.role === 'viewer' ? '' : '<button class="btn" data-act="edit">Switch to Edit mode</button>'}</p>`);
  }
  function hideStructure() {
    // when connected to the sheet, rows are added or removed in the sheet itself
    view.querySelectorAll('[data-act="addLine"],[data-act="delLine"],[data-act="addInc"],[data-act="delInc"],[data-act="addBasket"],[data-act="delBasket"],[data-act="addGoal"],[data-act="delGoal"],[data-act="demo"],[data-act="clear"],.filebtn').forEach((b) => b.remove());
    if (/^(budget|income|baskets|goals)$/.test(ui.view)) view.insertAdjacentHTML('afterbegin', '<p class="hint">To add or remove a row, insert or delete it in your Google Sheet. It appears here within about 30 seconds. Amounts and names can be changed in both places.</p>');
  }
  function paintMode() {
    const b = $('#modeBtn');
    const viewer = FW.role === 'viewer';
    b.dataset.mode = viewer ? 'viewer' : FW.editing ? 'edit' : 'view';
    b.setAttribute('aria-pressed', String(FW.editing && !viewer));
    b.innerHTML = viewer ? '<span aria-hidden="true">🔒</span> View only' : FW.editing ? '<span aria-hidden="true">✎</span> Editing. Tap to lock' : '<span aria-hidden="true">🔒</span> View mode. Tap to edit';
    b.title = viewer ? 'This device uses the view secret and cannot change data' : FW.editing ? 'Switch back to view mode' : 'Switch to edit mode';
  }
  let idleTimer = null;
  function setEditing(on) {
    if (FW.role === 'viewer') { FW.toast('This device is view-only. Use the edit secret in Settings to edit.', 'warn'); return; }
    FW.editing = !!on;
    clearTimeout(idleTimer);
    if (FW.editing) idleTimer = setTimeout(() => { setEditing(false); FW.toast('Locked again after 10 minutes without changes'); }, 600000);
    render(true);
  }
  ['input', 'change', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { if (FW.editing) { clearTimeout(idleTimer); idleTimer = setTimeout(() => { setEditing(false); FW.toast('Locked again after 10 minutes without changes'); }, 600000); } }, true));
  $('#modeBtn').addEventListener('click', () => setEditing(!FW.editing));
  FW.render = render;
  FW.hydrateCharts = function () { /* charts size themselves from container width */
    view.querySelectorAll('[data-chart]').forEach((el) => {
      const w = el.clientWidth;
      if (!w || Math.abs(w - (+el.dataset.w || 0)) < 2) return;
      el.dataset.w = w;
      const svg = el.querySelector('svg');
      if (!svg) return;
      // re-render the view's chart at the real width
      const kind = el.dataset.chart, st = S();
      const ML = FW.MONTH_LONG.map((x) => x + ' ' + st.settings.year);
      if (kind === 'year') {
        const planned = calc.plannedTotal();
        el.innerHTML = FW.charts.series({ w, labels: FW.MONTHS, longLabels: ML, title: 'Income, planned and booked outflow by month', bars: [{ name: 'Booked outflow', color: 'var(--c2)', vals: FW.MONTHS.map((_, i) => (calc.hasData(i) ? calc.actualTotal(i) : 0)) }], lines: [{ name: 'Income', color: 'var(--c1)', vals: FW.MONTHS.map((_, i) => calc.income(i)), dots: true }, { name: 'Planned outflow', color: 'var(--ink-soft)', vals: FW.MONTHS.map(() => planned), dash: true }] });
      } else if (kind === 'pool') {
        const cum = { short: num(st.pools.short.opening), long: num(st.pools.long.opening) }, pr = { short: [], long: [] };
        FW.MONTHS.forEach(() => ['short', 'long'].forEach((k) => { cum[k] += calc.poolPlanned(k); pr[k].push(cum[k]); }));
        el.innerHTML = FW.charts.series({ w, h: 220, labels: FW.MONTHS, longLabels: ML, title: 'Projected savings value', lines: [{ name: 'Short term', color: 'var(--c3)', vals: pr.short, dots: true }, { name: 'Long term', color: 'var(--c6)', vals: pr.long, dots: true }] });
      }
    });
  };
  window.addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { view.querySelectorAll('[data-chart]').forEach((e) => (e.dataset.w = 0)); FW.hydrateCharts(); }, 150); }; })());

  function route() {
    const h = (location.hash || '#/overview').replace('#/', '');
    ui.view = FW.views[h] ? h : 'overview';
    render();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  FW.onChange(() => render(true));

  /* ---------- field changes ---------- */
  document.addEventListener('change', (e) => {
    if (!FW.canEdit() && !/^(mSel|lmSel|fLine|fWho)$/.test(e.target.id)) return;
    const el = e.target, k = el.dataset && el.dataset.k, st = S();
    if (el.id === 'mSel') { ui.month = +el.value; ui.lm = ui.month; return render(); }
    if (el.id === 'lmSel') { ui.lm = el.value === 'all' ? 'all' : +el.value; return render(); }
    if (el.id === 'fLine') { ui.fLine = el.value; return render(); }
    if (el.id === 'fWho') { ui.fWho = el.value; return render(); }
    if (el.id === 'importFile') return importFile(el.files[0]);
    if (!k) return;
    const id = el.dataset.id, f = el.dataset.f;
    const v = el.type === 'checkbox' ? el.checked : el.value;
    let full = false;
    if (k === 'line') { const l = st.lines.find((x) => x.id === id); l[f] = f === 'name' ? v : f === 'auto' ? v : Math.max(0, num(v)); full = f === 'name'; }
    else if (k === 'inc') {
      const r = st.income.find((x) => x.id === id);
      if (el.dataset.m != null) r.m[+el.dataset.m] = Math.max(0, num(v));
      else if (f === 'owner') { r.owner = v === '' ? null : +v; } else r[f] = v;
    }
    else if (k === 'bonus') st.settings.bonus[+f] = Math.max(0, num(v));
    else if (k === 'basket') { const b = st.baskets.find((x) => x.id === id); b[f] = f === 'opening' ? num(v) : f === 'lineId' ? v || null : v; full = true; }
    else if (k === 'pool') { st.pools[id].opening = num(v); full = true; }
    else if (k === 'goal') { const x = st.goals.find((q) => q.id === id); x[f] = f === 'name' ? v : f === 'alloc' ? Math.min(100, Math.max(0, num(v))) : num(v); full = true; }
    else if (k === 'set') {
      if (f === 'n0' || f === 'n1') st.settings.names[+f[1]] = v.trim() || 'Person ' + (+f[1] + 1);
      else if (f === 'year') st.settings.year = Math.min(2100, Math.max(2000, parseInt(v, 10) || st.settings.year));
      else st.settings[f] = v;
      full = true;
    }
    else if (k === 'dev') { FW.device[f] = +v; FW.saveDevice(); FW.commit({ silent: true }); return; }
    FW.commit({ silent: true });
    if (full) render(true); else FW.refreshTotals(view, ui.view);
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'fq') { ui.q = e.target.value; const pos = e.target.selectionStart; render(true); const q = $('#fq'); q.focus(); q.setSelectionRange(pos, pos); } });

  /* ---------- entry form ---------- */
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'entry' || !FW.canEdit()) return;
    e.preventDefault();
    const fd = new FormData(e.target), cat = fd.get('cat'), amount = Math.round(num(fd.get('amount')) * 100) / 100;
    if (amount <= 0) return;
    const t = { date: fd.get('date'), amount, who: +fd.get('who'), note: String(fd.get('note') || '').trim() };
    if (cat.startsWith('b:')) { t.kind = 'spend'; t.basketId = cat.slice(2); } else t.lineId = cat.slice(2);
    ui.form = { date: t.date, cat, who: String(t.who) };
    const m = calc.monthOf(t); if (m > -1) { ui.month = m; if (ui.lm !== 'all') ui.lm = m; }
    FW.addTxn(t);
    FW.toast(`Added ${fmt(amount, 2)} to ${cat.startsWith('b:') ? 'spending from ' + (S().baskets.find((b) => b.id === t.basketId) || {}).name : calc.lineLabel(t.lineId)}`);
    setTimeout(() => { const a = $('#entry input[name=amount]'); if (a) a.focus(); }, 0);
  });

  /* ---------- actions ---------- */
  const A = {
    edit: () => setEditing(true),
    go: (el) => { location.hash = '#/' + el.dataset.v; },
    mprev: () => { ui.month = (ui.month + 11) % 12; if (ui.lm !== 'all') ui.lm = ui.month; render(true); },
    mnext: () => { ui.month = (ui.month + 1) % 12; if (ui.lm !== 'all') ui.lm = ui.month; render(true); },
    tab: (el) => { ui.tab = el.dataset.v; render(true); },
    demo: () => { if (!hasAmounts() || confirm('Replace everything with demo numbers?')) { FW.reset(true); FW.toast('Demo numbers loaded. Use Settings to clear them.'); } },
    clear: () => { if (confirm('Clear every amount, entry and goal? This cannot be undone (download a backup first).')) { const nm = S().settings; FW.reset(false); const s = S(); s.settings.names = nm.names; s.settings.year = nm.year; s.settings.currency = nm.currency; s.settings.locale = nm.locale; FW.commit(); FW.toast('Cleared'); } },
    addLine: (el) => FW.dialog('Add item', '<label>Name<input name="n" required maxlength="60" placeholder="e.g. Pet food"></label>', 'Add item', (f) => { const n = f.n.value.trim(); if (!n) return; S().lines.push({ id: FW.uid('l'), group: el.dataset.g, name: n, p1: 0, p2: 0, yearly: 0, auto: false }); FW.commit(); }),
    delLine: (el) => { const l = S().lines.find((x) => x.id === el.dataset.id); const n = S().txns.filter((t) => t.lineId === l.id).length; if (confirm(`Remove "${l.name}"?${n ? ` Its ${n} spending entries stay in the ledger under "Removed line".` : ''}`)) { S().lines = S().lines.filter((x) => x.id !== l.id); S().baskets.forEach((b) => { if (b.lineId === l.id) b.lineId = null; }); FW.commit(); } },
    addInc: () => FW.dialog('Add income source', '<label>Name<input name="n" required maxlength="60" placeholder="e.g. Side project"></label><label>Earned by<select name="o"><option value="">Shared</option><option value="0">' + esc(S().settings.names[0]) + '</option><option value="1">' + esc(S().settings.names[1]) + '</option></select></label>', 'Add source', (f) => { S().income.push({ id: FW.uid('i'), name: f.n.value.trim() || 'Income', owner: f.o.value === '' ? null : +f.o.value, m: new Array(12).fill(0) }); FW.commit(); }),
    delInc: (el) => { const r = S().income.find((x) => x.id === el.dataset.id); if (confirm(`Remove "${r.name}" and its monthly amounts?`)) { S().income = S().income.filter((x) => x.id !== r.id); FW.commit(); } },
    delTxn: (el) => { FW.delTxn(el.dataset.id); FW.toast('Entry deleted'); },
    applyPlanned: () => { const n = FW.applyPlanned(ui.month); FW.toast(n ? `Added ${n} planned contributions for ${FW.MONTH_LONG[ui.month]}` : 'Already added for ' + FW.MONTH_LONG[ui.month]); },
    addBasket: () => FW.dialog('New basket', '<label>Name<input name="n" required maxlength="60" placeholder="e.g. New laptop"></label><label>Kept at<input name="w" maxlength="40" placeholder="Account"></label>', 'Create basket', (f) => { S().baskets.push({ id: FW.uid('k'), name: f.n.value.trim() || 'Basket', where: f.w.value.trim(), opening: 0, lineId: null }); FW.commit(); }),
    delBasket: (el) => { const b = S().baskets.find((x) => x.id === el.dataset.id); if (confirm(`Remove basket "${b.name}"? Spending entries from it will be removed too.`)) { S().baskets = S().baskets.filter((x) => x.id !== b.id); S().txns = S().txns.filter((t) => t.basketId !== b.id); FW.commit(); } },
    spend: (el) => { const b = S().baskets.find((x) => x.id === el.dataset.id); const st = S(); FW.dialog('Spend from ' + b.name, `<label>Amount<input name="a" type="number" step="0.01" min="0.01" required></label><label>Date<input name="d" type="date" min="${st.settings.year}-01-01" max="${st.settings.year}-12-31" value="${FW.todayStr()}" required></label><label>Paid by<select name="w"><option value="2">Both</option><option value="0" ${FW.device.me === 0 ? 'selected' : ''}>${esc(st.settings.names[0])}</option><option value="1" ${FW.device.me === 1 ? 'selected' : ''}>${esc(st.settings.names[1])}</option></select></label><label>Note<input name="n" maxlength="80"></label>`, 'Record spending', (f) => { const a = num(f.a.value); if (a <= 0) return; FW.addTxn({ kind: 'spend', basketId: b.id, amount: a, date: f.d.value, who: +f.w.value, note: f.n.value.trim() }); FW.toast(`Took ${fmt(a, 2)} out of ${b.name}`); }); },
    addGoal: (el) => { S().goals.push({ id: FW.uid('g'), name: 'New goal', kind: el.dataset.kind, target: 0, year: +S().settings.year + (el.dataset.kind === 'long' ? 10 : 1), alloc: 0 }); FW.commit(); },
    delGoal: (el) => { const x = S().goals.find((q) => q.id === el.dataset.id); if (confirm(`Remove goal "${x.name}"?`)) { S().goals = S().goals.filter((q) => q.id !== x.id); FW.commit(); } },
    export: () => download(`household-finance-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S(), null, 2), 'application/json'),
    csv: () => { const rows = [['Date', 'Category', 'Group', 'Paid by', 'Amount', 'Note']].concat(S().txns.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => [t.date, t.kind === 'spend' ? 'From basket: ' + (S().baskets.find((b) => b.id === t.basketId) || {}).name : calc.lineLabel(t.lineId), t.kind === 'spend' ? 'Basket spending' : (FW.GROUPS.find((x) => x.id === calc.lineGroup(t.lineId)) || {}).label || '', FW.name(t.who), t.amount, t.note || ''])); download('spending.csv', rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv'); },
    syncSave: async () => { FW.syncCfg.url = $('#syncUrl').value.trim(); FW.syncCfg.token = $('#syncToken').value.trim(); FW.syncCfg.version = ''; FW.syncCfg.role = null; FW.role = null; FW.saveSyncCfg(); if (!FW.syncOn()) { FW.setSyncStatus('off'); return render(); } const r = await FW.pull(); FW.toast(r.ok ? (FW.role === 'viewer' ? 'Connected. This device is view-only.' : 'Connected. This device can edit.') : 'Could not connect: ' + r.error, r.ok ? '' : 'warn'); render(true); },
    syncNow: async () => { const r = await FW.pull(); FW.toast(r.ok ? 'Synced' : 'Sync failed: ' + r.error, r.ok ? '' : 'warn'); },
    syncOff: () => { FW.syncCfg = { url: '', token: '', version: '', role: null }; FW.role = null; FW.saveSyncCfg(); FW.setSyncStatus('off'); render(true); FW.toast('Disconnected. Data stays on this device.'); },
  };
  function hasAmounts() { const s = S(); return s.lines.some((l) => l.p1 || l.p2 || l.yearly) || s.txns.length || s.income.some((r) => r.m.some(Boolean)); }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  function importFile(file) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => { try { const d = JSON.parse(r.result); if (!d.lines || !d.income || !d.settings) throw new Error('This is not a backup from this app.'); if (confirm('Replace everything on this device with the backup?')) { FW.replaceState(d, { silent: true }); FW.commit(); FW.toast('Backup restored'); } } catch (e) { FW.toast(e.message, 'warn'); } };
    r.readAsText(file);
  }
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) { e.preventDefault(); A[el.dataset.act](el, e); } });

  /* ---------- theme ---------- */
  $('#themeBtn').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; FW.device.theme = next; FW.saveDevice();
  });

  /* ---------- boot ---------- */
  (function init() {
    const st = S(), now = new Date();
    ui.month = now.getFullYear() === +st.settings.year ? now.getMonth() : 0;
    ui.lm = ui.month;
    route();
    FW.startSync();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
