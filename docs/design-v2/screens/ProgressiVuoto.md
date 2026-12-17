# Schermata: Progressi — vuoto

Tavola `ProgressiVuoto.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Home2](Home2.md)
- [Calendario](Calendario.md)
- [Esami2](Esami2.md)
- [Progressi](Progressi.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)

## Testi visibili

- 0 esami
- Progressi
- Ancora niente da misurare
- Quando aggiungi un esame, qui vedi la preparazione argomento per argomento, non le ore passate sui libri.
- Aggiungi esame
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

  renderVals0() { return {}; }
}
```
