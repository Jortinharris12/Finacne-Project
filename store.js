/* State, persistence, calculations and optional Google Sheet sync. */
(function () {
  const FW = window.FW;
  const KEY = 'fw.state', DEV = 'fw.device', SYNC = 'fw.sync';
  const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  FW.num = num;
  FW.uid = (p) => (p || 'x') + Math.random().toString(36).slice(2, 9);

  /* ---------- state ---------- */
  let S = jget(KEY, null);
  if (!S || !S.lines) S = FW.template();
  FW.S = () => S;
  FW.device = Object.assign({ me: 0, theme: 'auto' }, jget(DEV, {}));
  FW.saveDevice = () => jset(DEV, FW.device);
  FW.syncCfg = Object.assign({ url: '', token: '', version: '', role: null }, jget(SYNC, {}));
  FW.role = FW.syncCfg.url ? FW.syncCfg.role : null; // 'editor' | 'viewer' | null (local only)
  FW.editing = false; // always starts locked; Edit mode is switched on deliberately
  FW.canEdit = () => FW.role !== 'viewer' && FW.editing;
  FW.saveSyncCfg = () => jset(SYNC, FW.syncCfg);

  const listeners = [];
  FW.onChange = (fn) => listeners.push(fn);
  let pushTimer = null;

  FW.commit = function (opts) {
    if (!FW.canEdit()) return; // view-only device
    S.updatedAt = Date.now();
    jset(KEY, S);
    if (FW.syncCfg.url && FW.syncCfg.token) {
      clearTimeout(pushTimer);
      FW.setSyncStatus('pending');
      pushTimer = setTimeout(FW.push, 1200);
    }
    if (!opts || !opts.silent) listeners.forEach((f) => f());
  };
  FW.replaceState = function (next, opts) {
    S = next;
    jset(KEY, S);
    if (!opts || !opts.silent) listeners.forEach((f) => f());
  };

  /* ---------- formatting ---------- */
  FW.fmt = function (n, dec) {
    const st = S.settings;
    try {
      return new Intl.NumberFormat(st.locale || 'en-IE', { style: 'currency', currency: st.currency || 'EUR', minimumFractionDigits: dec || 0, maximumFractionDigits: dec == null ? 0 : dec }).format(n || 0);
    } catch (e) { return (n || 0).toFixed(dec || 0); }
  };
  FW.fmtK = function (n) {
    const a = Math.abs(n);
    const sym = FW.fmt(0).replace(/[\d.,\s ]/g, '');
    if (a >= 10000) return (n < 0 ? '-' : '') + sym + Math.round(a / 1000) + 'k';
    if (a >= 1000) return (n < 0 ? '-' : '') + sym + (a / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return (n < 0 ? '-' : '') + sym + Math.round(a);
  };
  FW.pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  FW.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  FW.name = (i) => (i === 0 || i === 1 ? S.settings.names[i] : 'Both');

  /* ---------- calculations ---------- */
  const C = (FW.calc = {});
  C.lineMonthly = (l) => num(l.p1) + num(l.p2);
  C.lines = (g) => S.lines.filter((l) => l.group === g);
  C.monthOf = (t) => {
    const p = String(t.date || '').split('-');
    return +p[0] === +S.settings.year ? +p[1] - 1 : -1;
  };
  C.planned = (g) => (g === 'yearly' ? S.lines.reduce((a, l) => a + num(l.yearly) / 12, 0) : C.lines(g).reduce((a, l) => a + C.lineMonthly(l), 0));
  C.plannedTotal = () => FW.GROUPS.reduce((a, g) => a + C.planned(g.id), 0);
  C.plannedP = (i) => S.lines.reduce((a, l) => a + num(i ? l.p2 : l.p1), 0) + 0;
  C.income = (m) => S.income.reduce((a, r) => a + num(r.m[m]), 0);
  C.incomeYear = () => S.income.reduce((a, r) => a + r.m.reduce((x, y) => x + num(y), 0), 0);
  C.incomeOwner = (i) => S.income.reduce((a, r) => a + (r.owner === i ? r.m.reduce((x, y) => x + num(y), 0) : 0), 0);

  // cache of line txns per month to keep views fast
  C.actualLine = (lineId, m) => S.txns.reduce((a, t) => a + (t.kind !== 'spend' && t.lineId === lineId && C.monthOf(t) === m ? num(t.amount) : 0), 0);
  C.actualGroup = (g, m) => {
    const ids = g === 'yearly' ? [FW.YEARLY_LINE] : C.lines(g).map((l) => l.id);
    return S.txns.reduce((a, t) => a + (t.kind !== 'spend' && ids.indexOf(t.lineId) > -1 && C.monthOf(t) === m ? num(t.amount) : 0), 0);
  };
  C.actualTotal = (m) => FW.GROUPS.reduce((a, g) => a + C.actualGroup(g.id, m), 0);
  C.fromBaskets = (m) => S.txns.reduce((a, t) => a + (t.kind === 'spend' && C.monthOf(t) === m ? num(t.amount) : 0), 0);
  C.hasData = (m) => S.txns.some((t) => C.monthOf(t) === m);

  C.basketBalance = (b) => {
    const add = b.lineId ? S.txns.reduce((a, t) => a + (t.kind !== 'spend' && t.lineId === b.lineId && C.monthOf(t) > -1 ? num(t.amount) : 0), 0) : 0;
    const out = S.txns.reduce((a, t) => a + (t.kind === 'spend' && t.basketId === b.id && C.monthOf(t) > -1 ? num(t.amount) : 0), 0);
    return { add, out, value: num(b.opening) + add - out };
  };
  C.basketPlanned = (b) => {
    if (!b.lineId) return 0;
    if (b.lineId === FW.YEARLY_LINE) return C.planned('yearly');
    const l = S.lines.find((x) => x.id === b.lineId);
    return l ? C.lineMonthly(l) : 0;
  };
  C.poolBalance = (pool) => {
    const ids = S.lines.filter((l) => l.pool === pool).map((l) => l.id);
    const add = S.txns.reduce((a, t) => a + (t.kind !== 'spend' && ids.indexOf(t.lineId) > -1 && C.monthOf(t) > -1 ? num(t.amount) : 0), 0);
    return { add, value: num(S.pools[pool].opening) + add };
  };
  C.poolPlanned = (pool) => S.lines.filter((l) => l.pool === pool).reduce((a, l) => a + C.lineMonthly(l), 0);
  C.lineLabel = (id) => {
    if (id === FW.YEARLY_LINE) return 'Yearly bucket';
    const l = S.lines.find((x) => x.id === id);
    return l ? l.name : 'Removed line';
  };
  C.lineGroup = (id) => (id === FW.YEARLY_LINE ? 'yearly' : (S.lines.find((x) => x.id === id) || {}).group);

  // months from now until the end of a target year (clamped to the budget year start)
  C.monthsLeft = (year) => {
    const now = new Date(), y0 = +S.settings.year;
    let cy = now.getFullYear(), cm = now.getMonth();
    if (cy < y0) { cy = y0; cm = 0; }
    return Math.max(1, (year - cy) * 12 + (12 - cm));
  };

  /* ---------- mutations ---------- */
  FW.addTxn = (t) => { t.id = FW.uid('t'); S.txns.push(t); FW.commit(); };
  FW.delTxn = (id) => { S.txns = S.txns.filter((t) => t.id !== id); FW.commit(); };
  FW.applyPlanned = function (m) {
    // adds the planned monthly contribution for baskets, savings and the yearly bucket, once per month
    const mm = String(m + 1).padStart(2, '0');
    let n = 0;
    const date = `${S.settings.year}-${mm}-01`;
    const targets = S.lines.filter((l) => (l.group === 'basket' || l.group === 'savings') && C.lineMonthly(l) > 0).map((l) => ({ id: l.id, amt: C.lineMonthly(l) }));
    if (C.planned('yearly') > 0) targets.push({ id: FW.YEARLY_LINE, amt: Math.round(C.planned('yearly') * 100) / 100 });
    targets.forEach((x) => {
      const exists = S.txns.some((t) => t.kind !== 'spend' && t.lineId === x.id && C.monthOf(t) === m && t.auto);
      if (!exists) { S.txns.push({ id: FW.uid('t'), date, lineId: x.id, amount: x.amt, who: 2, note: 'Planned contribution', auto: true }); n++; }
    });
    if (n) FW.commit();
    return n;
  };
  FW.reset = (demo) => { FW.replaceState(demo ? FW.demo() : FW.template(), { silent: true }); FW.commit(); };

  /* ---------- sync with Google Apps Script (optional) ---------- */
  let statusEl = null, status = 'off';
  FW.setSyncStatus = function (s, msg) {
    status = s;
    statusEl = statusEl || document.getElementById('syncPill');
    if (!statusEl) return;
    statusEl.dataset.state = s;
    const text = { off: 'Local only', ok: FW.role === 'viewer' ? 'View only' : 'Synced', pending: 'Saving…', error: 'Sync problem', busy: 'Syncing…' }[s] || s;
    statusEl.querySelector('span').textContent = text;
    statusEl.title = msg || text;
  };
  FW.syncOn = () => !!(FW.syncCfg.url && FW.syncCfg.token);

  async function call(method, body) {
    const u = new URL(FW.syncCfg.url);
    if (method === 'GET') {
      u.searchParams.set('token', FW.syncCfg.token);
      const r = await fetch(u.toString());
      return r.json();
    }
    const r = await fetch(u.toString(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return r.json();
  }
  function setRole(r) { if (r) { FW.role = r; FW.syncCfg.role = r; } }
  FW.pull = async function (quiet) {
    if (!FW.syncOn()) return { ok: false };
    FW.setSyncStatus('busy');
    try {
      const res = await call('GET');
      if (!res.ok) throw new Error(res.error || 'Rejected by the sync script');
      setRole(res.role);
      if (res.data && res.data.lines) {
        if (res.version !== FW.syncCfg.version) {
          FW.replaceState(res.data);
          if (!quiet && FW.toast) FW.toast('Loaded the latest data from the sheet');
        }
        FW.syncCfg.version = res.version; FW.saveSyncCfg();
      } else if (FW.role === 'editor') {
        await FW.push(true); // the sheet has no data yet: this device fills it
      } else {
        throw new Error('The sheet has no data yet. Connect once with the edit secret first.');
      }
      FW.saveSyncCfg();
      FW.setSyncStatus('ok', 'Last sync ' + new Date().toLocaleTimeString());
      return { ok: true };
    } catch (e) {
      FW.setSyncStatus('error', String(e.message || e));
      return { ok: false, error: String(e.message || e) };
    }
  };
  FW.push = async function (force) {
    if (!FW.syncOn() || FW.role === 'viewer') return { ok: false };
    FW.setSyncStatus('busy');
    try {
      const res = await call('POST', { token: FW.syncCfg.token, data: S, base: FW.syncCfg.version || '', force: !!force });
      setRole(res.role);
      if (res.conflict) {
        // the sheet changed since we last looked (someone edited it directly): show the sheet's version
        FW.replaceState(res.data);
        FW.syncCfg.version = res.version; FW.saveSyncCfg();
        if (FW.toast) FW.toast('The sheet was changed meanwhile. Loaded its latest version. Please repeat your last edit.', 'warn');
      } else if (!res.ok) throw new Error(res.error || 'Rejected by the sync script');
      else { FW.syncCfg.version = res.version; FW.saveSyncCfg(); }
      FW.setSyncStatus('ok', 'Last sync ' + new Date().toLocaleTimeString());
      return { ok: true };
    } catch (e) {
      FW.setSyncStatus('error', String(e.message || e));
      return { ok: false, error: String(e.message || e) };
    }
  };
  FW.startSync = function () {
    FW.setSyncStatus(FW.syncOn() ? 'busy' : 'off');
    if (!FW.syncOn()) return;
    FW.pull(true);
    setInterval(() => { const a = document.activeElement; if (!document.hidden && status !== 'pending' && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && FW.canEdit())) FW.pull(true); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) FW.pull(true); });
  };
})();
