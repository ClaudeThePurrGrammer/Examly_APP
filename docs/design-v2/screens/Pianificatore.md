# Schermata: Planner AI

Tavola `Pianificatore.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Home2](Home2.md)
- [Sessione](Sessione.md)

## Testi visibili

- Planner AI
- Un piano costruito su misura per te
- Guardo il tuo semestre…
- Personalizza la tua sessione
- Descrivi la tua routine
- Definisci la materia d’esame, il tempo a disposizione, il livello di difficoltà ed eventualmente cosa saltare.
- Qui non ho riconosciuto nulla da applicare: genererei il piano normale. Prova a nominare l’esame, i minuti, o cosa saltare.
- Ho capito
- {{ u.t }}
- Genera il piano
- Oppure dimmi solo quanto tempo hai
- {{ o.label }}
- Sto guardando esami, argomenti e tempo a disposizione…
- Cosa considera Examly
- Esami in arrivo
- Argomenti rimasti
- Livello di preparazione
- Tempo disponibile
- Scadenze
- Sessioni incomplete
- EXAMLY
- {{ reply }}
- {{ k.title }}
- {{ k.dur }}
- {{ k.why }}
- {{ total }}
- di studio oggi · {{ summary }}
- Applica questo piano
- Piano applicato al giorno di oggi
- Inizia la prima attività
- Torna alla Home
- Perché questo piano
- · {{ f.t }}

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { phase: 'load', wish: '', minutes: 0, step: -1, applied: false, usedWish: false };

  componentWillUnmount() {
    if (this.t1) clearTimeout(this.t1);
    if (this.iv) clearInterval(this.iv);
    if (this.t2) clearTimeout(this.t2);
  }

  renderVals() {
    const self = this;
    const st = this.state;
    const dur = (m) => (m < 60 ? m + ' min' : (m % 60 === 0 ? Math.floor(m / 60) + 'h' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'));
    const EXAMS = [['calcolo', 'Calcolo Numerico'], ['fisica', 'Fisica Applicata'], ['ingegneria', 'Ingegneria del Software'], ['economia', 'Economia e Gestione delle Imprese']];
    const POOL = [
      { title: 'Ripassa Fattorizzazione LU', m: 25, why: 'Calcolo Numerico · padronanza 25%, tra i più indietro' },
      { title: 'Studia Interpolazione polinomiale', m: 20, why: 'Calcolo Numerico · mai ripassato' },
      { title: 'Fai il quiz su Legge di Gauss', m: 15, why: 'Fisica Applicata · ultimo quiz due settimane fa' },
      { title: 'Ripassa Diagrammi UML', m: 25, why: 'Ingegneria del Software · padronanza 50%' },
      { title: 'Studia Metodi iterativi', m: 30, why: 'Calcolo Numerico · non ancora iniziato' },
    ];

    // What the sentence says, in the same levers the app reads.
    const text = (st.wish || '').toLowerCase();
    const und = [];
    let askMin = 0;
    for (const e of EXAMS) { if (text.indexOf(e[0]) >= 0) { und.push(e[1]); break; } }
    let mm = text.match(/(\d+)\s*(min|minuti|m)\b/);
    if (mm) askMin = parseInt(mm[1], 10);
    else if ((mm = text.match(/(\d+)\s*(ore|ora|h)\b/))) askMin = parseInt(mm[1], 10) * 60;
    else if (/un['’ ]\s*ora|un ora/.test(text)) askMin = 60;
    else if (/mezz['’ ]?ora/.test(text)) askMin = 30;
    if (askMin) und.push(askMin + ' min');
    if (/non so|non sappiamo|deboli|indietro|peggio/.test(text)) und.push('argomenti più deboli');
    else if (/ripass/.test(text)) und.push('ripasso');
    const sm = text.match(/senza ([a-zàèéìòù ]+?)(?:[,.]|$)/);
    if (sm) und.push('senza ' + sm[1].trim());
    const typing = text.trim().length > 0;

    const make = (minutes) => {
      const picked = [];
      let sum = 0;
      let pool = POOL.slice();
      if (st.usedWish) {
        const ex = EXAMS.filter((e) => und.indexOf(e[1]) >= 0)[0];
        if (ex && pool.some((t) => t.why.indexOf(ex[1]) === 0)) pool = pool.filter((t) => t.why.indexOf(ex[1]) === 0);
        if (sm) { const w = sm[1].trim().split(' ')[0]; if (w.length > 2) { const keep = pool.filter((t) => t.title.toLowerCase().indexOf(w) < 0); if (keep.length) pool = keep; } }
      }
      for (const t of pool) { if (sum + t.m <= minutes || picked.length === 0) { picked.push(t); sum += t.m; } }
      return { picked: picked, sum: sum };
    };
    const plan = make(st.minutes || 60);

    const pushNext = () => {
      self.setState({ phase: 'gen', step: 0, applied: false });
      if (self.iv) clearInterval(self.iv);
      self.iv = setInterval(() => {
        const n = self.state.step + 1;
        if (n >= 6) {
          clearInterval(self.iv); self.iv = null;
          self.setState({ step: 6, phase: 'result' });
          self.t2 = setTimeout(() => {
            try {
              const el = document.querySelector('[data-result]');
              if (el && el.scrollIntoView) el.scrollIntoView({ behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth', block: 'start' });
            } catch (e) {}
          }, 140);
        } else self.setState({ step: n });
      }, 240);
    };
    const gen = (m, usedWish) => { self.setState({ minutes: m, usedWish: usedWish }); pushNext(); };

    if (!this.booted) {
      this.booted = true;
      this.t1 = setTimeout(() => self.setState({ phase: 'ready' }), 600);
    }

    const ready = st.phase === 'ready' || st.phase === 'gen' || st.phase === 'result';
    const rowState = (i) => {
      const s = st.step;
      if (s < 0) return { op: 1, bg: 'rgba(30,111,76,0.1)', fg: '#1e6f4c', ck: 0, cs: 0.7 };
      if (i < s) return { op: 1, bg: '#1e6f4c', fg: '#ffffff', ck: 1, cs: 1 };
      if (i === s && s < 6) return { op: 1, bg: 'rgba(30,111,76,0.1)', fg: '#1e6f4c', ck: 0, cs: 0.7 };
      if (s >= 6) return { op: 1, bg: '#1e6f4c', fg: '#ffffff', ck: 1, cs: 1 };
      return { op: 0.45, bg: 'rgba(30,111,76,0.1)', fg: '#1e6f4c', ck: 0, cs: 0.7 };
    };
    const asked = st.usedWish ? und : [];
    const total = plan.sum;
    const out = {
      busy: st.phase === 'load' ? 'true' : 'false',
      isLoad: st.phase === 'load',
      isReady: ready,
      isGen: st.phase === 'gen',
      isResult: st.phase === 'result',
      onWish: (e) => { try { self.setState({ wish: e.target.value }); } catch (x) {} },
      hintIdle: !typing,
      hintNone: typing && und.length === 0,
      hintOk: typing && und.length > 0,
      understood: und.map((t) => ({ t: t })),
      wishOp: typing && st.phase !== 'gen' ? 1 : 0.4,
      wishPE: typing && st.phase !== 'gen' ? 'auto' : 'none',
      genWish: () => gen(askMin || st.minutes || 60, true),
      chips: [20, 30, 45, 60, 90, 120].map((m) => {
        const on = st.minutes === m && !st.usedWish;
        return { label: dur(m), on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -12px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => gen(m, false) };
      }),
      reply: 'Ho preparato ' + (plan.picked.length === 1 ? '1 attività' : plan.picked.length + ' attività') + ' per ' + dur(total) + ', partendo dagli argomenti più indietro.',
      tasks: plan.picked.map((t, i) => ({ title: t.title, dur: dur(t.m), why: t.why, bt: i === 0 ? '0' : '1px solid #e3e9e5', ck: st.applied ? 1 : 0, cs: st.applied ? 1 : 0.7, cw: st.applied ? '16px' : '0px' })),
      total: dur(total),
      summary: (plan.picked.length === 1 ? '1 attività' : plan.picked.length + ' attività') + ', dagli argomenti più indietro in giù.',
      notApplied: !st.applied,
      applied: st.applied,
      apply: () => self.setState({ applied: true }),
      factors: [{ t: 'Calcolo Numerico è l’esame più vicino: 26 giorni.' }, { t: 'Prima gli argomenti con padronanza più bassa.' }, { t: 'Tempo scelto: ' + dur(st.minutes || 60) + '.' }].concat(asked.length ? [{ t: 'Hai chiesto: ' + asked.join(' · ') + '.' }] : []),
    };
    for (let i = 0; i < 6; i++) out['c' + i] = rowState(i);
    return out;
  }
}
```
