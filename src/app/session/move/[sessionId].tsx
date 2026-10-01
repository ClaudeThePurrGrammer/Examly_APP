import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { getSessionById, rescheduleSession } from '@/services/sessions.service';
import type { StudySession } from '@/types';
import { fromDisplayDate, toDisplayDate } from '@/utils/date';

/** Moves one existing study session to a new date. Reachable from its own detail flow and from an Aurey `move_session` action card's "Modifica". */
export default function MoveSessionScreen() {
  const { sessionId, date: proposedDate } = useLocalSearchParams<{ sessionId: string; date?: string }>();
  const [session, setSession] = useState<StudySession | null>(null);
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSessionById(sessionId).then((found) => {
        setSession(found);
        const fallback = proposedDate ?? found?.date;
        setDate(fallback ? toDisplayDate(fallback) : '');
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionId]),
  );

  const submit = async () => {
    if (!session) return;
    const iso = fromDisplayDate(date);
    if (!iso) {
      setError('Data non valida. Usa il formato GG/MM/AAAA.');
      return;
    }
    await rescheduleSession(session.id, iso);
    router.back();
  };

  return (
    <FormSheetScaffold title="Sposta la sessione" onCancel={() => router.back()} onSave={submit}>
      {session === null ? (
        <LoadingState label="Carico la sessione…" fill={false} />
      ) : (
        <>
          <Text variant="body" tone="muted">
            {session.title}
          </Text>
          <TextField
            label="Nuova data"
            placeholder="GG/MM/AAAA"
            value={date}
            onChangeText={setDate}
            keyboardType="number-pad"
            maxLength={10}
            error={error}
          />
        </>
      )}
    </FormSheetScaffold>
  );
}
