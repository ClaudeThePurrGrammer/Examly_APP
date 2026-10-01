import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { SectionHeader } from '@/components/ui/section-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon } from '@/components/ui/icon';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { getAIService, type MaterialAnalysis } from '@/services/AIService';

const DIFFICULTY_LABELS = ['Introduttivo', 'Facile', 'Intermedio', 'Avanzato', 'Molto avanzato'];

export default function MaterialsScreen() {
  const theme = useTheme();

  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MaterialAnalysis | null>(null);

  const analyze = async () => {
    if (text.trim().length < 20) {
      setError('Incolla almeno qualche riga di testo da analizzare.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const analysis = await getAIService().analyzeMaterial({ text });
      setResult(analysis);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Assistente non disponibile al momento: riprova tra poco.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    // The text area is tall and the "Analizza" button sits under it, so the
    // keyboard would cover the button. Shrinking the whole screen keeps it
    // reachable without moving it into a floating bar.
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScreenScaffold title="Materiale di studio" showsBackButton>
      <FadeIn style={{ gap: theme.spacing.sm }}>
        <Text variant="body" tone="muted">
          Incolla appunti, uno stralcio di slide o di un capitolo: Examly ne estrae un riassunto,
          gli argomenti chiave e una stima della difficoltà.
        </Text>
        <Text variant="caption" tone="subtle">
          Per ora funziona su testo incollato — il caricamento di PDF e immagini è previsto per
          una fase successiva.
        </Text>
      </FadeIn>

      <FadeIn delay={50} style={{ gap: theme.spacing.md }}>
        <TextField
          label="Materiale"
          placeholder="Incolla qui il testo da analizzare…"
          value={text}
          onChangeText={setText}
          multiline
          numberOfLines={8}
          textAlignVertical="top"
          inputStyle={{ minHeight: 160 }}
        />
        <Button label={loading ? 'Analizzo…' : 'Analizza'} icon="sparkle" disabled={loading} onPress={analyze} />
      </FadeIn>

      {loading ? <LoadingState label="Leggo il materiale…" fill={false} /> : null}

      {error && !loading ? (
        <ErrorState title="Analisi non disponibile" description={error} onRetry={analyze} />
      ) : null}

      {result && !loading ? (
        <FadeIn style={{ gap: theme.spacing.lg }}>
          <View style={{ gap: theme.spacing.md }}>
            <SectionHeader icon="copy" title="Riassunto" />
            <Card>
              <Text variant="body">{result.summary}</Text>
            </Card>
          </View>

          {result.suggestedTopics.length > 0 ? (
            <View style={{ gap: theme.spacing.md }}>
              <SectionHeader icon="topic" title="Argomenti chiave" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                {result.suggestedTopics.map((topic) => (
                  <Badge key={topic} label={topic} tone="accent" />
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <Icon name="progress" size={18} color={theme.colors.textSubtle} />
            <Text variant="body" tone="muted" style={{ flex: 1 }}>
              Difficoltà stimata
            </Text>
            <Text variant="bodyMedium">{DIFFICULTY_LABELS[result.estimatedDifficulty] ?? '—'}</Text>
          </View>
        </FadeIn>
      ) : null}
      </ScreenScaffold>
    </KeyboardAvoidingView>
  );
}
