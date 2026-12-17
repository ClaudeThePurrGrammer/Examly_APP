import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { FadeIn } from '@/components/ui/fade-in';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { SceneState } from '@/components/ui/scene-state';
import { signOut } from '@/features/auth/auth-actions';
import { useAuth } from '@/features/auth/auth-store';
import { GoalsSection } from '@/features/profile/goals-section';
import { GoalsSheet, type GoalsDraft } from '@/features/profile/goals-sheet';
import { PlanCard } from '@/features/paywall/plan-card';
import { removeAvatarPhoto } from '@/features/profile/avatar-photo';
import { ProfileEditSheet } from '@/features/profile/profile-edit-sheet';
import { ProfileHeader } from '@/features/profile/profile-header';
import {
  clampDailyMinutes,
  displayName,
  initialsOf,
  isValidDailyMinutes,
  profileLine,
} from '@/features/profile/profile-logic';
import { ProfileScaffold } from '@/features/profile/profile-scaffold';
import { ProfileSkeleton } from '@/features/profile/profile-skeleton';
import { StatGrid, type StatTile } from '@/features/profile/stat-grid';
import { StudyTimeCard } from '@/features/profile/study-time-card';
import { useProfileData, type ProfileStats } from '@/features/profile/use-profile-data';
import { DeleteAccountSheet } from '@/features/settings/delete-account-sheet';
import { updatePreferences } from '@/services/preferences.service';
import { saveProfile } from '@/services/semester.service';
import type { StudentProfile } from '@/types';
import { formatDuration } from '@/utils/date';

/** The four figures of the grid, from data the app already keeps: nothing here is estimated. */
function statTiles(stats: ProfileStats): StatTile[] {
  return [
    {
      key: 'sessions',
      icon: 'check',
      label: 'Sessioni',
      value: String(stats.completedSessions),
      caption: stats.completedSessions === 1 ? 'completata' : 'completate',
    },
    {
      key: 'studied',
      icon: 'clock',
      label: 'Tempo di studio',
      value: formatDuration(stats.totalStudiedMinutes),
      caption: 'nelle sessioni completate',
    },
    {
      key: 'preparation',
      icon: 'progress',
      label: 'Preparazione',
      value: `${Math.round(stats.overallCompletion * 100)}%`,
      caption: 'sugli esami in arrivo',
    },
    {
      key: 'streak',
      icon: 'trophy',
      label: 'Serie di studio',
      value: String(stats.streakDays),
      caption: stats.streakDays === 1 ? 'giorno di fila' : 'giorni di fila',
    },
  ];
}

