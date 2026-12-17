import { fromRow, toRow, type LocalProfileState, type ProfileRow } from '@/services/profile-sync-logic';

const local: LocalProfileState = {
  profile: { name: 'Claudio', university: 'UniBA', degree: 'ITPS', avatar: { color: 'green', symbol: null } },
  preferences: { dailyMinutes: 90, preferredDays: [1, 3], targetDate: '2027-02-01', priority: 'recupero' },
  onboardingCompleted: true,
  aureyLook: 'alba',
};

describe('profile sync mapping', () => {
  it('goes up and comes back unchanged', () => {
    const row = toRow('u1', local);
    expect(row.user_id).toBe('u1');
    expect(fromRow(row, local)).toEqual(local);
  });

  it('keeps the local avatar and never un-completes onboarding', () => {
    const row = { ...toRow('u1', local), name: 'Altro', onboarding_completed: false };
    const merged = fromRow(row, local);
    expect(merged.profile.name).toBe('Altro');
    expect(merged.profile.avatar).toEqual(local.profile.avatar);
    expect(merged.onboardingCompleted).toBe(true);
  });

  it('falls back on unknown or broken values', () => {
    const row: ProfileRow = {
      ...toRow('u1', local),
      priority: 'boh',
      aurey_appearance: 'boh',
      preferred_days: [9, -1],
      daily_minutes: 0,
    };
    const merged = fromRow(row, local);
    expect(merged.preferences.priority).toBe('equilibrio');
    expect(merged.aureyLook).toBe('alba');
    expect(merged.preferences.preferredDays.length).toBeGreaterThan(0);
    expect(merged.preferences.dailyMinutes).toBeGreaterThan(0);
  });
});
