import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The student's explicit choice to let the free AI read their study materials and course programmes.
 * Free OpenRouter models can be served by providers that use what they receive to train their models,
 * so nothing from a material is sent until the student turns this on in Impostazioni → AI gratuita.
 */
const CONSENT_KEY = 'examly:ai-materials-consent';

export const MATERIALS_CONSENT_MESSAGE =
  "Per leggere i materiali con l'AI gratuita serve il tuo consenso: attivalo in Impostazioni → AI gratuita.";

export async function hasMaterialsConsent(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(CONSENT_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setMaterialsConsent(granted: boolean): Promise<void> {
  if (granted) await AsyncStorage.setItem(CONSENT_KEY, '1');
  else await AsyncStorage.removeItem(CONSENT_KEY);
}
