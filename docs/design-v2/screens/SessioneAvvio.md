# Schermata: Avvia sessione

Tavola `SessioneAvvio.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [ArgomentoDettaglio](ArgomentoDettaglio.md)
- [Sessione](Sessione.md)

## Testi visibili

- Calcolo Numerico
- Avvia sessione
- Fattorizzazione LU
- {{ big }}
- {{ durText }} di studio
- Finisci verso le {{ endsAt }}. Il timer parte subito.
- Durata
- {{ o.num }}
- {{ o.unit }}
- Inizia sessione
- Annulla

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { dur: 25 };
  renderVals() {
    const self = this;
    const d = self.state.dur;
    const pad = (n) => String(n).padStart(2, '0');
    const end = new Date(Date.now() + d * 60000);
    return {
      big: d < 60 ? d + '’' : '1h',
      durText: d < 60 ? d + ' minuti' : '1 ora',
      endsAt: pad(end.getHours()) + ':' + pad(end.getMinutes()),
      arcOff: (204.2 * (1 - d / 60)).toFixed(2),
      opts: [15, 25, 45, 60].map((m) => { const on = self.state.dur === m; return { num: m < 60 ? String(m) : '1', unit: m < 60 ? 'min' : 'ora', on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => self.setState({ dur: m }) }; }),
    };
  }
}
```
