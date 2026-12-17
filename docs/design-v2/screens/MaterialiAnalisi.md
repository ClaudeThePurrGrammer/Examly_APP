# Schermata: Materiale di studio · Analisi in corso

Tavola `MaterialiAnalisi.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [EsameDettaglio](EsameDettaglio.md)

## Testi visibili

- Analisi con Aurey
- Materiale di studio
- Incolla appunti, uno stralcio di slide o di un capitolo: Examly ne estrae un riassunto, gli argomenti chiave e una stima della difficoltà.
- Materiale
- {{ cntTxt }}
- Prova con un esempio
- Per ora funziona su testo incollato — il caricamento di PDF e immagini è previsto per una fase successiva.
- Leggo il materiale…
- Analisi non disponibile
- {{ errMsg }}
- Riprova
- Materiale analizzato
- {{ textLine }}
- Modifica
- Riassunto
- {{ summary }}
- Argomenti chiave
- {{ t.t }}
- Difficoltà stimata
- {{ diffLabel }}
- {{ ctaLabel }}

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { phase: CFG.phase, text: CFG.text, errMsg: CFG.errMsg, focus: false };
  renderVals() {
    const self = this, s = this.state, n = s.text.trim().length;
    const loading = s.phase === 'loading';
    const analyze = () => {
      if (s.phase === 'loading') return;
      if (s.text.trim().length < 20) { self.setState({ phase: 'error', errMsg: 'Incolla almeno qualche riga di testo da analizzare.' }); return; }
      self.setState({ phase: 'loading' });
      if (CFG.hold) return;
      setTimeout(() => { if (self.state.phase === 'loading') self.setState({ phase: 'result' }); }, 2600);
    };
    const first = s.text.trim().replace(/\s+/g, ' ');
    return {
      notError: s.phase !== 'error', idle: s.phase === 'idle', canSample: s.phase === 'idle' || s.phase === 'error', loading: loading, error: s.phase === 'error', result: s.phase === 'result',
      showInput: s.phase !== 'result',
      text: s.text, onType: (e) => self.setState({ text: e.target.value, phase: s.phase === 'error' ? 'idle' : s.phase }),
      sample: () => self.setState({ text: SAMPLE }),
      taOp: loading ? 0.6 : 1,
      boxBd: '#e3e9e5', boxSh: '0 4px 14px rgba(16,32,26,0.06)',
      cntTxt: n === 0 ? 'Nessun testo' : (n >= 20 ? n + ' caratteri · pronto' : n + ' caratteri · ne servono almeno 20'),
      cntFg: n >= 20 ? '#1e6f4c' : '#626f69', cntPct: Math.min(100, Math.round(n / 20 * 100)) + '%', cntBar: n >= 20 ? '#1e6f4c' : '#9aa7a0',
      errMsg: s.errMsg, analyze: analyze,
      textLine: first, edit: () => self.setState({ phase: 'idle' }),
      summary: RES.summary, topics: RES.topics.map((t, i) => ({ t: t, delay: (260 + i * 70) + 'ms' })),
      diffLabel: DL[RES.diff], segs: [0, 1, 2, 3, 4].map(i => ({ bg: i <= RES.diff ? '#1e6f4c' : '#e3e9e5', delay: (320 + i * 60) + 'ms' })),
      ctaGo: s.phase === 'result' ? () => self.setState({ phase: 'idle', text: '' }) : analyze,
      ctaLabel: loading ? 'Analizzo…' : (s.phase === 'result' ? 'Analizza un altro testo' : 'Analizza'),
      ctaBg: loading ? '#e3e9e5' : '#1e6f4c', ctaFg: loading ? '#626f69' : '#ffffff', ctaSh: loading ? 'none' : '0 10px 24px -10px rgba(20,81,58,0.6)',
    };
  }
}
```
