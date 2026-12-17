import { hasMaterialsConsent, setMaterialsConsent } from '@/features/openrouter/ai-consent';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('materials consent', () => {
  it('is off until the student turns it on, and can be turned off again', async () => {
    expect(await hasMaterialsConsent()).toBe(false);
    await setMaterialsConsent(true);
    expect(await hasMaterialsConsent()).toBe(true);
    await setMaterialsConsent(false);
    expect(await hasMaterialsConsent()).toBe(false);
  });
});
