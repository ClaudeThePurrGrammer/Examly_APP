import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { SceneState } from '@/components/ui/scene-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TactileButton } from '@/components/ui/tactile';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { AureyPrompt, FlowDone, FlowStatus } from '@/features/flow/flow-parts';
import { FlowFooter, FlowShell } from '@/features/flow/flow-shell';
import { DIFFICULTY_LABELS } from '@/features/materials/materials-copy';
import { SourcePicker } from '@/features/materials/source-picker';
import { formatHours, summarizeWorkload, workloadMessage } from '@/features/program/workload';
import { useTheme } from '@/hooks/use-theme';
import {
  ConvertError,
  convertToMarkdown,
  parseSyllabus,
  type ConvertSource,
  type SyllabusItem,
} from '@/services/material-convert.service';
import { getPreferences } from '@/services/preferences.service';
import { applyProgramTopics, getProgram, saveProgram, type ExamProgram } from '@/services/program.service';
import { getExams } from '@/services/semester.service';
import type { Exam, StudyPreferences } from '@/types';
import { daysUntil } from '@/utils/date';

type Mode = 'input' | 'working' | 'review' | 'done';
type Row = SyllabusItem & { on: boolean };
type Screen = 'loading' | 'choose' | 'paste' | 'working' | 'review' | 'done';

const MIN_PASTE_CHARS = 30;

/** How far along the bar is on each screen, and which of the four steps that is. */
const PROGRESS: Record<Screen, { value: number; step: number }> = {
  loading: { value: 0.05, step: 1 },
  choose: { value: 0.12, step: 1 },
  paste: { value: 0.2, step: 1 },
  working: { value: 0.4, step: 2 },
  review: { value: 0.72, step: 3 },
  done: { value: 1, step: 4 },
};

/**
 * Programma del corso, as four steps: choose where it comes from, wait while Aurey reads it, check the topics
 * she found, done. Opened with `required=1` right after an exam is created, it cannot be left until the topics
 * exist (or a failed attempt lets the student leave on purpose): an exam needs its programme.
 */
