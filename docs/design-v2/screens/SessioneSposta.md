# Schermata: Sposta la sessione

Tavola `SessioneSposta.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [ArgomentoDettaglio](ArgomentoDettaglio.md)

## Testi visibili

- Calcolo Numerico
- Sposta la sessione
- Ripassa Fattorizzazione LU
- Prima
- sabato 3 ottobre
- Ora
- {{ full }}
- Nuova data
- {{ d.wd }}
- {{ d.num }}
- Salva
- Annulla

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { day: 0 };
  renderVals() {
    const self = this;
    const D = [{ wd: 'Dom', num: '4', full: 'domenica 4 ottobre' }, { wd: 'Lun', num: '5', full: 'lunedì 5 ottobre' }, { wd: 'Mar', num: '6', full: 'martedì 6 ottobre' }, { wd: 'Mer', num: '7', full: 'mercoledì 7 ottobre' }, { wd: 'Gio', num: '8', full: 'giovedì 8 ottobre' }];
    return { full: D[self.state.day].full, days: D.map((d, i) => { const on = self.state.day === i; return { wd: d.wd, num: d.num, on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => self.setState({ day: i }) }; }) };
  }
}
```
