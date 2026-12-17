import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressBar } from '@/components/ui/progress-bar';
import { TactileButton } from '@/components/ui/tactile';
import { Text } from '@/components/ui/text';
import { AureyPrompt, FlowStatus } from '@/features/flow/flow-parts';
import { FlowFooter, FlowShell } from '@/features/flow/flow-shell';
import {
  DIFFICULTY_LABELS,
  MIN_CHARS,
  SAMPLE_TEXT,
  counterLabel,
  materialPreview,
  materialTitle,
} from '@/features/materials/materials-copy';
import { ScanBeam } from '@/features/materials/scan-beam';
import { FORMAT_LABEL } from '@/features/materials/source-formats';
import { SourcePicker } from '@/features/materials/source-picker';
import { useTheme } from '@/hooks/use-theme';
import { getAIService, type MaterialAnalysis } from '@/services/AIService';
import { ConvertError, convertToMarkdown, type ConvertSource } from '@/services/material-convert.service';
import { addMaterial, getMaterialsForExam, updateMaterial } from '@/services/materials.service';
import type { Material, MaterialFormat } from '@/types';

type Phase = 'idle' | 'loading' | 'result' | 'error';
/** Where the student is in the flow: pick a source, (wait for the conversion), check the text, (wait), result. */
type Stage = 'choose' | 'converting' | 'check' | 'analyzing' | 'result';

const TEXT_BOX_HEIGHT = 220;
const COUNTER_HEIGHT = 40;

const PROGRESS: Record<Stage, { value: number; step: number }> = {
  choose: { value: 0.1, step: 1 },
  converting: { value: 0.3, step: 1 },
  check: { value: 0.5, step: 2 },
  analyzing: { value: 0.8, step: 2 },
  result: { value: 1, step: 3 },
};

/**
 * Materiale di studio, as three steps: choose where it comes from, check the text Aurey will read, see what she
 * understood. The conversion and the analysis keep the logic they always had; only the way through them changed.
 */
