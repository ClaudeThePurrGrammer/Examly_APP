# Schermata: Dettaglio esame

Tavola `EsameDettaglio.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Esami2](Esami2.md)
- [Materiali](Materiali.md)

## Testi visibili

- {{ name }}
- {{ pctText }}
- pronto
- {{ countdown }}
- In ritardo
- all'esame · {{ dateLong }}
- {{ paceLine }}
- {{ summaryLine }}
- Costruisci piano di studio
- {{ sectionTitle }}
- Aggiungi
- {{ t.title }}
- {{ t.status }}
- {{ allLabel }}
- Nessun argomento
- Aggiungi gli argomenti dell'esame: da lì vedrai cosa ripassare per primo.
- Aggiungi argomento
- Materiale di studio
- {{ sel.title }}
- {{ sel.percent }}
- {{ sel.status }}
- {{ sel.course }}
- {{ sel.summary }}
- Studia ora
- Fai il quiz
- Apri scheda argomento
- {{ sel.title }}
- Apri scheda
- Studia ora
- Fai il quiz
- È il quiz che muove la padronanza
- Chiedi ad Aurey

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { loading: true, sheet: null, sel: 0, all: false };

  componentWillUnmount() {
    if (this.timer) clearTimeout(this.timer);
    if (this.tl) clearTimeout(this.tl);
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
    const MODE = 'full'; // 'full' | 'empty' (exam without topics)
    const ACCENT = '#1e6f4c';
    const WARM = '#9c4a24';
    const NAME = 'Calcolo Numerico';
    const DAYS_LEFT = 26;
    const DATE_LONG = '29 ottobre 2026';
    // Sample data. Mastery is 0-4, as in the app; percent = mean mastery / 4.
    const ALL = [
      { title: 'Interpolazione polinomiale', m: 0 },
      { title: 'Equazioni differenziali ordinarie', m: 0 },
      { title: 'Fattorizzazione LU', m: 1 },
      { title: 'Errori e condizionamento', m: 1 },
      { title: 'Metodo di Newton', m: 1 },
      { title: 'Autovalori e metodo delle potenze', m: 1 },
      { title: 'Minimi quadrati', m: 1 },
      { title: 'Quadratura numerica', m: 2 },
      { title: 'Metodi iterativi', m: 2 },
      { title: 'Zeri di funzione', m: 2 },
      { title: 'Stabilità numerica', m: 2 },
      { title: 'Sistemi lineari', m: 2 },
    ];
    const TOPICS = MODE === 'empty' ? [] : ALL;
    const total = TOPICS.length;
    const sum = TOPICS.reduce((a, t) => a + t.m, 0);
    const pctN = total ? Math.round((sum / (total * 4)) * 100) : 0;
    const toCons = TOPICS.filter((t) => t.m < 3).length;
    // Same rule as the app: behind when topics-to-consolidate per week exceed 3.
    const behind = total > 0 && (toCons * 7) / Math.max(DAYS_LEFT, 1) > 3;
    const statusOf = (m) => (m <= 1 ? { s: 'Necessita attenzione', warm: true } : m === 2 ? { s: 'In corso', warm: false } : { s: 'Consolidato', warm: false });
    const badgeOf = (m) => (m <= 1 ? { s: 'Necessita attenzione', bg: 'rgba(156,74,36,0.12)', fg: WARM } : m === 2 ? { s: 'In corso', bg: '#f1f5f2', fg: '#4e6159' } : { s: 'Consolidato', bg: 'rgba(30,111,76,0.12)', fg: ACCENT });
    const summary = (p) => (p >= 75 ? 'Consolidato: un ripasso ogni tanto e resta lì.' : p >= 50 ? 'In corso: un altro quiz e lo porti a consolidato.' : p >= 25 ? 'Iniziato. Il prossimo quiz dirà quanto è entrato davvero.' : 'Non ancora verificato. Un quiz è il modo più veloce per saperlo.');
    const tickOn = (m) => (m <= 1 ? WARM : m === 2 ? 'rgba(30,111,76,0.55)' : ACCENT);

    if (!this.booted) {
      this.booted = true;
      this.tl = setTimeout(() => {
        self.setState({ loading: false });
        setTimeout(() => self.countUp(), 80);
      }, 700);
    }

    const showAll = this.state.all;
    const sorted = TOPICS.slice().sort((a, b) => a.m - b.m);
    const topics = sorted.map((t, i) => {
      const st = statusOf(t.m);
      const p = Math.round((t.m / 4) * 100);
      const extra = i >= 6;
      return {
        title: t.title,
        status: st.s,
        stColor: st.warm ? WARM : '#626f69',
        stWeight: st.warm ? 500 : 400,
        outer: extra ? 'gin' : '',
        delay: extra ? (i - 6) * 40 : 0,
        ticks: [0, 1, 2, 3].map((k) => ({ bg: k < t.m ? tickOn(t.m) : '#e3e9e5' })),
        border: i === 0 ? '0 solid transparent' : '1px solid #e3e9e5',
        aria: t.title + ', ' + st.s + ', ' + p + '%',
        // Tap opens the preview, 350 ms press opens the menu (as in the app).
        down: () => {
          self.lp = false;
          if (self.timer) clearTimeout(self.timer);
          self.timer = setTimeout(() => { self.lp = true; self.setState({ sheet: 'menu', sel: i }); }, 350);
        },
        up: () => { if (self.timer) clearTimeout(self.timer); self.timer = null; },
        tap: () => { if (self.lp) { self.lp = false; return; } self.setState({ sheet: 'preview', sel: i }); },
        stop: (e) => { try { e.stopPropagation(); } catch (err) {} },
        more: (e) => { try { e.stopPropagation(); } catch (err) {} self.setState({ sheet: 'menu', sel: i }); },
      };
    });
    const shown = showAll ? topics : topics.slice(0, 6);

    const sT = sorted[this.state.sel] || { title: '', m: 0 };
    const sB = badgeOf(sT.m);
    const sP = Math.round((sT.m / 4) * 100);
    const open = this.state.sheet;
    const sel = { title: sT.title, course: NAME, status: sB.s, bBg: sB.bg, bFg: sB.fg, percent: sP + '%', summary: summary(sP) };

    const paceLine = toCons + (toCons === 1 ? ' argomento da consolidare' : ' argomenti da consolidare') + ' entro il 29 ottobre';
    const loading = this.state.loading;
    return {
      loading: loading,
      ready: !loading,
      busy: loading ? 'true' : 'false',
      backBg: loading ? '#ffffff' : 'rgba(16,32,26,0.28)',
      backFg: loading ? '#10201a' : '#ffffff',
      backBd: loading ? '1px solid #e3e9e5' : '1px solid transparent',
      skel: [{ w: '62%', border: '0 solid transparent' }, { w: '48%', border: '1px solid #e3e9e5' }, { w: '70%', border: '1px solid #e3e9e5' }, { w: '54%', border: '1px solid #e3e9e5' }],
      name: NAME,
      pctNum: String(pctN),
      pctText: pctN + '%',
      ringOff: (204.2 * (1 - pctN / 100)).toFixed(2),
      countdown: DAYS_LEFT === 0 ? 'Oggi' : DAYS_LEFT === 1 ? 'Domani' : DAYS_LEFT + ' giorni',
      dateLong: DATE_LONG,
      behindDisplay: behind ? 'flex' : 'none',
      paceDisplay: total ? 'block' : 'none',
      paceLine: paceLine,
      summaryLine: summary(pctN),
      sectionTitle: toCons > 0 ? 'Da riprendere' : 'Argomenti',
      hasTopics: total > 0,
      noTopics: total === 0,
      topics: shown,
      toggleAll: () => self.setState({ all: !self.state.all }),
      allOpen: showAll,
      allLabel: showAll ? 'Mostra meno' : 'Mostra tutti (' + total + ')',
      allDisplay: total > 6 ? 'flex' : 'none',
      allRot: showAll ? 'rotate(180deg)' : 'rotate(0deg)',
      sel: sel,
      prOff: open === 'preview' ? (204.2 * (1 - sP / 100)).toFixed(2) : '204.2',
      prT: open === 'preview' ? 'translateY(0)' : 'translateY(105%)',
      prPE: open === 'preview' ? 'auto' : 'none',
      mnT: open === 'menu' ? 'translateY(0)' : 'translateY(105%)',
      mnPE: open === 'menu' ? 'auto' : 'none',
      scrimOp: open ? 1 : 0,
      anyPE: open ? 'auto' : 'none',
      closeSheet: () => self.setState({ sheet: null }),
    };
  }
}
```
