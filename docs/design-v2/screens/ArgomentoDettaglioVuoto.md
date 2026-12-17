# Schermata: Scheda argomento — non verificato

Tavola `ArgomentoDettaglioVuoto.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [EsameDettaglio](EsameDettaglio.md)

## Testi visibili

- {{ examName }}
- {{ title }}
- {{ pctText }}
- padronanza
- {{ status }}
- {{ summary }}
- Studia
- Fai il quiz
- Sessioni di studio collegate
- {{ s.date }}
- {{ s.dur }}
- Nessuna sessione in programma
- Puoi iniziare a studiare questo argomento adesso: il piano si aggiorna da solo.
- Note
- Si salvano da sole quando esci dal campo.
- Salvato
- Quiz e materiale
- Nessun quiz ancora
- È l'unica cosa che muove la padronanza.
- Nessun materiale collegato
- Incolla i tuoi appunti e Aurey li trasforma in riassunto.
- Conversazioni con Aurey
- {{ c.label }}
- Nessuna conversazione
- Le chat con Aurey durante una sessione su questo argomento finiscono qui.
- {{ title }}
- Studia ora
- Fai il quiz
- È il quiz che muove la padronanza
- Chiedi ad Aurey
- Apri l'esame

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { loading: true, sheet: null, saved: 0 };

  componentWillUnmount() {
    if (this.tl) clearTimeout(this.tl);
    if (this.ts) clearTimeout(this.ts);
  }

  // The big number counts up once, written straight to the node (no setState per frame).
  countUp() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = document.querySelector('[data-count]');
      if (!el) return;
      const target = parseInt(el.getAttribute('data-count'), 10);
      if (!target) return;
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min((now - t0) / 800, 1);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(target * e) + '%';
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = '0%';
      requestAnimationFrame(step);
    } catch (e) {}
  }

  renderVals() {
    const self = this;
    const MODE = 'empty'; // 'full' | 'empty' (not verified yet, no sessions, no chats)
    const WARM = '#9c4a24';
    const TITLE = 'Fattorizzazione LU';
    const EXAM = 'Calcolo Numerico';
    const M = MODE === 'empty' ? 0 : 1; // mastery 0-4
    const pct = Math.round((M / 4) * 100);
    const badge = M <= 1 ? { s: 'Necessita attenzione', bg: '#ffffff', fg: WARM } : M === 2 ? { s: 'In corso', bg: 'rgba(255,255,255,0.2)', fg: '#ffffff' } : { s: 'Consolidato', bg: '#ffffff', fg: '#14513a' };
    const summary = pct >= 75 ? 'Consolidato: un ripasso ogni tanto e resta lì.' : pct >= 50 ? 'In corso: un altro quiz e lo porti a consolidato.' : pct >= 25 ? 'Iniziato. Il prossimo quiz dirà quanto è entrato davvero.' : 'Non ancora verificato. Un quiz è il modo più veloce per saperlo.';
    const SESSIONS = MODE === 'empty' ? [] : [{ d: 'Lunedì 5 ottobre', m: '25 min' }, { d: 'Giovedì 8 ottobre', m: '45 min' }];
    const CONVS = MODE === 'empty' ? [] : [{ d: 'Sessione del 1 ottobre' }, { d: 'Sessione del 28 settembre' }];

    if (!this.booted) {
      this.booted = true;
      this.tl = setTimeout(() => {
        self.setState({ loading: false });
        setTimeout(() => self.countUp(), 80);
      }, 700);
    }

    const loading = this.state.loading;
    const open = this.state.sheet;
    const saved = this.state.saved;
    return {
      loading: loading,
      ready: !loading,
      busy: loading ? 'true' : 'false',
      backBg: loading ? '#ffffff' : 'rgba(16,32,26,0.28)',
      backFg: loading ? '#10201a' : '#ffffff',
      backBd: loading ? '1px solid #e3e9e5' : '1px solid transparent',
      kebabDisplay: 'flex',
      skel: [{ w: '120px', h: '110px' }, { w: '60px', h: '150px' }],
      examName: EXAM,
      title: TITLE,
      pctNum: String(pct),
      pctText: pct + '%',
      ringOff: (204.2 * (1 - pct / 100)).toFixed(2),
      status: badge.s,
      pillBg: badge.bg,
      pillFg: badge.fg,
      summary: summary,
      hasSessions: SESSIONS.length > 0,
      noSessions: SESSIONS.length === 0,
      sessions: SESSIONS.map((s, i) => ({ date: s.d, dur: s.m, border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5' })),
      hasConvs: CONVS.length > 0,
      noConvs: CONVS.length === 0,
      convs: CONVS.map((c, i) => ({ label: c.d, aria: 'Conversazione, ' + c.d, border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5' })),
      // Notes save when the field loses focus; the textarea stays uncontrolled.
      saveNotes: () => {
        self.setState({ saved: self.state.saved + 1 });
      },
      savedDisplay: saved > 0 ? 'flex' : 'none',
      savedCls: saved % 2 ? 'sv' : 'sv2',
      sel: { title: TITLE },
      openMenu: () => self.setState({ sheet: 'menu' }),
      mnT: open === 'menu' ? 'translateY(0)' : 'translateY(105%)',
      mnPE: open === 'menu' ? 'auto' : 'none',
      scrimOp: open ? 1 : 0,
      anyPE: open ? 'auto' : 'none',
      closeSheet: () => self.setState({ sheet: null }),
    };
  }
}
```
