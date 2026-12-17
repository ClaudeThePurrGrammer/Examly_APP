# Schermata: Box

Tavola `Piece-29j1.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- nessuna

## Testi visibili



## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { open: false, name: '' };

  componentWillUnmount() {
    if (this.timer) clearTimeout(this.timer);
  }

  renderVals() {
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
      { name: 'Fisica Applicata', day: '12', mon: 'NOV', when: 'Gio · tra 40 giorni', completion: 0.12, pace: '9 argomenti da consolidare in 6 settimane', behind: false, color: '#285f9c', wash: 'rgba(40,95,156,0.12)' },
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

    return {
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
