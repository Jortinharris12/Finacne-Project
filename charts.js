/* Small dependency-free chart helpers (HTML + SVG). Colours come from CSS variables. */
(function () {
  const FW = window.FW;
  const esc = FW.esc;
  const C = (FW.charts = {});

  function niceMax(v) {
    if (v <= 0) return 100;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }

  /* One horizontal stacked bar that splits income into planned groups. */
  C.ledger = function (segs, income) {
    const planned = segs.reduce((a, s) => a + s.value, 0);
    const total = Math.max(income, planned) || 1;
    const left = income - planned;
    let html = '<div class="ledger" role="img" aria-label="How income is split across the budget">';
    segs.forEach((s) => {
      if (s.value <= 0) return;
      const tip = `<b>${esc(s.label)}</b><br>${FW.fmt(s.value)} · ${FW.pct(s.value, income)}% of income`;
      html += `<i class="seg" style="flex:${s.value / total};background:${s.color}" data-tip="${esc(tip)}"></i>`;
    });
    if (left > 0) html += `<i class="seg free" style="flex:${left / total}" data-tip="${esc('<b>Unassigned</b><br>' + FW.fmt(left))}"></i>`;
    html += '</div>';
    if (left < 0) html += `<div class="over-flag">Planned spending is ${FW.fmt(-left)} above income</div>`;
    return html;
  };

  /* Planned versus actual, one row per group. */
  C.compare = function (rows) {
    const max = Math.max(1, ...rows.map((r) => Math.max(r.plan, r.actual)));
    return '<div class="cmp">' + rows.map((r) => {
      const over = r.actual > r.plan * 1.03 + 0.5 && r.plan > 0;
      const unplanned = r.plan === 0 && r.actual > 0;
      const tip = `<b>${esc(r.label)}</b><br>Planned ${FW.fmt(r.plan)}<br>Actual ${FW.fmt(r.actual)}`;
      return `<div class="cmp-row" data-tip="${esc(tip)}">
        <span class="cmp-name"><i style="background:${r.color}"></i>${esc(r.label)}</span>
        <span class="cmp-track">
          <span class="cmp-plan" style="width:${(r.plan / max) * 100}%"></span>
          <span class="cmp-act ${over || unplanned ? 'over' : ''}" style="width:${(r.actual / max) * 100}%;background:${over || unplanned ? '' : r.color}"></span>
        </span>
        <span class="cmp-num"><b>${FW.fmt(r.actual)}</b><small>of ${FW.fmt(r.plan)}</small></span>
      </div>`;
    }).join('') + '</div>';
  };

  /* Bars and lines over 12 months. */
  C.series = function (o) {
    const w = Math.max(280, o.w || 640), h = o.h || 240;
    const m = { t: 14, r: 12, b: 26, l: 44 };
    const iw = w - m.l - m.r, ih = h - m.t - m.b;
    const all = [].concat((o.bars || []).map((s) => s.vals), (o.lines || []).map((s) => s.vals)).reduce((a, b) => a.concat(b), []);
    const top = niceMax(Math.max(0, ...all));
    const y = (v) => m.t + ih - (v / top) * ih;
    const n = o.labels.length, step = iw / n;
    let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(o.title || 'Chart')}">`;
    for (let i = 0; i <= 4; i++) {
      const v = (top / 4) * i, yy = y(v);
      s += `<line class="grid" x1="${m.l}" x2="${w - m.r}" y1="${yy}" y2="${yy}"/><text class="axis" x="${m.l - 8}" y="${yy + 4}" text-anchor="end">${FW.fmtK(v)}</text>`;
    }
    o.labels.forEach((l, i) => { s += `<text class="axis" x="${m.l + step * i + step / 2}" y="${h - 8}" text-anchor="middle">${esc(step < 38 ? l.charAt(0) : l)}</text>`; });
    const bars = o.bars || [];
    const bw = Math.min(26, (step * 0.62) / Math.max(1, bars.length));
    bars.forEach((b, bi) => {
      b.vals.forEach((v, i) => {
        if (v <= 0) return;
        const x = m.l + step * i + step / 2 - (bars.length * bw) / 2 + bi * bw, yy = y(v), r = Math.min(4, bw / 2);
        const bh = m.t + ih - yy;
        s += `<path d="M${x},${yy + bh}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - 2 - r}Q${x + bw - 2},${yy} ${x + bw - 2},${yy + r}V${yy + bh}Z" fill="${b.color}" opacity="${b.dim && b.dim[i] ? 0.35 : 1}"/>`;
      });
    });
    (o.lines || []).forEach((l) => {
      let d = '';
      l.vals.forEach((v, i) => { if (v == null) return; d += (d ? 'L' : 'M') + (m.l + step * i + step / 2) + ',' + y(v); });
      s += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${l.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
      if (l.dots) l.vals.forEach((v, i) => { if (v != null) s += `<circle cx="${m.l + step * i + step / 2}" cy="${y(v)}" r="4" fill="${l.color}" stroke="var(--surface)" stroke-width="2"/>`; });
    });
    for (let i = 0; i < n; i++) {
      const rows = [].concat(bars, o.lines || []).map((x) => (x.vals[i] == null ? '' : `<br><i class="dot" style="background:${x.color}"></i>${esc(x.name)} ${FW.fmt(x.vals[i])}`)).join('');
      const tip = `<b>${esc(o.longLabels ? o.longLabels[i] : o.labels[i])}</b>${rows}`;
      s += `<rect class="hit" x="${m.l + step * i}" y="${m.t}" width="${step}" height="${ih + 14}" data-tip="${esc(tip)}"/>`;
    }
    return s + '</svg>';
  };

  C.legend = (items) => '<div class="legend">' + items.map((i) => `<span><i class="${i.dash ? 'dash' : i.line ? 'ln' : ''}" style="${i.dash || i.line ? 'border-color' : 'background'}:${i.color}"></i>${esc(i.name)}</span>`).join('') + '</div>';

  C.progress = (v, max, color) => `<span class="prog"><i style="width:${Math.max(0, Math.min(100, max > 0 ? (v / max) * 100 : 0))}%;background:${color || 'var(--ink)'}"></i></span>`;
})();
