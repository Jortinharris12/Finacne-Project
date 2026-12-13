/* All screens. Each view returns { title, sub, tools, html }. */
(function () {
  const FW = window.FW;
  const { esc, fmt, num, calc, charts } = FW;
  const S = () => FW.S();
  const ui = (FW.ui = { view: 'overview', month: 0, lm: 0, tab: 'ledger', fLine: '', fWho: '', q: '', form: {} });

  const ICON = {
    overview: '<path d="M4 13h6V4H4zM14 20h6V11h-6zM14 4v4h6V4zM4 20h6v-4H4z"/>',
    budget: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    income: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    spending: '<path d="M12 4v15M6 13l6 6 6-6"/>',
    baskets: '<path d="M4 9h16l-1.5 10h-13zM8 9l3-5M16 9l-3-5"/>',
    goals: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  FW.icon = icon;
  FW.NAV = [
    ['overview', 'Overview'], ['budget', 'Budget'], ['income', 'Income'], ['spending', 'Spending'],
    ['baskets', 'Baskets'], ['goals', 'Goals'], ['settings', 'Settings'],
  ];

  const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mName = (m) => MONTH_LONG[m] + ' ' + S().settings.year;
  const g = (id) => FW.GROUPS.find((x) => x.id === id);
  const val = (n) => (num(n) ? num(n) : '');
  const numInput = (attrs, v, extra) => `<input class="num" type="number" inputmode="decimal" step="any" min="0" placeholder="0" value="${val(v)}" ${attrs} ${extra || ''}>`;
  const who = (i) => FW.name(i);

  function stepper() {
    return `<div class="stepper"><button class="ghost icon-btn" data-act="mprev" aria-label="Previous month">‹</button>
      <select id="mSel" aria-label="Month">${FW.MONTHS.map((x, i) => `<option value="${i}" ${i === ui.month ? 'selected' : ''}>${MONTH_LONG[i]} ${S().settings.year}</option>`).join('')}</select>
      <button class="ghost icon-btn" data-act="mnext" aria-label="Next month">›</button></div>`;
  }

  /* ================= OVERVIEW ================= */
  function overview() {
    const st = S(), m = ui.month;
    const inc = calc.income(m), planned = calc.plannedTotal(), actual = calc.actualTotal(m), has = calc.hasData(m);
    const left = inc - planned;
    const empty = inc === 0 && planned === 0;
    let hero;
    if (empty) {
      hero = `<section class="hero empty">
        <h2>Start with what comes in, then what goes out.</h2>
        <p>Your sheet's structure is already here: ${st.lines.length} budget lines, ${st.income.length} income sources, ${st.baskets.length} baskets. Fill in amounts, or load made-up numbers to see how the pages look.</p>
        <div class="row"><button class="btn" data-act="go" data-v="income">Enter income</button><button class="btn" data-act="go" data-v="budget">Fill the budget</button><button class="ghost btn" data-act="demo">Load demo numbers</button></div>
      </section>`;
    } else {
      const segs = FW.GROUPS.map((x) => ({ label: x.label, value: calc.planned(x.id), color: x.color }));
      const head = left >= 0 ? `${fmt(left)} of ${MONTH_LONG[m]}'s income is still unassigned.` : `${MONTH_LONG[m]} is planned ${fmt(-left)} over income.`;
      hero = `<section class="hero">
        <h2>${esc(head)}</h2>
        ${charts.ledger(segs, inc)}
        <ul class="key">${segs.filter((s) => s.value > 0).map((s) => `<li><i style="background:${s.color}"></i><span>${esc(s.label)}</span><b>${fmt(s.value)}</b></li>`).join('')}${left > 0 ? `<li><i class="free"></i><span>Unassigned</span><b>${fmt(left)}</b></li>` : ''}</ul>
      </section>`;
    }

    const kpi = `<section class="stats">
      <div><span>Income</span><b>${fmt(inc)}</b></div>
      <div><span>Planned outflow</span><b>${fmt(planned)}</b></div>
      <div><span>Booked so far</span><b>${has ? fmt(actual) : '–'}</b></div>
      <div><span>Cash left this month</span><b class="${has && inc - actual < 0 ? 'neg' : ''}">${has ? fmt(inc - actual) : '–'}</b></div>
    </section>`;

    const rows = FW.GROUPS.map((x) => ({ label: x.label, plan: calc.planned(x.id), actual: calc.actualGroup(x.id, m), color: x.color })).filter((r) => r.plan > 0 || r.actual > 0);
    const cmp = `<section class="panel"><h3>Planned and booked in ${MONTH_LONG[m]}</h3>${rows.length ? charts.compare(rows) : '<p class="muted">Nothing planned or booked yet.</p>'}
      <p class="foot muted">Outline is the plan, filled bar is what has been booked. Baskets, savings and the yearly bucket count as booked once you add the contribution.</p></section>`;

    // who carries what
    const p1 = calc.plannedP(0), p2 = calc.plannedP(1), pt = p1 + p2;
    const i1 = calc.incomeOwner(0), i2 = calc.incomeOwner(1), it = i1 + i2;
    const split = (a, b, tot) => `<div class="split"><i style="flex:${a || 0.0001}" class="s1"></i><i style="flex:${b || 0.0001}" class="s2"></i></div>
      <div class="split-n"><span><b>${FW.pct(a, tot)}%</b> ${esc(st.settings.names[0])}</span><span>${esc(st.settings.names[1])} <b>${FW.pct(b, tot)}%</b></span></div>`;
    const whoPanel = `<section class="panel"><h3>Who carries what</h3>
      <p class="lbl">Share of the monthly budget</p>${pt ? split(p1, p2, pt) : '<p class="muted">Enter amounts per person in Budget.</p>'}
      <p class="lbl">Share of salary income</p>${it ? split(i1, i2, it) : '<p class="muted">Set an owner on the income rows.</p>'}
      ${pt && it ? `<p class="foot muted">${Math.abs(FW.pct(p1, pt) - FW.pct(i1, it)) < 4 ? 'Costs are split in line with income.' : (FW.pct(p1, pt) > FW.pct(i1, it) ? esc(st.settings.names[0]) : esc(st.settings.names[1])) + ' carries a bigger share of costs than of income.'}</p>` : ''}
    </section>`;

    // year chart
    const incs = FW.MONTHS.map((_, i) => calc.income(i));
    const acts = FW.MONTHS.map((_, i) => (calc.hasData(i) ? calc.actualTotal(i) : 0));
    const yearPanel = `<section class="panel wide"><h3>Year at a glance</h3>
      ${charts.legend([{ name: 'Booked outflow', color: 'var(--c2)' }, { name: 'Income', color: 'var(--c1)', line: true }, { name: 'Planned outflow', color: 'var(--ink-soft)', dash: true }])}
      <div class="chart-wrap" data-chart="year">${charts.series({ w: 700, labels: FW.MONTHS, longLabels: MONTH_LONG.map((x) => x + ' ' + st.settings.year), title: 'Income, planned and booked outflow by month', bars: [{ name: 'Booked outflow', color: 'var(--c2)', vals: acts }], lines: [{ name: 'Income', color: 'var(--c1)', vals: incs, dots: true }, { name: 'Planned outflow', color: 'var(--ink-soft)', vals: FW.MONTHS.map(() => planned), dash: true }] })}</div></section>`;

    // watch list
    const over = [];
    st.lines.forEach((l) => {
      if (l.group === 'basket' || l.group === 'savings') return;
      const a = calc.actualLine(l.id, m), p = calc.lineMonthly(l);
      if (a > p * 1.03 + 0.5 && a > 0) over.push({ n: l.name, a, p });
    });
    over.sort((a, b) => (b.a - b.p) - (a.a - a.p));
    const fixed = st.lines.filter((l) => calc.lineMonthly(l) > 0 && l.group !== 'basket' && l.group !== 'savings');
    const autoAmt = fixed.filter((l) => l.auto).reduce((a, l) => a + calc.lineMonthly(l), 0), fixedAmt = fixed.reduce((a, l) => a + calc.lineMonthly(l), 0);
    const watch = `<section class="panel"><h3>Watch list</h3>
      ${over.length ? '<ul class="list">' + over.slice(0, 5).map((o) => `<li><span>${esc(o.n)}</span><b class="neg">+${fmt(o.a - o.p)}</b><small>${fmt(o.a)} against ${fmt(o.p)}</small></li>`).join('') + '</ul>' : `<p class="muted">${has ? 'Nothing is over its monthly plan.' : 'Add spending to see which lines run over.'}</p>`}
      <p class="lbl">Autopay coverage</p>
      ${charts.progress(autoAmt, fixedAmt, 'var(--c6)')}
      <p class="foot muted">${fixedAmt ? `${FW.pct(autoAmt, fixedAmt)}% of planned spending (${fmt(autoAmt)} of ${fmt(fixedAmt)}) is set to autopay.` : 'Tick the autopay box on lines in Budget.'}</p></section>`;

    // baskets + goals
    const bl = st.baskets.map((b) => ({ b, v: calc.basketBalance(b).value })).sort((a, z) => z.v - a.v).slice(0, 5);
    const bTotal = st.baskets.reduce((a, b) => a + calc.basketBalance(b).value, 0);
    const basketPanel = `<section class="panel"><h3>Baskets <small>${fmt(bTotal)} in total</small></h3>
      <ul class="list">${bl.map((x) => `<li><span>${esc(x.b.name)}</span><b>${fmt(x.v)}</b><small>${esc(x.b.where || '')}</small></li>`).join('')}</ul>
      <button class="link" data-act="go" data-v="baskets">All baskets</button></section>`;
    const goalPanel = `<section class="panel"><h3>Goals</h3>
      <ul class="goal-mini">${st.goals.slice().sort((a, z) => a.year - z.year).slice(0, 5).map((x) => { const cur = goalCurrent(x); return `<li><div><span>${esc(x.name)}</span><small>${x.year}</small></div>${charts.progress(cur, x.target, 'var(--c6)')}<small>${x.target ? fmt(cur) + ' of ' + fmt(x.target) : 'No target set'}</small></li>`; }).join('')}</ul>
      <button class="link" data-act="go" data-v="goals">Savings and goals</button></section>`;

    return { title: 'Overview', sub: `How ${mName(m)} is shaping up`, tools: stepper(), html: hero + kpi + `<div class="grid2">${cmp}${whoPanel}</div>` + yearPanel + `<div class="grid3">${watch}${basketPanel}${goalPanel}</div>` };
  }

  /* ================= BUDGET ================= */
  function budget() {
    const st = S();
    const groupBlock = (gr) => {
      if (gr.id === 'yearly') return '';
      const lines = calc.lines(gr.id);
      const showYear = gr.id !== 'basket' && gr.id !== 'savings';
      return `<section class="panel table-panel" data-group="${gr.id}">
        <div class="gh"><i style="background:${gr.color}"></i><div><h3>${esc(gr.label)}</h3><small>${esc(gr.blurb)}</small></div>
          <div class="gsum"><span data-t="g:${gr.id}:tot"></span><small>per month</small></div></div>
        <div class="scroll"><table class="grid-t">
          <thead><tr><th>Item</th><th class="r">${esc(st.settings.names[0])}</th><th class="r">${esc(st.settings.names[1])}</th><th class="r">Monthly</th>${showYear ? '<th class="r" title="Paid once a year. Spread over 12 months into the yearly bucket.">Yearly bucket</th>' : ''}<th class="c">Autopay</th><th></th></tr></thead>
          <tbody>${lines.map((l) => `<tr>
            <td><input class="txt" value="${esc(l.name)}" data-k="line" data-id="${l.id}" data-f="name" aria-label="Name">${l.note ? `<small class="note">${esc(l.note)}</small>` : ''}</td>
            <td class="r">${numInput(`data-k="line" data-id="${l.id}" data-f="p1" aria-label="${esc(l.name)} ${esc(st.settings.names[0])}"`, l.p1)}</td>
            <td class="r">${numInput(`data-k="line" data-id="${l.id}" data-f="p2" aria-label="${esc(l.name)} ${esc(st.settings.names[1])}"`, l.p2)}</td>
            <td class="r tot" data-t="r:${l.id}:tot"></td>
            ${showYear ? `<td class="r">${numInput(`data-k="line" data-id="${l.id}" data-f="yearly" aria-label="${esc(l.name)} yearly"`, l.yearly)}</td>` : ''}
            <td class="c"><label class="switch"><input type="checkbox" data-k="line" data-id="${l.id}" data-f="auto" ${l.auto ? 'checked' : ''} aria-label="Autopay for ${esc(l.name)}"><span></span></label></td>
            <td class="c"><button class="ghost icon-btn sm" data-act="delLine" data-id="${l.id}" aria-label="Remove ${esc(l.name)}" title="Remove">×</button></td>
          </tr>`).join('')}</tbody>
          <tfoot><tr><td><button class="link" data-act="addLine" data-g="${gr.id}">+ Add item</button></td><td class="r" data-t="g:${gr.id}:p1"></td><td class="r" data-t="g:${gr.id}:p2"></td><td class="r" data-t="g:${gr.id}:tot"></td>${showYear ? `<td class="r" data-t="g:${gr.id}:yr"></td>` : ''}<td></td><td></td></tr></tfoot>
        </table></div></section>`;
    };
    const top = `<section class="stats sticky-stats">
      <div><span>Monthly budget</span><b data-t="all:tot"></b></div>
      <div><span>${esc(st.settings.names[0])}</span><b data-t="all:p1"></b></div>
      <div><span>${esc(st.settings.names[1])}</span><b data-t="all:p2"></b></div>
      <div><span>Yearly bucket per month</span><b data-t="all:yr12"></b></div>
      <div><span>Average monthly income</span><b data-t="all:inc"></b></div>
      <div><span>Left after plan</span><b data-t="all:left"></b></div>
    </section>`;
    const bonus = `<section class="panel"><h3>Yearly bonus and the yearly bucket</h3>
      <div class="bonus">
        <label>${esc(st.settings.names[0])} bonus ${numInput('data-k="bonus" data-f="0"', st.settings.bonus[0])}</label>
        <label>${esc(st.settings.names[1])} bonus ${numInput('data-k="bonus" data-f="1"', st.settings.bonus[1])}</label>
        <div><span class="lbl">Yearly bills</span><b data-t="all:yr"></b></div>
        <div><span class="lbl">Saved by monthly set-aside</span><b data-t="all:yr12x"></b></div>
        <div><span class="lbl">Bonus covers</span><b data-t="all:bonuscov"></b></div>
      </div>
      <p class="foot muted">Anything in the yearly bucket column is divided by 12 and counted as a monthly outflow, so the money is there when the bill arrives.</p></section>`;
    return { title: 'Budget', sub: `Planned monthly amounts for ${st.settings.year}`, tools: '', html: top + FW.GROUPS.map(groupBlock).join('') + bonus };
  }

  function budgetTotals(root) {
    const st = S(), set = (k, v) => root.querySelectorAll(`[data-t="${k}"]`).forEach((e) => (e.textContent = v));
    let all1 = 0, all2 = 0, yr = 0;
    st.lines.forEach((l) => { set(`r:${l.id}:tot`, fmt(calc.lineMonthly(l))); all1 += num(l.p1); all2 += num(l.p2); yr += num(l.yearly); });
    FW.GROUPS.forEach((x) => {
      const ls = calc.lines(x.id);
      set(`g:${x.id}:p1`, fmt(ls.reduce((a, l) => a + num(l.p1), 0)));
      set(`g:${x.id}:p2`, fmt(ls.reduce((a, l) => a + num(l.p2), 0)));
      set(`g:${x.id}:tot`, fmt(calc.planned(x.id)));
      set(`g:${x.id}:yr`, fmt(ls.reduce((a, l) => a + num(l.yearly), 0)));
    });
    const tot = calc.plannedTotal(), avg = calc.incomeYear() / 12;
    set('all:tot', fmt(tot)); set('all:p1', fmt(all1)); set('all:p2', fmt(all2));
    set('all:yr12', fmt(yr / 12)); set('all:yr12x', fmt(yr)); set('all:yr', fmt(yr)); set('all:inc', fmt(avg));
    const left = avg - tot;
    root.querySelectorAll('[data-t="all:left"]').forEach((e) => { e.textContent = fmt(left); e.classList.toggle('neg', left < 0); });
    const bonus = num(st.settings.bonus[0]) + num(st.settings.bonus[1]);
    set('all:bonuscov', yr ? FW.pct(bonus, yr) + '% of ' + fmt(yr) : fmt(bonus));
  }

  /* ================= INCOME ================= */
  function income() {
    const st = S();
    const head = FW.MONTHS.map((x) => `<th class="r">${x}</th>`).join('');
    const rows = st.income.map((r) => `<tr>
      <td class="sticky"><input class="txt" value="${esc(r.name)}" data-k="inc" data-id="${r.id}" data-f="name" aria-label="Source name"></td>
      <td><select class="mini" data-k="inc" data-id="${r.id}" data-f="owner" aria-label="Owner"><option value="" ${r.owner == null ? 'selected' : ''}>Shared</option><option value="0" ${r.owner === 0 ? 'selected' : ''}>${esc(st.settings.names[0])}</option><option value="1" ${r.owner === 1 ? 'selected' : ''}>${esc(st.settings.names[1])}</option></select></td>
      ${r.m.map((v, i) => `<td class="r">${numInput(`data-k="inc" data-id="${r.id}" data-m="${i}" aria-label="${esc(r.name)} ${FW.MONTHS[i]}"`, v)}</td>`).join('')}
      <td class="r tot" data-t="ir:${r.id}"></td>
      <td class="c"><button class="ghost icon-btn sm" data-act="delInc" data-id="${r.id}" aria-label="Remove ${esc(r.name)}">×</button></td></tr>`).join('');
    const html = `<section class="panel table-panel"><div class="scroll"><table class="grid-t wide-t">
      <thead><tr><th class="sticky">Source</th><th>Earned by</th>${head}<th class="r">Year</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr class="strong"><td class="sticky"><button class="link" data-act="addInc">+ Add source</button></td><td>Income per month</td>${FW.MONTHS.map((_, i) => `<td class="r" data-t="im:${i}"></td>`).join('')}<td class="r" data-t="im:all"></td><td></td></tr>
        <tr><td class="sticky"></td><td>Planned outflow</td>${FW.MONTHS.map(() => `<td class="r muted" data-t="ip"></td>`).join('')}<td class="r muted" data-t="ipy"></td><td></td></tr>
        <tr class="strong"><td class="sticky"></td><td>Left after plan</td>${FW.MONTHS.map((_, i) => `<td class="r" data-t="il:${i}"></td>`).join('')}<td class="r" data-t="il:all"></td><td></td></tr>
      </tfoot></table></div></section>
      <p class="foot muted">Enter what you expect to receive each month. Every budget in the app is measured against this. Salary rows set to a person feed the "who carries what" split on Overview.</p>`;
    return { title: 'Income', sub: `Expected money in, month by month, ${st.settings.year}`, tools: '', html };
  }
  function incomeTotals(root) {
    const st = S(), set = (k, v) => root.querySelectorAll(`[data-t="${k}"]`).forEach((e) => (e.textContent = v));
    const planned = calc.plannedTotal();
    st.income.forEach((r) => set(`ir:${r.id}`, fmt(r.m.reduce((a, b) => a + num(b), 0))));
    let ty = 0;
    FW.MONTHS.forEach((_, i) => {
      const v = calc.income(i); ty += v; set(`im:${i}`, fmt(v));
      const l = v - planned;
      root.querySelectorAll(`[data-t="il:${i}"]`).forEach((e) => { e.textContent = fmt(l); e.classList.toggle('neg', l < 0); });
    });
    set('im:all', fmt(ty)); set('ip', fmt(planned)); set('ipy', fmt(planned * 12));
    root.querySelectorAll('[data-t="il:all"]').forEach((e) => { e.textContent = fmt(ty - planned * 12); e.classList.toggle('neg', ty - planned * 12 < 0); });
  }

  /* ================= SPENDING ================= */
  function lineOptions(sel) {
    const st = S();
    let o = '';
    FW.GROUPS.forEach((gr) => {
      const ls = gr.id === 'yearly' ? [{ id: FW.YEARLY_LINE, name: 'Yearly bucket contribution' }] : calc.lines(gr.id);
      if (!ls.length) return;
      o += `<optgroup label="${esc(gr.label)}">${ls.map((l) => `<option value="l:${l.id}" ${sel === 'l:' + l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</optgroup>`;
    });
    o += `<optgroup label="Paid from a basket">${st.baskets.map((b) => `<option value="b:${b.id}" ${sel === 'b:' + b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</optgroup>`;
    return o;
  }
  const today = () => { const d = new Date(), y = +S().settings.year; if (d.getFullYear() !== y) return `${y}-${String(ui.month + 1).padStart(2, '0')}-01`; return d.toISOString().slice(0, 10); };

  function spending() {
    const st = S(), y = st.settings.year;
    const f = ui.form;
    const form = `<form class="entry" id="entry" autocomplete="off">
      <label>Date<input type="date" name="date" min="${y}-01-01" max="${y}-12-31" value="${esc(f.date || today())}" required></label>
      <label class="grow">Category<select name="cat">${lineOptions(f.cat || 'l:groc')}</select></label>
      <label>Amount<input type="number" name="amount" step="0.01" min="0.01" inputmode="decimal" placeholder="0.00" required></label>
      <label>Paid by<select name="who"><option value="2" ${f.who === '2' ? 'selected' : ''}>Both</option><option value="0" ${(f.who || String(FW.device.me)) === '0' ? 'selected' : ''}>${esc(st.settings.names[0])}</option><option value="1" ${(f.who || String(FW.device.me)) === '1' ? 'selected' : ''}>${esc(st.settings.names[1])}</option></select></label>
      <label class="grow">Note<input type="text" name="note" placeholder="Optional" maxlength="80"></label>
      <button class="btn" type="submit">Add entry</button></form>`;
    const tabs = `<div class="tabs" role="tablist"><button role="tab" aria-selected="${ui.tab === 'ledger'}" data-act="tab" data-v="ledger">Ledger</button><button role="tab" aria-selected="${ui.tab === 'grid'}" data-act="tab" data-v="grid">Month grid</button></div>`;
    let body = '';
    if (ui.tab === 'ledger') {
      const lm = ui.lm;
      let list = st.txns.filter((t) => calc.monthOf(t) > -1 && (lm === 'all' || calc.monthOf(t) === lm));
      if (ui.fLine) list = list.filter((t) => (ui.fLine.startsWith('b:') ? t.basketId === ui.fLine.slice(2) : t.lineId === ui.fLine.slice(2)));
      if (ui.fWho !== '') list = list.filter((t) => String(t.who) === ui.fWho);
      if (ui.q) list = list.filter((t) => (t.note || '').toLowerCase().includes(ui.q.toLowerCase()) || catName(t).toLowerCase().includes(ui.q.toLowerCase()));
      list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      const total = list.reduce((a, t) => a + num(t.amount), 0);
      body = `<div class="filters">
        <select id="lmSel" aria-label="Month filter"><option value="all" ${lm === 'all' ? 'selected' : ''}>Whole year</option>${MONTH_LONG.map((x, i) => `<option value="${i}" ${lm === i ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <select id="fLine" aria-label="Category filter"><option value="">All categories</option>${lineOptions(ui.fLine)}</select>
        <select id="fWho" aria-label="Person filter"><option value="">Anyone</option><option value="0" ${ui.fWho === '0' ? 'selected' : ''}>${esc(st.settings.names[0])}</option><option value="1" ${ui.fWho === '1' ? 'selected' : ''}>${esc(st.settings.names[1])}</option><option value="2" ${ui.fWho === '2' ? 'selected' : ''}>Both</option></select>
        <input id="fq" type="search" placeholder="Search notes" value="${esc(ui.q)}" aria-label="Search">
        <span class="grow"></span><span class="muted">${list.length} entries, ${fmt(total, 2)}</span></div>
        <section class="panel table-panel">${list.length ? `<div class="scroll"><table class="grid-t ledger-t"><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Paid by</th><th class="r">Amount</th><th></th></tr></thead><tbody>${list.slice(0, 400).map((t) => {
          const grp = t.kind === 'spend' ? null : g(calc.lineGroup(t.lineId));
          return `<tr><td>${esc(t.date.slice(5).split('-').reverse().join('.'))}</td><td><span class="chip" ${grp ? `style="--chip:${grp.color}"` : ''}>${esc(catName(t))}</span></td><td class="muted">${esc(t.note || '')}</td><td>${esc(who(t.who))}</td><td class="r"><b>${t.kind === 'spend' ? '−' : ''}${fmt(t.amount, 2)}</b></td><td class="c"><button class="ghost icon-btn sm" data-act="delTxn" data-id="${t.id}" aria-label="Delete entry">×</button></td></tr>`;
        }).join('')}</tbody></table></div>` : `<div class="empty-note"><p>No entries match.</p><p class="muted">Use the form above to add the first one. Contributions to baskets and savings go in the same list.</p></div>`}</section>`;
    } else {
      const head = FW.MONTHS.map((x) => `<th class="r">${x}</th>`).join('');
      const lineRow = (l, gid) => {
        const plan = gid === 'yearly' ? calc.planned('yearly') : calc.lineMonthly(l);
        let ty = 0;
        const cells = FW.MONTHS.map((_, i) => {
          const a = calc.actualLine(l.id, i); ty += a;
          const cls = a > plan * 1.03 + 0.5 && plan > 0 ? 'hot' : a > 0 ? 'ok' : '';
          return `<td class="r cell ${cls}" ${a ? `data-tip="${esc('<b>' + esc(l.name) + '</b><br>' + MONTH_LONG[i] + ': ' + fmt(a, 2) + '<br>Plan ' + fmt(plan, 2))}"` : ''}>${a ? fmt(a) : ''}</td>`;
        }).join('');
        return `<tr><td class="sticky">${esc(l.name)}</td><td class="r muted">${plan ? fmt(plan) : ''}</td>${cells}<td class="r tot">${ty ? fmt(ty) : ''}</td></tr>`;
      };
      body = `<section class="panel table-panel"><div class="scroll"><table class="grid-t wide-t grid-heat"><thead><tr><th class="sticky">Line</th><th class="r">Plan</th>${head}<th class="r">Year</th></tr></thead><tbody>` +
        FW.GROUPS.map((gr) => {
          const ls = gr.id === 'yearly' ? [{ id: FW.YEARLY_LINE, name: 'Yearly bucket contribution' }] : calc.lines(gr.id);
          if (gr.id === 'yearly' && !calc.planned('yearly')) return '';
          const tot = FW.MONTHS.map((_, i) => calc.actualGroup(gr.id, i));
          return `<tr class="grp"><td class="sticky"><i style="background:${gr.color}"></i>${esc(gr.label)}</td><td class="r">${fmt(calc.planned(gr.id))}</td>${tot.map((v) => `<td class="r">${v ? fmt(v) : ''}</td>`).join('')}<td class="r">${fmt(tot.reduce((a, b) => a + b, 0))}</td></tr>` + ls.map((l) => lineRow(l, gr.id)).join('');
        }).join('') + `<tr class="strong"><td class="sticky">Spent from baskets</td><td></td>${FW.MONTHS.map((_, i) => `<td class="r">${calc.fromBaskets(i) ? fmt(calc.fromBaskets(i)) : ''}</td>`).join('')}<td class="r">${fmt(FW.MONTHS.reduce((a, _, i) => a + calc.fromBaskets(i), 0))}</td></tr></tbody></table></div></section>
        <p class="foot muted">Red cells are above the line's monthly plan. This grid is calculated from the ledger, so there is nothing to type here.</p>`;
    }
    return { title: 'Spending', sub: 'Everything that went out, and what was moved into baskets and savings', tools: ui.tab === 'ledger' ? `<button class="ghost btn" data-act="applyPlanned" title="Adds this month's planned basket, savings and yearly bucket contributions">Add planned contributions for ${MONTH_LONG[ui.month]}</button>` : '', html: form + tabs + body };
  }
  function catName(t) { return t.kind === 'spend' ? 'From ' + ((S().baskets.find((b) => b.id === t.basketId) || {}).name || 'basket') : calc.lineLabel(t.lineId); }

  /* ================= BASKETS ================= */
  function baskets() {
    const st = S();
    const total = st.baskets.reduce((a, b) => a + calc.basketBalance(b).value, 0);
    const fundLines = `<option value="">Not funded from the budget</option><option value="${FW.YEARLY_LINE}">Yearly bucket (from budget)</option>` + calc.lines('basket').map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('');
    const cards = st.baskets.map((b) => {
      const bal = calc.basketBalance(b), plan = calc.basketPlanned(b);
      const opts = fundLines.replace(`value="${b.lineId}"`, `value="${b.lineId}" selected`);
      return `<article class="basket">
        <div class="bk-top"><input class="txt title-in" value="${esc(b.name)}" data-k="basket" data-id="${b.id}" data-f="name" aria-label="Basket name"><button class="ghost icon-btn sm" data-act="delBasket" data-id="${b.id}" aria-label="Remove ${esc(b.name)}">×</button></div>
        <div class="bk-val"><b>${fmt(bal.value)}</b><small>${plan ? fmt(plan) + ' per month planned' : 'No monthly contribution'}</small></div>
        <dl class="bk-meta"><div><dt>Started the year with</dt><dd>${numInput(`data-k="basket" data-id="${b.id}" data-f="opening" aria-label="Opening value"`, b.opening)}</dd></div>
        <div><dt>Added this year</dt><dd>${fmt(bal.add)}</dd></div><div><dt>Spent from it</dt><dd>${fmt(bal.out)}</dd></div>
        <div><dt>Kept at</dt><dd><input class="txt" value="${esc(b.where)}" placeholder="Account" data-k="basket" data-id="${b.id}" data-f="where" aria-label="Account"></dd></div>
        <div><dt>Funded by</dt><dd><select class="mini" data-k="basket" data-id="${b.id}" data-f="lineId" aria-label="Budget line">${opts}</select></dd></div></dl>
        <button class="ghost btn full" data-act="spend" data-id="${b.id}">Spend from this basket</button></article>`;
    }).join('');
    return { title: 'Baskets', sub: `${fmt(total)} set aside across ${st.baskets.length} baskets`, tools: `<button class="ghost btn" data-act="applyPlanned">Add planned contributions for ${MONTH_LONG[ui.month]}</button><button class="btn" data-act="addBasket">New basket</button>`, html: `<div class="baskets">${cards}</div><p class="foot muted">A basket is money with a job. Contributions arrive from the budget line it is funded by; spending from it never touches your monthly budget.</p>` };
  }

  /* ================= SAVINGS & GOALS ================= */
  function goalCurrent(x) {
    const pool = calc.poolBalance(x.kind).value;
    return (pool * num(x.alloc)) / 100;
  }
  FW.goalCurrent = goalCurrent;
  function goals() {
    const st = S();
    const pc = (k, label) => {
      const b = calc.poolBalance(k), plan = calc.poolPlanned(k);
      const alloc = st.goals.filter((x) => x.kind === k).reduce((a, x) => a + num(x.alloc), 0);
      return `<section class="panel pool"><h3>${label}</h3><div class="bk-val"><b>${fmt(b.value)}</b><small>${plan ? fmt(plan) + ' per month planned' : 'No monthly contribution'}</small></div>
        <dl class="bk-meta"><div><dt>Value at the start of ${st.settings.year}</dt><dd>${numInput(`data-k="pool" data-id="${k}" aria-label="Opening value ${label}"`, st.pools[k].opening)}</dd></div>
        <div><dt>Added this year</dt><dd>${fmt(b.add)}</dd></div>
        <div><dt>Allocated to goals</dt><dd class="${alloc > 100 ? 'neg' : ''}">${alloc}%</dd></div></dl>
        ${alloc > 100 ? '<p class="warn">Allocations add up to more than 100%.</p>' : ''}</section>`;
    };
    let cum = { short: num(st.pools.short.opening), long: num(st.pools.long.opening) };
    const proj = { short: [], long: [] };
    FW.MONTHS.forEach(() => { ['short', 'long'].forEach((k) => { cum[k] += calc.poolPlanned(k); proj[k].push(cum[k]); }); });
    const chart = `<section class="panel wide"><h3>Projected value if you contribute as planned</h3>
      ${charts.legend([{ name: 'Short term', color: 'var(--c3)', line: true }, { name: 'Long term', color: 'var(--c6)', line: true }])}
      <div class="chart-wrap" data-chart="pool">${charts.series({ w: 700, h: 220, labels: FW.MONTHS, longLabels: MONTH_LONG.map((x) => x + ' ' + st.settings.year), title: 'Projected savings value', lines: [{ name: 'Short term', color: 'var(--c3)', vals: proj.short, dots: true }, { name: 'Long term', color: 'var(--c6)', vals: proj.long, dots: true }] })}</div></section>`;
    const goalRows = (kind) => st.goals.filter((x) => x.kind === kind).sort((a, z) => a.year - z.year).map((x) => {
      const cur = goalCurrent(x), gap = Math.max(0, num(x.target) - cur), ml = calc.monthsLeft(+x.year);
      const need = gap / ml;
      return `<article class="goal">
        <div class="goal-h"><input class="txt title-in" value="${esc(x.name)}" data-k="goal" data-id="${x.id}" data-f="name" aria-label="Goal name"><button class="ghost icon-btn sm" data-act="delGoal" data-id="${x.id}" aria-label="Remove ${esc(x.name)}">×</button></div>
        ${charts.progress(cur, x.target, kind === 'short' ? 'var(--c3)' : 'var(--c6)')}
        <p class="goal-n">${num(x.target) ? `<b>${fmt(cur)}</b> of ${fmt(x.target)} (${FW.pct(cur, x.target)}%)` : 'Set a target amount'}</p>
        <div class="goal-f"><label>Target ${numInput(`data-k="goal" data-id="${x.id}" data-f="target"`, x.target)}</label>
        <label>By year<input class="num" type="number" min="${st.settings.year}" max="2100" value="${x.year}" data-k="goal" data-id="${x.id}" data-f="year"></label>
        <label>Share of pool %${numInput(`data-k="goal" data-id="${x.id}" data-f="alloc" max="100"`, x.alloc)}</label></div>
        ${num(x.target) && gap > 0 ? `<p class="foot muted">${fmt(gap)} to go. About ${fmt(need)} a month would get there by the end of ${x.year}.</p>` : num(x.target) ? '<p class="foot ok-t">Fully funded.</p>' : ''}</article>`;
    }).join('');
    const goalSec = (kind, label) => `<section><div class="sec-h"><h3>${label} goals</h3><button class="link" data-act="addGoal" data-kind="${kind}">+ Add goal</button></div><div class="goals">${goalRows(kind) || '<p class="muted">No goals here yet.</p>'}</div></section>`;
    return { title: 'Savings & goals', sub: 'Short and long term pots, and what they are for', tools: '', html: `<div class="grid2">${pc('short', 'Short term')}${pc('long', 'Long term')}</div>${chart}${goalSec('short', 'Short term')}${goalSec('long', 'Long term')}` };
  }

  /* ================= SETTINGS ================= */
  function settings() {
    const st = S(), cfg = FW.syncCfg;
    const cur = ['EUR', 'USD', 'GBP', 'CHF', 'INR', 'SEK', 'DKK', 'PLN'];
    return { title: 'Settings', sub: 'Names, currency, sharing and your data', tools: '', html: `
    <section class="panel form-panel"><h3>Household</h3><div class="fields">
      <label>Person 1<input class="txt box" data-k="set" data-f="n0" value="${esc(st.settings.names[0])}"></label>
      <label>Person 2<input class="txt box" data-k="set" data-f="n1" value="${esc(st.settings.names[1])}"></label>
      <label>Budget year<input class="num box" type="number" min="2000" max="2100" data-k="set" data-f="year" value="${st.settings.year}"></label>
      <label>Currency<select class="box" data-k="set" data-f="currency">${cur.map((c) => `<option ${c === st.settings.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Number style<select class="box" data-k="set" data-f="locale">${[['en-IE', '1,234.50'], ['de-DE', '1.234,50'], ['en-IN', '1,23,456'], ['fr-CH', '1 234.50']].map(([c, e]) => `<option value="${c}" ${c === st.settings.locale ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
      <label>This device belongs to<select class="box" data-k="dev" data-f="me"><option value="0" ${FW.device.me === 0 ? 'selected' : ''}>${esc(st.settings.names[0])}</option><option value="1" ${FW.device.me === 1 ? 'selected' : ''}>${esc(st.settings.names[1])}</option></select></label>
    </div><p class="foot muted">Changing the budget year keeps your entries but only counts dates inside the chosen year. The last option sets who is pre-selected when adding entries on this device.</p></section>

    <section class="panel form-panel"><h3>Connect to your Google Sheet</h3>
      <p>Your own Google Sheet holds the data (the tabs 2027 Budget, Income, My Basket, expenses and Savings and Investment). Every browser you connect shows it. Connect with the <b>edit secret</b> on devices that may change things (they still start in View mode until you press Edit), and with the <b>view secret</b> everywhere else. You can edit the same values in the sheet itself.</p>
      <div class="fields"><label class="wide">Web app URL<input class="txt box" id="syncUrl" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.url)}"></label>
      <label>Secret<input class="txt box" id="syncToken" type="password" autocomplete="off" placeholder="Edit secret or view secret" value="${esc(cfg.token)}"></label></div>
      <p class="foot">${cfg.url ? (FW.role === 'viewer' ? 'This device is <b>view-only</b>.' : FW.role === 'editor' ? 'This device can <b>edit</b>.' : 'Not connected yet.') : 'Not connected: data stays in this browser only.'}</p>
      <div class="row"><button class="btn" data-act="syncSave">Save and connect</button>${cfg.url ? '<button class="ghost btn" data-act="syncNow">Refresh from sheet</button><button class="ghost btn" data-act="syncOff">Disconnect</button>' : ''}</div>
      <p class="foot muted">Connecting replaces what is on this device with the sheet's data. If the sheet has no data yet, an edit device fills it.</p></section>

    <section class="panel form-panel"><h3>Your data</h3>
      <div class="row"><button class="ghost btn" data-act="export">Download backup (JSON)</button><label class="ghost btn filebtn">Restore from backup<input type="file" accept="application/json" id="importFile" hidden></label><button class="ghost btn" data-act="csv">Download spending (CSV)</button></div>
      <div class="row"><button class="ghost btn" data-act="demo">Load demo numbers</button><button class="ghost btn danger" data-act="clear">Clear all amounts</button></div>
      <p class="foot muted">Nothing here is ever uploaded to GitHub. The website files contain no financial data.</p></section>` };
  }

  FW.views = { overview, budget, income, spending, baskets, goals, settings };
  FW.afterRender = function (root, name) {
    if (name === 'budget') budgetTotals(root);
    if (name === 'income') incomeTotals(root);
  };
  FW.refreshTotals = function (root, name) {
    if (name === 'budget') budgetTotals(root);
    if (name === 'income') incomeTotals(root);
  };
  FW.mName = mName; FW.MONTH_LONG = MONTH_LONG; FW.lineOptions = lineOptions; FW.todayStr = today;
})();
