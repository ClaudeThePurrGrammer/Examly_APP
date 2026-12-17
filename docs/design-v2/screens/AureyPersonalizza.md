# Schermata: Personalizza Aurey

Tavola `AureyPersonalizza.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Aurey](Aurey.md)

## Testi visibili

- Personalizza Aurey
- Scegli come ti appare
- {{ v.name }}
- {{ curName }}
- {{ curDesc }}
- {{ thText }}
- È quello che vedi quando Aurey sta preparando una risposta.
- Dove la vedrai
- Il pulsante in basso, accanto alla barra, e il titolo della chat.
- Usa questo aspetto

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { i: 0, thinking: false, flipN: 0 };
  renderVals() {
    const self = this;
    const SP6 = 'M50,50 A3,3 0 0 1 56,50 A6,6 0 0 1 44,50 A9,9 0 0 1 62,50 A12,12 0 0 1 38,50 A15,15 0 0 1 68,50 A18,18 0 0 1 32,50';
    const SP5 = 'M50,50 A3,3 0 0 1 56,50 A6,6 0 0 1 44,50 A9,9 0 0 1 62,50 A12,12 0 0 1 38,50 A15,15 0 0 1 68,50';
    const PT = 'M50,50 L50.01,50 L50.01,50.01Z';
    const NONE = 'M0,0';
    const ID = 'translate(0 0)';
    const V = [
      { name: 'Filo', desc: 'La spirale di Examly. Mentre pensa, gira.', k1: 'rcw', k2: '',
        d: SP6, sw: 4.2, tf: 'translate(50 50) scale(1.5) translate(-50 -51.5)', dIn: 'M27.6,50 a4.4,4.4 0 1 0 8.8,0 a4.4,4.4 0 1 0 -8.8,0', d3: PT, dOut: NONE, tf2: ID, bub: '', da: 'none', dof: '0' },
      { name: 'Scintilla', desc: 'Una spirale con una scintilla. Gira la spirale, la scintilla resta ferma.', k1: 'rcw', k2: '',
        d: SP5, sw: 4.2, tf: 'translate(46 55) scale(1.45) translate(-53 -48.5)', dIn: PT, d3: PT, dOut: 'M76,17 C77,23 79,25 86,27 C79,29 77,31 76,37 C75,31 73,29 66,27 C73,25 75,23 76,17Z', tf2: ID, bub: '', da: 'none', dof: '0' },
      { name: 'Fumetto', desc: 'La spirale dentro un fumetto. Il fumetto resta fermo, gira solo la spirale.', k1: 'rcw', k2: '',
        d: SP6, sw: 3.8, tf: 'translate(50 47) scale(1.12) translate(-50 -51.5)', dIn: PT, d3: PT, dOut: NONE, tf2: ID, da: 'none', dof: '0', bub: 'M50,14 C70,14 86,28 86,46 C86,64 70,78 50,78 C46,78 42,77.3 39,76 L24,87 L26,70 C18,64 14,55 14,46 C14,28 30,14 50,14 Z' },
      { name: 'Alba', desc: 'Tre archi come un’alba. Mentre pensa, i due archi si muovono in versi opposti.', k1: 'rcw', k2: 'rccw',
        d: 'M18,64 a32,32 0 1 0 64,0 a32,32 0 1 0 -64,0', sw: 7, tf: ID, dIn: 'M50,64 L50.01,64 L50.01,64.01Z', d3: 'M31,64 a19,19 0 1 0 38,0 a19,19 0 1 0 -38,0', dOut: 'M44,64 a6,6 0 1 0 12,0 a6,6 0 1 0 -12,0', tf2: ID, bub: '', da: '50 50', dof: '-50' },
    ];
    const think = self.state.thinking;
    const mk = (v, anim) => ({
      d: v.d, sw: v.sw, tf: v.tf, dIn: v.dIn, d3: v.d3, dOut: v.dOut, tf2: v.tf2, da: v.da, dof: v.dof,
      bub: v.bub || NONE,
      bf: v.bub ? '#ffffff' : 'none',
      col: v.bub ? '#1e6f4c' : '#ffffff',
      k1: 'fb ' + (anim && think ? v.k1 : ''),
      k2: 'fb ' + (anim && think ? v.k2 : ''),
    });
    const cur = V[self.state.i];
    const pick = (n) => () => { if (n !== self.state.i) self.setState({ i: n, flipN: self.state.flipN + 1 }); };
    return {
      big: mk(cur, true), bigS: mk(cur, true), orbM: mk(cur, true), chatM: mk(cur, true),
      curName: cur.name,
      curDesc: cur.desc,
      flip: self.state.flipN % 2 ? 'fA' : 'fB',
      variants: V.map((v, n) => { const on = n === self.state.i; return { name: v.name, on: on, m: mk(v, false), bg: on ? 'linear-gradient(150deg,#34a577 0%,#1e6f4c 55%,#14513a 100%)' : 'rgba(255,255,255,0.12)', ring: on ? '#ffffff' : 'rgba(255,255,255,0.2)', sc: on ? 1 : 0.94, fw: on ? 600 : 500, op: on ? 1 : 0.75, pick: pick(n) }; }),
      thinking: think,
      toggleThink: () => self.setState({ thinking: !self.state.thinking }),
      thText: think ? 'Ferma l’anteprima' : 'Guarda come si muove',
      thBg: think ? '#1e6f4c' : '#ffffff', thFg: think ? '#ffffff' : '#10201a', thBd: think ? '#1e6f4c' : '#e3e9e5',
      thSh: think ? '0 10px 24px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)',
    };
  }
}
```
