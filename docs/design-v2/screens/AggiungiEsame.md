# Schermata: Aggiungi esame

Tavola `AggiungiEsame.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Esami2](Esami2.md)
- [AggiungiArgomento](AggiungiArgomento.md)

## Testi visibili

- Annulla
- Nuovo esame
- Aggiungi esame
- Nome, data e corso. Da qui nascono gli argomenti e, a cascata, il piano.
- {{ pvA }}
- {{ pvB }}
- {{ pvTitle }}
- {{ pvSub }}
- {{ pvR }}
- Nome dell’esame
- Nome dell’esame
- {{ nameErrMsg }}
- Data
- {{ q.t }}
- {{ otherLabel }}
- {{ dateErrMsg }}
- {{ monthLabel }}
- {{ w.t }}
- {{ c.t }}
- Corso
- {{ o.t }}
- {{ helper }}
- Salva esame
- Esame aggiunto
- Ora puoi aggiungere i suoi argomenti.
- {{ pvA }}
- {{ pvB }}
- {{ pvTitle }}
- {{ pvSub }}
- {{ pvR }}
- Fatto
- Aggiungi argomenti

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { name: '', date: null, calOpen: false, vm: 9, pick: 0, err: null, tick: 0, done: false, key: 0 };
  renderVals() {
    const self = this, s = this.state;
    const nameOk = s.name.trim().length > 0, dateOk = s.date !== null;
    const missing = [];
    if (CFG.needName && !nameOk) missing.push(CFG.kind === 'esame' ? 'il nome' : 'il titolo');
    if (CFG.needDate && !dateOk) missing.push('la data');
    const valid = missing.length === 0;
    const total = CFG.fields, got = (CFG.needName && nameOk ? 1 : 0) + (CFG.needDate && dateOk ? 1 : 0);
    const eN = s.err && s.err.field === 'name', eD = s.err && s.err.field === 'date';
    const dd = s.date ? s.date.split('-').map(Number) : null;
    const dt = dd ? new Date(dd[0], dd[1] - 1, dd[2]) : null;
    const left = dt ? Math.round((dt - TODAY) / DAY) : null;
    const dLabel = dt ? (WD[dt.getDay()] + ' ' + dd[2] + ' ' + MN[dd[1] - 1]) : '';
    const cdTxt = left === null ? '' : (left === 0 ? 'oggi' : left === 1 ? 'domani' : 'tra ' + left + ' gg');
    const iso = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const opts = (CFG.chips || []).map((c, i) => { const on = s.pick === i; return { t: c[0], dot: c[1], ring: on ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0)', on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => self.setState({ pick: i }) }; });
    const quick = (CFG.quick || []).map((q) => { const d = new Date(TODAY.getTime() + q[1] * DAY); const on = s.date === iso(d); return { t: q[0], on: on, bg: on ? '#1e6f4c' : '#ffffff', fg: on ? '#ffffff' : '#10201a', bd: on ? '#1e6f4c' : '#e3e9e5', sh: on ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)', pick: () => self.setState({ date: iso(d), calOpen: false, err: null, vm: d.getMonth() > 11 ? 11 : Math.max(9, d.getMonth()) }) }; });
    const isQuick = quick.some(q => q.on);
    const otherOn = s.calOpen || (dateOk && !isQuick);
    const cells = [];
    if (CFG.needDate) {
      const first = (new Date(2026, s.vm, 1).getDay() + 6) % 7, n = new Date(2026, s.vm + 1, 0).getDate();
      const tot = Math.ceil((first + n) / 7) * 7;
      for (let i = 0; i < tot; i++) {
        const d = i - first + 1, real = d >= 1 && d <= n;
        const cd = new Date(2026, s.vm, d), ciso = real ? iso(cd) : '';
        const past = real && cd < TODAY, on = real && s.date === ciso, isT = real && cd.getTime() === TODAY.getTime();
        cells.push({ t: real ? String(d) : '', aria: real ? (WD[cd.getDay()] + ' ' + d + ' ' + MN[s.vm]) : '', vis: real ? 'visible' : 'hidden', on: on,
          bg: on ? '#1e6f4c' : 'transparent', fg: on ? '#ffffff' : '#10201a', fw: on || isT ? 600 : 400, bd: on || isT ? '#1e6f4c' : 'transparent',
          pick: () => { if (!real || past) return; self.setState({ date: ciso, calOpen: false, err: null }); } });
        if (past) cells[cells.length - 1].fg = 'rgba(98,111,105,0.45)';
      }
    }
    const course = (CFG.chips || [])[s.pick];
    const tileTone = course ? course.slice(1) : null;
    let pvBg = 'rgba(30,111,76,0.12)', pvFg = '#1e6f4c', pvA = '', pvB = '', pvBon = false, pvTitle = '', pvSub = '', pvR = '', pvRbg = 'rgba(30,111,76,0.1)', pvRfg = '#1e6f4c';
    const ph = !nameOk;
    pvTitle = nameOk ? s.name.trim() : CFG.phTitle;
    if (CFG.kind === 'esame') {
      pvBg = dateOk ? 'rgba(166,58,84,0.12)' : 'rgba(98,111,105,0.14)'; pvFg = dateOk ? '#a63a54' : '#626f69';
      if (course) { const hx = course[1]; const r = parseInt(hx.slice(1, 3), 16), g = parseInt(hx.slice(3, 5), 16), b = parseInt(hx.slice(5, 7), 16); if (dateOk) { pvBg = 'rgba(' + r + ',' + g + ',' + b + ',0.12)'; pvFg = hx; } }
      pvA = dateOk ? String(dd[2]) : '—'; pvB = dateOk ? MN[dd[1] - 1].slice(0, 3).toUpperCase() : 'DATA'; pvBon = true;
      pvSub = course ? course[0] + (dateOk ? ' · ' + dLabel : '') : '';
      pvR = cdTxt;
    } else if (CFG.kind === 'corso') {
      const w = s.name.trim().split(/\s+/).filter(Boolean); pvA = nameOk ? ((w[0][0] || '') + (w[1] ? w[1][0] : (w[0][1] || ''))).toUpperCase() : '·';
      pvSub = '0 esami · 0 argomenti';
      if (!nameOk) { pvBg = 'rgba(98,111,105,0.14)'; pvFg = '#626f69'; }
    } else if (CFG.kind === 'argomento') {
      pvA = '0%'; pvSub = course ? course[0] : ''; pvR = 'Da verificare'; pvRbg = 'rgba(98,111,105,0.14)'; pvRfg = '#4e6159';
      if (course) { const hx = course[1]; const r = parseInt(hx.slice(1, 3), 16), g = parseInt(hx.slice(3, 5), 16), b = parseInt(hx.slice(5, 7), 16); pvBg = 'rgba(' + r + ',' + g + ',' + b + ',0.12)'; pvFg = hx; }
    } else {
      pvBg = dateOk ? 'rgba(156,74,36,0.12)' : 'rgba(98,111,105,0.14)'; pvFg = dateOk ? '#9c4a24' : '#626f69';
      pvA = dateOk ? String(dd[2]) : '—'; pvB = dateOk ? MN[dd[1] - 1].slice(0, 3).toUpperCase() : 'DATA'; pvBon = true;
      pvSub = dateOk ? 'Scadenza ' + dLabel : 'Scadenza'; pvR = cdTxt; pvRbg = 'rgba(156,74,36,0.1)'; pvRfg = '#9c4a24';
    }
    const helper = valid ? 'Tutto pronto.' : 'Ti manca ' + missing.join(' e ') + '.';
    return {
      valid: valid, inA: s.key % 2 === 0, inB: s.key % 2 === 1,
      shClsA: s.tick % 2 === 1 ? 'shA' : '', shClsB: s.tick % 2 === 1 ? 'shA' : '',
      onType: (e) => self.setState({ name: e.target.value, err: eN ? null : s.err }),
      nameErr: !!eN, nameErrMsg: eN ? s.err.message : '',
      nameBd: eN ? '#9c4a24' : '#e3e9e5', nameSh: eN ? '0 0 0 3px rgba(156,74,36,0.12)' : 'none',
      okOp: nameOk ? 1 : 0, okSc: nameOk ? 1 : 0.8,
      dateErr: !!eD, dateErrMsg: eD ? s.err.message : '',
      quick: quick, otherLabel: dateOk && !isQuick ? dLabel : 'Altra data', otherBg: otherOn ? '#1e6f4c' : '#ffffff', otherFg: otherOn ? '#ffffff' : '#10201a', otherBd: otherOn ? '#1e6f4c' : '#e3e9e5', otherSh: otherOn ? '0 10px 22px -10px rgba(20,81,58,0.6)' : '0 2px 8px rgba(16,32,26,0.04)',
      calOpen: s.calOpen, toggleCal: () => self.setState({ calOpen: !s.calOpen }),
      prevM: () => { if (s.vm > 9) self.setState({ vm: s.vm - 1 }); }, nextM: () => { if (s.vm < 11) self.setState({ vm: s.vm + 1 }); },
      prevOp: s.vm > 9 ? 1 : 0.35, nextOp: s.vm < 11 ? 1 : 0.35,
      monthLabel: MN[s.vm].charAt(0).toUpperCase() + MN[s.vm].slice(1) + ' 2026',
      wds: ['L','M','M','G','V','S','D'].map(t => ({ t: t })), cells: cells, opts: opts,
      pvBg: pvBg, pvFg: pvFg, pvA: pvA, pvB: pvB, pvBon: pvBon, pvTitle: pvTitle, pvTc: ph ? '#626f69' : '#10201a', pvSub: pvSub, pvR: pvR, pvRon: pvR !== '', pvRbg: pvRbg, pvRfg: pvRfg,
      ringOff: (150.8 * (1 - (total ? got / total : 0))).toFixed(1), complete: valid, notComplete: !valid, helper: helper, helperFg: valid ? '#1e6f4c' : '#626f69',
      ctaBg: valid ? '#1e6f4c' : '#e3e9e5', ctaFg: valid ? '#ffffff' : '#626f69', ctaSh: valid ? '0 10px 24px -10px rgba(20,81,58,0.6)' : 'none',
      done: s.done, notDone: !s.done,
      trySave: () => {
        if (CFG.needName && !nameOk) self.setState({ err: { field: 'name', message: CFG.nameMsg }, tick: s.tick + 1 });
        else if (CFG.needDate && !dateOk) self.setState({ err: { field: 'date', message: CFG.dateMsg }, calOpen: false, tick: s.tick + 1 });
        else self.setState({ done: true });
      },
      again: () => self.setState({ name: '', done: false, err: null, key: s.key + 1 }),
    };
  }
}
```
