import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DETAIL_HEADER_TOP_OFFSET, DetailScaffold } from '@/components/layout/detail-scaffold';
import { Button } from '@/components/ui/button';
import { HeroHeader } from '@/components/ui/hero';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { hasMaterialsConsent, setMaterialsConsent } from '@/features/openrouter/ai-consent';
import { AIPanel as Panel } from '@/features/openrouter/ai-panel';
import { exchangeCodeForKey, normalizePastedCode } from '@/features/openrouter/openrouter-auth';
import { createPkcePair, openForPastedCode, type PkcePair } from '@/features/openrouter/openrouter-connect';
import { OpenRouterError } from '@/features/openrouter/openrouter-errors';
import { fetchFreeRequestsToday, type FreeRequestsToday } from '@/features/openrouter/openrouter-key-info';
import {
  deleteOpenRouterKey,
  loadOpenRouterKey,
  maskKey,
  saveOpenRouterKey,
} from '@/features/openrouter/openrouter-key-store';
import { useTheme } from '@/hooks/use-theme';

/**
 * «AI gratuita»: the student links their own OpenRouter account (OAuth with PKCE, in the documented flow
 * where OpenRouter shows a code to paste back) and decides whether the AI may read their study materials.
 * Every AI feature of Examly then runs on free models, on the student's own free allowance.
 */

type Busy = 'open' | 'exchange' | 'disconnect' | null;
type Failure = { message: string; detail: string | null };

const CODE_HINT =
  'OpenRouter lo mostra dopo l’autorizzazione. Incollalo entro 10 minuti, senza chiudere questa schermata.';

function failureOf(caught: unknown): Failure {
  if (caught instanceof OpenRouterError) return { message: caught.message, detail: caught.detail };
  return { message: caught instanceof Error ? caught.message : 'Errore sconosciuto.', detail: null };
}

