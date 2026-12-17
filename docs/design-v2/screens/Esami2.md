# Schermata: Esami — v2

Tavola `Esami2.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [AggiungiEsame](AggiungiEsame.md)
- [Home2](Home2.md)
- [Calendario](Calendario.md)
- [Esami2](Esami2.md)
- [Progressi](Progressi.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)
- [AggiungiArgomento](AggiungiArgomento.md)

## Testi visibili

- {{ subtitle }}
- Esami
- {{ next.eyebrow }}
- {{ next.percent }}
- {{ next.name }}
- {{ next.date }}
- {{ next.pace }}
- {{ next.cta }}
- Dopo
- {{ r.day }}
- {{ r.mon }}
- {{ r.name }}
- {{ r.when }}
- {{ r.pace }}
- {{ r.percent }}
- Passati
- {{ r.name }}
- {{ r.when }}
- {{ r.percent }}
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
- {{ sheetName }}
- Apri
- Costruisci piano
- Aggiungi argomento
- Chiedi ad Aurey

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { open: false, name: '' };

  componentWillUnmount() {
    if (this.timer) clearTimeout(this.timer);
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
    const ACCENT = '#1e6f4c';
    const WARM = '#9c4a24';
    const SEG_OFF = '#e3e9e5';
    // Sample data. daysLeft counts from Saturday 3 October.
    const NEXT = {
      name: 'Statistica',
      date: 'Giovedì 15 ottobre',
      daysLeft: 12,
      completion: 0.64,
      pace: '4 argomenti da consolidare in 2 settimane',
      behind: false,
      mastery: [4, 4, 3, 3, 2, 2, 1, 0],
      focus: "Test d'ipotesi",
    };
    const LATER = [
      { name: 'Calcolo Numerico', day: '29', mon: 'OTT', when: 'Gio · tra 26 giorni', completion: 0.31, pace: '12 argomenti da consolidare in 4 settimane', behind: true, color: '#9c4a24', wash: 'rgba(156,74,36,0.12)' },
      { name: 'Fisica Applicata', day: '12', mon: 'NOV', when: 'Gio · tra 40 giorni', completion: 0.12, pace: '9 argomenti da consolidare in 6 settimane', behind: false, color: '#1e6f4c', wash: 'rgba(30,111,76,0.09)' },
    ];
    const PAST = [
      { name: 'Ingegneria del Software', when: 'Mer 16 settembre · passato', completion: 1 },
    ];

    const open = (name) => this.setState({ open: true, name: name });
    // Long press, like the app's 350 ms: the menu opens while the finger is still down.
    const press = (name) => ({
      down: () => {
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => open(name), 350);
      },
      up: () => {
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
      },
    });

    const pct = (c) => Math.round(c * 100) + '%';
    const consolidated = NEXT.mastery.filter((m) => m >= 3).length;
    const tint = NEXT.behind ? WARM : ACCENT;
    const nextPress = press(NEXT.name);
    const next = {
      tint: tint,
      eyebrow: 'Il prossimo · tra ' + NEXT.daysLeft + ' giorni',
      percent: pct(NEXT.completion),
      off: (204.2 * (1 - NEXT.completion)).toFixed(2),
      name: NEXT.name,
      date: NEXT.date,
      pace: NEXT.pace,
      paceColor: NEXT.behind ? WARM : '#10201a',
      topicsLabel: consolidated + ' su ' + NEXT.mastery.length + ' consolidati',
      cta: 'Studia ' + NEXT.focus,
      segs: NEXT.mastery.map((m, i) => ({
        bg: m >= 3 ? ACCENT : m >= 1 ? 'rgba(30,111,76,0.4)' : SEG_OFF,
        delay: 360 + i * 40,
      })),
      down: nextPress.down,
      up: nextPress.up,
    };

    const later = LATER.map((r, i) => {
      const p = press(r.name);
      return {
        name: r.name,
        day: r.day,
        mon: r.mon,
        when: r.when,
        color: r.color,
        wash: r.wash,
        pace: r.pace,
        paceColor: r.behind ? WARM : '#10201a',
        paceWeight: r.behind ? 500 : 400,
        percent: pct(r.completion),
        w: Math.round(r.completion * 100) + '%',
        delay: 300 + i * 60,
        border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5',
        open: () => open(r.name),
        down: p.down,
        up: p.up,
      };
    });
    const past = PAST.map((r, i) => {
      const p = press(r.name);
      return {
        name: r.name,
        when: r.when,
        percent: pct(r.completion),
        w: Math.round(r.completion * 100) + '%',
        delay: 420 + i * 60,
        border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5',
        down: p.down,
        up: p.up,
      };
    });

    var CUR = 2;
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
      subtitle: '3 esami · l\'ultimo il 12 novembre',
      next: next,
      later: later,
      past: past,
      sheetName: this.state.name,
      sheetT: this.state.open ? 'translateY(0)' : 'translateY(105%)',
      scrimOp: this.state.open ? 1 : 0,
      sheetPE: this.state.open ? 'auto' : 'none',
      closeSheet: () => this.setState({ open: false }),
    };
  }
}
```