export default function MaterialsScreen() {
  const theme = useTheme();
  // Set by the exam / topic screens that open this one; with a context the material is
  // saved as "riordinato" (see materials.service).
  const { examId, topicId } = useLocalSearchParams<{ examId?: string; topicId?: string }>();

  const [text, setText] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [focused, setFocused] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [result, setResult] = useState<MaterialAnalysis | null>(null);
  const [analyzedText, setAnalyzedText] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  // Where the text in the box came from, when it was converted from a file, photo or link.
  const [origin, setOrigin] = useState<{ format: MaterialFormat; sourceName?: string } | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertProblem, setConvertProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<Material[]>([]);

  // One Material per result: the id lives here (not in state) so a retry or a re-analysis of
  // the same text updates the saved row instead of adding a duplicate. `savingRef` stops two
  // overlapping saves from both seeing "no id yet" and both adding.
  const materialIdRef = useRef<string | null>(null);
  const savingRef = useRef(false);

  const trimmedLength = text.trim().length;
  const ready = trimmedLength >= MIN_CHARS;
  const showBox = pasteOpen || text.length > 0;
  const analyzing = phase === 'loading';
  const loading = analyzing || converting;

  // What this exam already has, so the page shows what is loaded and not only the next addition.
  // Read when the page gains focus, and again by `persist` right after a save.
  const refreshSaved = useCallback(() => {
    if (!examId) return;
    getMaterialsForExam(examId)
      .then(setSaved)
      .catch(() => undefined);
  }, [examId]);

  useFocusEffect(
    useCallback(() => {
      if (!examId) return;
      let active = true;
      getMaterialsForExam(examId)
        .then((list) => active && setSaved(list))
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, [examId]),
  );

  /** A file, photo or link becomes Markdown and lands in the box, where the student can still edit it. */
  const onSource = async (source: ConvertSource) => {
    if (loading) return;
    setConvertProblem(null);
    setConverting(true);
    try {
      const converted = await convertToMarkdown(source);
      // A new source is a new material, not an update of the one saved before.
      materialIdRef.current = null;
      setOrigin({ format: converted.format, sourceName: converted.sourceName });
      setText(converted.markdown);
    } catch (error) {
      setConvertProblem(
        error instanceof ConvertError ? error.message : 'Non sono riuscito a leggere il materiale.',
      );
    } finally {
      setConverting(false);
    }
  };

  /** Saves (first time) or updates (afterwards) the material; never throws, never blocks the result. */
  const persist = async (source: string, analysis: MaterialAnalysis) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const fields = {
        title: materialTitle(source),
        sourceText: source,
        format: origin?.format ?? ('text' as const),
        sourceName: origin?.sourceName,
        analysis,
        examId,
        topicId,
      };
      const updated = materialIdRef.current ? await updateMaterial(materialIdRef.current, fields) : undefined;
      if (!updated) {
        // First save, or the row was deleted meanwhile: add a fresh one.
        materialIdRef.current = (await addMaterial(fields)).id;
      }
      setSaveFailed(false);
      refreshSaved();
    } catch {
      setSaveFailed(true);
    } finally {
      savingRef.current = false;
    }
  };

  const analyze = async () => {
    if (loading || !ready) return;
    const source = text;
    setSaveFailed(false);
    setPhase('loading');
    let analysis: MaterialAnalysis;
    try {
      analysis = await getAIService().analyzeMaterial({ text: source });
    } catch {
      setPhase('error');
      return;
    }
    // The result is shown first; saving is separate so a storage failure never hides it.
    setResult(analysis);
    setAnalyzedText(source);
    setPhase('result');
    await persist(source, analysis);
  };

  const startOver = () => {
    materialIdRef.current = null;
    setOrigin(null);
    setConvertProblem(null);
    setText('');
    setPasteOpen(false);
    setResult(null);
    setAnalyzedText('');
    setSaveFailed(false);
    setPhase('idle');
  };

  // "Modifica" keeps the material id: the edited text, once analysed again, replaces the saved one.
  const edit = () => {
    setPhase('idle');
  };

  const useSample = () => {
    // The sample is a new material of its own, not a continuation of a converted file.
    materialIdRef.current = null;
    setOrigin(null);
    setText(SAMPLE_TEXT);
  };

  const showResult = phase === 'result' && result !== null;
  const stage: Stage = showResult
    ? 'result'
    : analyzing
      ? 'analyzing'
      : converting
        ? 'converting'
        : showBox
          ? 'check'
          : 'choose';
  // The text box stays where it is while it is being read: the same step, so it is not mounted again.
  const stepKey = stage === 'analyzing' ? 'check' : stage;
  const { value: progress, step } = PROGRESS[stage];

  let footer: ReactNode;
  if (stage === 'check' || stage === 'analyzing') {
    footer =
      phase === 'error' ? (
        <FlowFooter
          key="error"
          tone="problem"
          title="Analisi non riuscita"
          message="Non sono riuscito a completare l’analisi. Il testo è ancora qui: riprova tra poco.">
          <TactileButton label="Riprova" icon="sparkle" onPress={analyze} />
          <Button label="Modifica il testo" variant="text" onPress={edit} />
        </FlowFooter>
      ) : (
        <FlowFooter key="check">
          <TactileButton
            label={analyzing ? 'Analizzo…' : 'Analizza'}
            icon="sparkle"
            disabled={!ready || loading}
            onPress={analyze}
          />
          <Button label="Scegli un’altra fonte" variant="text" disabled={loading} onPress={startOver} />
        </FlowFooter>
      );
  } else if (stage === 'result') {
    footer = saveFailed ? (
      <FlowFooter
        key="result-problem"
        tone="problem"
        title="Materiale non salvato"
        message="Non comparirà tra i tuoi materiali da riordinare.">
        <TactileButton
          label="Riprova a salvare"
          onPress={() => {
            if (result) void persist(analyzedText, result);
          }}
        />
        <Button label="Fatto" variant="text" onPress={() => router.back()} />
      </FlowFooter>
    ) : (
      <FlowFooter
        key="result-good"
        tone="good"
        title="Materiale analizzato"
        message={examId ? 'Lo trovi tra i materiali di questo esame.' : undefined}>
        <TactileButton label="Fatto" onPress={() => router.back()} />
        <Button label="Aggiungi altro materiale" variant="text" onPress={startOver} />
      </FlowFooter>
    );
  }

  return (
    <FlowShell
      progress={progress}
      progressLabel={`Passo ${step} di 3`}
      stepKey={stepKey}
      onClose={() => router.back()}
      footer={footer}>
      {stage === 'choose' ? (
        <>
          <AureyPrompt>Che materiale vuoi aggiungere?</AureyPrompt>
          <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}>
            Lo trasformo in testo che Aurey può leggere e ne ricavo riassunto, argomenti chiave e difficoltà.
          </Text>

          <SourcePicker
            disabled={loading}
            onSource={(source) => void onSource(source)}
            onProblem={setConvertProblem}
            onPaste={() => {
              setConvertProblem(null);
              setPasteOpen(true);
            }}
          />
          {convertProblem ? (
            <Text accessibilityRole="alert" style={{ ...theme.typeV2.footnote, color: theme.colors.warm }}>
              {convertProblem}
            </Text>
          ) : null}

          {saved.length > 0 ? (
            <View style={{ gap: 10, paddingTop: 8 }}>
              <Text
                accessibilityRole="header"
                style={{ ...theme.typeV2.cardHeading, color: theme.colors.text }}>
                Già caricati per questo esame
              </Text>
              <Card v2 padded={false} style={{ overflow: 'hidden' }}>
                {saved.map((material, index) => (
                  <View
                    key={material.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                      borderTopColor: theme.colors.separator,
                    }}>
                    <Badge label={FORMAT_LABEL[material.format ?? 'text']} tone="accent" />
                    <Text
                      numberOfLines={1}
                      style={{ ...theme.typeV2.bodySmall, color: theme.colors.text, flex: 1 }}>
                      {material.title}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </>
      ) : null}

      {stage === 'converting' ? (
        <FlowStatus title="Sto leggendo la sorgente" message="La trasformo in testo che Aurey può leggere…" />
      ) : null}

      {stage === 'check' || stage === 'analyzing' ? (
        <>
          <AureyPrompt thinking={analyzing}>
            {analyzing
              ? 'Sto leggendo il materiale…'
              : origin
                ? 'Controlla il testo'
                : 'Incolla il testo da analizzare'}
          </AureyPrompt>
          {origin ? (
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>
              Convertito in Markdown da {FORMAT_LABEL[origin.format]}
              {origin.sourceName && origin.format !== 'text' ? ` · ${origin.sourceName}` : ''}. Puoi
              correggere il testo prima di analizzarlo.
            </Text>
          ) : null}

          <View
            style={{
              overflow: 'hidden',
              borderRadius: theme.radius.card,
              borderWidth: theme.borderWidth.thick,
              borderColor: focused ? theme.colors.accent : theme.tactile.tileEdge,
              backgroundColor: theme.colors.card,
            }}>
            <Text
              pointerEvents="none"
              style={{
                ...theme.typeV2.metaLabel,
                position: 'absolute',
                left: 16,
                top: 12,
                color: theme.colors.textMuted,
              }}>
              Materiale
            </Text>
            <TextInput
              accessibilityLabel="Materiale"
              placeholder="Incolla qui il testo da analizzare…"
              placeholderTextColor={theme.colors.textSubtle}
              selectionColor={theme.colors.accent}
              value={text}
              onChangeText={setText}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              editable={!loading}
              multiline
              textAlignVertical="top"
              style={{
                ...theme.typography.body,
                height: TEXT_BOX_HEIGHT,
                color: theme.colors.text,
                paddingTop: 34,
                paddingHorizontal: 16,
                paddingBottom: COUNTER_HEIGHT + 4,
                opacity: loading ? 0.6 : 1,
              }}
            />
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: COUNTER_HEIGHT,
                paddingHorizontal: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: theme.colors.card,
                borderTopWidth: theme.borderWidth.hairline,
                borderTopColor: theme.colors.border,
              }}>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  ...theme.typeV2.footnote,
                  fontVariant: ['tabular-nums'],
                  color: ready ? theme.colors.accent : theme.colors.textSubtle,
                }}>
                {counterLabel(trimmedLength)}
              </Text>
              <View style={{ width: 64 }}>
                <ProgressBar value={trimmedLength / MIN_CHARS} height={4} flat />
              </View>
            </View>
            {analyzing ? <ScanBeam /> : null}
          </View>

          {analyzing ? null : (
            <Button label="Prova con un esempio" variant="text" icon="sparkle" onPress={useSample} />
          )}
        </>
      ) : null}

      {stage === 'result' && result ? (
        <>
          <AureyPrompt>Ecco cosa ho capito</AureyPrompt>

          <Card
            v2
            padded={false}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              paddingLeft: 14,
              paddingRight: 12,
            }}>
            <IconTile name="copy" tone="neutral" size={40} radius={theme.radius.dateBox} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text
                style={{
                  ...theme.typeV2.sectionLabel,
                  color: theme.colors.textSubtle,
                  textTransform: 'uppercase',
                }}>
                Materiale analizzato
              </Text>
              <Text numberOfLines={1} style={{ ...theme.typeV2.body, color: theme.colors.text }}>
                {materialPreview(analyzedText)}
              </Text>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Modifica il testo"
              onPress={edit}
              style={{
                height: 36,
                paddingHorizontal: 14,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.accentMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text
                style={{
                  ...theme.typeV2.bodySmall,
                  fontFamily: theme.fontFamily.semibold,
                  color: theme.colors.accent,
                }}>
                Modifica
              </Text>
            </PressableScale>
          </Card>

          <View style={{ gap: 12 }}>
            <SectionTitle icon="copy" title="Riassunto" />
            <Card v2 style={{ paddingVertical: 16, paddingHorizontal: 18 }}>
              <Text style={{ ...theme.typeV2.lead, color: theme.colors.text }}>{result.summary}</Text>
            </Card>
          </View>

          {result.suggestedTopics.length > 0 ? (
            <View style={{ gap: 12 }}>
              <SectionTitle icon="topic" title="Argomenti chiave" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {result.suggestedTopics.map((topic) => (
                  <View
                    key={topic}
                    style={{
                      height: 34,
                      paddingHorizontal: 14,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.accentMuted,
                      justifyContent: 'center',
                    }}>
                    <Text
                      style={{
                        ...theme.typeV2.bodySmall,
                        fontFamily: theme.fontFamily.semibold,
                        color: theme.colors.accent,
                      }}>
                      {topic}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="progress" size={18} color={theme.colors.textSubtle} />
              <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted, flex: 1 }}>
                Difficoltà stimata
              </Text>
              <Text style={{ ...theme.typeV2.button, color: theme.colors.text }}>
                {DIFFICULTY_LABELS[result.estimatedDifficulty - 1] ?? '—'}
              </Text>
            </View>
            {/* Difficulty is 1–5, so the lit segments are the first `difficulty` ones. */}
            <View
              accessible
              accessibilityLabel={`Difficoltà ${result.estimatedDifficulty} su 5`}
              style={{ flexDirection: 'row', gap: 6 }}>
              {[0, 1, 2, 3, 4].map((index) => (
                <View
                  key={index}
                  style={{
                    flex: 1,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor:
                      index < result.estimatedDifficulty ? theme.colors.accentFill : theme.colors.border,
                  }}
                />
              ))}
            </View>
          </View>
        </>
      ) : null}
    </FlowShell>
  );
}

function SectionTitle({ icon, title }: { icon: IconName; title: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <IconTile name={icon} tone="accent" size={32} radius={10} />
      <Text accessibilityRole="header" style={{ ...theme.typeV2.cardHeading, color: theme.colors.text }}>
        {title}
      </Text>
    </View>
  );
}

function IconTile({
  name,
  tone,
  size,
  radius,
}: {
  name: IconName;
  tone: 'accent' | 'neutral';
  size: number;
  radius: number;
}) {
  const theme = useTheme();
  const accent = tone === 'accent';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: accent ? theme.colors.accentMuted : theme.colors.muted,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon
        name={name}
        size={accent ? 18 : 20}
        color={accent ? theme.colors.accent : theme.colors.textSubtle}
      />
    </View>
  );
}
