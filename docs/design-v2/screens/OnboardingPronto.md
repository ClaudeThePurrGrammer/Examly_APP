# Schermata: Onboarding · Pronto (esempio)

Tavola `OnboardingPronto.dc.html` dell artifact Examly Preview (design v2, tema chiaro, 390x844).

## Collega a

- [OnboardingAurey](OnboardingAurey.md)
- [Home2](Home2.md)

## Testi visibili

- Passo 5 di 5
- Sei pronto
- Examly trasformerà il tuo semestre in un piano chiaro ogni giorno.
- Semestre
- Semestre di esempio
- Tempo al giorno
- 2h
- Giorni
- Lun · Mar · Mer · Gio · Ven
- DATI DI ESEMPIO
- Non hai aggiunto corsi: partiamo da un semestre dimostrativo. Potrai sostituirlo con i tuoi esami quando vuoi.
- Aurey ti aiuta su materie e app, quando vuoi.
- {{ ctaText }}
- Il tuo piano è pronto
- Da oggi ogni mattina saprai cosa studiare e quando.
- Apri Examly

## Logica e dati di esempio

```js
class Component extends DCLogic {
  state = { saving: false, done: false };
  renderVals() {
    const self = this, s = this.state;
    return {
      saving: s.saving, done: s.done,
      ctaText: s.saving ? 'Sto costruendo il piano…' : 'Costruisci il mio piano',
      build: () => {
        if (s.saving) return;
        self.setState({ saving: true });
        setTimeout(() => self.setState({ done: true }), 1600);
      },
    };
  }
}
```
