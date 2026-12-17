# Pagine artifact di riferimento (sola lettura)

Fonte di verita' visiva per il porting. Sono sorgenti `.dc.html`, non vanno eseguite: si leggono.
Aggiornate al 2026-10-10 (artifact v90). Non contengono i `Scuro-*`: la palette scura e' una decisione aperta (vedi PORTING-HANDOFF.md).

## Come leggere un file .dc.html
- `<helmet>`: CSS della pagina (valori esatti di px, colori, durate, curve). I colori sono gia' quelli dei token: `#fbfcfa` bg, `#10201a` ink, `#1e6f4c` accent, `#14513a` deep, `#4e6159` muted, `#626f69` subtle, `#9c4a24` warm.
- Template HTML con `{{buchi}}`, `<sc-if>` e `<sc-for>`: la struttura e i testi italiani esatti.
- `class Component extends DCLogic`: stato, timer, soglie e logica dell'interazione (ritardi, count-up, filtri, regole di stato).
- Non copiare l'HTML: tradurre in componenti RN con i token di `src/constants/theme.ts`.

## Mappa pagina -> schermata -> file del codice
| Pagina | Schermata | Codice |
|---|---|---|
| Home2, HomeErrore, HomeVuota | Home | `src/app/(tabs)/index.tsx` |
| Esami2, EsamiErrore, EsamiVuoto | Lista esami | `src/app/(tabs)/esami.tsx`, `next-exam-card.tsx`, `exam-list-row.tsx` |
| EsameDettaglio, EsameDettaglioVuoto | Dettaglio esame | `src/app/exam/[examId].tsx` |
| ArgomentoDettaglio, ArgomentoDettaglioVuoto | Dettaglio argomento | `src/app/topic/[topicId].tsx` |
| Calendario, CalendarioErrore | Calendario (Rotta) | `src/app/(tabs)/calendario.tsx`, `route-chart.tsx` |
| Agenda | Agenda | `src/app/agenda.tsx`, `agenda-timeline.tsx` |
| CalendarioEvento, CalendarioEventoLezione, CalendarioModifica* | Crea/modifica evento, caricamento | `src/app/calendar-event/*` |
| AggiungiEsame, AggiungiEsameNoCorsi, AggiungiCorso, AggiungiArgomento, AggiungiArgomentoVuoto, AggiungiPromemoria | Aggiungi | `src/app/add/*` |
| Sessione, SessioneAvvio, SessioneSposta | Sessione di studio | `src/app/session/*` |
| Pianificatore | Planner | `src/app/planner.tsx` |
| Quiz, QuizDomanda | Quiz | `src/app/quiz/[topicId].tsx` |
| Aurey, AureyErrore, AureyPersonalizza | Assistente e aspetto | `src/app/assistant.tsx`, `assistant-style.tsx` |
| Onboarding, OnboardingStudio, OnboardingSemestre, OnboardingAurey, OnboardingPronto, OnboardingProntoDati | Onboarding 5 passi | `src/app/onboarding/*` |
| Progressi, ProgressiErrore, ProgressiVuoto | Progressi | `src/app/(tabs)/progressi.tsx` |
| Profilo, ProfiloCaricamento | Profilo | `src/app/profile.tsx` |
| Impostazioni, ImpostazioniCaricamento | Impostazioni | `src/app/settings.tsx` |
| Materiali, MaterialiAnalisi, MaterialiRisultato, MaterialiErrore | Materiali | `src/app/materials.tsx` |

## Novita' rispetto a docs/design-v2/screens (export del 8 ott)
HomeErrore, HomeVuota, EsamiErrore, EsamiVuoto, CalendarioErrore, ProfiloCaricamento, ImpostazioniCaricamento, CalendarioModificaCaricamento; in Impostazioni la riga "Personalizza Aurey" (proposta nuova, non nel codice originale).

## Assenti di proposito
Stub da 4K gia' coperti da `SceneState` nel codice (AgendaErrore, ArgomentoErrore, ArgomentoNonTrovato, EsameErrore, EsameNonTrovato, PianificatoreErrore/Vuoto, ProfiloErrore, QuizErrore/NonTrovato, SessioneErrore/NonTrovata/Spostata), CalendarioEventoLezioneVuota e i Scuro-*.
