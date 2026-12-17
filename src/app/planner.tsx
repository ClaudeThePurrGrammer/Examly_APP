import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailScaffold, DETAIL_HEADER_TOP_OFFSET } from '@/components/layout/detail-scaffold';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroHeader } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { LoadingState } from '@/components/ui/loading-state';
import { SceneState } from '@/components/ui/scene-state';
import { SectionHeader } from '@/components/ui/section-header';
import { Stat } from '@/components/ui/stat';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { STAT_LABEL, planSummary } from '@/constants/copy';
import {
  ConsidersCard,
  GeneratingRow,
  STEP_DONE,
  STEP_IDLE,
  STEP_MS,
  startStepping,
} from '@/features/planner/considers-card';
import { usePlannerData } from '@/features/planner/use-planner-data';
import { EMPTY_PLAN_REQUEST, parsePlanRequest, type PlanRequest } from '@/services/plan-request';
import { useTheme } from '@/hooks/use-theme';
import { getAIService, type StudyPlanSuggestion, type SuggestedTask } from '@/services/AIService';
import { ensureSessionForTopic } from '@/services/sessions.service';
import type { StudySession } from '@/types';
import { formatDuration } from '@/utils/date';

const TIME_OPTIONS = [20, 30, 45, 60, 90, 120];

