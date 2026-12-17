# Schermata: Onboarding · Semestre

Tavola `OnboardingSemestre.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Onboarding](Onboarding.md)
- [OnboardingStudio](OnboardingStudio.md)

## Testi visibili

- Passo 2 di 5
- Aggiungi il tuo semestre
- Corsi, esami e scadenze. Puoi saltare e farlo dopo: partiremo da un semestre di esempio.
- Come ti chiami
- Università
- Corso di studi
- Corsi
- {{ cCount }}
- Nome del corso
- Nome del corso
- {{ cErrMsg }}
- Aggiungi corso
- {{ r.t }}
- Nessun corso ancora. Aggiungine almeno uno per pianificare sui tuoi dati.
- Esami
- {{ exCount }}
- Corso
- {{ q.t }}
- Aggiungi prima un corso per collegarci gli esami.
- Nome dell’esame
- Nome dell’esame
- {{ exErrMsg }}
- Data
- {{ q.t }}
- {{ dateErrMsg }}
- Aggiungi esame
- {{ r.t }}
- {{ r.s }}
- Scadenze
- {{ dCount }}
- Titolo
- Titolo
- {{ dErrMsg }}
- Data
- {{ q.t }}
- {{ dlDateErrMsg }}
- Aggiungi scadenza
- {{ r.t }}
- {{ r.s }}
- Continua
- Salta per ora

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { name: '', uni: '', deg: '', courses: SEED.courses, exams: SEED.exams, dls: SEED.dls, seq: 10,
    cName: '', cKey: 0, cErr: null, cTick: 0,
    exCourse: 0, exName: '', exKey: 0, exDate: null, exErr: null, exTick: 0,
    dTitle: '', dKey: 0, dDate: null, dErr: null, dTick: 0 };
  renderVals() {
    const self = this, s = this.state;
    const bd = (e, f) => (e && e.field === f) ? '#9c4a24' : '#e3e9e5';
    const chip = (t, on, pick, dot) => ({ t: t, on: on, pick: pick, dot: dot || '', bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5' });
    const exOpts = s.courses.map((c, i) => chip(c.name, s.exCourse === i, () => self.setState({ exCourse: i }), c.color));
    const exDates = [7, 14, 31].map((n) => chip(n === 7 ? 'Tra 1 settimana' : n === 14 ? 'Tra 2 settimane' : 'Tra 1 mese', s.exDate === n, () => self.setState({ exDate: n, exErr: null })));
    const dDates = [1, 7, 14].map((n) => chip(n === 1 ? 'Domani' : n === 7 ? 'Tra 1 settimana' : 'Tra 2 settimane', s.dDate === n, () => self.setState({ dDate: n, dErr: null })));
    const cA = s.cKey % 2 === 0, exA = s.exKey % 2 === 0, dA = s.dKey % 2 === 0;
    const shk = (tick, k) => (tick > 0 && tick % 2 === (k ? 0 : 1)) ? 'shA' : '';
    return {
      onName: (e) => self.setState({ name: e.target.value }),
      onUni: (e) => self.setState({ uni: e.target.value }),
      onDeg: (e) => self.setState({ deg: e.target.value }),
      cA: cA, cB: !cA, cBd: bd(s.cErr, 'name'), cShA: s.cTick % 2 === 1 ? 'shA' : '', cShB: s.cTick % 2 === 0 && s.cTick > 0 ? 'shB' : '',
      cErr: !!s.cErr, cErrMsg: s.cErr ? s.cErr.message : '',
      onC: (e) => self.setState({ cName: e.target.value, cErr: null }),
      addC: () => {
        if (!s.cName.trim()) { self.setState({ cErr: { field: 'name', message: 'Dai un nome al corso.' }, cTick: s.cTick + 1 }); return; }
        self.setState({ courses: s.courses.concat([{ id: s.seq, name: s.cName.trim(), color: COL[s.courses.length % COL.length] }]), seq: s.seq + 1, cName: '', cKey: s.cKey + 1, cErr: null });
      },
      courses: s.courses.map((c) => ({ t: c.name, dot: c.color, aria: 'Rimuovi ' + c.name, rm: () => self.setState({ courses: s.courses.filter((x) => x.id !== c.id), exCourse: 0 }) })),
      cHas: s.courses.length > 0, cCount: String(s.courses.length), noC: s.courses.length === 0, hasC: s.courses.length > 0,
      exA: exA, exB: !exA, exBd: bd(s.exErr, 'name'), exShA: s.exTick % 2 === 1 ? 'shA' : '', exShB: s.exTick % 2 === 0 && s.exTick > 0 ? 'shB' : '',
      exErr: !!s.exErr, exErrMsg: s.exErr ? s.exErr.message : '',
      onEx: (e) => self.setState({ exName: e.target.value, exErr: null }),
      exOpts: exOpts, exDates: exDates,
      exBtnOp: s.courses.length === 0 ? 0.45 : 1,
      addEx: () => {
        if (s.courses.length === 0) return;
        if (!s.exName.trim()) { self.setState({ exErr: { field: 'name', message: 'Dai un nome all’esame.' }, exTick: s.exTick + 1 }); return; }
        if (s.exDate === null) { self.setState({ exErr: { field: 'date', message: 'Scegli la data dell’esame.' } }); return; }
        const c = s.courses[Math.min(s.exCourse, s.courses.length - 1)];
        self.setState({ exams: s.exams.concat([{ id: s.seq, name: s.exName.trim(), n: s.exDate, color: c.color, course: c.name }]), seq: s.seq + 1, exName: '', exKey: s.exKey + 1, exDate: null, exErr: null });
      },
      exams: s.exams.map((x) => ({ t: x.name, s: fmt(x.n) + ' · ' + x.course, dot: x.color, aria: 'Rimuovi ' + x.name, rm: () => self.setState({ exams: s.exams.filter((y) => y.id !== x.id) }) })),
      exHas: s.exams.length > 0, exCount: String(s.exams.length),
      dA: dA, dB: !dA, dBd: bd(s.dErr, 'title'), dShA: s.dTick % 2 === 1 ? 'shA' : '', dShB: s.dTick % 2 === 0 && s.dTick > 0 ? 'shB' : '',
      dErr: !!s.dErr, dErrMsg: s.dErr ? s.dErr.message : '',
      onD: (e) => self.setState({ dTitle: e.target.value, dErr: null }),
      dDates: dDates,
      addD: () => {
        if (!s.dTitle.trim()) { self.setState({ dErr: { field: 'title', message: 'Dai un nome alla scadenza.' }, dTick: s.dTick + 1 }); return; }
        if (s.dDate === null) { self.setState({ dErr: { field: 'date', message: 'Scegli la data della scadenza.' } }); return; }
        self.setState({ dls: s.dls.concat([{ id: s.seq, name: s.dTitle.trim(), n: s.dDate }]), seq: s.seq + 1, dTitle: '', dKey: s.dKey + 1, dDate: null, dErr: null });
      },
      dls: s.dls.map((x) => ({ t: x.name, s: fmt(x.n), dot: '#9c4a24', aria: 'Rimuovi ' + x.name, rm: () => self.setState({ dls: s.dls.filter((y) => y.id !== x.id) }) })),
      dHas: s.dls.length > 0, dCount: String(s.dls.length),
      dateErr: !!(s.exErr && s.exErr.field === 'date'), dateErrMsg: s.exErr && s.exErr.field === 'date' ? s.exErr.message : '',
      dlDateErr: !!(s.dErr && s.dErr.field === 'date'), dlDateErrMsg: s.dErr && s.dErr.field === 'date' ? s.dErr.message : '',
    };
  }
}
```
