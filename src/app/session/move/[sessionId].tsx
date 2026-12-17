import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { MoveDayPicker, moveDaysFrom } from '@/features/session/move-day-picker';
import { useTheme } from '@/hooks/use-theme';
import { getSessionById, rescheduleSession } from '@/services/sessions.service';
import type { ISODate, StudySession } from '@/types';
import { formatFullDate, fromISODate, toISODate } from '@/utils/date';

/** "sabato 3 ottobre" — lowercase because it sits in a sentence-like row. */
const longDate = (value: ISODate) => {
  const parsed = fromISODate(value);
  return parsed ? formatFullDate(parsed).toLowerCase() : value;
};

/** Moves one existing study session to a new date. Reachable from its own detail flow and from an Aurey `move_session` action card's "Modifica". */
export default function MoveSessionScreen() {
  const { sessionId, date: proposedDate } = useLocalSearchParams<{ sessionId: string; date?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<StudySession | null>(null);
  const [date, setDate] = useState<ISODate | null>(null);
  const [days, setDays] = useState<ISODate[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSessionById(sessionId).then((found) => {
        setSession(found);
        // `proposedDate` arrives from a route param (an Aurey action card),
        // so it is only trusted once it parses as a real ISO day.
        const proposed =
          proposedDate && fromISODate(proposedDate as ISODate) ? (proposedDate as ISODate) : null;
        const initial = proposed ?? found?.date ?? null;
        setDate(initial);
        // The strip is fixed when the sheet opens, so it doesn't slide under
        // the finger on every tap. It starts today, unless the preselected
        // day is further out and would otherwise not be visible.
        const today = toISODate(new Date());
        const fromToday = moveDaysFrom(today);
        setDays(
          initial && initial > today && !fromToday.includes(initial) ? moveDaysFrom(initial) : fromToday,
        );
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionId]),
  );

  const submit = async () => {
    if (!session) return;
    if (!date) {
      setError('Scegli la nuova data.');
      return;
    }
    await rescheduleSession(session.id, date);
    router.back();
  };

  return (
    // The board has no top Annulla/Salva bar: the title sits in the body and the one
    // Salva / Annulla pair lives at the bottom, so this screen draws its own layout
    // instead of FormSheetScaffold (whose bar would duplicate both actions).
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: theme.spacing.xl,
        paddingBottom: theme.spacing.xl + insets.bottom,
        gap: theme.spacing.lg,
      }}>
      <Text accessibilityRole="header" style={theme.typeV2.pageTitle}>
        Sposta la sessione
      </Text>
      {session === null ? (
        <LoadingState label="Carico la sessione…" fill={false} />
      ) : (
        <>
          <Text style={theme.typeV2.rowTitle} tone="muted" numberOfLines={2}>
            {session.title}
          </Text>

          <View style={{ gap: theme.spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={theme.typeV2.meta} tone="muted">
                Prima
              </Text>
              <Text style={theme.typeV2.rowTitle}>{longDate(session.date)}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={theme.typeV2.meta} tone="muted">
                Ora
              </Text>
              <Text style={theme.typeV2.rowTitle} tone="accent">
                {date ? longDate(date) : 'Scegli un giorno'}
              </Text>
            </View>
          </View>

          <View style={{ gap: theme.spacing.sm }}>
            <Text style={theme.typeV2.sectionLabel} tone="muted">
              NUOVA DATA
            </Text>
            <MoveDayPicker
              days={days}
              value={date}
              onChange={(picked) => {
                setDate(picked);
                setError(null);
              }}
            />
            {/* The strip covers the next days only; an exam three weeks out still needs a real date. */}
            <DateField
              label="Altra data"
              value={date}
              onChange={(picked) => {
                setDate(picked);
                setError(null);
              }}
              accessibilityLabel="Scegli un'altra data per la sessione"
            />
            {error ? (
              <Text accessibilityRole="alert" style={[theme.typeV2.meta, { color: theme.colors.danger }]}>
                {error}
              </Text>
            ) : null}
          </View>

          <Button label="Salva" onPress={submit} />
          <Button label="Annulla" variant="secondary" onPress={() => router.back()} />
        </>
      )}
    </ScrollView>
  );
}
