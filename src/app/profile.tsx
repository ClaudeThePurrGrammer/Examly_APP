import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { SectionHeader } from '@/components/ui/section-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { LoadingState } from '@/components/ui/loading-state';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Stat } from '@/components/ui/stat';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { STAT_LABEL } from '@/constants/copy';
import { getPreferences } from '@/services/preferences.service';
import { computeOverallCompletion } from '@/services/progress.service';
import { getCourses, getExams, getProfile, saveProfile } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { StudentProfile, StudyPreferences, StudyPriority } from '@/types';
import { formatDuration, toDisplayDate } from '@/utils/date';

/** Same labels as `onboarding/studio.tsx`'s priority picker — shown back here as the student's stated goal. */
const PRIORITY_LABELS: Record<StudyPriority, string> = {
  'superare-tutti': 'Superare tutti gli esami',
  'voti-alti': 'Puntare a voti alti',
  recupero: 'Recuperare arretrati',
  equilibrio: 'Equilibrio',
};

/** Initials for the header monogram — first letter of up to the first two words. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}

type Stats = {
  overallCompletion: number;
  examCount: number;
  courseCount: number;
  completedSessions: number;
  totalStudiedMinutes: number;
};

const EMPTY_STATS: Stats = {
  overallCompletion: 0,
  examCount: 0,
  courseCount: 0,
  completedSessions: 0,
  totalStudiedMinutes: 0,
};

export default function ProfileScreen() {
  const theme = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [profile, setProfile] = useState<StudentProfile>({ name: '', university: '', degree: '' });
  const [preferences, setPreferences] = useState<StudyPreferences | null>(null);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudentProfile>({ name: '', university: '', degree: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [loadedProfile, exams, courses, sessions, loadedPreferences] = await Promise.all([
        getProfile(),
        getExams(),
        getCourses(),
        getSessions(),
        getPreferences(),
      ]);
      const topics = await ensureTopicsForExams(exams);
      const completedSessions = sessions.filter((session) => session.status === 'done');

      setProfile(loadedProfile);
      setPreferences(loadedPreferences);
      setStats({
        overallCompletion: computeOverallCompletion(exams, topics),
        examCount: exams.length,
        courseCount: courses.length,
        completedSessions: completedSessions.length,
        totalStudiedMinutes: completedSessions.reduce((sum, session) => sum + session.durationMinutes, 0),
      });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openEdit = () => {
    setDraft(profile);
    setEditing(true);
  };

  const saveEdit = async () => {
    setSaving(true);
    await saveProfile(draft);
    setProfile(draft);
    setSaving(false);
    setEditing(false);
  };

  if (loading) {
    return <LoadingState label="Carico il profilo…" />;
  }

  if (error) {
    return <ErrorState onRetry={load} />;
  }

  const percent = Math.round(stats.overallCompletion * 100);

  return (
    <ScreenScaffold title="Profilo" showsBackButton>
      <FadeIn>
        <Card style={{ alignItems: 'center', gap: theme.spacing.md }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.accentMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="title" tone="accent">
              {initialsOf(profile.name || 'Studente')}
            </Text>
          </View>

          <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
            <Text variant="title">{profile.name || 'Studente'}</Text>
            <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
              {profile.degree || 'Corso di studi non impostato'}
              {profile.university ? ` · ${profile.university}` : ''}
            </Text>
          </View>

          <Button label="Modifica profilo" variant="secondary" onPress={openEdit} />
        </Card>
      </FadeIn>

      {preferences ? (
        <FadeIn delay={40}>
          <ListSection title="Obiettivi">
            <ListRow icon="plan" title="Priorità" value={PRIORITY_LABELS[preferences.priority]} />
            <ListRow icon="clock" title="Ritmo abituale" value={`${formatDuration(preferences.dailyMinutes)} al giorno`} />
            {preferences.targetDate ? (
              <ListRow icon="calendar" title="Pronto entro" value={toDisplayDate(preferences.targetDate)} />
            ) : null}
          </ListSection>
        </FadeIn>
      ) : null}

      <FadeIn delay={60} style={{ gap: theme.spacing.md }}>
        <SectionHeader icon="progress" title="Statistiche rapide" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
          <StatCard label={STAT_LABEL.averagePreparation} value={`${percent}%`} icon="progress" />
          <StatCard label="Esami monitorati" value={String(stats.examCount)} icon="exam" />
          <StatCard label="Corsi" value={String(stats.courseCount)} icon="book" />
          <StatCard label="Sessioni completate" value={String(stats.completedSessions)} icon="check" />
        </View>
      </FadeIn>

      <FadeIn delay={100}>
        <ListSection>
          <ListRow
            icon="clock"
            title="Tempo totale studiato"
            value={formatDuration(stats.totalStudiedMinutes)}
          />
        </ListSection>
      </FadeIn>

      <BottomSheet visible={editing} onClose={() => setEditing(false)} title="Modifica profilo">
        <View style={{ gap: theme.spacing.md }}>
          <TextField
            label="Come ti chiami"
            placeholder="Il tuo nome"
            value={draft.name}
            onChangeText={(value) => setDraft({ ...draft, name: value })}
            autoCapitalize="words"
          />
          <TextField
            label="Università"
            placeholder="Es. Università di Bologna"
            value={draft.university}
            onChangeText={(value) => setDraft({ ...draft, university: value })}
          />
          <TextField
            label="Corso di studi"
            placeholder="Es. Ingegneria Informatica"
            value={draft.degree}
            onChangeText={(value) => setDraft({ ...draft, degree: value })}
          />
          <Button label={saving ? 'Salvo…' : 'Salva'} disabled={saving} onPress={saveEdit} />
        </View>
      </BottomSheet>
    </ScreenScaffold>
  );
}

/**
 * One cell of the metrics grid. The number itself is a `Stat` — the same
 * component every other screen uses for a figure — rather than a second
 * way of rendering one.
 */
function StatCard({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  const theme = useTheme();

  return (
    <Card style={{ flexBasis: '47%', flexGrow: 1, gap: theme.spacing.sm }}>
      <Icon name={icon} size={17} color={theme.colors.accent} />
      <Stat value={value} label={label} />
    </Card>
  );
}