export default function ProgramScreen() {
  const theme = useTheme();
  const { examId, required: requiredParam } = useLocalSearchParams<{ examId: string; required?: string }>();
  const required = requiredParam === '1';

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<Exam | null>(null);
  const [prefs, setPrefs] = useState<StudyPreferences | null>(null);
  const [saved, setSaved] = useState<ExamProgram | null>(null);

  const [mode, setMode] = useState<Mode>('input');
  const [step, setStep] = useState('');
  const [pasted, setPasted] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [result, setResult] = useState<{ added: number; replaced: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaveAsk, setLeaveAsk] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [exams, preferences, program] = await Promise.all([
        getExams(),
        getPreferences(),
        examId ? getProgram(examId) : Promise.resolve(undefined),
      ]);
      if (!active) return;
      setExam(exams.find((candidate) => candidate.id === examId) ?? null);
      setPrefs(preferences);
      setSaved(program ?? null);
      setLoading(false);
    })().catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [examId]);

  // A required step cannot be swiped or backed out of until the topics exist.
  const locked = required && mode !== 'done';
  useFocusEffect(
    useCallback(() => {
      if (!locked) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, [locked]),
  );

  const daysLeft = exam ? daysUntil(exam.date) : null;
  const hoursPerWeek = prefs ? (prefs.dailyMinutes / 60) * Math.max(1, prefs.preferredDays.length) : null;

  /** Markdown → topics with hours. Shared by a fresh source and by "analizza di nuovo" on the saved one. */
  const analyze = useCallback(
    async (markdown: string) => {
      if (!exam) return;
      setStep('Estraggo gli argomenti…');
      const items = await parseSyllabus({ markdown, examTitle: exam.name, daysLeft, hoursPerWeek });
      setRows(items.map((item) => ({ ...item, on: true })));
      setMode('review');
    },
    [exam, daysLeft, hoursPerWeek],
  );

  const run = useCallback(
    async (source: ConvertSource) => {
      if (!examId || mode === 'working') return;
      setProblem(null);
      setMode('working');
      try {
        setStep('Converto in Markdown…');
        const converted = await convertToMarkdown(source);
        await saveProgram(examId, { markdown: converted.markdown, sourceName: converted.sourceName });
        setSaved({
          markdown: converted.markdown,
          sourceName: converted.sourceName,
          updatedAt: new Date().toISOString(),
        });
        await analyze(converted.markdown);
      } catch (error) {
        setProblem(
          error instanceof ConvertError ? error.message : 'Non sono riuscito a leggere il programma.',
        );
        setMode('input');
      }
    },
    [examId, mode, analyze],
  );

  const reanalyzeSaved = async () => {
    if (!saved || mode === 'working') return;
    setProblem(null);
    setMode('working');
    try {
      await analyze(saved.markdown);
    } catch (error) {
      setProblem(error instanceof ConvertError ? error.message : 'Non sono riuscito a leggere il programma.');
      setMode('input');
    }
  };

  const pastedLength = pasted.trim().length;
  const pasteReady = pastedLength >= MIN_PASTE_CHARS;

  const readPasted = () => {
    if (!pasteReady) {
      setProblem('Incolla almeno qualche riga del programma.');
      return;
    }
    void run({ kind: 'text', text: pasted });
  };

  const chosen = useMemo(() => rows.filter((row) => row.on), [rows]);
  const totalHours = chosen.reduce((sum, row) => sum + row.estimatedHours, 0);
  const workload = useMemo(
    () =>
      summarizeWorkload({
        totalHours,
        daysLeft,
        dailyMinutes: prefs?.dailyMinutes ?? 0,
        studyDaysPerWeek: prefs?.preferredDays.length || 5,
      }),
    [totalHours, daysLeft, prefs],
  );

  const create = async () => {
    if (!examId || saving || chosen.length === 0) return;
    setSaving(true);
    setProblem(null);
    try {
      setResult(await applyProgramTopics(examId, chosen));
      setMode('done');
    } catch {
      setProblem('Non sono riuscito a salvare gli argomenti. Riprova.');
    } finally {
      setSaving(false);
    }
  };

  const goToExam = () => {
    if (required && examId) router.replace({ pathname: '/exam/[examId]', params: { examId } });
    else router.back();
  };

  if (!loading && !exam) return <SceneState kind="notFound" subject="Esame" />;

  const screen: Screen = loading ? 'loading' : mode === 'input' ? (pasteOpen ? 'paste' : 'choose') : mode;
  const { value: progress, step: stepNumber } = PROGRESS[screen];

  const footer =
    screen === 'paste' ? (
      <FlowFooter key="paste">
        <TactileButton
          label="Leggi il programma"
          icon="sparkle"
          disabled={!pasteReady}
          onPress={readPasted}
        />
        <Button label="Scegli un’altra fonte" variant="text" onPress={() => setPasteOpen(false)} />
      </FlowFooter>
    ) : screen === 'review' ? (
      <FlowFooter key="review">
        <TactileButton
          label={
            saving ? 'Salvo…' : chosen.length === 1 ? 'Crea 1 argomento' : `Crea ${chosen.length} argomenti`
          }
          disabled={saving || chosen.length === 0}
          onPress={create}
        />
        <Button
          label="Scegli un altro programma"
          variant="text"
          onPress={() => {
            setPasteOpen(false);
            setMode('input');
          }}
        />
      </FlowFooter>
    ) : screen === 'done' ? (
      <FlowFooter
        key="done"
        tone="good"
        title="Percorso pronto"
        message="Ora puoi costruire il piano di studio: userà le ore di ogni argomento per dare più spazio a quelli pesanti.">
        <TactileButton
          label="Costruisci piano di studio"
          icon="plan"
          onPress={() => router.replace({ pathname: '/planner', params: { examId } })}
        />
        <Button label={required ? 'Vai all’esame' : 'Torna all’esame'} variant="text" onPress={goToExam} />
      </FlowFooter>
    ) : undefined;

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !locked }} />
      <FlowShell
        progress={progress}
        progressLabel={`Passo ${stepNumber} di 4`}
        stepKey={screen}
        hideClose={locked}
        onClose={() => router.back()}
        footer={footer}>
        {screen === 'loading' ? (
          <View style={{ gap: 10 }}>
            <Skeleton height={56} radius={theme.radius.md} />
            <Skeleton height={12} width="92%" radius={6} />
            <Skeleton height={12} radius={6} />
          </View>
        ) : null}

        {screen === 'choose' ? (
          <>
            <AureyPrompt>Da dove prendo il programma del corso?</AureyPrompt>
            <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}>
              {required
                ? `Ultimo passo per ${exam?.name ?? 'il tuo esame'}: dal programma, o dai tuoi appunti, costruisco il percorso con argomenti, ordine e ore.`
                : 'Lo divido in argomenti, stimo le ore di ciascuno e le confronto con il tempo che hai prima dell’esame.'}
            </Text>

            <SourcePicker
              disabled={saving}
              onSource={(source) => void run(source)}
              onProblem={setProblem}
              onPaste={() => {
                setProblem(null);
                setPasteOpen(true);
              }}
            />

            {saved ? (
              <Card v2 style={{ paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}>
                <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>
                  Programma già salvato
                </Text>
                <Text numberOfLines={2} style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>
                  {saved.sourceName ? `${saved.sourceName} · ` : ''}
                  {saved.markdown.replace(/\s+/g, ' ').slice(0, 120)}
                </Text>
                <TactileButton
                  tone="tile"
                  size="regular"
                  label="Analizza di nuovo"
                  onPress={reanalyzeSaved}
                />
              </Card>
            ) : null}

            {problem ? (
              <Text accessibilityRole="alert" style={{ ...theme.typeV2.footnote, color: theme.colors.warm }}>
                {problem}
              </Text>
            ) : null}
            {required && problem ? (
              <Button label="Lo faccio più tardi" variant="text" onPress={() => setLeaveAsk(true)} />
            ) : null}

            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
              Prima di salvare vedrai l’elenco degli argomenti e potrai togliere quelli che non vuoi.
            </Text>
          </>
        ) : null}

        {screen === 'paste' ? (
          <>
            <AureyPrompt>Incolla l’elenco degli argomenti del corso</AureyPrompt>
            <TextField
              label="Programma"
              placeholder="Incolla qui l’elenco degli argomenti del corso…"
              value={pasted}
              onChangeText={(value) => {
                setPasted(value);
                setProblem(null);
              }}
              multiline
              textAlignVertical="top"
              inputStyle={{ minHeight: 180 }}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={{
                ...theme.typeV2.footnote,
                color: problem
                  ? theme.colors.warm
                  : pasteReady
                    ? theme.colors.accent
                    : theme.colors.textSubtle,
              }}>
              {problem ??
                (pasteReady
                  ? 'Pronto: Aurey può leggerlo.'
                  : `Ancora ${MIN_PASTE_CHARS - pastedLength} caratteri e Aurey può leggerlo.`)}
            </Text>
          </>
        ) : null}

        {screen === 'working' ? <FlowStatus title="Sto leggendo il programma" message={step} /> : null}

        {screen === 'review' ? (
          <>
            <AureyPrompt>
              {rows.length === 1 ? 'Ho trovato 1 argomento' : `Ho trovato ${rows.length} argomenti`}
            </AureyPrompt>

            <Card v2 style={{ paddingVertical: 16, paddingHorizontal: 18, gap: 6 }}>
              <Text style={{ ...theme.typeV2.metric, color: theme.colors.text }}>
                {formatHours(workload.totalHours)} di studio
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  ...theme.typeV2.bodySmall,
                  color: workload.balance === 'short' ? theme.colors.warm : theme.colors.textMuted,
                }}>
                {workloadMessage(workload, daysLeft)}
              </Text>
              <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
                Il calcolo presume che tutto il tuo tempo vada a questo esame.
              </Text>
            </Card>

            <Text
              style={{
                ...theme.typeV2.sectionLabel,
                color: theme.colors.textMuted,
                textTransform: 'uppercase',
              }}>
              Argomenti scelti ({chosen.length} di {rows.length})
            </Text>
            <Card v2 padded={false} style={{ overflow: 'hidden' }}>
              {rows.map((row, index) => (
                <View
                  key={`${row.title}-${index}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                    borderTopColor: theme.colors.separator,
                    opacity: row.on ? 1 : 0.5,
                  }}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>{row.title}</Text>
                    <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>
                      {formatHours(row.estimatedHours)} · {DIFFICULTY_LABELS[row.difficulty - 1]}
                    </Text>
                  </View>
                  <Toggle
                    value={row.on}
                    accessibilityLabel={`Includi ${row.title}`}
                    onValueChange={(next) =>
                      setRows((current) => current.map((r, i) => (i === index ? { ...r, on: next } : r)))
                    }
                  />
                </View>
              ))}
            </Card>
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
              Gli argomenti generici che Examly aveva creato (Fondamenti, Esercitazioni…) vengono sostituiti
              se non li hai ancora usati.
            </Text>
            {problem ? (
              <Text accessibilityRole="alert" style={{ ...theme.typeV2.footnote, color: theme.colors.warm }}>
                {problem}
              </Text>
            ) : null}
          </>
        ) : null}

        {screen === 'done' && result ? (
          <FlowDone
            title={result.added === 1 ? '1 argomento aggiunto' : `${result.added} argomenti aggiunti`}
            description={
              result.replaced > 0
                ? 'Hanno preso il posto degli argomenti generici: il percorso è fatto con il tuo programma.'
                : 'Il percorso ora segue il tuo programma.'
            }
            stats={[
              { label: 'Argomenti', value: String(result.added) },
              { label: 'Studio', value: formatHours(workload.totalHours) },
            ]}
          />
        ) : null}
      </FlowShell>

      <ConfirmSheet
        visible={leaveAsk}
        onClose={() => setLeaveAsk(false)}
        title="Uscire senza il programma?"
        description="Finché non lo carichi, l’esame resta con argomenti segnaposto e non puoi studiare né costruire il piano. Potrai caricarlo dalla pagina dell’esame."
        confirmLabel="Esci senza programma"
        cancelLabel="Resta qui"
        onConfirm={goToExam}
      />
    </>
  );
}
