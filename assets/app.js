(() => {
  'use strict';
  const VAT = 0.19;
  const TRIM = 0.075; // German price lowered for trims and options that are not matched
  const NEGO = 1500; // EUR taken off the German net price for the usual buyer negotiation
  const MIN_MARGIN = 1000; // EUR, cars at or above this count in the top stats
  const TOP = 100;
  const eur = d3.format(',.0f');
  const pct = d3.format('.0%');
  const fmtMargin = (v) => (v > 0 ? '+€' : v < 0 ? '−€' : '€') + eur(Math.abs(v));
  const $ = (id) => document.getElementById(id);
  const setText = (id, text) => { const el = $(id); if (el) el.textContent = text; };

  const store = {
    get(name, fallback) {
      try { const v = JSON.parse(localStorage.getItem(name)); return v == null ? fallback : v; } catch (e) { return fallback; }
    },
    set(name, value) { try { localStorage.setItem(name, JSON.stringify(value)); } catch (e) { /* storage off */ } }
  };

  const state = {
    C: null, cars: [], repoExcluded: new Set(),
    local: store.get('mc-excluded-changes', { add: [], remove: [] }),
    repoBookmarks: new Set(),
    bmLocal: store.get('mc-bookmark-changes', { add: store.get('mc-bookmarks', []), remove: [] }),
    bookmarks: new Set(),
    make: '', band: null, bmOnly: false, open: new Set(), openGroups: new Set(), models: []
  };

  const groupKey = (c) => c.make + ' ' + c.model + ' · ' + c.year + ' · ' + c.fuel;

  function excludedSet() {
    const s = new Set(state.repoExcluded);
    state.local.add.forEach((c) => s.add(c));
    state.local.remove.forEach((c) => s.delete(c));
    return s;
  }

  function setExcluded(code, off) {
    const add = new Set(state.local.add), remove = new Set(state.local.remove);
    add.delete(code); remove.delete(code);
    if (off && !state.repoExcluded.has(code)) add.add(code);
    if (!off && state.repoExcluded.has(code)) remove.add(code);
    state.local = { add: [...add], remove: [...remove] };
    store.set('mc-excluded-changes', state.local);
    recompute();
  }

  function refreshBookmarks() {
    const s = new Set(state.repoBookmarks);
    state.bmLocal.add.forEach((k) => s.add(k));
    state.bmLocal.remove.forEach((k) => s.delete(k));
    state.bookmarks = s;
  }

  function toggleBookmark(key) {
    const on = !state.bookmarks.has(key);
    const add = new Set(state.bmLocal.add), remove = new Set(state.bmLocal.remove);
    add.delete(key); remove.delete(key);
    if (on && !state.repoBookmarks.has(key)) add.add(key);
    if (!on && state.repoBookmarks.has(key)) remove.add(key);
    state.bmLocal = { add: [...add], remove: [...remove] };
    store.set('mc-bookmark-changes', state.bmLocal);
    refreshBookmarks();
    renderRows();
  }

  function load(d, excluded, bookmarks) {
    state.repoBookmarks = new Set((bookmarks && bookmarks.keys) || []);
    refreshBookmarks();
    const c = d.cost || {};
    state.C = { usdEur: c.usdEur ?? 0.92, ship: c.ship ?? 2100, duty: c.duty ?? 0.1, trans: c.trans ?? 1500 };
    state.date = d.date;
    state.repoExcluded = new Set((excluded && excluded.codes) || []);
    const C = state.C;
    state.cars = d.cars.map((r) => {
      const usd = r[5], de = r[6];
      const car_eur = usd * C.usdEur;
      const duty = (car_eur + C.ship) * C.duty;
      const final = car_eur + C.ship + duty + C.trans;
      const de_net = de / (1 + VAT) * (1 - TRIM) - NEGO;
      return {
        make: d.makes[r[0]], model: d.models[r[1]], year: r[2], fuel: d.fuels[r[3]], km: r[4] * 1000,
        usd, de, de_net, final, margin: de_net - final, comps: r[7], code: String(r[8] || ''),
        de_ids: (r[9] || []).map(String).filter((id) => /^\d+$/.test(id))
      };
    });
    state.byKey = d3.group(state.cars, groupKey);
  }

  function recompute() {
    const ex = excludedSet();
    state.cars.forEach((c) => { c.excluded = ex.has(c.code); });
    const kept = state.cars.filter((c) => !c.excluded);
    const pos = kept.filter((c) => c.margin >= MIN_MARGIN);
    const medPos = d3.median(pos, (c) => c.margin);
    const q75 = d3.quantile(pos.map((c) => c.margin).sort(d3.ascending), 0.75);
    setText('t-pos', d3.format(',')(pos.length));
    setText('t-cars', d3.format(',')(kept.length));
    setText('t-share', pct(pos.length / kept.length));
    setText('t-median', fmtMargin(Math.round(medPos)));
    setText('k-pos', d3.format(',')(pos.length));
    setText('k-share', pct(pos.length / kept.length));
    setText('k-cars', d3.format(',')(kept.length));
    setText('k-median', fmtMargin(Math.round(medPos)));
    setText('k-q75', fmtMargin(Math.round(q75)));
    setText('ex-count', String(ex.size));
    setText('ex-local', String(state.local.add.length + state.local.remove.length));

    state.models = d3.groups(kept, groupKey)
      .filter(([, a]) => a.length >= 3)
      .map(([key, a]) => ({
        key, make: a[0].make, name: a[0].make + ' ' + a[0].model, year: a[0].year, fuel: a[0].fuel, cars: a.length,
        final: Math.round(d3.median(a, (c) => c.final)),
        de_net: Math.round(d3.median(a, (c) => c.de_net)),
        margin: Math.round(d3.median(a, (c) => c.margin)),
        comps: d3.median(a, (c) => c.comps)
      }))
      .sort((x, y) => y.margin - x.margin);
    renderMakes();
    renderRows();
  }

  function renderMakes() {
    const sel = $('f-make');
    const makes = [...new Set(state.models.map((m) => m.make))].sort(d3.ascending);
    const current = state.make;
    sel.replaceChildren(new Option('All manufacturers', ''), ...makes.map((m) => new Option(m, m)));
    sel.value = makes.includes(current) ? current : '';
    state.make = sel.value;
  }

  const inFilters = (r) => {
    const b = state.band;
    return (!state.make || r.make === state.make) && (!b || (r.de_net > b[0] && (b[1] == null || r.de_net <= b[1])));
  };

  function cell(tr, text, cls) {
    const td = document.createElement('td');
    td.textContent = text;
    if (cls) td.className = cls;
    tr.appendChild(td);
    return td;
  }

  function link(parent, href, text) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    parent.appendChild(a);
  }

  function subRow(r) {
    const tr = document.createElement('tr');
    tr.className = 'sub';
    const td = document.createElement('td');
    td.colSpan = 10;
    tr.appendChild(td);
    const cars = (state.byKey.get(r.key) || []).slice().sort((a, b) => b.margin - a.margin);
    const deIds = [...new Set(cars.flatMap((c) => c.de_ids))];
    const h1 = document.createElement('div');
    h1.className = 'subhead';
    h1.textContent = 'German comparables on mobile.de · ' + deIds.length + ' different listings linked';
    td.appendChild(h1);
    const deBox = document.createElement('div');
    deBox.className = 'links';
    deIds.forEach((id, i) => link(deBox, 'https://suchen.mobile.de/fahrzeuge/details.html?id=' + id, (i + 1) + ' ↗'));
    if (!deIds.length) deBox.textContent = 'No links in the data for this group.';
    td.appendChild(deBox);
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'About ' + r.comps + ' listings per car · up to 3 links per car kept';
    td.appendChild(note);
    const h2 = document.createElement('div');
    h2.className = 'subhead';
    h2.textContent = 'Korean cars on Mangocar · ' + cars.length;
    td.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'tablewrap';
    const t = document.createElement('table');
    t.className = 'inner';
    const hr = document.createElement('tr');
    ['Mileage', 'Price Korea', 'Total cost', 'German net price', 'Margin', 'Mangocar', 'Trim check'].forEach((h, i) => {
      const th = document.createElement('th'); th.textContent = h; if (i >= 5) th.className = 'l'; hr.appendChild(th);
    });
    const thead = document.createElement('thead'); thead.appendChild(hr); t.appendChild(thead);
    const body = document.createElement('tbody');
    cars.forEach((c) => {
      const row = document.createElement('tr');
      if (c.excluded) row.className = 'off';
      cell(row, d3.format(',')(c.km) + ' km');
      cell(row, '$' + eur(c.usd));
      cell(row, '€' + eur(c.final));
      cell(row, '€' + eur(c.de_net));
      cell(row, fmtMargin(Math.round(c.margin)), c.margin > 0 ? 'good' : 'bad');
      const m = cell(row, '', 'l links');
      if (c.code) link(m, 'https://mangoworldcar.com/en/car-detail/' + encodeURIComponent(c.code), 'Open listing ↗');
      const act = cell(row, '', 'l act');
      if (c.code) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn';
        b.textContent = c.excluded ? 'Undo' : 'Not comparable';
        b.onclick = () => setExcluded(c.code, !c.excluded);
        act.appendChild(b);
      }
      body.appendChild(row);
    });
    t.appendChild(body);
    wrap.appendChild(t);
    td.appendChild(wrap);
    return tr;
  }

  function renderRows() {
    const tb = $('rows');
    tb.replaceChildren();
    setText('bm-count', String(state.bookmarks.size));
    const matching = state.bmOnly ? state.models.filter((r) => state.bookmarks.has(r.key)) : state.models.filter(inFilters);
    const list = state.bmOnly ? matching : matching.slice(0, TOP);
    setText('row-count', state.bmOnly
      ? ((nm) => nm + (nm === 1 ? ' bookmarked model · ' : ' bookmarked models · '))(new Set(list.map((r) => r.name)).size) + list.length + (list.length === 1 ? ' row' : ' rows')
      : list.length.toLocaleString('en') + ' of ' + matching.length.toLocaleString('en') + ' model groups');
    if (!list.length) {
      const tr = document.createElement('tr');
      const td = cell(tr, state.bmOnly ? 'No bookmarks yet. Untick "Bookmarked only" and press ☆ on a row to add one.' : 'No models match these filters.', 'l');
      td.colSpan = 10;
      tb.appendChild(tr);
      return;
    }
    const modelRow = (r, child) => {
      const tr = document.createElement('tr');
      if (child) tr.className = 'child';
      const sc = cell(tr, '', 'l');
      const on = state.bookmarks.has(r.key);
      const star = document.createElement('button');
      star.type = 'button'; star.className = 'star';
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', (on ? 'Remove bookmark: ' : 'Bookmark: ') + r.key);
      star.onclick = () => toggleBookmark(r.key);
      sc.appendChild(star);
      cell(tr, r.name, 'r');
      cell(tr, String(r.year), 'c');
      cell(tr, r.fuel, 'c');
      cell(tr, '€' + eur(r.final));
      cell(tr, '€' + eur(r.de_net));
      cell(tr, fmtMargin(r.margin), r.margin > 0 ? 'good' : 'bad');
      cell(tr, String(r.cars), 'c');
      cell(tr, String(r.comps), r.comps < 6 ? 'bad c' : 'c');
      const bc = cell(tr, '', 'l');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn';
      const isOpen = state.open.has(r.key);
      btn.textContent = (isOpen ? 'Hide cars' : 'Show cars') + ' (' + r.cars + ')';
      btn.setAttribute('aria-expanded', String(isOpen));
      btn.onclick = () => { if (state.open.has(r.key)) state.open.delete(r.key); else state.open.add(r.key); renderRows(); };
      bc.appendChild(btn);
      tb.appendChild(tr);
      if (isOpen) tb.appendChild(subRow(r));
    };
    if (!state.bmOnly) { list.forEach((r) => modelRow(r, false)); return; }
    d3.group(list, (r) => r.name).forEach((rows, name) => {
      const tr = document.createElement('tr');
      tr.className = 'grp';
      const isOpen = state.openGroups.has(name);
      const toggle = () => { if (state.openGroups.has(name)) state.openGroups.delete(name); else state.openGroups.add(name); renderRows(); };
      const cc = cell(tr, '', 'l');
      const chev = document.createElement('button');
      chev.type = 'button'; chev.className = 'chev';
      chev.textContent = isOpen ? '▾' : '▸';
      chev.setAttribute('aria-label', (isOpen ? 'Hide ' : 'Show ') + name);
      chev.setAttribute('aria-expanded', String(isOpen));
      chev.onclick = toggle;
      cc.appendChild(chev);
      cell(tr, name, 'r grpname');
      const years = [...new Set(rows.map((r) => r.year))].sort();
      cell(tr, years.length > 1 ? years[0] + '–' + years[years.length - 1] : String(years[0]), 'c');
      cell(tr, [...new Set(rows.map((r) => r.fuel))].join(', '), 'c');
      const gCars = rows.flatMap((r) => state.byKey.get(r.key) || []).filter((c) => !c.excluded);
      const medFinal = gCars.length ? d3.median(gCars, (c) => c.final) : d3.median(rows, (r) => r.final);
      const medNet = gCars.length ? d3.median(gCars, (c) => c.de_net) : d3.median(rows, (r) => r.de_net);
      cell(tr, 'median €' + eur(Math.round(medFinal)));
      cell(tr, 'median €' + eur(Math.round(medNet)));
      const best = d3.max(rows, (r) => r.margin);
      cell(tr, 'max ' + fmtMargin(best), best > 0 ? 'good' : 'bad');
      cell(tr, String(d3.sum(rows, (r) => r.cars)), 'c');
      const cLo = Math.round(d3.min(rows, (r) => r.comps)), cHi = Math.round(d3.max(rows, (r) => r.comps));
      cell(tr, cLo === cHi ? String(cLo) : cLo + '–' + cHi, cLo < 6 ? 'bad c' : 'c');
      const bc = cell(tr, '', 'l');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn';
      btn.textContent = (isOpen ? 'Hide list' : 'Show list') + ' (' + rows.length + ')';
      btn.setAttribute('aria-expanded', String(isOpen));
      btn.onclick = toggle;
      bc.appendChild(btn);
      tb.appendChild(tr);
      if (isOpen) rows.forEach((r) => modelRow(r, true));
    });
  }

  function wire() {
    $('f-make').addEventListener('change', (e) => { state.make = e.target.value; renderRows(); });
    $('f-band').addEventListener('change', (e) => {
      const v = e.target.value;
      const [lo, hi] = v ? v.split('-') : [];
      state.band = v ? [+lo, hi ? +hi : null] : null;
      renderRows();
    });
    $('f-bm').addEventListener('change', (e) => {
      state.bmOnly = e.target.checked;
      $('f-make').disabled = $('f-band').disabled = state.bmOnly;
      renderRows();
    });
  }

  async function start() {
    wire();
    try {
      const [d, ex, bm] = await Promise.all([
        fetch('data/data.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetch('data/excluded.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { codes: [] })).catch(() => ({ codes: [] })),
        fetch('data/bookmarks.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { keys: [] })).catch(() => ({ keys: [] }))
      ]);
      load(d, ex, bm);
      setText('data-date', /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d3.utcFormat('%-d %b %Y')(new Date(d.date + 'T00:00:00Z')) : String(d.date));
      setText('c-fx', String(state.C.usdEur));
      setText('c-ship', '€' + eur(state.C.ship));
      setText('c-duty', pct(state.C.duty));
      setText('c-trans', '€' + eur(state.C.trans));
      recompute();
    } catch (e) {
      $('rows').replaceChildren();
      const tr = document.createElement('tr');
      const td = cell(tr, 'Could not load the data.', 'l bad');
      td.colSpan = 10;
      $('rows').appendChild(tr);
    }
  }

  start();
})();
