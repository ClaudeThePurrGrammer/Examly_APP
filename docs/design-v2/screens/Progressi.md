# Schermata: Progressi

Tavola `Progressi.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Home2](Home2.md)
- [Calendario](Calendario.md)
- [Esami2](Esami2.md)
- [Progressi](Progressi.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)

## Testi visibili

- {{ subtitle }}
- Progressi
- {{ heroPct }}
- Preparazione media
- Sugli argomenti dei 3 esami ancora da sostenere.
- {{ d.label }}
- Esami
- {{ x.name }}
- {{ x.percent }}
- {{ x.when }}
- Da riprendere
- {{ c.label }}
- {{ t.title }}
- {{ t.course }}
- {{ allLabel }}
- Apri a schermo intero
- Personalizza Aurey
- Aurey
- Sta guardando Statistica · 12 giorni
- Cosa ti serve adesso?
- Cosa studio adesso?
- 2 attività nel piano di oggi
- Spiegami Test d’ipotesi
- Sei al 41% — fra i più indietro
- Scrivi ad Aurey…
- {{ sel.title }}
- {{ sel.percent }}
- {{ sel.status }}
- {{ sel.course }}
- {{ sel.summary }}
- Studia ora
- Fai il quiz
- Apri scheda argomento
- {{ sel.title }}
- Studia
- Quiz
- L'unica cosa che muove la padronanza
- Segna come ripassato
- Registra un ripasso di oggi, senza toccare la padronanza

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { loading: true, sheet: null, sel: 0, all: false, course: 'all', level: 'all', fc: 0 };

  componentWillUnmount() {
    if (this.timer) clearTimeout(this.timer);
    if (this.tl) clearTimeout(this.tl);
  }

  // The big number counts up once, written straight to the node (no setState per frame).
  countUp() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = document.querySelector('[data-count]');
      if (!el) return;
      const target = parseInt(el.getAttribute('data-count'), 10);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min((now - t0) / 800, 1);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(target * e) + '%';
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = '0%';
      requestAnimationFrame(step);
    } catch (e) {}
  }

  renderVals() { return Object.assign(this.renderVals0(), this.aureyVals()); }

  // Aurey: tap opens the half sheet, a 450 ms hold (the ring fills) opens the options menu.
  aureyVals() {
    const self = this;
    const s = this.state;
    const clear = function () { if (self.aT) { clearTimeout(self.aT); self.aT = null; } };
    return {
      aHold: !!s.aHold, aMenu: !!s.aMenu,
      aSc: s.aHold ? '0.92' : '1',
      aScrimOp: s.aOpen ? '1' : '0', aPe: s.aOpen ? 'auto' : 'none', aShY: s.aOpen ? '0px' : '110%',
      aDown: function () {
        clear(); self.aFired = false; self.setState({ aHold: true });
        self.aT = setTimeout(function () { self.aT = null; self.aFired = true; self.setState({ aHold: false, aMenu: true }); }, 450);
      },
      aUp: function () {
        const fired = self.aFired; const pending = !!self.aT; clear(); self.aFired = false;
        if (!fired && pending) self.setState({ aHold: false, aOpen: true });
      },
      aCancel: function () { clear(); self.aFired = false; if (self.state.aHold) self.setState({ aHold: false }); },
      aClose: function () { self.setState({ aOpen: false, aMenu: false }); },
    };
  }

  renderVals0() {
    const self = this;
    const ACCENT = '#1e6f4c';
    const WARM = '#9c4a24';
    // Sample data. Mastery is 0-4, as in the app; percent = mastery / 4.
    const TOPICS = [
      { title: 'Termodinamica', course: 'Fisica Applicata', m: 0 },
      { title: 'Dinamica rotazionale', course: 'Fisica Applicata', m: 0 },
      { title: 'Fattorizzazione LU', course: 'Calcolo Numerico', m: 1 },
      { title: 'Errori e condizionamento', course: 'Calcolo Numerico', m: 1 },
      { title: "Test d'ipotesi", course: 'Statistica', m: 1 },
      { title: 'Quadratura numerica', course: 'Calcolo Numerico', m: 2 },
      { title: 'Regressione lineare', course: 'Statistica', m: 2 },
      { title: 'Quantità di moto', course: 'Fisica Applicata', m: 2 },
      { title: 'Variabili casuali', course: 'Statistica', m: 3 },
      { title: 'Probabilità condizionata', course: 'Statistica', m: 3 },
      { title: 'Leggi di Newton', course: 'Fisica Applicata', m: 3 },
      { title: 'Sistemi lineari', course: 'Calcolo Numerico', m: 3 },
      { title: 'Cinematica', course: 'Fisica Applicata', m: 4 },
    ];
    const lvlOf = (m) => (m <= 1 ? 'att' : m === 2 ? 'cor' : 'con');
    const EXAMS = [
      { name: 'Fisica Applicata', completion: 0.12, behind: false, when: '12 novembre · tra 40 giorni' },
      { name: 'Calcolo Numerico', completion: 0.31, behind: true, when: '29 ottobre · tra 26 giorni · in ritardo' },
      { name: 'Statistica', completion: 0.64, behind: false, when: '15 ottobre · tra 12 giorni' },
    ];
    const overall = (0.12 + 0.31 + 0.64) / 3;
    const pct = (c) => Math.round(c * 100) + '%';
    const statusOf = (m) => (m <= 1 ? { s: 'Necessita attenzione', bg: 'rgba(156,74,36,0.12)', fg: WARM } : m === 2 ? { s: 'In corso', bg: '#f1f5f2', fg: '#4e6159' } : { s: 'Consolidato', bg: 'rgba(30,111,76,0.12)', fg: ACCENT });
    const summary = (p) => (p >= 75 ? 'Consolidato: un ripasso ogni tanto e resta lì.' : p >= 50 ? 'In corso: un altro quiz e lo porti a consolidato.' : p >= 25 ? 'Iniziato. Il prossimo quiz dirà quanto è entrato davvero.' : 'Non ancora verificato. Un quiz è il modo più veloce per saperlo.');

    if (!this.booted) {
      this.booted = true;
      this.tl = setTimeout(() => {
        self.setState({ loading: false });
        setTimeout(() => self.countUp(), 60);
      }, 850);
    }

    // Tap opens the preview, 350 ms press opens the menu (as in the app); the
    // click that follows a long press is swallowed.
    const showAll = this.state.all;
    const st0 = this.state;
    const tickOn = (m) => (m <= 1 ? WARM : m === 2 ? 'rgba(30,111,76,0.55)' : ACCENT);
    const shortOf = { 'Statistica': 'Statistica', 'Calcolo Numerico': 'Calcolo', 'Fisica Applicata': 'Fisica' };
    const bump = () => self.setState({ fc: self.state.fc + 1, all: false });
    const rows = TOPICS.map((t, idx) => ({ t: t, idx: idx })).filter((r) => (st0.course === 'all' || r.t.course === st0.course) && (st0.level === 'all' || lvlOf(r.t.m) === st0.level));
    const topics = rows.map((r, i) => {
      const t = r.t;
      const st = statusOf(t.m);
      const p = Math.round((t.m / 4) * 100);
      const extra = i >= 5;
      return {
        title: t.title,
        course: t.course,
        outer: st0.fc > 0 ? (st0.fc % 2 ? 'fA' : 'fB') : extra ? 'gin' : '',
        delay: st0.fc > 0 ? Math.min(i, 8) * 30 : extra ? (i - 5) * 40 : 0,
        ticks: [0, 1, 2, 3].map((k) => ({ bg: k < t.m ? tickOn(t.m) : '#e3e9e5' })),
        border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5',
        aria: t.title + ', ' + t.course + ', ' + st.s + ', ' + p + '%',
        down: () => {
          self.lp = false;
          if (self.timer) clearTimeout(self.timer);
          self.timer = setTimeout(() => { self.lp = true; self.setState({ sheet: 'menu', sel: r.idx }); }, 350);
        },
        up: () => { if (self.timer) clearTimeout(self.timer); self.timer = null; },
        tap: () => { if (self.lp) { self.lp = false; return; } self.setState({ sheet: 'preview', sel: r.idx }); },
        stop: (e) => { try { e.stopPropagation(); } catch (err) {} },
        more: (e) => { try { e.stopPropagation(); } catch (err) {} self.setState({ sheet: 'menu', sel: r.idx }); },
      };
    });
    const shown = showAll ? topics : topics.slice(0, 5);
    const counts = { att: 0, cor: 0, con: 0 };
    TOPICS.forEach((t) => { counts[lvlOf(t.m)] += 1; });
    const LV = [
      { k: 'att', label: counts.att + ' da attenzione', bg: 'rgba(255,255,255,0.3)', delay: 300 },
      { k: 'cor', label: counts.cor + ' in corso', bg: 'rgba(255,255,255,0.62)', delay: 360 },
      { k: 'con', label: counts.con + ' consolidati', bg: '#ffffff', delay: 420 },
    ];
    const dist = LV.map((d) => {
      const on = st0.level === d.k;
      const dim = st0.level !== 'all' && !on;
      return { n: counts[d.k], label: d.label, bg: d.bg, delay: d.delay, on: on, op: dim ? 0.38 : 1, fw: on ? 700 : 500, pick: () => self.setState({ level: on ? 'all' : d.k, fc: self.state.fc + 1, all: false }) };
    });
    const chips = [{ k: 'all', label: 'Tutti' }].concat(['Statistica', 'Calcolo Numerico', 'Fisica Applicata'].map((c) => ({ k: c, label: shortOf[c] }))).map((c) => {
      const on = st0.course === c.k;
      return { label: c.label, on: on, bg: on ? ACCENT : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? ACCENT : '#e3e9e5', pick: () => self.setState({ course: c.k, fc: self.state.fc + 1, all: false }) };
    });
    const sT = TOPICS[this.state.sel];
    const sSt = statusOf(sT.m);
    const sP = Math.round((sT.m / 4) * 100);
    const open = this.state.sheet;
    const sel = { title: sT.title, course: sT.course, status: sSt.s, bBg: sSt.bg, bFg: sSt.fg, percent: sP + '%', summary: summary(sP) };

    const exams = EXAMS.map((x, i) => ({
      name: x.name,
      percent: pct(x.completion),
      w: Math.round(x.completion * 100) + '%',
      when: x.when,
      delay: 260 + i * 70,
      border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5',
      color: x.behind ? WARM : ACCENT,
      whenColor: x.behind ? WARM : '#626f69',
      whenWeight: x.behind ? 500 : 400,
      aria: x.name + ', ' + pct(x.completion) + ' preparato, ' + x.when,
    }));
    const skel1 = [{ w: '46%' }, { w: '58%' }, { w: '40%' }];
    const skel2 = [{ w: '60%', border: '0 solid transparent' }, { w: '48%', border: '1px solid #e3e9e5' }, { w: '66%', border: '1px solid #e3e9e5' }, { w: '52%', border: '1px solid #e3e9e5' }];

    var CUR = 3;
    var STORE = 'examly-tab-from';
    if (this.fromIdx === undefined) {
      this.fromIdx = -1;
      var now = Date.now();
      try {
        var raw = window.sessionStorage.getItem(STORE) || window.localStorage.getItem(STORE);
        if (raw) { var o = JSON.parse(raw); if (o && now - o.t < 4000) this.fromIdx = o.from; }
      } catch (e) {}
      if (this.fromIdx < 0) { try { var h = /f=(\d)/.exec(window.location.hash || ''); if (h) this.fromIdx = +h[1]; } catch (e) {} }
      if (this.fromIdx < 0) { try { var w = /^examly-tab:(\d):(\d+)$/.exec(window.name || ''); if (w && now - +w[2] < 4000) this.fromIdx = +w[1]; } catch (e) {} }
      try { window.sessionStorage.removeItem(STORE); } catch (e) {}
      try { window.localStorage.removeItem(STORE); } catch (e) {}
    }
    var slide = this.fromIdx >= 0 && this.fromIdx !== CUR;
    var pillFrom = slide ? ((this.fromIdx - CUR) * 66.5) + 'px' : '0px';
    var pillFo = slide ? '1' : '0';
    var remember = function (i) {
      return function () {
        if (i === CUR) return;
        var o = JSON.stringify({ from: CUR, t: Date.now() });
        try { window.sessionStorage.setItem(STORE, o); } catch (e) {}
        try { window.localStorage.setItem(STORE, o); } catch (e) {}
        try { window.name = 'examly-tab:' + CUR + ':' + Date.now(); } catch (e) {}
      };
    };
    var tc = function (i) { return CUR === i ? '#1e6f4c' : '#626f69'; };
    return {
      pillFrom: pillFrom, pillFo: pillFo,
      tc0: tc(0), tc1: tc(1), tc2: tc(2), tc3: tc(3),
      go0: remember(0), go1: remember(1), go2: remember(2), go3: remember(3),
      loading: this.state.loading,
      ready: !this.state.loading,
      busy: this.state.loading ? 'true' : 'false',
      skel1: skel1,
      skel2: skel2,
      heroPct: pct(overall),
      heroOff: (204.2 * (1 - overall)).toFixed(2),
      exams: exams,
      topics: shown,
      dist: dist,
      chips: chips,
      subtitle: '3 esami · ' + TOPICS.length + ' argomenti',
      heroNum: String(Math.round(overall * 100)),
      distAria: 'Argomenti: ' + counts.att + ' da attenzione, ' + counts.cor + ' in corso, ' + counts.con + ' consolidati',
      toggleAll: () => self.setState({ all: !self.state.all }),
      allOpen: showAll,
      allLabel: showAll ? 'Mostra meno' : 'Mostra tutti (' + topics.length + ')',
      allDisplay: topics.length > 5 ? 'flex' : 'none',
      allRot: showAll ? 'rotate(180deg)' : 'rotate(0deg)',
      sel: sel,
      prOff: open === 'preview' ? (204.2 * (1 - sP / 100)).toFixed(2) : '204.2',
      prT: open === 'preview' ? 'translateY(0)' : 'translateY(105%)',
      prPE: open === 'preview' ? 'auto' : 'none',
      mnT: open === 'menu' ? 'translateY(0)' : 'translateY(105%)',
      mnPE: open === 'menu' ? 'auto' : 'none',
      scrimOp: open ? 1 : 0,
      anyPE: open ? 'auto' : 'none',
      closeSheet: () => self.setState({ sheet: null }),
    };
  }
}
```
