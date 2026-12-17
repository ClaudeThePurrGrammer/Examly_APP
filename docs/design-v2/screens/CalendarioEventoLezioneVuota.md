# Schermata: Calendario · Aggiungi lezione (senza corsi)

Tavola `CalendarioEventoLezioneVuota.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Calendario](Calendario.md)
- [AggiungiCorso](AggiungiCorso.md)

## Testi visibili

- Annulla
- Nuovo evento
- Aggiungi evento
- {{ k.t }}
- {{ pvA }}
- {{ pvB }}
- {{ pvTitle }}
- {{ pvSub }}
- {{ pvR }}
- Titolo
- {{ nameErrMsg }}
- Data
- {{ q.t }}
- {{ otherLabel }}
- {{ dateErrMsg }}
- {{ monthLabel }}
- {{ w.t }}
- {{ c.t }}
- Corso (facoltativo)
- {{ o.t }}
- Aggiungi prima un corso per poter registrare una lezione.
- Aggiungi corso
- Giorno
- {{ d.t }}
- Orario
- INIZIO
- {{ sVal }}
- FINE
- {{ eVal }}
- {{ tpTitle }}
- {{ h.t }}
- :{{ m.t }}
- {{ timeErrMsg }}
- Aula (facoltativo)
- Cosa devi fare
- {{ nameErrMsg }}
- Data
- {{ q.t }}
- {{ otherLabel }}
- {{ dateErrMsg }}
- {{ monthLabel }}
- {{ w.t }}
- {{ c.t }}
- {{ helper }}
- Salva evento
- Evento aggiunto
- Lo trovi nel calendario, al suo giorno.
- {{ pvA }}
- {{ pvB }}
- {{ pvTitle }}
- {{ pvSub }}
- {{ pvR }}
- Fatto
- Aggiungine un altro

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = Object.assign({ kind: CFG.kind0, name: '', date: null, calOpen: false, vm: 9, course: CFG.kind0 === 1 && !CFG.noCourses ? 0 : -1, day: 0, sh: null, sm: 0, eh: null, em: 0, tp: null, room: '', err: null, tick: 0, done: false, key: 0 }, CFG.init || {});
  reset(kind) { return { kind: kind, name: '', date: null, calOpen: false, vm: 9, course: kind === 1 && !CFG.noCourses ? 0 : -1, day: 0, sh: null, sm: 0, eh: null, em: 0, tp: null, room: '', err: null, tick: 0 }; }
  renderVals() {
    const self = this, s = this.state, k = s.kind, edit = CFG.mode === 'edit';
    const COURSES = CFG.noCourses ? [] : CFG.courses;
    const nameOk = s.name.trim().length > 0, dateOk = s.date !== null;
    const timeSet = s.sh !== null && s.eh !== null;
    const startMin = s.sh === null ? null : s.sh * 60 + s.sm, endMin = s.eh === null ? null : s.eh * 60 + s.em;
    const timeBad = timeSet && endMin <= startMin;
    const courseOk = k === 1 ? s.course >= 0 : true;
    const missing = [];
    if (k !== 1 && !nameOk) missing.push(k === 0 ? 'il titolo' : 'cosa fare');
    if (k !== 1 && !dateOk) missing.push('la data');
    if (k === 1 && !courseOk) missing.push('il corso');
    if (k === 1 && !timeSet) missing.push('l’orario');
    if (k === 1 && timeBad) missing.push('un orario di fine valido');
    const valid = missing.length === 0;
    const total = k === 1 ? 3 : 2, got = k === 1 ? (courseOk ? 1 : 0) + (s.sh !== null ? 1 : 0) + (s.eh !== null ? 1 : 0) : (nameOk ? 1 : 0) + (dateOk ? 1 : 0);
    const e = s.err, eN = e && e.field === 'name', eD = e && e.field === 'date', eT = e && e.field === 'time';
    const dd = s.date ? s.date.split('-').map(Number) : null;
    const dt = dd ? new Date(dd[0], dd[1] - 1, dd[2]) : null;
    const left = dt ? Math.round((dt - TODAY) / DAY) : null;
    const dLabel = dt ? (WD[dt.getDay()] + ' ' + dd[2] + ' ' + MN[dd[1] - 1]) : '';
    const cdTxt = left === null ? '' : (left === 0 ? 'oggi' : left === 1 ? 'domani' : left < 0 ? 'scaduta' : 'tra ' + left + ' gg');
    const iso = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const sel = { bg: '#1e6f4c', fg: '#ffffff', bd: '#1e6f4c', sh: '0 10px 22px -10px rgba(20,81,58,0.6)' }, un = { bg: '#ffffff', fg: '#10201a', bd: '#e3e9e5', sh: '0 2px 8px rgba(16,32,26,0.04)' };
    const fmt = (h, m) => h === null ? '--:--' : p2(h) + ':' + p2(m);
    // data
    const QK = k === 0 ? [['Domani', 1], ['Tra 1 settimana', 7], ['Tra 2 settimane', 14], ['Tra 1 mese', 31]] : [['Oggi', 0], ['Domani', 1], ['Tra 1 settimana', 7]];
    const quick = QK.map((q) => { const d = new Date(TODAY.getTime() + q[1] * DAY); const on = s.date === iso(d); const c = on ? sel : un; return { t: q[0], on: on, bg: c.bg, fg: c.fg, bd: c.bd, sh: c.sh, pick: () => self.setState({ date: iso(d), calOpen: false, err: null, vm: Math.min(11, Math.max(9, d.getMonth())) }) }; });
    const isQuick = quick.some(q => q.on);
    const otherOn = s.calOpen || (dateOk && !isQuick);
    const cells = [];
    if (k !== 1) {
      const first = (new Date(2026, s.vm, 1).getDay() + 6) % 7, n = new Date(2026, s.vm + 1, 0).getDate();
      const tot = Math.ceil((first + n) / 7) * 7;
      for (let i = 0; i < tot; i++) {
        const d = i - first + 1, real = d >= 1 && d <= n;
        const cd = new Date(2026, s.vm, d), ciso = real ? iso(cd) : '';
        const past = real && cd < TODAY, on = real && s.date === ciso, isT = real && cd.getTime() === TODAY.getTime();
        cells.push({ t: real ? String(d) : '', aria: real ? (WD[cd.getDay()] + ' ' + d + ' ' + MN[s.vm]) : '', vis: real ? 'visible' : 'hidden', on: on,
          bg: on ? '#1e6f4c' : 'transparent', fg: on ? '#ffffff' : (past ? 'rgba(98,111,105,0.45)' : '#10201a'), fw: on || isT ? 600 : 400, bd: on || isT ? '#1e6f4c' : 'transparent',
          pick: () => { if (!real || past) return; self.setState({ date: ciso, calOpen: false, err: null }); } });
      }
    }
    // corsi
    const opts = COURSES.map((c, i) => { const on = s.course === i; const x = on ? sel : un; return { t: c[0], dot: c[1], ring: on ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0)', on: on, bg: x.bg, fg: x.fg, bd: x.bd, sh: x.sh, pick: () => self.setState({ course: k === 1 ? i : (on ? -1 : i) }) }; });
    const course = s.course >= 0 ? COURSES[s.course] : null;
    // giorni
    const days = DS.map((t, i) => { const on = s.day === i; const x = on ? sel : un; return { t: t, on: on, bg: x.bg, fg: x.fg, bd: x.bd, sh: x.sh, pick: () => self.setState({ day: i }) }; });
    // orario
    const hrs = [], tpS = s.tp === 's', tpE = s.tp === 'e';
    const cur = tpS ? s.sh : s.eh, curM = tpS ? s.sm : s.em;
    for (let h = 8; h <= 19; h++) { const on = cur === h; hrs.push({ t: p2(h), on: on, bg: on ? '#1e6f4c' : '#f1f5f2', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : 'transparent', pick: () => { if (tpS) self.setState({ sh: h, err: null }); else self.setState({ eh: h, err: null }); } }); }
    const mins = [0, 15, 30, 45].map((m) => { const on = cur !== null && curM === m; return { t: p2(m), on: on, bg: on ? '#1e6f4c' : '#f1f5f2', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : 'transparent', pick: () => {
      if (cur === null) return;
      if (tpS) self.setState({ sm: m, tp: s.eh === null ? 'e' : null }); else self.setState({ em: m, tp: null }); } }; });
    const dur = timeSet && !timeBad ? (() => { const m = endMin - startMin, h = Math.floor(m / 60), r = m % 60; return h === 0 ? r + ' min' : (r === 0 ? h + ' h' : h + ' h ' + r); })() : '';
    const timeErrMsg = eT ? e.message : (timeSet && timeBad && s.tick > 0 ? 'L\'orario di fine deve essere dopo quello di inizio.' : '');
    // preview
    let pvBg = 'rgba(98,111,105,0.14)', pvFg = '#626f69', pvA = '', pvB = '', pvBon = false, pvTitle = '', pvSub = '', pvR = '', pvRbg = 'rgba(156,74,36,0.1)', pvRfg = '#9c4a24', ph = false;
    const warm = '#9c4a24';
    if (k === 0 || k === 2) {
      ph = !nameOk; pvTitle = nameOk ? s.name.trim() : (k === 0 ? 'Titolo della scadenza' : 'Cosa devi fare');
      const hx = k === 0 && course ? course[1] : warm;
      pvBg = dateOk ? rgba(hx, 0.12) : 'rgba(98,111,105,0.14)'; pvFg = dateOk ? hx : '#626f69';
      pvA = dateOk ? String(dd[2]) : '—'; pvB = dateOk ? MN[dd[1] - 1].slice(0, 3).toUpperCase() : 'DATA'; pvBon = true;
      pvSub = k === 0 ? 'Scadenza' + (course ? ' · ' + course[0] : '') + (dateOk && !course ? ' · ' + dLabel : '') : (dateOk ? 'Promemoria · ' + dLabel : 'Promemoria');
      pvR = cdTxt; pvRbg = rgba(hx, 0.1); pvRfg = hx;
    } else {
      ph = !course; pvTitle = course ? course[0] : 'Scegli un corso';
      const hx = course ? course[1] : '#626f69';
      pvBg = course ? rgba(hx, 0.12) : 'rgba(98,111,105,0.14)'; pvFg = hx; pvA = DS[s.day].toUpperCase(); pvBon = false;
      pvSub = fmt(s.sh, s.sm) + ' – ' + fmt(s.eh, s.em) + (s.room.trim() ? ' · ' + s.room.trim() : '');
      pvR = dur; pvRbg = rgba(hx, 0.1); pvRfg = hx;
    }
    // modifiche
    const I0 = CFG.init0 || {};
    const dirty = !edit || ['name', 'date', 'course', 'day', 'sh', 'sm', 'eh', 'em', 'room'].some(f => s[f] !== I0[f]);
    let helper;
    if (edit) helper = !valid ? 'Ti manca ' + missing.join(' e ') + '.' : (dirty ? 'Modifiche da salvare.' : 'Nessuna modifica.');
    else helper = valid ? 'Tutto pronto.' : 'Ti manca ' + missing.join(' e ') + '.';
    const active = valid && dirty;
    const goodHelper = valid && dirty;
    const setK = (i) => () => { if (i !== k) self.setState(self.reset(i)); };
    return {
      shCls: eN ? (s.tick % 2 ? 'shA' : 'shB') : '',
      kS: k === 0, kL: k === 1, kP: k === 2,
      thumbX: (k * 100) + '%',
      kinds: KN.map((t, i) => ({ t: t, on: i === k, fg: i === k ? '#10201a' : '#626f69', pick: setK(i) })),
      nameVal: s.name, roomVal: s.room,
      onType: (ev) => self.setState({ name: ev.target.value, err: eN ? null : s.err }),
      onRoom: (ev) => self.setState({ room: ev.target.value }),
      nameErr: !!eN, nameErrMsg: eN ? e.message : '',
      nameBd: eN ? '#9c4a24' : '#e3e9e5', nameSh: eN ? '0 0 0 3px rgba(156,74,36,0.12)' : 'none',
      okOp: nameOk ? 1 : 0, okSc: nameOk ? 1 : 0.8,
      dateErr: !!eD, dateErrMsg: eD ? e.message : '',
      quick: quick, otherLabel: dateOk && !isQuick ? dLabel : 'Altra data', otherBg: otherOn ? '#1e6f4c' : '#ffffff', otherFg: otherOn ? '#ffffff' : '#10201a', otherBd: otherOn ? '#1e6f4c' : '#e3e9e5', otherSh: otherOn ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)',
      calOpen: s.calOpen, toggleCal: () => self.setState({ calOpen: !s.calOpen }),
      prevM: () => { if (s.vm > 9) self.setState({ vm: s.vm - 1 }); }, nextM: () => { if (s.vm < 11) self.setState({ vm: s.vm + 1 }); },
      prevOp: s.vm > 9 ? 1 : 0.35, nextOp: s.vm < 11 ? 1 : 0.35,
      monthLabel: MN[s.vm].charAt(0).toUpperCase() + MN[s.vm].slice(1) + ' 2026',
      wds: ['L','M','M','G','V','S','D'].map(t => ({ t: t })), cells: cells, opts: opts, days: days, hrs: hrs, mins: mins,
      tpOpen: !!s.tp, tpTitle: tpS ? 'Ora di inizio' : 'Ora di fine',
      openS: () => self.setState({ tp: tpS ? null : 's', err: null }), openE: () => self.setState({ tp: tpE ? null : 'e', err: null }),
      sOpen: tpS, eOpen: tpE,
      sVal: fmt(s.sh, s.sm), eVal: fmt(s.eh, s.em), sFg: s.sh === null ? '#626f69' : '#10201a', eFg: s.eh === null ? '#626f69' : '#10201a',
      sBd: tpS ? '#1e6f4c' : (eT || (timeBad && s.tick > 0) ? '#9c4a24' : '#e3e9e5'), eBd: tpE ? '#1e6f4c' : (eT || (timeBad && s.tick > 0) ? '#9c4a24' : '#e3e9e5'),
      sSh: tpS ? '0 0 0 3px rgba(30,111,76,0.14)' : 'none', eSh: tpE ? '0 0 0 3px rgba(30,111,76,0.14)' : 'none',
      timeErr: !!timeErrMsg, timeErrMsg: timeErrMsg,
      pvBg: pvBg, pvFg: pvFg, pvA: pvA, pvB: pvB, pvBon: pvBon, pvTitle: pvTitle, pvTc: ph ? '#626f69' : '#10201a', pvSub: pvSub, pvR: pvR, pvRon: pvR !== '', pvRbg: pvRbg, pvRfg: pvRfg,
      ringOff: (150.8 * (1 - got / total)).toFixed(1), complete: valid, notComplete: !valid, helper: helper, helperFg: goodHelper ? '#1e6f4c' : '#626f69',
      ctaBg: active ? '#1e6f4c' : '#e3e9e5', ctaFg: active ? '#ffffff' : '#626f69', ctaSh: active ? '0 10px 24px -10px rgba(20,81,58,0.6)' : 'none',
      done: s.done, notDone: !s.done,
      trySave: () => {
        const sh = self.shake;
        if (k !== 1 && !nameOk) self.setState({ err: { field: 'name', message: k === 0 ? 'Dai un titolo alla scadenza.' : 'Dai un nome al promemoria.' }, tick: s.tick + 1 });
        else if (k !== 1 && !dateOk) self.setState({ err: { field: 'date', message: k === 0 ? 'Scegli la data della scadenza.' : 'Scegli la data del promemoria.' }, calOpen: false, tick: s.tick + 1 });
        else if (k === 1 && !courseOk) self.setState({ err: { field: 'time', message: 'Aggiungi prima un corso a cui collegare la lezione.' }, tick: s.tick + 1 });
        else if (k === 1 && !timeSet) self.setState({ err: { field: 'time', message: 'Scegli l’ora di inizio e quella di fine.' }, tp: null, tick: s.tick + 1 });
        else if (k === 1 && timeBad) self.setState({ err: { field: 'time', message: 'L\'orario di fine deve essere dopo quello di inizio.' }, tp: null, tick: s.tick + 1 });
        else if (!dirty) return;
        else self.setState({ done: true });
      },
      again: () => self.setState(Object.assign(self.reset(k), { done: false, key: s.key + 1 })),
    };
  }
}
```
