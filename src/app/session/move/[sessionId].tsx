import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { DateField } from '@/components/ui/date-field';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { getSessionById, rescheduleSession } from '@/services/sessions.service';
import type { ISODate, StudySession } from '@/types';
import { fromISODate } from '@/utils/date';

/** Moves one existing study session to a new date. Reachable from its own detail flow and from an Aurey `move_session` action card's "Modifica". */
export default function MoveSessionScreen() {
  const { sessionId, date: proposedDate } = useLocalSearchParams<{ sessionId: string; date?: string }>();
  const [session, setSession] = useState<StudySession | null>(null);
  const [date, setDate] = useState<ISODate | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSessionById(sessionId).then((found) => {
        setSession(found);
        // `proposedDate` arrives from a route param (an Aurey action card),
        // so it is only trusted once it parses as a real ISO day.
        const proposed = proposedDate && fromISODate(proposedDate as ISODate) ? (proposedDate as ISODate) : null;
        setDate(proposed ?? found?.date ?? null);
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
    <FormSheetScaffold title="Sposta la sessione" onCancel={() => router.back()} onSave={submit}>
      {session === null ? (
        <LoadingState label="Carico la sessione…" fill={false} />
      ) : (
        <>
          <Text variant="body" tone="muted">
            {session.title}
          </Text>
          <DateField
            label="Nuova data"
            value={date}
            onChange={(picked) => {
              setDate(picked);
              setError(null);
            }}
            accessibilityLabel="Scegli la nuova data della sessione"
            error={error}
          />
        </>
      )}
    </FormSheetScaffold>
  );
}