export default function ProfileScreen() {
  const auth = useAuth();
  const { loading, error, profile, preferences, stats, week, todayISO, setProfile, setPreferences, reload } =
    useProfileData();

  const [confirmLogout, setConfirmLogout] = useState(false);
  // A new key per opening: the delete sheet always starts again from its first step.
  const [deleteSheet, setDeleteSheet] = useState({ open: false, key: 0 });

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StudentProfile>({
    name: '',
    university: '',
    degree: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalsDraft, setGoalsDraft] = useState<GoalsDraft>({
    priority: 'equilibrio',
    dailyMinutes: 90,
    targetDate: null,
  });
  const [savingGoals, setSavingGoals] = useState(false);
  const [goalsFailed, setGoalsFailed] = useState(false);

  // The drafts are filled when a sheet opens (an event handler), and kept while it
  // slides away, so the content does not blank out during the exit animation.
  const openEdit = () => {
    setDraft(profile);
    setSaveFailed(false);
    setEditing(true);
  };

  // Closing without saving: a photo picked in this sheet was never stored in the profile.
  const closeEdit = () => {
    if (draft.avatar?.photo && draft.avatar.photo !== profile.avatar?.photo) {
      removeAvatarPhoto(draft.avatar.photo);
    }
    setEditing(false);
  };

  const saveEdit = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await saveProfile(draft);
      // The photo that was replaced or removed is no longer referenced by anything.
      if (profile.avatar?.photo && profile.avatar.photo !== draft.avatar?.photo) {
        removeAvatarPhoto(profile.avatar.photo);
      }
      setProfile(draft);
      setEditing(false);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const openGoals = () => {
    if (!preferences) return;
    setGoalsDraft({
      priority: preferences.priority,
      dailyMinutes: clampDailyMinutes(preferences.dailyMinutes),
      targetDate: preferences.targetDate,
    });
    setGoalsFailed(false);
    setGoalsOpen(true);
  };

  const saveGoals = async () => {
    if (!isValidDailyMinutes(goalsDraft.dailyMinutes)) return;
    setSavingGoals(true);
    setGoalsFailed(false);
    try {
      const next = await updatePreferences({
        priority: goalsDraft.priority,
        dailyMinutes: goalsDraft.dailyMinutes,
        targetDate: goalsDraft.targetDate,
      });
      setPreferences(next);
      setGoalsOpen(false);
    } catch {
      setGoalsFailed(true);
    } finally {
      setSavingGoals(false);
    }
  };

  // Failure is a full scene with the back arrow, not a tab: Profilo is a page you came to.
  if (error) return <SceneState kind="error" onRetry={reload} />;

  return (
    <ProfileScaffold onRefresh={reload} onEdit={openEdit} editDisabled={loading}>
      <ProfileHeader
        loading={loading}
        initials={initialsOf(displayName(profile.name))}
        name={displayName(profile.name)}
        email={auth.email}
        line={profileLine(profile.degree, profile.university)}
        avatar={profile.avatar}
      />

      <View style={{ paddingHorizontal: 24, gap: 26 }}>
        {loading || !preferences || !week ? (
          <ProfileSkeleton />
        ) : (
          <>
            {/* Siblings on purpose: FadeIn entrances add up when nested (0 / 60 / … / 240 ms). */}
            <FadeIn style={{ marginTop: -34 }}>
              <StatGrid tiles={statTiles(stats)} />
            </FadeIn>
            <FadeIn delay={60}>
              <GoalsSection preferences={preferences} onEdit={openGoals} />
            </FadeIn>
            <FadeIn delay={120}>
              <PlanCard />
            </FadeIn>
            <FadeIn delay={180}>
              <StudyTimeCard
                totalStudiedMinutes={stats.totalStudiedMinutes}
                week={week}
                todayISO={todayISO}
              />
            </FadeIn>
            <FadeIn delay={240} style={{ gap: 6 }}>
              <ListSection v2 title="Account">
                <ListRow
                  tileSize="lg"
                  icon="settings"
                  title="Impostazioni"
                  onPress={() => router.push('/settings')}
                />
                <ListRow
                  tileSize="lg"
                  icon="user"
                  title="Esci dall’account"
                  onPress={() => setConfirmLogout(true)}
                />
              </ListSection>
              {/* Centred and on its own, under the list: the one action here that cannot be undone. */}
              <ListRow
                destructive
                tone="warm"
                title="Elimina account"
                onPress={() => setDeleteSheet((current) => ({ open: true, key: current.key + 1 }))}
              />
            </FadeIn>
          </>
        )}
      </View>

      <ProfileEditSheet
        visible={editing}
        onClose={closeEdit}
        draft={draft}
        savedPhoto={profile.avatar?.photo}
        initials={initialsOf(displayName(draft.name))}
        onChange={setDraft}
        saving={saving}
        failed={saveFailed}
        onSave={saveEdit}
      />
      <GoalsSheet
        visible={goalsOpen}
        onClose={() => setGoalsOpen(false)}
        draft={goalsDraft}
        onChange={setGoalsDraft}
        todayISO={todayISO}
        saving={savingGoals}
        failed={goalsFailed}
        onSave={saveGoals}
      />
      {/* The same two confirmations as Impostazioni, so leaving or deleting works the same from both. */}
      <ConfirmSheet
        visible={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title="Uscire dall’account?"
        description="Tornerai alla schermata di accesso. I dati di studio restano su questo telefono finché non li cancelli."
        confirmLabel="Esci"
        onConfirm={() => signOut()}
      />
      <DeleteAccountSheet
        key={deleteSheet.key}
        visible={deleteSheet.open}
        onClose={() => setDeleteSheet((current) => ({ ...current, open: false }))}
      />
    </ProfileScaffold>
  );
}
