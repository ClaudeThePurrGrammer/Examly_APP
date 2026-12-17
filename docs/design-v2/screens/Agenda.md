# Schermata: Agenda

Tavola `Agenda.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Calendario](Calendario.md)

## Testi visibili

- Agenda
- {{ ctl.label }}
- 6 settimane
- Oggi
- {{ s.letter }}
- {{ s.n }}
- {{ it.head }}
- {{ it.minutes }}
- {{ it.time }}
- {{ it.title }}
- {{ it.sub }}
- Niente in programma.
- Completa
- {{ it.rLabel }}
- {{ it.time }}
- {{ it.title }}
- {{ it.sub }}
- Da quando parte l'agenda
- Oggi
- Lunedì prossimo
- {{ monthTitle }}
- {{ w.l }}
- {{ c.n }}
- {{ yearLabel }}
- {{ m.l }}
- Scelto il mese si torna ai giorni.
- Il verde dice quanto studio hai in programma quel giorno. In grassetto gli esami.
- {{ toastText }}
- Annulla

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { start: 0, anchor: 0, flip: false, gone: {}, moved: {}, toast: null, open: {}, loading: true, sheet: false, panel: false, vy: 2026, vm: 9 };

  componentWillUnmount() {
    if (this.tt) clearTimeout(this.tt);
    if (this.tl) clearTimeout(this.tl);
    if (this.th) clearTimeout(this.th);
  }

  // One-off peek: the first postponable row slides a little and returns, so
  // the swipe is discoverable without a tutorial.
  hint() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = document.querySelector('[data-hint="1"]');
      if (!el) return;
      const L = el.parentNode.querySelector('[data-l]');
      el.style.transition = 'transform 320ms cubic-bezier(0.23, 1, 0.32, 1)';
      if (L) L.style.display = 'flex';
      el.style.transform = 'translateX(30px)';
      setTimeout(() => {
        el.style.transition = 'transform 420ms cubic-bezier(0.32, 0.72, 0, 1)';
        el.style.transform = 'translateX(0px)';
        setTimeout(() => { if (L) L.style.display = ''; }, 440);
      }, 560);
    } catch (e) {}
  }

  // Swipe leaves inline styles on the DOM nodes it touched; the list is
  // reused by position, so after any change they must be put back or a
  // different row would inherit the offset.
  reset() {
    const scope = this.scope;
    if (!scope) return;
    try {
      scope.querySelectorAll('[data-fg]').forEach((el) => { el.style.transition = 'none'; el.style.transform = ''; });
      scope.querySelectorAll('[data-wrap]').forEach((el) => { el.style.gridTemplateRows = ''; });
      scope.querySelectorAll('.pl').forEach((el) => { el.style.display = ''; el.removeAttribute('data-armed'); });
    } catch (e) {}
  }

  renderVals() {
    const self = this;
    const ACCENT = '#1e6f4c';
    const WARM = '#9c4a24';
    const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    // Same sample data as Calendario: minutes planned per day, today first.
    const MIN = [45, 0, 90, 60, 75, 45, 30, 60, 0, 105, 90, 120, 0, 0, 0, 0, 45, 60, 75, 90, 45, 60, 0, 105, 90, 120, 0, 0, 0, 0, 30, 60, 75, 90, 60, 45, 0, 90, 105, 120, 0];
    const EXAMS = { 12: { name: 'Statistica', cfu: 6 }, 26: { name: 'Calcolo Numerico', cfu: 9 }, 40: { name: 'Fisica Applicata', cfu: 6 } };
    const TOPICS = {
      Statistica: ["Test d'ipotesi", 'Intervalli di confidenza', 'Regressione lineare', 'Distribuzioni di probabilità', 'Variabili casuali', 'Probabilità condizionata'],
      'Calcolo Numerico': ['Interpolazione polinomiale', 'Metodo di Newton', 'Sistemi lineari', 'Fattorizzazione LU', 'Quadratura numerica', 'Errori e condizionamento'],
      'Fisica Applicata': ['Cinematica', 'Leggi di Newton', 'Lavoro ed energia', 'Quantità di moto', 'Dinamica rotazionale', 'Termodinamica'],
    };
    const RULE = { esame: ACCENT, sessione: ACCENT, scadenza: WARM, lezione: '#626f69', task: ACCENT };
    const N = MIN.length;
    const dateOf = (i) => new Date(2026, 9, 3 + i);
    const courseOf = (i) => (i <= 12 ? 'Statistica' : i <= 26 ? 'Calcolo Numerico' : 'Fisica Applicata');
    const fmt = (m) => {
      if (m < 60) return m + ' min';
      const h = Math.floor(m / 60);
      const r = m % 60;
      return r === 0 ? h + 'h' : h + 'h ' + r + 'm';
    };

    const baseOf = (i) => {
      const list = [];
      const dow = dateOf(i).getDay();
      const course = courseOf(i);
      if (EXAMS[i]) list.push({ kind: 'esame', title: EXAMS[i].name, sub: EXAMS[i].cfu + ' CFU', time: '09:00', dur: 0 });
      if ((dow === 1 || dow === 3) && i >= 2 && !EXAMS[i]) list.push({ kind: 'lezione', title: 'Ingegneria del Software', sub: 'Lezione · fino alle 12:30', time: '10:30', dur: 0 });
      if (i === 10) list.push({ kind: 'scadenza', title: 'Chiusura iscrizioni appello', sub: 'Statistica', time: '23:59', dur: 0 });
      const m = MIN[i];
      if (m > 0) {
        const pool = TOPICS[course];
        let parts;
        let times;
        if (i === 0) { parts = [20, 15, 10]; times = ['16:00', '16:20', '16:35']; }
        else if (m <= 45) { parts = [m]; times = ['17:00']; }
        else { const a = Math.round(m / 2 / 5) * 5; parts = [a, m - a]; times = ['15:00', '18:00']; }
        parts.forEach((d, k) => list.push({ kind: 'sessione', title: pool[(i * 2 + k) % pool.length], sub: course + ' · ' + fmt(d), time: times[k], dur: d }));
      }
      if (i === 0) list.push({ kind: 'task', title: 'Ritirare il libretto in segreteria', sub: '', time: '', dur: 0 });
      if (i === 3) list.push({ kind: 'task', title: 'Riordinare gli appunti di Statistica', sub: '', time: '', dur: 0 });
      list.forEach((e, k) => { e.id = i + '-' + k; });
      return list;
    };
    const BASE = [];
    for (let i = 0; i < N; i += 1) BASE.push(baseOf(i));

    if (!this.booted) {
      this.booted = true;
      this.tl = setTimeout(() => {
        self.setState({ loading: false, flip: !self.state.flip });
        self.th = setTimeout(() => self.hint(), 900);
      }, 850);
    }

    const gone = this.state.gone;
    const moved = this.state.moved;
    const sortFn = (a, b) => {
      if (!a.time && !b.time) return 0;
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
    };
    // A postponed task or session leaves its day and lands on the next one.
    const dayEv = (i) => {
      const list = BASE[i].filter((e) => !gone[e.id] && !moved[e.id]);
      if (i > 0) BASE[i - 1].forEach((e) => { if (moved[e.id] && !gone[e.id]) list.push(e); });
      list.sort(sortFn);
      return list;
    };
    const minutesOf = (list) => list.reduce((s, e) => s + e.dur, 0);

    const start = this.state.start;
    const panelClass = this.state.flip ? 'rB' : 'rA';

    // ---- swipe -----------------------------------------------------------
    const THRESH = 96;
    const swipe = (ev) => {
      const allowL = ev.kind === 'task';
      let sx = 0, sy = 0, x = 0, t0 = 0, decided = false, live = false, fg = null, wrap = null, L = null, R = null;
      const damp = (v, allowed) => {
        const a = Math.abs(v);
        if (!allowed) return Math.sign(v) * Math.min(a * 0.18, 22);
        if (a <= THRESH + 24) return v;
        return Math.sign(v) * (THRESH + 24 + (a - THRESH - 24) * 0.35);
      };
      const hide = () => {
        if (L) { L.style.display = ''; L.removeAttribute('data-armed'); }
        if (R) { R.style.display = ''; R.removeAttribute('data-armed'); }
      };
      const settle = () => {
        if (!fg) return;
        fg.style.transition = 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)';
        fg.style.transform = 'translateX(0px)';
        const l = L, r = R;
        setTimeout(() => { if (l) { l.style.display = ''; l.removeAttribute('data-armed'); } if (r) { r.style.display = ''; r.removeAttribute('data-armed'); } }, 330);
      };
      return {
        down: (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          fg = e.currentTarget;
          self.scope = fg.closest('[data-scroller]');
          const inner = fg.parentNode;
          wrap = inner.parentNode;
          L = inner.querySelector('[data-l]');
          R = inner.querySelector('[data-r]');
          sx = e.clientX; sy = e.clientY; x = 0; t0 = Date.now(); decided = false; live = false;
          fg.style.transition = 'none';
        },
        move: (e) => {
          if (!fg) return;
          const mx = e.clientX - sx;
          const my = e.clientY - sy;
          if (!decided) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
            if (Math.abs(my) > Math.abs(mx)) { fg = null; return; }
            decided = true;
            live = true;
            try { fg.setPointerCapture(e.pointerId); } catch (err) {}
          }
          if (!live) return;
          x = damp(mx, mx > 0 ? allowL : true);
          fg.style.transform = 'translateX(' + x + 'px)';
          if (x > 0) {
            if (L && allowL) { L.style.display = 'flex'; if (x >= THRESH) L.setAttribute('data-armed', '1'); else L.removeAttribute('data-armed'); }
            if (R) R.style.display = '';
          } else if (x < 0) {
            if (R) { R.style.display = 'flex'; if (-x >= THRESH) R.setAttribute('data-armed', '1'); else R.removeAttribute('data-armed'); }
            if (L) L.style.display = '';
          }
        },
        up: (e) => {
          if (!fg) return;
          if (!live) { fg = null; return; }
          const dt = Math.max(Date.now() - t0, 1);
          const v = (e.clientX - sx) / dt;
          const dir = x > 0 ? 1 : -1;
          const allowed = dir > 0 ? allowL : true;
          const commit = allowed && (Math.abs(x) >= THRESH || (Math.abs(v) > 0.55 && Math.abs(x) > 28));
          const node = fg, w = wrap;
          fg = null; live = false;
          if (!commit) { fg = node; settle(); fg = null; return; }
          node.style.transition = 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)';
          node.style.transform = 'translateX(' + dir * 420 + 'px)';
          setTimeout(() => { if (w) w.style.gridTemplateRows = '0fr'; }, 150);
          setTimeout(() => {
            const kind = dir > 0 ? 'done' : 'moved';
            const g = Object.assign({}, self.state.gone);
            const m = Object.assign({}, self.state.moved);
            if (kind === 'done') g[ev.id] = true; else m[ev.id] = true;
            const msg = kind === 'done' ? 'Promemoria completato' : ev.kind === 'task' ? 'Rimandato a domani' : 'Sessione spostata a domani';
            self.setState({ gone: g, moved: m, toast: { msg: msg, id: ev.id } }, () => self.reset());
            setTimeout(() => self.reset(), 40);
            if (self.tt) clearTimeout(self.tt);
            self.tt = setTimeout(() => self.setState({ toast: null }), 4000);
          }, 400);
        },
        cancel: () => { if (fg && live) { settle(); } fg = null; live = false; },
      };
    };
    const noop = () => {};

    // ---- list ------------------------------------------------------------
    const items = [];
    const blank = { isHead: false, isEmpty: false, isRow: false, isGroup: false, isSkelHead: false, isSkelRow: false, delay: 0, outer: panelClass };
    const openMap = this.state.open;
    const loading = this.state.loading;
    if (loading) {
      const W = [['62%', '40%'], ['74%', '52%'], ['55%', '36%']];
      for (let g = 0; g < 2; g += 1) {
        items.push(Object.assign({}, blank, { isSkelHead: true, headPad: g === 0 ? '4px 0 0' : '26px 0 0', delay: g * 90 }));
        for (let r = 0; r < 3 - g; r += 1) {
          items.push(Object.assign({}, blank, { isSkelRow: true, border: r === 0 ? '0 solid transparent' : '1px solid #e3e9e5', w1: W[(r + g) % 3][0], w2: W[(r + g) % 3][1], delay: items.length * 40 }));
        }
      }
    } else {
      for (let i = start; i < N; i += 1) {
        const ev = dayEv(i);
        if (i !== start && ev.length === 0) continue;
        const d = dateOf(i);
        const base = i === 0 ? 'Oggi · ' + d.getDate() + ' ' + MONTHS[d.getMonth()] : i === 1 ? 'Domani · ' + d.getDate() + ' ' + MONTHS[d.getMonth()] : WD[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
        const hasExam = ev.some((e) => e.kind === 'esame');
        const hasDead = ev.some((e) => e.kind === 'scadenza');
        const head = base + (hasExam ? ' · esame' : hasDead ? ' · scadenza' : '');
        const headColor = hasExam ? ACCENT : hasDead ? WARM : i === 0 ? '#10201a' : '#626f69';
        const mins = minutesOf(ev);
        items.push(Object.assign({}, blank, { isHead: true, head: head, headColor: headColor, headWeight: hasExam || hasDead ? 700 : 500, headPad: items.length === 0 ? '4px 0 0' : '26px 0 0', minutes: mins > 0 ? fmt(mins) : '', delay: Math.min(items.length, 10) * 32 }));
        if (ev.length === 0) items.push(Object.assign({}, blank, { isEmpty: true, delay: Math.min(items.length, 10) * 32 }));
        const sess = ev.filter((e) => e.kind === 'sessione');
        const grouped = sess.length >= 3;
        const gKey = 'g' + i;
        let gDone = false;
        let r = 0;
        let hinted = false;
        ev.forEach((e) => {
          const border = r === 0 ? '0 solid transparent' : '1px solid #e3e9e5';
          if (grouped && e.kind === 'sessione') {
            if (!gDone) {
              gDone = true;
              const tot = minutesOf(sess);
              const isOpen = !!openMap[gKey];
              items.push(Object.assign({}, blank, {
                isGroup: true,
                delay: Math.min(items.length, 10) * 32,
                border: border,
                time: sess[0].time,
                title: sess.length + ' sessioni',
                sub: courseOf(i) + ' · ' + fmt(tot),
                rot: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                expanded: isOpen,
                aria: sess.length + ' sessioni, ' + fmt(tot) + (isOpen ? ', premi per chiudere' : ', premi per aprire'),
                toggle: () => { const o = Object.assign({}, self.state.open); o[gKey] = !o[gKey]; self.setState({ open: o }, () => self.reset()); },
              }));
              r += 1;
            }
            if (!openMap[gKey]) return;
          }
          const swipeable = e.kind === 'task' || e.kind === 'sessione';
          const sw = swipeable ? swipe(e) : null;
          const member = grouped && e.kind === 'sessione';
          const hint = !hinted && e.kind === 'task' && i === 0;
          if (hint) hinted = true;
          items.push(Object.assign({}, blank, {
            isRow: true,
            outer: member ? 'gin' : panelClass,
            delay: member ? sess.indexOf(e) * 40 : Math.min(items.length, 10) * 32,
            border: border,
            time: e.time || '-',
            rule: RULE[e.kind],
            title: e.title,
            sub: e.sub,
            subDisplay: e.sub ? 'block' : 'none',
            rLabel: e.kind === 'task' ? 'Rimanda' : 'Sposta a domani',
            fgClass: swipeable ? '' : 'plain',
            cursor: swipeable ? 'grab' : 'default',
            hint: hint ? '1' : '0',
            aria: e.title + (e.sub ? ', ' + e.sub : ''),
            down: swipeable ? sw.down : noop,
            move: swipeable ? sw.move : noop,
            up: swipeable ? sw.up : noop,
            cancel: swipeable ? sw.cancel : noop,
          }));
          r += 1;
        });
      }
    }

    // ---- strip: 14 days from the anchor ---------------------------------
    const anchor = this.state.anchor;
    const strip = [];
    for (let k = anchor; k < Math.min(anchor + 14, N); k += 1) {
      const d = dateOf(k);
      const ev = dayEv(k);
      const sel = k === start;
      const isToday = k === 0;
      const isExam = ev.some((e) => e.kind === 'esame');
      const hasStudy = minutesOf(ev) > 0;
      strip.push({
        letter: WD[d.getDay()].toUpperCase(),
        n: String(d.getDate()),
        aria: WD[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (isToday ? ', oggi' : '') + (isExam ? ', esame' : ''),
        selected: sel,
        bg: sel ? ACCENT : '#ffffff',
        border: sel || isToday ? ACCENT : '#e3e9e5',
        wd: sel ? 'rgba(255,255,255,0.8)' : '#626f69',
        num: sel ? '#ffffff' : isExam || isToday ? ACCENT : '#10201a',
        bar: sel ? '#ffffff' : ACCENT,
        barOp: hasStudy ? 1 : 0,
        pick: () => {
          self.setState({ start: k, flip: !self.state.flip });
          try {
            const sc = document.querySelector('[data-scroller]');
            if (sc) sc.scrollTo({ top: 0 });
          } catch (err) {}
        },
      });
    }

    // ---- date sheet ------------------------------------------------------
    const st = this.state;
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const choose = (k) => {
      self.setState({ start: k, anchor: k, sheet: false, panel: false, flip: !self.state.flip });
      try {
        const sc = document.querySelector('[data-scroller]');
        if (sc) sc.scrollTo({ top: 0 });
      } catch (err) {}
    };
    const day0 = Date.UTC(2026, 9, 3);
    const first = new Date(st.vy, st.vm, 1);
    const lead = (first.getDay() + 6) % 7;
    const dim = new Date(st.vy, st.vm + 1, 0).getDate();
    const cells = [];
    for (let c = 0; c < 42; c += 1) {
      const dn = c - lead + 1;
      if (dn < 1 || dn > dim) { cells.push({ n: '', vis: 'hidden', pick: noop, aria: '', off: true, border: 'transparent', bg: 'transparent', fg: '#10201a', weight: 500, cursor: 'default' }); continue; }
      const idx = Math.round((Date.UTC(st.vy, st.vm, dn) - day0) / 864e5);
      const inR = idx >= 0 && idx < N;
      const sel = inR && idx === start;
      const level = inR ? MIN[idx] / 120 : 0;
      const isEx = inR && !!EXAMS[idx];
      cells.push({
        n: String(dn),
        vis: 'visible',
        off: !inR,
        aria: dn + ' ' + MONTHS[st.vm] + (inR ? (MIN[idx] > 0 ? ', ' + fmt(MIN[idx]) + ' di studio' : ', niente in programma') + (isEx ? ', esame' : '') : ', fuori dal periodo di esempio'),
        pick: inR ? () => choose(idx) : noop,
        cursor: inR ? 'pointer' : 'default',
        border: idx === 0 && inR ? ACCENT : 'transparent',
        bg: sel ? ACCENT : level > 0 ? 'rgba(30,111,76,' + (0.07 + level * 0.4).toFixed(2) + ')' : 'transparent',
        fg: sel ? '#ffffff' : inR ? '#10201a' : '#b4bfb9',
        weight: isEx ? 800 : 500,
      });
    }
    const MS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
    const months = MS.map((l, m) => ({
      l: l,
      sel: m === st.vm,
      bg: m === st.vm ? ACCENT : '#ffffff',
      fg: m === st.vm ? '#ffffff' : '#10201a',
      border: m === st.vm ? ACCENT : '#e3e9e5',
      pick: () => self.setState({ vm: m, panel: false }),
    }));
    const dow0 = dateOf(0).getDay();
    const monOff = ((8 - dow0) % 7) || 7;
    const isMonSel = start === monOff;
    const isTodaySel = start === 0;
    const gridClass = 'gin';

    const sd = dateOf(start);
    const toast = this.state.toast;
    return {
      busy: loading ? 'true' : 'false',
      items: items,
      strip: strip,
      ctl: {
        label: start === 0 ? 'Da oggi' : 'Dal ' + sd.getDate() + ' ' + MONTHS[sd.getMonth()],
        bg: start === 0 ? '#ffffff' : 'rgba(30,111,76,0.1)',
        border: start === 0 ? '#e3e9e5' : ACCENT,
        weeksDisplay: start === 0 ? 'inline' : 'none',
        todayDisplay: start === 0 ? 'none' : 'inline-block',
      },
      backToday: () => self.setState({ start: 0, anchor: 0, flip: !self.state.flip }),
      openSheet: () => { const dd = dateOf(self.state.start); self.setState({ sheet: true, panel: false, vy: dd.getFullYear(), vm: dd.getMonth() }); },
      closeSheet: () => self.setState({ sheet: false, panel: false }),
      shPE: st.sheet ? 'auto' : 'none',
      shOp: st.sheet ? 1 : 0,
      shT: st.sheet ? 'translateY(0)' : 'translateY(105%)',
      chipToday: () => choose(0),
      chipMon: () => choose(monOff),
      chipTodaySel: isTodaySel,
      chipTodayBg: isTodaySel ? ACCENT : '#ffffff',
      chipTodayFg: isTodaySel ? '#ffffff' : '#10201a',
      chipTodayBd: isTodaySel ? ACCENT : '#e3e9e5',
      chipMonSel: isMonSel,
      chipMonBg: isMonSel ? ACCENT : '#ffffff',
      chipMonFg: isMonSel ? '#ffffff' : '#10201a',
      chipMonBd: isMonSel ? ACCENT : '#e3e9e5',
      monthTitle: cap(MONTHS[st.vm]) + ' ' + st.vy,
      panelRot: st.panel ? 'rotate(180deg)' : 'rotate(0deg)',
      togglePanel: () => self.setState({ panel: !self.state.panel }),
      arrowsOp: st.panel ? 0 : 1,
      arrowsPE: st.panel ? 'none' : 'auto',
      prevMonth: () => { const m = self.state.vm - 1; self.setState(m < 0 ? { vm: 11, vy: self.state.vy - 1 } : { vm: m }); },
      nextMonth: () => { const m = self.state.vm + 1; self.setState(m > 11 ? { vm: 0, vy: self.state.vy + 1 } : { vm: m }); },
      isDays: !st.panel,
      isPanel: st.panel,
      gridClass: gridClass,
      wdays: ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((l) => ({ l: l })),
      cells: cells,
      months: months,
      yearLabel: String(st.vy),
      yPrevOp: st.vy <= 2024 ? 0.35 : 1,
      yNextOp: st.vy >= 2031 ? 0.35 : 1,
      yearPrev: () => { if (self.state.vy > 2024) self.setState({ vy: self.state.vy - 1 }); },
      yearNext: () => { if (self.state.vy < 2031) self.setState({ vy: self.state.vy + 1 }); },
      capDisplay: st.panel ? 'none' : 'block',
      toastText: toast ? toast.msg : '',
      toastT: toast ? 'translateY(0)' : 'translateY(130%)',
      toastOp: toast ? 1 : 0,
      toastPE: toast ? 'auto' : 'none',
      undo: () => {
        const t = self.state.toast;
        if (!t) return;
        const g = Object.assign({}, self.state.gone);
        const m = Object.assign({}, self.state.moved);
        delete g[t.id];
        delete m[t.id];
        if (self.tt) clearTimeout(self.tt);
        self.setState({ gone: g, moved: m, toast: null }, () => self.reset());
        setTimeout(() => self.reset(), 40);
      },
    };
  }
}
```
