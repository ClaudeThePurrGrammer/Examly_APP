# Decisioni del revamp v2

Regola guida del proprietario (2026-10-08): **la v2 si implementa così com'è nell'artifact**.
Dove la v2 contraddice CLAUDE.md, vince CLAUDE.md (contrasto, motion, Expo Go).

## Prese (il proprietario può ribaltarle)

| # | Tema | Decisione | Perché |
|---|------|-----------|--------|
| 1 | Testo secondario bianco sul verde | opacità 0,86 (non 0,78/0,72); nella fascia alta delle scene a tutto verde (sotto l'alone, #23805a) solo testo grande (≥ 24 px) o bianco pieno | CLAUDE.md: testi ≥ 4,5:1; a 0,78 si scende a 4,42, sotto l'alone anche il bianco pieno fa 3,92 |
| 2 | Palette scura | quella della v2 (sfondo #0c1310, schede #17211c, testo #e9f1ec, accent #5fc795) con le correzioni di contrasto di DESIGN-SPEC §6 (muted #1d2924, textSubtle #8a9a92); i bottoni verdi pieni restano #1e6f4c (`accentFill`) | v2 così com'è + 4,5:1 |
| 3 | Riquadri data degli esami (Home e Esami) | verdi neutri, warm solo se l'esame è in ritardo (regola di `exam-pace.ts`) | nota v2 Esami: "il colore dice lo stato e non il corso" |
| 4 | Raggio dei fogli dal basso | 28 | valore della v2 |
| 5 | FadeIn | timing 560 ms, curva out della v2, al posto della molla | v2 così com'è; vale per tutte le schermate |
| 6 | Home | v2 identica: hero con conto alla rovescia, bento Serie / Oggi / Materiali, Prossimi esami. Il piano di oggi con i chip esce dalla Home | v2 così com'è |
| 7 | Ingresso al Planner | il tocco sul bento "Oggi" apre `/planner` | la nota Planner dice "si apre dalla Home" e la Home v2 non ha altro ingresso |
| 8 | Serie di studio | sì: giorni consecutivi con almeno una sessione completata, calcolati nel fuso del telefono | v2; supera il vecchio "never a streak" |
| 9 | "Oggi 3 h 10 min" | minuti del piano di oggi calcolato (la stessa fonte che usava la vecchia Home per i chip), sotto "N sessioni pianificate" = numero di attività del piano | corretta: le sessioni salvate esistono solo dopo "Studia", contarle darebbe quasi sempre 0 |
| 10 | CFU | si mostrano solo se l'esame li ha (`Exam.credits`); il modulo Aggiungi esame resta come nella v2 (nome, data, corso) | v2 così com'è; niente campo nuovo nel form |
| 11 | Materiali | da questa ondata il materiale analizzato si salva in locale; il bento conta i materiali con `organizedAt` vuoto ("da riordinare") | serve alla Home; lo schema DB lo prevede già |
| 12 | Difficoltà materiale | 1–5 ovunque (TS, DB, UI) | v2 e schema DB |
| 13 | Tab bar | come nella v2: sole icone, pillola, orb di Aurey da 62 px accanto | v2 così com'è |
| 14 | Test | jest-expo, solo funzioni pure (niente test di rendering per ora) | logica di ritmo, quiz, piano, serie |

## Aperte (servono al proprietario, non bloccano l'ondata 1)

- Padronanza: il quiz pesa per N/8 (`quiz-scoring.ts`, v2) mentre `server/lib/aurey/app-guide.md` dice "il quiz diventa la padronanza"; la valutazione 1–5 della Sessione muove la padronanza? (si decide all'ondata Sessione)
- Database (DATABASE.md §decisioni): account obbligatorio o anonimo; offline-first o diretto; limite messaggi per account o per installId; file dei materiali su Storage; conservazione delle chat di Aurey.