export default function FreeAIScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [key, setKey] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [quota, setQuota] = useState<FreeRequestsToday | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [pending, setPending] = useState<PkcePair | null>(null);
  const [pasted, setPasted] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([loadOpenRouterKey(), hasMaterialsConsent()]).then(([stored, consented]) => {
      if (!alive) return;
      setKey(stored);
      setConsent(consented);
      setChecked(true);
      if (!stored) return;
      void fetchFreeRequestsToday(stored).then(
        (counter) => {
          if (alive) setQuota(counter);
        },
        () => undefined,
      );
    });
    return () => {
      alive = false;
    };
  }, []);

  const title = { ...theme.typeV2.rowTitle, color: theme.colors.text };
  const muted = { ...theme.typeV2.bodySmall, color: theme.colors.textMuted };
  const openLabel =
    busy === 'open' ? 'OpenRouter è aperto…' : pending ? 'Riapri OpenRouter' : 'Collega OpenRouter';

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setFailure(null);
    try {
      await action();
    } catch (caught) {
      setFailure(failureOf(caught));
    } finally {
      setBusy(null);
    }
  };

  const openForCode = () =>
    run('open', async () => {
      setNote(null);
      const pair = await createPkcePair();
      setPending(pair);
      await openForPastedCode(pair);
    });

  const submitPasted = () =>
    run('exchange', async () => {
      const code = normalizePastedCode(pasted);
      if (!pending || !code) {
        throw new Error('Incolla il codice che OpenRouter mostra dopo l’autorizzazione.');
      }
      const newKey = await exchangeCodeForKey(code, pending.verifier);
      await saveOpenRouterKey(newKey);
      setKey(newKey);
      setPending(null);
      setPasted('');
      setNote('Account collegato: ora l’AI di Examly usa i modelli gratuiti del tuo account.');
      void fetchFreeRequestsToday(newKey).then(setQuota, () => setQuota(null));
    });

  const disconnect = () =>
    run('disconnect', async () => {
      await deleteOpenRouterKey();
      setKey(null);
      setQuota(null);
      setNote(
        'Chiave cancellata dal telefono. Per revocarla del tutto, eliminala nel tuo account OpenRouter.',
      );
    });

  const toggleConsent = (value: boolean) => {
    setConsent(value);
    void setMaterialsConsent(value).catch(() => setConsent(!value));
  };

  return (
    <DetailScaffold overHeader>
      <HeroHeader
        scene
        style={{
          paddingTop: insets.top + DETAIL_HEADER_TOP_OFFSET,
          paddingHorizontal: 20,
          paddingBottom: 24,
          gap: 2,
        }}>
        <Text accessibilityRole="header" style={{ ...theme.typeV2.settingsTitle, color: theme.hero.on }}>
          AI gratuita
        </Text>
        <Text style={{ ...theme.typeV2.bodySmall, color: theme.hero.onMuted }}>
          Il tuo account OpenRouter, solo modelli gratuiti
        </Text>
      </HeroHeader>

      <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: insets.bottom + 32, gap: 16 }}>
        <Panel>
          <Text style={title}>Come funziona</Text>
          <Text style={muted}>
            Aurey, i quiz, il piano e i materiali usano modelli AI gratuiti tramite il tuo account OpenRouter.
            Ogni richiesta conta tra le richieste gratuite del tuo account.
          </Text>
          <Text style={muted}>
            La chiave resta solo nel portachiavi di questo telefono. Il server di Examly la usa per la singola
            richiesta e non la conserva.
          </Text>
        </Panel>

        <Panel>
          <Text style={title}>Account OpenRouter</Text>
          <Text style={muted}>
            {!checked ? 'Controllo…' : key ? `Collegato · chiave ${maskKey(key)}` : 'Non collegato'}
          </Text>
          {key && quota ? (
            <Text style={muted}>
              Richieste gratuite oggi: {quota.used} su {quota.limit}, ne restano {quota.remaining}
            </Text>
          ) : null}
          {key ? (
            <Button
              variant="text"
              label={busy === 'disconnect' ? 'Scollego…' : 'Scollega l’account'}
              disabled={busy !== null}
              onPress={() => void disconnect()}
            />
          ) : (
            <View style={{ gap: 10 }}>
              <Button
                variant={pending ? 'secondary' : 'primary'}
                label={openLabel}
                disabled={busy !== null || !checked}
                onPress={() => void openForCode()}
              />
              {pending ? (
                <>
                  <TextField
                    label="Codice di OpenRouter"
                    hint={CODE_HINT}
                    value={pasted}
                    onChangeText={setPasted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Button
                    label={busy === 'exchange' ? 'Verifico il codice…' : 'Usa il codice'}
                    disabled={busy !== null || !pasted.trim()}
                    onPress={() => void submitPasted()}
                  />
                </>
              ) : null}
            </View>
          )}
        </Panel>

        <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ ...title, flex: 1 }}>Lascia leggere i materiali all’AI</Text>
            <Toggle
              value={consent}
              onValueChange={toggleConsent}
              disabled={!checked}
              accessibilityLabel="Lascia leggere i materiali all’AI"
            />
          </View>
          <Text style={muted}>
            Con i modelli gratuiti, alcuni fornitori possono usare i testi ricevuti per addestrare i loro
            modelli. Se lo attivi, i materiali e i programmi d’esame che aggiungi vengono inviati all’AI
            tramite OpenRouter.
          </Text>
          <Text style={muted}>
            Puoi escludere questi fornitori nelle impostazioni privacy del tuo account OpenRouter, ma alcuni
            modelli gratuiti potrebbero non essere più disponibili.
          </Text>
        </Panel>

        {note ? <Text style={muted}>{note}</Text> : null}

        {failure ? (
          <View style={{ gap: 4 }}>
            <Text
              accessibilityLiveRegion="polite"
              style={{ ...theme.typeV2.bodySmall, color: theme.colors.danger }}>
              {failure.message}
            </Text>
            {failure.detail ? <Text style={muted}>OpenRouter: «{failure.detail}»</Text> : null}
          </View>
        ) : null}
      </View>
    </DetailScaffold>
  );
}
