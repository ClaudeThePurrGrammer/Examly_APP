# Schermata: Calendario — v2

Tavola `Calendario.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [CalendarioEvento](CalendarioEvento.md)
- [Agenda](Agenda.md)
- [Home2](Home2.md)
- [Calendario](Calendario.md)
- [Esami2](Esami2.md)
- [Progressi](Progressi.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)

## Testi visibili

- {{ eyebrow }}
- Calendario
- La tua rotta
- {{ nextLine }}
- Agenda
- {{ b.flag }}
- {{ b.letter }}
- {{ b.num }}
- {{ summary }}
- {{ heading }}
- {{ studyLabel }}
- Giornata libera
- Una pausa vera: niente in programma. Se ti serve, aggiungi un evento.
- Aggiungi evento
- {{ e.time }}
- {{ e.title }}
- {{ e.sub }}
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
- {{ sheet.kind }}
- {{ sheet.title }}
- {{ sheet.sub }}
- {{ sheet.when }}
- {{ sheet.primaryLabel }}
- Modifica
- Elimina

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { sel: 0, flip: false, open: false, sheet: null };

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
    const ACCENT = '#1e6f4c';
    const ACCENT_BG = 'rgba(30,111,76,0.1)';
    const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const WD_FULL = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
    const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    // Minutes of study planned per day, today first. 41 days: today to the last exam.
    const MIN = [45, 0, 90, 60, 75, 45, 30, 60, 0, 105, 90, 120, 0, 0, 0, 0, 45, 60, 75, 90, 45, 60, 0, 105, 90, 120, 0, 0, 0, 0, 30, 60, 75, 90, 60, 45, 0, 90, 105, 120, 0];
    const EXAMS = {
      12: { name: 'Statistica', cfu: 6, color: '#a63a54', wash: 'rgba(166,58,84,0.12)' },
      26: { name: 'Calcolo Numerico', cfu: 9, color: '#9c4a24', wash: 'rgba(156,74,36,0.12)' },
      40: { name: 'Fisica Applicata', cfu: 6, color: '#285f9c', wash: 'rgba(40,95,156,0.12)' },
    };
    const TOPICS = {
      Statistica: ["Test d'ipotesi", 'Intervalli di confidenza', 'Regressione lineare', 'Distribuzioni di probabilità', 'Variabili casuali', 'Probabilità condizionata'],
      'Calcolo Numerico': ['Interpolazione polinomiale', 'Metodo di Newton', 'Sistemi lineari', 'Fattorizzazione LU', 'Quadratura numerica', 'Errori e condizionamento'],
      'Fisica Applicata': ['Cinematica', 'Leggi di Newton', 'Lavoro ed energia', 'Quantità di moto', 'Dinamica rotazionale', 'Termodinamica'],
    };
    const fmt = (m) => {
      if (m < 60) return m + ' min';
      const h = Math.floor(m / 60);
      const r = m % 60;
      return r === 0 ? h + 'h' : h + 'h ' + r + 'm';
    };
    const N = MIN.length;
    const dateOf = (i) => new Date(2026, 9, 3 + i);
    const courseOf = (i) => (i <= 12 ? 'Statistica' : i <= 26 ? 'Calcolo Numerico' : 'Fisica Applicata');

    const KIND = {
      esame: { label: 'Esame' },
      sessione: { label: 'Sessione di studio', bg: ACCENT_BG, fg: ACCENT },
      scadenza: { label: 'Scadenza', bg: 'rgba(156,74,36,0.12)', fg: '#9c4a24' },
      lezione: { label: 'Lezione', bg: '#f1f5f2', fg: '#4e6159' },
      task: { label: 'Promemoria', bg: ACCENT_BG, fg: ACCENT },
    };

    const eventsOf = (i) => {
      const list = [];
      const dow = dateOf(i).getDay();
      const course = courseOf(i);
      if (EXAMS[i]) list.push({ kind: 'esame', title: EXAMS[i].name, sub: EXAMS[i].cfu + ' CFU', time: '09:00', exam: EXAMS[i] });
      if ((dow === 1 || dow === 3) && i >= 2 && !EXAMS[i]) list.push({ kind: 'lezione', title: 'Ingegneria del Software', sub: 'Lezione · fino alle 12:30', time: '10:30' });
      if (i === 10) list.push({ kind: 'scadenza', title: 'Chiusura iscrizioni appello', sub: 'Statistica', time: '23:59' });
      const m = MIN[i];
      if (m > 0) {
        const pool = TOPICS[course];
        let parts;
        let times;
        if (i === 0) { parts = [20, 15, 10]; times = ['16:00', '16:20', '16:35']; }
        else if (m <= 45) { parts = [m]; times = ['17:00']; }
        else { const a = Math.round(m / 2 / 5) * 5; parts = [a, m - a]; times = ['15:00', '18:00']; }
        parts.forEach((d, k) => {
          list.push({ kind: 'sessione', title: pool[(i * 2 + k) % pool.length], sub: course + ' · ' + fmt(d), time: times[k] });
        });
      }
      if (i === 0) list.push({ kind: 'task', title: 'Ritirare il libretto in segreteria', sub: null, time: '' });
      if (i === 3) list.push({ kind: 'task', title: 'Riordinare gli appunti di Statistica', sub: null, time: '' });
      list.sort((a, b) => {
        if (!a.time && !b.time) return 0;
        if (!a.time) return 1;
        if (!b.time) return -1;
        return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
      });
      return list;
    };

    const sel = this.state.sel;
    const SCALE = 120;
    const bars = MIN.map((m, i) => {
      const d = dateOf(i);
      const ex = EXAMS[i];
      const isSel = i === sel;
      const monthStart = d.getDate() === 1;
      let h = 4;
      let bg = 'rgba(255,255,255,0.18)';
      if (ex) { h = 76; bg = '#ffffff'; }
      else if (m > 0) { h = Math.round(16 + Math.min(m / SCALE, 1) * 60); bg = isSel ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.38)'; }
      const hot = isSel || i === 0;
      // The number under a bar appears only where it helps reading: Mondays, today, the selected day, a new month.
      let num = '';
      if (monthStart) num = MONTHS[d.getMonth()].slice(0, 3).toUpperCase();
      else if (d.getDay() === 1 || hot) num = String(d.getDate());
      return {
        h: h,
        bg: bg,
        flag: ex ? String(d.getDate()) : '',
        delay: Math.min(i, 12) * 30,
        letter: WD[d.getDay()].charAt(0),
        lc: hot ? '#ffffff' : 'rgba(255,255,255,0.75)',
        lw: hot ? 700 : 400,
        num: num,
        nc: hot ? '#ffffff' : 'rgba(255,255,255,0.75)',
        nw: hot || monthStart ? 700 : 500,
        nl: monthStart ? '-0.02em' : '0',
        sep: monthStart ? '1px solid rgba(255,255,255,0.28)' : '0 solid transparent',
        selected: isSel,
        aria: WD[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (i === 0 ? ', oggi' : '') + (ex ? ', esame di ' + ex.name : '') + (m > 0 ? ', ' + fmt(m) + ' di studio' : ex ? '' : ', niente in programma'),
        pick: () => { if (i !== this.state.sel) this.setState({ sel: i, flip: !this.state.flip }); },
      };
    });

    // The line under the chart: study planned before the next exam, and the free days.
    const nextExam = 12;
    let before = 0;
    let free = 0;
    for (let i = 0; i < nextExam; i++) {
      before += MIN[i];
      if (MIN[i] === 0 && !EXAMS[i]) free += 1;
    }
    const summary = fmt(before) + ' pianificate prima di ' + EXAMS[nextExam].name + '.' + (free > 0 ? ' ' + free + (free === 1 ? ' giorno libero.' : ' giorni liberi.') : '');

    // The panel for the selected day.
    const d = dateOf(sel);
    const heading = sel === 0
      ? 'Oggi · ' + d.getDate() + ' ' + MONTHS[d.getMonth()]
      : sel === 1
        ? 'Domani · ' + d.getDate() + ' ' + MONTHS[d.getMonth()]
        : WD[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    const list = eventsOf(sel);
    const events = list.map((e, idx) => {
      const k = KIND[e.kind];
      const bg = e.kind === 'esame' ? e.exam.wash : k.bg;
      const fg = e.kind === 'esame' ? e.exam.color : k.fg;
      const row = {
        title: e.title,
        sub: e.sub || '',
        time: e.time || '—',
        bg: bg,
        fg: fg,
        delay: 30 + Math.min(idx, 5) * 40,
        lt: idx === 0 ? '50%' : '0',
        lb: idx === list.length - 1 ? '50%' : '0',
        gExam: e.kind === 'esame' ? 'inline' : 'none',
        gPlan: e.kind === 'sessione' ? 'inline' : 'none',
        gClock: e.kind === 'scadenza' ? 'inline' : 'none',
        gBook: e.kind === 'lezione' ? 'inline' : 'none',
        gCheck: e.kind === 'task' ? 'inline' : 'none',
      };
      row.open = () => {
        this.setState({
          open: true,
          sheet: {
            kind: k.label,
            bg: bg,
            fg: fg,
            title: e.title,
            sub: e.sub || '',
            when: WD_FULL[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (e.time ? ' · ' + e.time : ''),
            primary: e.kind === 'esame' || e.kind === 'sessione',
            primaryLabel: e.kind === 'esame' ? 'Vai al dettaglio esame' : 'Apri sessione',
            gExam: e.kind === 'esame' ? 'inline' : 'none',
            gPlay: e.kind === 'sessione' ? 'inline' : 'none',
            pair: !(e.kind === 'esame' || e.kind === 'sessione'),
            editHref: e.kind === 'lezione' ? 'CalendarioModificaLezione.dc.html' : e.kind === 'scadenza' ? 'CalendarioModificaScadenza.dc.html' : 'CalendarioModificaPromemoria.dc.html',
          },
        });
      };
      return row;
    });

    const open = this.state.open;
    const sheet = this.state.sheet || { kind: '', bg: '#fff', fg: '#000', title: '', sub: '', when: '', primary: false, primaryLabel: '', gExam: 'none', gPlay: 'none', pair: false };
    const last = dateOf(N - 1);

    var CUR = 1;
    var STORE = 'examly-tab-from';
    // The page before this one left a note saying which tab it was on; the pill slides in from there.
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
    var tc0 = CUR === 0 ? '#1e6f4c' : '#626f69';
    var tc1 = CUR === 1 ? '#1e6f4c' : '#626f69';
    var tc2 = CUR === 2 ? '#1e6f4c' : '#626f69';
    var tc3 = CUR === 3 ? '#1e6f4c' : '#626f69';
    var go0 = remember(0), go1 = remember(1), go2 = remember(2), go3 = remember(3);
    return {
      pillFrom: pillFrom, pillFo: pillFo, tc0: tc0, tc1: tc1, tc2: tc2, tc3: tc3, go0: go0, go1: go1, go2: go2, go3: go3,
      eyebrow: 'Da oggi al ' + last.getDate() + ' ' + MONTHS[last.getMonth()],
      nextLine: 'Prossimo esame: ' + EXAMS[nextExam].name + ' · tra ' + nextExam + ' giorni',
      bars: bars,
      rowWidth: N * 22,
      markerT: 'translateX(' + sel * 22 + 'px)',
      summary: summary,
      heading: heading,
      studyLabel: MIN[sel] > 0 ? fmt(MIN[sel]) + ' di studio' : '',
      panelClass: this.state.flip ? 'riseA' : 'riseB',
      events: events,
      hasEvents: events.length > 0,
      isEmpty: events.length === 0,
      sheet: sheet,
      sheetT: open ? 'translateY(0)' : 'translateY(105%)',
      scrimOp: open ? 1 : 0,
      sheetPE: open ? 'auto' : 'none',
      closeSheet: () => this.setState({ open: false }),
    };
  }
}
```
