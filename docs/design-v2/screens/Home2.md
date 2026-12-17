# Schermata: Home — v2 (design approvato)

Tavola `Home2.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Profilo](Profilo.md)
- [Home2](Home2.md)
- [Calendario](Calendario.md)
- [Esami2](Esami2.md)
- [Progressi](Progressi.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)

## Testi visibili

- Sabato 3 ottobre
- Ciao Claudio
- C
- Prossimo esame
- {{ n }}
- giorni
- Statistica · 15 ottobre
- 64%
- Serie di studio
- 12
- giorni
- Oggi
- 3 h 10 min
- 2 sessioni pianificate
- Materiali
- 4 nuovi
- da riordinare
- Prossimi esami
- Vedi tutti
- 15
- OTT
- Statistica
- 6 CFU
- tra 12 gg
- 29
- OTT
- Calcolo Numerico
- 9 CFU
- tra 26 gg
- 12
- NOV
- Fisica Applicata
- 6 CFU
- tra 40 gg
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

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { n: 12 };

  componentDidMount() {
    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame !== 'function') return;
    // The countdown climbs once, on first sight, then stays still.
    this.setState({ n: 0 });
    const start = performance.now() + 250;
    const dur = 900;
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      const e = 1 - Math.pow(1 - p, 3);
      this.setState({ n: Math.round(12 * e) });
      if (p < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  componentWillUnmount() {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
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
    var CUR = 0;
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
    return { n: this.state.n, pillFrom: pillFrom, pillFo: pillFo, tc0: tc0, tc1: tc1, tc2: tc2, tc3: tc3, go0: go0, go1: go1, go2: go2, go3: go3 };
  }
}
```
