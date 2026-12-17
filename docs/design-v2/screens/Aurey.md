# Schermata: Aurey (a schermo intero)

Tavola `Aurey.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Home2](Home2.md)
- [AureyPersonalizza](AureyPersonalizza.md)
- [Calendario](Calendario.md)
- [Pianificatore](Pianificatore.md)

## Testi visibili

- Aurey
- Sta guardando Statistica · 12 giorni
- Cosa ti serve adesso?
- Chiedimi cosa studiare oggi, fatti spiegare un argomento, o dimmi che hai saltato una sessione.
- {{ p.title }}
- {{ p.hint }}
- {{ userText }}
- Aurey sta scrivendo…
- {{ r.lead }}
- {{ r.rest }}
- Azione proposta
- Aggiungo “Ripasso Statistica” a domani, alle 17:00, per 30 minuti.
- {{ confLabel }}
- Modifica
- Fatto: sessione aggiunta a domani, alle 17:00.
- Apri Planner AI
- Aggiunta “Ripasso Statistica” a domani, 17:00
- Annulla
- {{ c.t }}
- {{ quota }}

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { phase: 'empty', userText: '', n: 0, act: 'idle', typed: '', taFlip: false, remaining: 30 };

  componentWillUnmount() { this.stopTimers(); }
  stopTimers() {
    if (this.t) { clearTimeout(this.t); this.t = null; }
    if (this.iv) { clearInterval(this.iv); this.iv = null; }
  }

  start(text) {
    const self = this;
    const msg = (text || '').trim();
    if (!msg || self.state.phase === 'wait' || self.state.phase === 'stream') return;
    self.stopTimers();
    const total = self.total();
    self.k = 0;
    self.setState({ phase: 'wait', userText: msg, n: 0, act: 'idle', typed: '', taFlip: !self.state.taFlip, remaining: Math.max(0, self.state.remaining - 1) });
    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    self.t = setTimeout(function () {
      self.t = null;
      if (reduce) { self.k = total; self.setState({ phase: 'done', n: total }); return; }
      self.setState({ phase: 'stream' });
      self.iv = setInterval(function () {
        self.k = Math.min(total, self.k + 3);
        if (self.k >= total) { clearInterval(self.iv); self.iv = null; self.setState({ phase: 'done', n: total }); }
        else self.setState({ n: self.k });
      }, 24);
    }, 800);
  }

  stop() {
    this.stopTimers();
    this.setState({ phase: 'done', n: this.k || 0 });
  }

  pieces() {
    return [
      { lead: '', rest: 'Hai due sessioni oggi, 3 h 10 min in tutto. Statistica è tra 12 giorni, quindi partirei da lì:', b: false },
      { lead: 'Test d’ipotesi, 1 h 40. ', rest: 'È dove sei più indietro (41%): parti da qui, a mente fresca.', b: true },
      { lead: 'Intervalli di confidenza, 1 h 30. ', rest: 'Per lo più esercizi.', b: true },
      { lead: '', rest: 'Se vuoi, domani ti lascio mezz’ora di ripasso, così il Test d’ipotesi non si perde.', b: false },
    ];
  }
  total() { return this.pieces().reduce(function (a, p) { return a + p.lead.length + p.rest.length; }, 0); }

  renderVals() {
    const self = this;
    const s = self.state;
    const total = self.total();
    const busy = s.phase === 'wait' || s.phase === 'stream';
    const complete = s.phase === 'done' && s.n >= total;
    let off = 0;
    const parts = self.pieces().map(function (p) {
      const len = p.lead.length + p.rest.length;
      const shown = Math.max(0, Math.min(len, s.n - off));
      const full = (p.lead + p.rest).slice(0, shown);
      off += len;
      return { lead: full.slice(0, p.lead.length), rest: full.slice(p.lead.length), disp: shown > 0 ? 'flex' : 'none', dot: p.b ? 'block' : 'none' };
    });
    const mk = function (title, hint, icon, message, delay) { return { title: title, hint: hint, i1: icon === 1, i2: icon === 2, i3: icon === 3, delay: delay, go: function () { self.start(message); } }; };
    const hasText = s.typed.trim().length > 0;
    const left = s.remaining;
    return {
      heroCls: busy ? 'spin' : '',
      dir: s.phase === 'empty' ? 'column' : 'column-reverse',
      isEmpty: s.phase === 'empty',
      isChat: s.phase !== 'empty',
      waiting: s.phase === 'wait',
      replying: s.phase === 'stream' || s.phase === 'done',
      userText: s.userText,
      parts: parts,
      showAct: complete,
      actOpen: s.act !== 'done',
      actDone: s.act === 'done',
      confLabel: s.act === 'confirming' ? 'Conferma…' : 'Conferma',
      confOp: s.act === 'confirming' ? '0.6' : '1',
      confirm: function () {
        if (self.state.act !== 'idle') return;
        self.setState({ act: 'confirming' });
        self.t = setTimeout(function () { self.t = null; self.setState({ act: 'done' }); }, 700);
      },
      undoBar: s.act === 'done',
      undo: function () { self.setState({ act: 'idle' }); },
      showChips: complete,
      chips: ['Da dove inizio con Statistica?', 'Ho saltato una sessione, cosa faccio?'].map(function (t) { return { t: t, go: function () { self.start(t); } }; }),
      prompts: [
        mk('Cosa studio adesso?', '2 attività nel piano di oggi', 1, 'Cosa studio adesso?', '60ms'),
        mk('Spiegami Test d’ipotesi', 'Sei al 41% — è fra i più indietro di Statistica', 2, 'Spiegami Test d’ipotesi in 5 punti', '120ms'),
        mk('Ho saltato delle sessioni', '1 da recuperare: posso rimettere a posto il piano', 3, 'Ho saltato delle sessioni, puoi rimettere a posto il piano?', '180ms'),
      ],
      quota: left + (left === 1 ? ' messaggio rimasto' : ' messaggi rimasti') + ' oggi (piano Free)',
      taA: !s.taFlip, taB: s.taFlip,
      onType: function (e) { try { self.setState({ typed: e.target.value }); } catch (x) {} },
      sendIsSend: !busy, sendIsStop: busy,
      sendLabel: busy ? 'Ferma' : 'Invia',
      sendBg: busy ? '#9c4a24' : (hasText ? '#1e6f4c' : 'rgba(30,111,76,0.12)'),
      sendFg: busy || hasText ? '#ffffff' : '#1e6f4c',
      sendTap: function () { if (self.state.phase === 'wait' || self.state.phase === 'stream') self.stop(); else self.start(self.state.typed); },
    };
  }
}
```
