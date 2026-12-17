import { useState } from 'react';
import { View } from 'react-native';

import { FadeIn } from '@/components/ui/fade-in';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { TimeField } from '@/components/ui/time-field';
import { ADD } from '@/constants/copy';
import { helperLine, isDirty, liveTimeError, summarize } from '@/features/add/add-logic';
import { AddSheet, DoneScreen } from '@/features/add/add-sheet';
import {
  AddRing,
  ChoiceChips,
  DateBlock,
  KindTabs,
  NameField,
  PreviewSlot,
  Section,
  TuckedError,
  type AddIconName,
} from '@/features/add/add-parts';
import { useAddGate } from '@/features/add/use-add-gate';
import { TaskFields } from '@/features/calendar/task-form';
import {
  emptyDraft,
  eventPreview,
  eventRequirements,
  type EventDraft,
  type EventKind,
} from '@/features/calendar/event-draft';
import { ErrorLine, FloatingField, SectionLabel } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';
import type { Course } from '@/types';
import { WEEKDAY_LABELS, WEEK_MONDAY_FIRST } from '@/utils/date';

const KIND_OPTIONS: { value: EventKind; label: string }[] = [
  { value: 'scadenza', label: ADD.event.kinds.scadenza },
  { value: 'lezione', label: ADD.event.kinds.lezione },
  { value: 'task', label: ADD.event.kinds.task },
];

/** Edit sheets show the glyph of the thing being edited; the create sheet keeps one calendar-plus. */
const EDIT_ICON: Record<EventKind, AddIconName> = { scadenza: 'flag', lezione: 'course', task: 'reminder' };

export type CalendarEventSheetProps = {
  mode: 'create' | 'edit';
  courses: Course[];
  /** Edit: the loaded event, kind included. Create: omit. */
  initial?: EventDraft;
  onCancel: () => void;
  /** Writes the event. Throwing keeps the sheet open and shows a save error under the form. */
  onSave: (draft: EventDraft) => Promise<void>;
  /** "Fatto" and, when editing, "Torna al calendario". */
  onClose: () => void;
};

/**
 * "Aggiungi evento" and "Modifica …" from the calendar, one sheet for both
 * (CalendarioEvento / CalendarioModifica*): a kind picker (create only), a
 * live preview, the fields of the chosen kind and a pinned Salva that says
 * what is missing — or, when editing, whether anything changed.
 */
