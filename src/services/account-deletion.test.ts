jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  setNotificationHandler: jest.fn(),
}));
jest.mock('@/features/profile/avatar-photo', () => ({ removeAvatarPhoto: jest.fn() }));

import AsyncStorage from '@react-native-async-storage/async-storage';

import { wipeLocalAccountData } from '@/services/account-deletion';
import { StorageKeys } from '@/services/storage';

describe('wipeLocalAccountData', () => {
  it('removes the data owner and the semester data, keeps device-level preferences', async () => {
    await AsyncStorage.multiSet([
      [StorageKeys.dataOwner, JSON.stringify('user-1')],
      [StorageKeys.courses, JSON.stringify([{ id: 'c' }])],
      [StorageKeys.onboardingCompleted, 'true'],
      [StorageKeys.themeMode, JSON.stringify('dark')],
      [StorageKeys.hapticsEnabled, 'false'],
      [StorageKeys.installId, JSON.stringify('install')],
    ]);

    await wipeLocalAccountData();

    expect(await AsyncStorage.getItem(StorageKeys.dataOwner)).toBeNull();
    expect(await AsyncStorage.getItem(StorageKeys.courses)).toBeNull();
    expect(await AsyncStorage.getItem(StorageKeys.onboardingCompleted)).toBeNull();
    expect(await AsyncStorage.getItem(StorageKeys.themeMode)).not.toBeNull();
    expect(await AsyncStorage.getItem(StorageKeys.hapticsEnabled)).toBe('false');
    expect(await AsyncStorage.getItem(StorageKeys.installId)).not.toBeNull();
  });
});