export default function PlannerScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const data = usePlannerData();
  const reducedMotion = useReducedMotion();
  // Which "Cosa considera Examly" row is lit. A shared value so the six-step
  // sequence never re-renders the screen.
  const considerStep = useSharedValue(STEP_IDLE);

  const [minutes, setMinutes] = useState<number | null>(null);
  const [wish, setWish] = useState('');
  const [suggestion, setSuggestion] = useState<StudyPlanSuggestion | null>(null);
  const [generating, setGenerating] = useState(false);
  const [appliedSessions, setAppliedSessions] = useState<StudySession[] | null>(null);

  // Parsed on every keystroke so the student can see what landed while they
  // type. It's a pure function over text + semester, so this costs nothing
  // and never leaves the device.
  const request = useMemo(
    () =>
      data.baseContext
        ? parsePlanRequest(wish, { exams: data.baseContext.exams, topics: data.baseContext.topics })
        : EMPTY_PLAN_REQUEST,
    [wish, data.baseContext],
  );

  const generate = async (selectedMinutes: number, withRequest: PlanRequest | null) => {
    if (!data.baseContext) return;
    setMinutes(withRequest?.minutes ?? selectedMinutes);
    setSuggestion(null);
    setAppliedSessions(null);
    setGenerating(true);
    if (!reducedMotion) startStepping(considerStep);
    const startedAt = Date.now();

    // Always goes through the AIService interface — never a concrete
    // provider — so this call doesn't change when a real engine replaces
    // LocalAIService.
    try {
      const result = await getAIService().generateStudyPlan({
        ...data.baseContext,
        availableMinutes: selectedMinutes,
        request: withRequest,
      });
      // Hold the six rows for their full run so the sequence is readable even
      // when the local engine answers instantly (the board waits 6 x 240 ms too).
      const hold = reducedMotion ? 0 : STEP_MS * 6 - (Date.now() - startedAt);
      if (hold > 0) await new Promise((resolve) => setTimeout(resolve, hold));
      setSuggestion(result);
    } catch {
      // A failed generation has to end the loading state, or the screen
      // spins on "sto generando" with no way back.
      setSuggestion(null);
    } finally {
      // Settled state: all rows checked, or none if it failed before showing anything.
      considerStep.value = STEP_DONE;
      setGenerating(false);
    }
  };

  // The chips are the fast path and carry no request; the text box is the
  // deliberate one and carries everything it understood.
  const askFor = (selectedMinutes: number) => generate(selectedMinutes, null);
  const askForWish = () =>
    generate(
      // Without a stated duration the plan runs at the student's usual daily
      // pace, or at whatever chip they last tapped.
      request.minutes ?? minutes ?? data.baseContext?.preferences.dailyMinutes ?? 60,
      request,
    );

  const applyPlan = async () => {
    if (!suggestion || !data.baseContext) return;

    const created: StudySession[] = [];
    try {
      for (const task of suggestion.tasks) {
        const session = await ensureSessionForTopic({
          topicId: task.topicId,
          examId: task.examId,
          title: task.title,
          date: data.baseContext.today,
          durationMinutes: task.durationMinutes,
        });
        created.push(session);
      }
    } catch {
      // Partial application is still worth showing: the sessions that were
      // written are real, and swallowing the whole thing would leave the
      // button looking inert.
    }
    if (created.length > 0) setAppliedSessions(created);
  };

  if (data.error) return <SceneState kind="error" onRetry={data.reload} />;
  if (!data.loading && data.empty) {
    return (
      <SceneState
        kind="empty"
        icon="exam"
        title="Aggiungi un esame"
        description="Il planner ha bisogno di almeno un esame per sapere cosa proporti."
        actionLabel="Aggiungi esame"
        onAction={() => router.push('/add/exam')}
      />
    );
  }

  return (
    <DetailScaffold overHeader>
      {/* Static header: same green block as the detail pages, so the title is
          there while the semester loads and the page does not jump. */}
      <FadeIn duration={640}>
        <HeroHeader
          style={{
            paddingTop: insets.top + DETAIL_HEADER_TOP_OFFSET,
            paddingHorizontal: 24,
            paddingBottom: 26,
            gap: 8,
          }}>
          <Text style={{ ...theme.typeV2.pageTitle, color: theme.hero.on }}>Planner AI</Text>
          <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted }}>
            Un piano costruito su misura per te
          </Text>
        </HeroHeader>
      </FadeIn>

      {data.loading ? (
        <LoadingState label="Guardo il tuo semestre…" fill={false} />
      ) : (
        <View style={{ paddingHorizontal: 20, gap: 22 }}>
          <FadeIn style={{ gap: theme.spacing.sm }}>
            <SectionLabel>Personalizza la tua sessione</SectionLabel>
            <Card style={{ gap: theme.spacing.md }}>
              <TextField
                label="Descrivi la tua routine"
                placeholder="Es. un'ora su Analisi, solo le cose che non so"
                value={wish}
                onChangeText={setWish}
                multiline
                inputStyle={{ minHeight: 84, textAlignVertical: 'top' }}
              />

              <RequestReadback request={request} typing={wish.trim().length > 0} />

              <Button
                label="Genera il piano"
                icon="sparkle"
                disabled={wish.trim().length === 0 || generating}
                onPress={askForWish}
              />
            </Card>
          </FadeIn>

          <FadeIn delay={50} style={{ gap: theme.spacing.sm }}>
            <SectionLabel>Oppure dimmi solo quanto tempo hai</SectionLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {TIME_OPTIONS.map((option) => (
                <Chip
                  key={option}
                  label={formatDuration(option)}
                  selected={minutes === option}
                  onPress={() => askFor(option)}
                />
              ))}
            </View>
          </FadeIn>

          {generating ? <GeneratingRow /> : null}

          <FadeIn delay={100} style={{ gap: theme.spacing.sm }}>
            <SectionLabel>Cosa considera Examly</SectionLabel>
            <ConsidersCard step={considerStep} />
          </FadeIn>

          {suggestion && !generating ? (
            <FadeIn>
              <PlanResult
                suggestion={suggestion}
                applied={appliedSessions !== null}
                onApply={applyPlan}
                onStartFirst={() => {
                  const first = appliedSessions?.[0];
                  if (first) {
                    router.push({ pathname: '/session/[sessionId]', params: { sessionId: first.id } });
                  }
                }}
              />
            </FadeIn>
          ) : null}
        </View>
      )}
    </DetailScaffold>
  );
}

function SectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text style={{ ...theme.typeV2.sectionLabel, color: theme.colors.textMuted, textTransform: 'uppercase' }}>
      {children}
    </Text>
  );
}