export function CalendarEventSheet({
  mode,
  courses,
  initial,
  onCancel,
  onSave,
  onClose,
}: CalendarEventSheetProps) {
  const theme = useTheme();
  const edit = mode === 'edit';
  const gate = useAddGate();
  const [draft, setDraft] = useState<EventDraft>(() => initial ?? emptyDraft('scadenza', null));
  const [saved, setSaved] = useState(false);
  // Bumps on "Aggiungine un altro" so the field sections replay their entrance.
  const [round, setRound] = useState(0);

  // A lesson belongs to a course, and the board pre-selects the first one. The
  // courses may arrive after the first render, so the default is derived
  // rather than written into the draft.
  const effective: EventDraft =
    draft.kind === 'lezione' && draft.courseId === null
      ? { ...draft, courseId: courses[0]?.id ?? null }
      : draft;

  const summary = summarize(eventRequirements(effective));
  const dirty = edit && initial ? isDirty(effective, initial) : null;
  const helper = helperLine(summary, dirty);
  const preview = eventPreview(effective, courses);
  const active = summary.valid && dirty !== false;

  const change = (patch: Partial<EventDraft>) => setDraft({ ...effective, ...patch });

  const submit = () => {
    if (!gate.check(summary)) return;
    if (dirty === false) return;
    return gate.save(async () => {
      await onSave(effective);
      setSaved(true);
    });
  };

  const reset = () => {
    setDraft(emptyDraft(effective.kind, courses[0]?.id ?? null));
    gate.clear();
    gate.reopen();
    setSaved(false);
    setRound((value) => value + 1);
  };

  const switchKind = (kind: EventKind) => {
    setDraft(emptyDraft(kind, courses[0]?.id ?? null));
    gate.clear();
    gate.reopen();
  };

  const timeError = liveTimeError(summary, gate.attempts);

  return (
    <AddSheet
      eyebrow={edit ? ADD.edit.eyebrow : ADD.event.eyebrow}
      title={edit ? ADD.edit.titles[effective.kind] : ADD.event.title}
      compactTitle={edit}
      badge={
        <AddRing
          value={summary.ring}
          icon={edit ? EDIT_ICON[effective.kind] : 'event'}
          complete={summary.valid}
        />
      }
      onCancel={onCancel}
      footer={{
        helper: helper.text,
        helperGood: helper.good,
        error: gate.error?.field === 'save' ? gate.error.message : null,
        label: edit ? ADD.edit.cta : ADD.event.cta,
        active,
        onPress: submit,
      }}
      done={
        saved ? (
          <DoneScreen
            title={edit ? ADD.edit.doneTitle : ADD.event.doneTitle}
            description={edit ? ADD.edit.doneSub : ADD.event.doneSub}
            preview={preview}
            onDone={onClose}
            secondaryLabel={edit ? ADD.edit.back : ADD.event.again}
            onSecondary={edit ? onClose : reset}
          />
        ) : null
      }>
      {edit ? null : (
        <FadeIn delay={200}>
          <KindTabs
            options={KIND_OPTIONS}
            value={effective.kind}
            onChange={switchKind}
            accessibilityLabel={ADD.event.tabsLabel}
          />
        </FadeIn>
      )}
      <PreviewSlot model={preview} />

      {effective.kind === 'scadenza' ? (
        <Section key={`scadenza-${round}`}>
          <View style={{ gap: theme.spacing.gutter }}>
            <NameField
              label={ADD.event.titleLabel}
              placeholder={ADD.event.titlePlaceholder}
              value={effective.title}
              hasValue={effective.title.trim().length > 0}
              hasError={gate.error?.field === 'name'}
              shakeStyle={gate.shakeStyle}
              onChangeText={(title) => {
                change({ title });
                gate.clearName();
              }}
            />
            {gate.error?.field === 'name' ? <TuckedError message={gate.error.message} /> : null}
          </View>
          <DateBlock
            value={effective.date}
            error={gate.error?.field === 'date' ? gate.error.message : null}
            accessibilityLabel="Scegli la data della scadenza"
            allowPast={edit}
            onChange={(date) => {
              change({ date });
              gate.clear();
            }}
          />
          {courses.length > 0 ? (
            <ChoiceChips
              label={ADD.event.courseOptional}
              options={courses.map((course) => ({ value: course.id, label: course.name }))}
              value={effective.courseId}
              onChange={(courseId) => change({ courseId: effective.courseId === courseId ? null : courseId })}
            />
          ) : null}
        </Section>
      ) : effective.kind === 'lezione' ? (
        <Section key={`lezione-${round}`}>
          {courses.length > 0 ? (
            <ChoiceChips
              label={ADD.event.course}
              options={courses.map((course) => ({ value: course.id, label: course.name }))}
              value={effective.courseId}
              onChange={(courseId) => {
                change({ courseId });
                gate.clear();
              }}
            />
          ) : (
            <Text variant="body" tone="muted">
              Aggiungi prima un corso per poter registrare una lezione.
            </Text>
          )}

          <View style={{ gap: 10 }}>
            <SectionLabel>{ADD.event.weekday}</SectionLabel>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {WEEK_MONDAY_FIRST.map((day) => {
                const selected = effective.weekday === day;
                return (
                  // The scale lives on PressableScale's inner view, so the row's flex goes on a wrapper.
                  <View key={day} style={{ flex: 1 }}>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => change({ weekday: day })}
                      style={{
                        height: 46,
                        borderRadius: theme.radius.base,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
                        borderWidth: theme.borderWidth.hairline,
                        borderColor: selected ? theme.colors.accentFill : theme.colors.border,
                        boxShadow: selected ? theme.elevation.primary : undefined,
                      }}>
                      <Text
                        style={{
                          ...theme.typeV2.bodySmall,
                          lineHeight: 18,
                          fontFamily: theme.fontFamily.semibold,
                          color: selected ? theme.colors.onAccentFill : theme.colors.text,
                        }}>
                        {WEEKDAY_LABELS[day]}
                      </Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <SectionLabel>{ADD.event.time}</SectionLabel>
            {/* Side by side, because start and end read as one range. */}
            <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
              <View style={{ flex: 1 }}>
                <TimeField
                  label={ADD.event.start}
                  value={effective.start}
                  fallbackHour={9}
                  hasError={timeError !== null}
                  onChange={(start) => {
                    change({ start });
                    gate.clear();
                  }}
                  accessibilityLabel="Ora di inizio della lezione"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TimeField
                  label={ADD.event.end}
                  value={effective.end}
                  fallbackHour={11}
                  hasError={timeError !== null}
                  onChange={(end) => {
                    change({ end });
                    gate.clear();
                  }}
                  accessibilityLabel="Ora di fine della lezione"
                />
              </View>
            </View>
            {timeError ? <ErrorLine message={timeError} /> : null}
          </View>

          <FloatingField
            label={ADD.event.roomLabel}
            placeholder={ADD.event.roomPlaceholder}
            value={effective.room}
            onChangeText={(room) => change({ room })}
            autoCapitalize="sentences"
            returnKeyType="done"
          />
        </Section>
      ) : (
        <Section key={`task-${round}`}>
          <TaskFields
            bare
            allowPast={edit}
            title={effective.title}
            date={effective.date}
            error={gate.error}
            shakeStyle={gate.shakeStyle}
            onTitle={(title) => {
              change({ title });
              gate.clearName();
            }}
            onDate={(date) => {
              change({ date });
              gate.clear();
            }}
          />
        </Section>
      )}
    </AddSheet>
  );
}
