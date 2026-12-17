# Schermata: Onboarding · Come studi

Tavola `OnboardingStudio.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [OnboardingSemestre](OnboardingSemestre.md)
- [OnboardingAurey](OnboardingAurey.md)

## Testi visibili

- Passo 3 di 5
- Raccontaci come studi
- Il piano si adatta al tuo tempo reale, non a quello ideale.
- Quanto tempo hai al giorno
- {{ q.t }}
- Giorni in cui preferisci studiare
- {{ q.t }}
- Il tuo ritmo
- {{ weekTotal }}
- a settimana
- {{ weekSub }}
- Data obiettivo
- {{ q.t }}
- {{ tgHint }}
- La tua priorità
- {{ p.t }}
- {{ p.h }}
- Continua

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { min: 120, days: [1, 2, 3, 4, 5], tg: null, pr: 0 };
  renderVals() {
    const self = this, s = this.state;
    const mins = [60, 90, 120, 180, 240].map((m) => { const on = s.min === m; return { t: dur(m), on: on, pick: () => self.setState({ min: m }), bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)' }; });
    const days = WEEK.map((d) => { const on = s.days.indexOf(d) >= 0; return { t: LAB[d], on: on, pick: () => self.setState({ days: on ? s.days.filter((x) => x !== d) : s.days.concat([d]) }), bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : 'none' }; });
    const n = s.days.length;
    const bars = WEEK.map((d) => { const on = s.days.indexOf(d) >= 0; return { h: on ? Math.round(10 + (s.min / 240) * 44) + 'px' : '6px', bg: on ? '#fefefe' : 'rgba(255,255,255,0.3)', t: LAB[d].charAt(0) }; });
    const tgs = [[null, 'Nessuna'], [14, 'Tra 2 settimane'], [31, 'Tra 1 mese'], [62, 'Tra 2 mesi']].map((x) => { const on = s.tg === x[0]; return { t: x[1], on: on, pick: () => self.setState({ tg: x[0] }), bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5' }; });
    const prs = PR.map((p, i) => { const on = s.pr === i; return { t: p.t, h: p.h, on: on, pick: () => self.setState({ pr: i }), bg: on ? 'rgba(30,111,76,0.08)' : '#ffffff', bd: on ? '#1e6f4c' : '#e3e9e5', rb: on ? '#1e6f4c' : '#ffffff', rbd: on ? '#1e6f4c' : '#c9d3ce', tick: on ? 1 : 0, hd: on ? 'block' : 'none' }; });
    return {
      mins: mins, days: days, bars: bars, tgs: tgs, prs: prs,
      weekTotal: n === 0 ? dur(s.min * 5) : dur(s.min * n),
      weekSub: n === 0 ? 'Nessun giorno scelto: useremo lun–ven.' : dur(s.min) + ' al giorno × ' + n + (n === 1 ? ' giorno' : ' giorni'),
      tgHint: s.tg === null ? 'Entro quando vuoi essere pronto. Facoltativa.' : 'Pronto entro ' + fmt(s.tg) + '.',
    };
  }
}
```