/**
 * What the app took from the sentence, said back before anything is
 * generated.
 *
 * This exists because the box invites a sentence but the planner reads
 * levers, not language: without the readback a student writes "e non farmi
 * stancare troppo", gets a plan, and has no way to tell that the phrase did
 * nothing. Saying "capito: 60 min · argomenti più deboli" — and admitting
 * outright when nothing was understood — is the difference between a
 * constrained tool and one that pretends.
 */
function RequestReadback({ request, typing }: { request: PlanRequest; typing: boolean }) {
  const theme = useTheme();

  if (!typing) {
    return (
      <Text variant="caption" tone="subtle">
        Puoi dire l’esame, quanto tempo hai, se vuoi partire dalle cose che non sai o ripassare, e cosa
        saltare.
      </Text>
    );
  }

  if (request.nothingUnderstood) {
    return (
      <Text variant="caption" tone="subtle">
        Qui non ho riconosciuto nulla da applicare: genererei il piano normale. Prova a nominare l’esame, i
        minuti, o cosa saltare.
      </Text>
    );
  }

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
        Ho capito
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {request.understood.map((item) => (
          <Badge key={item} label={item} tone="accent" />
        ))}
      </View>
    </View>
  );
}

function PlanResult({
  suggestion,
  applied,
  onApply,
  onStartFirst,
}: {
  suggestion: StudyPlanSuggestion;
  applied: boolean;
  onApply: () => void;
  onStartFirst: () => void;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <Card bordered elevation="md" style={{ gap: theme.spacing.md, borderColor: theme.colors.accent }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <Icon name="sparkle" size={16} color={theme.colors.accent} />
          <Text variant="label" tone="accent">
            EXAMLY
          </Text>
        </View>
        <Text variant="heading">{suggestion.reply}</Text>

        {suggestion.tasks.length === 0 ? null : (
          <View>
            {suggestion.tasks.map((task, index) => (
              <PlanTaskRow key={task.id} task={task} showDivider={index > 0} applied={applied} />
            ))}

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingTop: theme.spacing.sm,
                marginTop: theme.spacing.xs,
                borderTopWidth: theme.borderWidth.hairline,
                borderTopColor: theme.colors.border,
              }}>
              <Stat
                value={formatDuration(suggestion.totalMinutes)}
                label={STAT_LABEL.planMinutes}
                caption={planSummary(suggestion.totalMinutes, suggestion.tasks.length)}
                tone="accent"
              />
            </View>
          </View>
        )}

        {suggestion.tasks.length === 0 ? null : applied ? (
          <View style={{ gap: theme.spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <Icon name="check" size={16} color={theme.colors.accent} />
              <Text variant="bodyMedium" tone="accent">
                Piano applicato al giorno di oggi
              </Text>
            </View>
            <Button label="Inizia la prima attività" icon="play" onPress={onStartFirst} />
            <Button label="Torna alla Home" variant="secondary" onPress={() => router.push('/(tabs)')} />
          </View>
        ) : (
          <Button label="Applica questo piano" icon="check" onPress={onApply} />
        )}
      </Card>

      {suggestion.consideredFactors.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <SectionHeader icon="progress" title="Perché questo piano" />
          <View style={{ gap: theme.spacing.xs }}>
            {suggestion.consideredFactors.map((factor) => (
              <Text key={factor} variant="caption" tone="muted">
                · {factor}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PlanTaskRow({
  task,
  showDivider,
  applied,
}: {
  task: SuggestedTask;
  showDivider: boolean;
  applied: boolean;
}) {
  const theme = useTheme();

  return (
    <View
      style={{
        paddingVertical: theme.spacing.sm,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
        gap: theme.spacing.xs,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        {applied ? <Icon name="check" size={16} color={theme.colors.accent} /> : null}
        <Text variant="bodyMedium" style={{ flex: 1 }}>
          {task.title}
        </Text>
        <Text variant="caption" tone="muted">
          {formatDuration(task.durationMinutes)}
        </Text>
      </View>
      <Text variant="caption" tone="subtle">
        {task.rationale}
      </Text>
    </View>
  );
}
