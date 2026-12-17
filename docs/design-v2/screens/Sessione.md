# Schermata: Sessione

Tavola `Sessione.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [ArgomentoDettaglio](ArgomentoDettaglio.md)

## Testi visibili

- Preparo la sessione…
- {{ title }}
- {{ clock }}
- {{ status }}
- {{ course }}
- {{ title }}
- {{ clock }}
- {{ sub }}
- Trascorso
- {{ elapsed }}
- Piano
- {{ planned }}
- Padronanza
- {{ beforeText }}
- Completa
- Aurey
- Il timer va avanti
- Chiedimi qualcosa su questo argomento.
- {{ q.label }}
- Scrivi ad Aurey…
- Sessione completata
- {{ title }} · {{ course }}
- Vedi argomento
- Aurey
- {{ closingText }}
- Quanto ti senti sicuro? (facoltativo)
- {{ r.n }}
- Per niente sicuro
- Molto sicuro
- Fatto
- {{ beforeText }}
- padronanza
- Ottimo ripasso
- Hai ripassato {{ title }}.
- Di studio oggi
- {{ studied }}
- Variazione
- {{ deltaNum }}
- {{ delta }}
- Fai il quiz
- Fatto
- Piano aggiornato
- La sessione saltata è stata spostata al prossimo momento utile.
- {{ title }}
- Prima
- Saltata
- Ora
- {{ movedTo }}
- Va bene
- Modifica piano
- Uscire dalla sessione?
- Verrà considerata saltata: il piano si aggiorna da solo, spostandola al prossimo momento utile.
- Esci
- Continua a studiare
- Sposta la sessione
- Nuova data
- {{ d.wd }}
- {{ d.num }}
- Salva

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { phase: 'load', remaining: 1500, running: true, panel: false, rating: 0, sheet: null, closing: false, day: 0, moved: 0, go: false };

  componentWillUnmount() {
    if (this.iv) clearInterval(this.iv);
    if (this.t1) clearTimeout(this.t1);
    if (this.t2) clearTimeout(this.t2);
  }

  // Counts the padronanza from the old value to the new one, once, straight on the node.
  countUp(from, to) {
    try {
      const el = document.querySelector('[data-count]');
      if (!el) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to + '%'; return; }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min((now - t0) / 800, 1);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(from + (to - from) * e) + '%';
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    } catch (e) {}
  }

  renderVals() {
    const self = this;
    const TITLE = 'Ripassa Fattorizzazione LU';
    const COURSE = 'Calcolo Numerico';
    const PLANNED = 25; // minutes
    const BEFORE = 25;  // padronanza before, %
    const st = this.state;
    const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const dur = (m) => (m < 60 ? m + ' min' : (m % 60 === 0 ? Math.floor(m / 60) + 'h' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'));
    const DAYS = [
      { wd: 'Dom', num: '4', full: 'domenica 4 ottobre' },
      { wd: 'Lun', num: '5', full: 'lunedì 5 ottobre' },
      { wd: 'Mar', num: '6', full: 'martedì 6 ottobre' },
      { wd: 'Mer', num: '7', full: 'mercoledì 7 ottobre' },
      { wd: 'Gio', num: '8', full: 'giovedì 8 ottobre' },
    ];

    if (!this.booted) {
      this.booted = true;
      this.t1 = setTimeout(() => self.setState({ phase: 'focus' }), 650);
    }

    // One tick per second while the timer runs on the focus screen.
    const ticking = st.phase === 'focus' && st.running && st.remaining > 0;
    if (ticking && !this.iv) {
      this.iv = setInterval(() => {
        const s = self.state;
        if (s.phase !== 'focus' || !s.running || s.remaining <= 0) return;
        self.setState({ remaining: s.remaining - 1 });
      }, 1000);
    }
    if (!ticking && this.iv) { clearInterval(this.iv); this.iv = null; }

    // Aurey's closing note: shown once, a beat after the rating screen opens.
    if (st.phase === 'rating' && !this.closeArmed) {
      this.closeArmed = true;
      this.t2 = setTimeout(() => self.setState({ closing: true }), 1300);
    }

    const studiedMin = Math.max(1, Math.round((PLANNED * 60 - st.remaining) / 60));
    const after = st.rating ? (st.rating - 1) * 25 : BEFORE;
    const delta = !st.rating ? 'Nessuna autovalutazione: la padronanza resta com’era.'
      : after > BEFORE ? 'La padronanza è passata da ' + BEFORE + '% a ' + after + '%: te la sei sentita meglio di prima.'
      : after < BEFORE ? 'Hai segnato ' + after + '% invece di ' + BEFORE + '%: saperlo adesso vale più di un numero alto.'
      : 'La padronanza resta al ' + after + '%. Il ripasso conta comunque: il piano lo sa.';

    const open = st.sheet;
    const panel = st.panel;
    const done = st.remaining === 0;
    return {
      busy: st.phase === 'load' ? 'true' : 'false',
      isLoad: st.phase === 'load',
      isFocus: st.phase === 'focus',
      isRating: st.phase === 'rating',
      isSummary: st.phase === 'summary',
      isMoved: st.phase === 'moved',
      iconDummy: '',
      title: TITLE,
      course: COURSE,
      planned: dur(PLANNED),
      clock: clock(st.remaining),
      clockAria: 'Tempo rimasto ' + clock(st.remaining),
      status: done ? 'Tempo scaduto' : st.running ? 'In corso' : 'In pausa',
      dotOp: st.running && !done ? 1 : 0.45,
      haloState: st.running && !done ? 'running' : 'paused',
      clockOp: st.running || done ? 1 : 0.7,
      sub: done ? 'completa quando vuoi' : 'rimanenti',
      elapsed: clock(PLANNED * 60 - st.remaining),
      ringOff: (741.4 * (st.remaining / (PLANNED * 60))).toFixed(2),
      ticks: Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 - 90) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), len = i % 5 === 0 ? 9 : 5;
        const lit = i / 60 < 1 - st.remaining / (PLANNED * 60);
        return { x1: (150 + 138 * c).toFixed(1), y1: (150 + 138 * sn).toFixed(1), x2: (150 + (138 + len) * c).toFixed(1), y2: (150 + (138 + len) * sn).toFixed(1), o: lit ? 0.95 : (i % 5 === 0 ? 0.4 : 0.2) };
      }),
      pauseOp: st.running ? 1 : 0, pauseT: st.running ? 'scale(1)' : 'scale(0.8)',
      playOp: st.running ? 0 : 1, playT: st.running ? 'scale(0.8)' : 'scale(1)',
      toggleLabel: st.running ? 'Pausa' : 'Riprendi',
      toggle: () => self.setState({ running: !self.state.running }),
      complete: () => self.setState({ phase: 'rating', closing: false, go: false }),
      askExit: () => self.setState({ sheet: 'exit' }),
      confirmExit: () => self.setState({ sheet: null, phase: 'moved', moved: 1 }),
      fullOp: panel ? 0 : 1,
      fullPE: panel ? 'none' : 'auto',
      compactOp: panel ? 1 : 0,
      panel: panel,
      panelAria: panel ? 'Chiudi Aurey' : 'Apri Aurey',
      panelT: panel ? 'translateY(0)' : 'translateY(336px)',
      chevRot: panel ? 'rotate(90deg)' : 'rotate(-90deg)',
      togglePanel: () => self.setState({ panel: !self.state.panel }),
      quick: ['Spiegami Fattorizzazione LU', 'Fammi 3 domande', 'Dammi un esempio pratico', 'Non ho capito questo passaggio', 'Riassumi in 5 punti'].map((l) => ({ label: l })),
      closing: st.closing,
      notClosing: !st.closing,
      closingText: 'Hai tenuto il filo per tutta la sessione. Prima di chiudere, prova a dire a voce perché serve la matrice di permutazione: se esiti, è lì che conviene tornare.',
      rates: [1, 2, 3, 4, 5].map((n) => {
        const on = st.rating === n;
        return { n: n, on: on, sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', aria: n + ' su 5', bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', pick: () => self.setState({ rating: self.state.rating === n ? 0 : n }) };
      }),
      finish: () => {
        self.setState({ phase: 'summary', go: false });
        setTimeout(() => { self.setState({ go: true }); self.countUp(BEFORE, after); }, 350);
      },
      noop: () => {},
      studied: dur(studiedMin),
      beforeText: BEFORE + '%',
      afterNum: String(after),
      sumOff: (204.2 * (1 - (st.go ? after : BEFORE) / 100)).toFixed(2),
      deltaNum: (after - BEFORE > 0 ? '+' : '') + (after - BEFORE) + '%',
      afterColor: after > BEFORE ? '#1e6f4c' : '#10201a',
      delta: delta,
      movedTo: DAYS[st.day].full,
      openMove: () => self.setState({ sheet: 'move' }),
      days: DAYS.map((d, i) => {
        const on = st.day === i;
        return { wd: d.wd, num: d.num, on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', pick: () => self.setState({ day: i }) };
      }),
      saveMove: () => self.setState({ sheet: null }),
      exT: open === 'exit' ? 'translateY(0)' : 'translateY(105%)',
      exPE: open === 'exit' ? 'auto' : 'none',
      mvT: open === 'move' ? 'translateY(0)' : 'translateY(105%)',
      mvPE: open === 'move' ? 'auto' : 'none',
      scrimOp: open ? 1 : 0,
      anyPE: open ? 'auto' : 'none',
      closeSheet: () => self.setState({ sheet: null }),
    };
  }
}
```
