# Schermata: Onboarding · Aurey

Tavola `OnboardingAurey.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [OnboardingStudio](OnboardingStudio.md)
- [Aurey](Aurey.md)
- [AureyPersonalizza](AureyPersonalizza.md)
- [OnboardingPronto](OnboardingPronto.md)

## Testi visibili

- Passo 4 di 5
- Ti presentiamo Aurey
- Il tuo tutor dentro Examly. Ti aiuta su materie e app, quando vuoi.
- Prova a chiederle qualcosa
- Scegli una domanda qui sotto.
- {{ ask }}
- {{ w.t }}
- {{ ask }}
- {{ w.t }}
- {{ p.t }}
- Risposte di esempio.
- Sempre a portata di dito
- Un tocco, ti risponde
- Tieni premuto: si aprono le opzioni.
- Apri a schermo intero
- Personalizza Aurey
- Continua

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { pick: -1, phase: 'idle', key: 0, hold: false, menu: false };
  renderVals() {
    const self = this, s = this.state;
    const clearH = () => { if (self.hT) { clearTimeout(self.hT); self.hT = null; } };
    const has = s.pick >= 0;
    const A = s.key % 2 === 0;
    const words = has ? Q[s.pick].a.split(' ').map((t, i) => ({ t: t, d: Math.min(i * 34, 900) + 'ms' })) : [];
    return {
      idle: !has, inA: has && A, inB: has && !A,
      ask: has ? Q[s.pick].t : '', typing: s.phase === 'typing', answered: s.phase === 'done', words: words,
      prompts: Q.map((q, i) => { const on = s.pick === i; return { t: q.t, on: on, bg: on ? 'rgba(30,111,76,0.1)' : '#ffffff', bd: on ? '#1e6f4c' : '#e3e9e5', fg: on ? '#1e6f4c' : '#10201a',
        pick: () => { if (self.qT) clearTimeout(self.qT); self.setState({ pick: i, phase: 'typing', key: s.key + 1 }); self.qT = setTimeout(() => self.setState({ phase: 'done' }), 1000); } }; }),
      hSc: s.hold ? '0.92' : '1', hCls: s.hold ? 'on' : '', menu: s.menu,
      hDown: () => { clearH(); self.hFired = false; self.setState({ hold: true }); self.hT = setTimeout(() => { self.hT = null; self.hFired = true; self.setState({ hold: false, menu: true }); }, 450); },
      hUp: () => { const f = self.hFired, p = !!self.hT; clearH(); self.hFired = false; if (!f && p) self.setState({ hold: false, menu: false }); },
      hCancel: () => { clearH(); self.hFired = false; if (self.state.hold) self.setState({ hold: false }); },
    };
  }
}
```
