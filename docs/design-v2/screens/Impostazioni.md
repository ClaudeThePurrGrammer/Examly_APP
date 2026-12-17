# Schermata: Impostazioni

Tavola `Impostazioni.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [Profilo](Profilo.md)

## Testi visibili

- Impostazioni
- Aspetto, notifiche e dati di Examly
- Aspetto
- {{ m.label }}
- {{ modeFoot }}
- Notifiche
- Promemoria di studio
- Un avviso quando una sessione è in programma. Solo una preferenza per ora: l'invio vero arriverà in una fase successiva.
- Feedback aptico
- Feedback aptico
- Una lieve vibrazione sulle conferme importanti: fine sessione, fine quiz, eliminazioni.
- Aurey
- Metti in pausa il timer mentre parlo con Aurey
- Modalità
- Demo
- Cancella conversazioni
- Modalità demo: il backend AI non è collegato in questa build, Aurey risponde con contenuti dimostrativi.
- Piano
- Piano attuale
- Free
- Examly è gratuita. Il piano Free include un numero di messaggi Aurey al giorno.
- Account
- C
- Claudio
- Università di Bologna
- Dati
- Cancella i dati e ricomincia
- Info
- Examly
- v1.0.0
- {{ toast }}
- {{ cTitle }}
- {{ cBody }}
- {{ cBtn }}
- Annulla

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { loading: true, mode: 'system', foot: 1, sw: [true, true, false], confirm: null, toast: '', toastOn: false };

  componentWillUnmount() {
    if (this.tl) clearTimeout(this.tl);
    if (this.tt) clearTimeout(this.tt);
  }

  renderVals() {
    const self = this;
    const st = this.state;
    if (!this.booted) {
      this.booted = true;
      this.tl = setTimeout(() => self.setState({ loading: false }), 550);
    }
    const MODES = [
      { k: 'light', label: 'Chiaro', foot: 'Tema chiaro fisso, indipendentemente dal dispositivo.' },
      { k: 'dark', label: 'Scuro', foot: 'Tema scuro fisso, indipendentemente dal dispositivo.' },
      { k: 'system', label: 'Automatico', foot: 'Segue il tema del dispositivo e cambia da solo quando lo cambi tu.' },
    ];
    const mi = MODES.findIndex((m) => m.k === st.mode);
    const modes = MODES.map((m) => ({
      label: m.label,
      on: st.mode === m.k,
      fg: st.mode === m.k ? '#1e6f4c' : '#4e6159',
      bd: st.mode === m.k ? '#1e6f4c' : '#e3e9e5',
      sh: st.mode === m.k ? '0 10px 22px -12px rgba(20,81,58,0.5)' : '0 2px 8px rgba(16,32,26,0.04)',
      chk: st.mode === m.k ? 1 : 0,
      chkS: st.mode === m.k ? 1 : 0.7,
      prev: m.k === 'light' ? '#fbfcfa' : m.k === 'dark' ? '#10201a' : 'linear-gradient(90deg,#fbfcfa 50%,#10201a 50%)',
      bar: '#1e6f4c',
      line: m.k === 'dark' ? 'rgba(255,255,255,0.22)' : m.k === 'light' ? '#dfe6e1' : 'rgba(128,140,134,0.45)',
      pick: () => {
        if (self.state.mode === m.k) return;
        self.setState({ mode: m.k, foot: 0 });
        setTimeout(() => self.setState({ foot: 1 }), 120);
      },
    }));
    const toggle = (i) => ({
      on: st.sw[i],
      bg: st.sw[i] ? '#1e6f4c' : '#d3dbd6',
      t: st.sw[i] ? 'translateX(20px)' : 'translateX(0)',
      tap: () => { const a = self.state.sw.slice(); a[i] = !a[i]; self.setState({ sw: a }); },
    });
    const COPY = {
      aurey: { t: 'Cancellare le conversazioni con Aurey?', b: 'Tutte le chat con Aurey verranno rimosse da questo dispositivo. Le tue materie e il tuo piano non cambiano.', btn: 'Cancella conversazioni', done: 'Conversazioni cancellate' },
      reset: { t: 'Ricominciare da capo?', b: 'Corsi, esami, scadenze e preferenze verranno cancellati da questo dispositivo.', btn: 'Cancella e ricomincia', done: 'Dati cancellati (solo anteprima)' },
    };
    const c = COPY[st.confirm || 'aurey'];
    const open = !!st.confirm;
    const flash = (msg) => {
      self.setState({ toast: msg, toastOn: true });
      if (self.tt) clearTimeout(self.tt);
      self.tt = setTimeout(() => self.setState({ toastOn: false }), 2200);
    };
    return {
      loading: st.loading,
      ready: !st.loading,
      busy: st.loading ? 'true' : 'false',
      skel: [{ h: '66px' }, { h: '78px' }, { h: '200px' }],
      modes: modes,
      thumbT: 'translateX(' + (mi * 100) + '%)',
      modeFoot: MODES[mi].foot,
      footOp: st.foot,
      sw0: toggle(0),
      sw1: toggle(1),
      sw2: toggle(2),
      askAurey: () => self.setState({ confirm: 'aurey' }),
      askReset: () => self.setState({ confirm: 'reset' }),
      closeConfirm: () => self.setState({ confirm: null }),
      confirm: () => { const k = self.state.confirm; self.setState({ confirm: null }); flash(COPY[k || 'aurey'].done); },
      cTitle: c.t, cBody: c.b, cBtn: c.btn,
      cT: open ? 'translateY(0)' : 'translateY(105%)',
      cPE: open ? 'auto' : 'none',
      scrimOp: open ? 1 : 0,
      toast: st.toast,
      toastOp: st.toastOn ? 1 : 0,
      toastT: st.toastOn ? 'translateY(0)' : 'translateY(-12px)',
    };
  }
}
```
