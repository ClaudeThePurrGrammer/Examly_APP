# Schermata: Profilo

Tavola `Profilo.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Home2](Home2.md)
- [Impostazioni](Impostazioni.md)

## Testi visibili

- {{ initials }}
- {{ name }}
- {{ line }}
- 14
- Sessioni
- 18h 30m
- Studiate
- {{ pct }}
- Preparazione
- Obiettivi
- Modifica
- Priorità
- {{ prioLabel }}
- {{ rhythm }}
- al giorno · ritmo
- {{ target }}
- pronto entro
- Tempo di studio
- 18h 30m
- studiate in totale
- {{ readout }}
- {{ d.label }}
- 7 sessioni
- questa settimana
- 6h 15m
- pianificate
- Le ore dicono quanto hai studiato, non quanto sai: per questo qui restano sullo sfondo.
- Modifica profilo
- Come ti chiami
- Università
- Corso di studi
- {{ saveLabel }}
- Obiettivi
- Priorità
- {{ o.label }}
- Ritmo al giorno
- −
- {{ dmLabel }}
- +
- Pronto entro
- Salva

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { loading: true, edit: false, goals: false, prio: 'superare-tutti', mins: 90, date: '2026-12-20', dp: 'superare-tutti', dm: 90, saving: false, day: 5, name: 'Claudio', uni: 'Università di Bologna', deg: 'Ingegneria Informatica' };

  componentWillUnmount() {
    if (this.tl) clearTimeout(this.tl);
    if (this.ts) clearTimeout(this.ts);
  }

  renderVals() {
    const self = this;
    const st = this.state;
    if (!this.booted) {
      this.booted = true;
      this.draft = { name: st.name, uni: st.uni, deg: st.deg };
      this.tl = setTimeout(() => self.setState({ loading: false }), 700);
    }
    const initialsOf = (n) => {
      const w = n.trim().split(/\s+/).filter(Boolean);
      return w.length === 0 ? '?' : w.slice(0, 2).map((x) => x[0].toUpperCase()).join('');
    };
    const overall = (0.12 + 0.31 + 0.64) / 3;
    // Planned minutes for this week, Monday first. Sample data: sums to 6h 15m, 7 sessions. Today is Saturday.
    const MIN = [45, 60, 45, 60, 45, 60, 60];
    const NAMES = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
    const LET = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
    const TODAY = 5;
    const fmt = (m) => (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : ''));
    const days = MIN.map((m, i) => {
      const on = st.day === i;
      return {
        label: LET[i],
        aria: NAMES[i] + ', ' + fmt(m) + ' pianificati' + (i === TODAY ? ', oggi' : ''),
        on: on,
        h: Math.round((m / 60) * 56),
        bg: on ? '#1e6f4c' : i < TODAY ? 'rgba(30,111,76,0.38)' : i === TODAY ? 'rgba(30,111,76,0.62)' : '#dfe7e2',
        fw: i === TODAY ? 700 : 500,
        fg: on || i === TODAY ? '#1e6f4c' : '#626f69',
        delay: 380 + i * 40,
        pick: () => self.setState({ day: i }),
      };
    });
    const sd = st.day;
    const name = st.name.trim() || 'Studente';
    const line = (st.deg.trim() || 'Corso di studi non impostato') + (st.uni.trim() ? ' · ' + st.uni.trim() : '');
    // The text fields are uncontrolled while typing: no setState per keystroke.
    const setF = (k) => (e) => { try { self.draft[k] = e.target.value; } catch (err) {} };
    const sheetOpen = st.edit;
    const PR = [['superare-tutti', 'Superare tutti gli esami'], ['voti-alti', 'Puntare a voti alti'], ['recupero', 'Recuperare arretrati'], ['equilibrio', 'Equilibrio']];
    const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
    const dur = (m) => (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : ''));
    const dshort = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[3]) + ' ' + MESI[+m[2] - 1] : 'Nessuna data'; };
    const anyOpen = st.edit || st.goals;
    const prios = PR.map((o) => { const on = st.dp === o[0]; return { label: o[1], on: on, bg: on ? 'rgba(30,111,76,0.08)' : '#ffffff', bd: on ? '#1e6f4c' : '#e3e9e5', fg: '#10201a', chk: on ? 1 : 0, pick: () => self.setState({ dp: o[0] }) }; });
    return {
      loading: st.loading,
      ready: !st.loading,
      busy: st.loading ? 'true' : 'false',
      initials: initialsOf(st.name || 'Studente'),
      name: name,
      nameRaw: st.name,
      line: line,
      uni: st.uni,
      deg: st.deg,
      days: days,
      readout: NAMES[sd] + ' · ' + fmt(MIN[sd]),
      pct: Math.round(overall * 100) + '%',
      prioLabel: PR.find((o) => o[0] === st.prio)[1],
      rhythm: dur(st.mins),
      target: dshort(st.date),
      prios: prios,
      dmLabel: dur(st.dm),
      dateIso: st.date,
      dmMinus: () => self.setState({ dm: Math.max(30, self.state.dm - 15) }),
      dmPlus: () => self.setState({ dm: Math.min(360, self.state.dm + 15) }),
      inDate: (e) => { try { self.gdate = e.target.value; } catch (err) {} },
      openGoals: () => {
        self.gdate = st.date;
        try { document.querySelectorAll('[data-g="date"]').forEach((el) => { el.value = st.date; }); } catch (e) {}
        self.setState({ goals: true, dp: st.prio, dm: st.mins });
      },
      saveGoals: () => self.setState({ goals: false, prio: self.state.dp, mins: self.state.dm, date: self.gdate || self.state.date }),
      goalsT: st.goals ? 'translateY(0)' : 'translateY(105%)',
      goalsPE: st.goals ? 'auto' : 'none',
      closeAll: () => self.setState({ edit: false, goals: false }),
      anyPE: anyOpen ? 'auto' : 'none',
      openEdit: () => {
        self.draft = { name: st.name, uni: st.uni, deg: st.deg };
        try {
          document.querySelectorAll('[data-f]').forEach((el) => { el.value = self.draft[el.getAttribute('data-f')] || ''; });
        } catch (e) {}
        self.setState({ edit: true });
      },
      closeEdit: () => self.setState({ edit: false }),
      inName: setF('name'),
      inUni: setF('uni'),
      inDeg: setF('deg'),
      save: () => {
        if (self.state.saving) return;
        self.setState({ saving: true });
        self.ts = setTimeout(() => {
          self.setState({ saving: false, edit: false, name: self.draft.name, uni: self.draft.uni, deg: self.draft.deg });
        }, 600);
      },
      saveLabel: st.saving ? 'Salvo…' : 'Salva',
      saveOp: st.saving ? 0.6 : 1,
      sheetT: sheetOpen ? 'translateY(0)' : 'translateY(105%)',
      sheetPE: sheetOpen ? 'auto' : 'none',
      scrimOp: anyOpen ? 1 : 0,
    };
  }
}
```
