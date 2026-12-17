# Schermata: Quiz

Tavola `Quiz.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [ArgomentoDettaglio](ArgomentoDettaglio.md)

## Testi visibili

- Preparo il quiz…
- Quiz
- {{ topic }}
- Preparazione attuale: {{ beforeText }}. Il risultato del quiz aggiornerà questa percentuale.
- Quante domande
- {{ o.n }}
- domande
- Genera quiz
- Genero le domande…
- {{ counter }}
- Domanda {{ num }} di {{ total }}
- {{ prompt }}
- {{ prompt }}
- {{ c.l }}
- {{ c.t }}
- {{ c.l }}
- {{ c.t }}
- {{ ctaLabel }}
- {{ beforeText }}
- padronanza
- Quiz completato
- {{ resultText }}
- Le tue risposte
- {{ score }}
- {{ d.n }}
- Rifai il quiz
- Fatto

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { phase: 'load', count: 5, i: 0, sel: -1, answers: [], go: false, qs: null };

  componentWillUnmount() {
    if (this.t1) clearTimeout(this.t1);
    if (this.t2) clearTimeout(this.t2);
    if (this.t3) clearTimeout(this.t3);
  }

  countUp(from, to) {
    try {
      const el = document.querySelector('[data-count]');
      if (!el) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to + '%'; return; }
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min((now - t0) / 800, 1);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(from + (to - from) * e) + '%';
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    } catch (e) {}
  }

  renderVals() {
    const self = this;
    const TOPIC = 'Fattorizzazione LU';
    const MASTERY = 1; // 0-4, as in the app
    const st = this.state;
    // [prompt, right answer, wrong answers, slot of the right answer]
    const BANK = [
      ['Quale costo computazionale ha la fattorizzazione LU di una matrice n×n?', 'O(n³)', ['O(n²)', 'O(n)', 'O(2ⁿ)'], 1],
      ['A cosa serve la matrice di permutazione P in PA = LU?', 'A scambiare le righe per evitare pivot nulli o troppo piccoli', ['Ad accelerare la convergenza', 'A rendere la matrice simmetrica', 'A calcolare gli autovalori'], 2],
      ['Come si risolve Ax = b dopo aver calcolato A = LU?', 'Una sostituzione in avanti con L e una all’indietro con U', ['Invertendo esplicitamente A', 'Con il metodo di Jacobi', 'Calcolando il determinante di A'], 0],
      ['Come sono fatte le matrici L e U?', 'L triangolare inferiore con 1 sulla diagonale, U triangolare superiore', ['Entrambe diagonali', 'L triangolare superiore, U inferiore', 'Entrambe simmetriche'], 3],
      ['Quando la fattorizzazione LU senza pivoting può fallire?', 'Quando un pivot è nullo', ['Quando A è simmetrica', 'Quando n è pari', 'Non può mai fallire'], 1],
      ['Qual è il vantaggio di LU quando devi risolvere molti sistemi con la stessa A?', 'Si fattorizza una volta e ogni sistema costa O(n²)', ['Elimina ogni errore di arrotondamento', 'Funziona solo per matrici simmetriche', 'Non richiede memoria aggiuntiva'], 0],
      ['Se A = LU con L a diagonale unitaria, il determinante di A è:', 'Il prodotto degli elementi diagonali di U', ['La somma degli elementi di U', 'Il prodotto degli elementi di L', 'Sempre 1'], 2],
      ['Nel pivoting parziale, a ogni passo si sceglie come pivot:', 'L’elemento di modulo massimo nella colonna, dalla diagonale in giù', ['L’elemento di modulo minimo', 'Un elemento casuale', 'La somma degli elementi della riga'], 3],
    ];
    const LET = ['A', 'B', 'C', 'D'];
    const pad = (n) => n;

    if (!this.booted) {
      this.booted = true;
      this.t1 = setTimeout(() => self.setState({ phase: 'setup' }), 650);
    }

    const N = st.count;
    const q = BANK[st.i % BANK.length];
    const wrong = q[2].slice();
    const opts = [];
    for (let k = 0; k < 4; k++) opts.push(k === q[3] ? q[1] : wrong.shift());
    const rightIdx = q[3];
    const correct = st.answers.filter(Boolean).length;
    const measured = N ? (correct / N) * 4 : 0;
    const w = Math.min(1, N / 8);
    const afterLvl = Math.min(4, Math.max(0, Math.round(MASTERY + (measured - MASTERY) * w)));
    const after = afterLvl * 25;
    const before = MASTERY * 25;
    const last = st.i + 1 >= N;

    return {
      busy: st.phase === 'load' ? 'true' : 'false',
      isLoad: st.phase === 'load',
      isSetup: st.phase === 'setup' || st.phase === 'gen',
      isGen: st.phase === 'gen',
      notGen: st.phase === 'setup',
      spinState: st.phase === 'gen' ? 'running' : 'paused',
      isQuiz: st.phase === 'quiz',
      isResult: st.phase === 'result',
      topic: TOPIC,
      beforeText: before + '%',
      counts: [3, 5, 8].map((n) => {
        const on = st.count === n;
        return { n: n, on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => self.setState({ count: n }) };
      }),
      generate: () => {
        self.setState({ phase: 'gen' });
        self.t2 = setTimeout(() => self.setState({ phase: 'quiz', i: 0, sel: -1, answers: [] }), 1500);
      },
      counter: (st.i + 1) + '/' + N,
      num: st.i + 1,
      total: N,
      segs: Array.from({ length: N }, (_, k) => ({ bg: k <= st.i ? '#ffffff' : 'rgba(255,255,255,0.25)' })),
      prompt: q[0],
      even: st.i % 2 === 0,
      odd: st.i % 2 === 1,
      choices: opts.map((t, k) => {
        const on = st.sel === k;
        return { l: LET[k], t: t, on: on, bg: on ? 'rgba(30,111,76,0.08)' : '#ffffff', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 8px 20px -12px rgba(20,81,58,0.5)' : '0 2px 8px rgba(16,32,26,0.04)', bb: on ? '#1e6f4c' : '#f1f5f2', bf: on ? '#ffffff' : '#4e6159', pick: () => self.setState({ sel: k }) };
      }),
      ctaLabel: last ? 'Vedi risultato' : 'Avanti',
      ctaOp: st.sel < 0 ? 0.4 : 1,
      ctaPE: st.sel < 0 ? 'none' : 'auto',
      next: () => {
        const s = self.state;
        if (s.sel < 0) return;
        const ok = s.sel === rightIdx;
        const na = s.answers.concat([ok]);
        if (s.i + 1 < s.count) { self.setState({ answers: na, i: s.i + 1, sel: -1 }); return; }
        const c = na.filter(Boolean).length;
        const m = (c / s.count) * 4;
        const lvl = Math.min(4, Math.max(0, Math.round(MASTERY + (m - MASTERY) * Math.min(1, s.count / 8))));
        self.setState({ answers: na, phase: 'result', go: false });
        self.t3 = setTimeout(() => { self.setState({ go: true }); self.countUp(before, lvl * 25); }, 350);
      },
      sumOff: (204.2 * (1 - (st.go ? after : before) / 100)).toFixed(2),
      afterNum: String(after),
      score: correct + ' su ' + st.answers.length,
      resultText: correct + ' risposte corrette su ' + st.answers.length + '. La preparazione su ' + TOPIC + ' è ora ' + after + '%.',
      dots: st.answers.map((ok, k) => ({ n: k + 1, bg: ok ? 'rgba(30,111,76,0.12)' : 'rgba(156,74,36,0.12)', fg: ok ? '#1e6f4c' : '#9c4a24', dl: (k * 60) + 'ms' })),
      again: () => {
        self.setState({ phase: 'gen', i: 0, sel: -1, answers: [], go: false });
        self.t2 = setTimeout(() => self.setState({ phase: 'quiz' }), 1500);
      },
    };
  }
}
```
