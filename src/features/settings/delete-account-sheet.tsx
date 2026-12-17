import { useRef, useState } from 'react';
import { View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { warning } from '@/components/ui/haptics';
import { Text } from '@/components/ui/text';
import { DELETE_ACCOUNT } from '@/constants/copy';
import { deleteAccount } from '@/features/auth/auth-actions';
import { ErrorLine } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';

type Props = { visible: boolean; onClose: () => void };

/**
 * One sheet, two steps (two sibling modals fight on iOS). The caller gives it a fresh `key` each time it
 * opens, so it always starts on step 1 without a state reset inside an effect.
 */
export function DeleteAccountSheet({ visible, onClose }: Props) {
  const theme = useTheme();
  const [step, setStep] = useState<1 | 2>(1);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State updates are async: the ref is what actually stops a second tap from deleting twice.
  const busy = useRef(false);

  // While deleting, backdrop, drag and the Android back button all land here and are ignored.
  const close = () => {
    if (!busy.current) onClose();
  };

  const confirm = async () => {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    setError(null);
    const result = await deleteAccount();
    if (result.ok) {
      // The moment the account is really gone: the one place that earns a haptic. The screen is replaced
      // right after, so the sheet is left as it is.
      void warning();
      return;
    }
    busy.current = false;
    setDeleting(false);
    setError(result.message);
  };

  const copy = step === 1 ? DELETE_ACCOUNT.step1 : DELETE_ACCOUNT.step2;

  return (
    <BottomSheet visible={visible} onClose={close} title={copy.title} variant="confirm">
      <FadeIn key={step} duration={240} drift={6} style={{ gap: 6 }}>
        <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted, paddingBottom: 14 }}>
          {copy.body}
        </Text>
        {step === 2 && error ? (
          <View style={{ paddingBottom: 14 }}>
            <ErrorLine message={error} />
          </View>
        ) : null}
        {step === 1 ? (
          <>
            <Button variant="warm" label={DELETE_ACCOUNT.step1.confirm} onPress={() => setStep(2)} />
            <View style={{ marginTop: 4 }}>
              <Button variant="outline" label={DELETE_ACCOUNT.step1.cancel} onPress={close} />
            </View>
          </>
        ) : (
          <>
            <Button
              variant="warm"
              label={deleting ? DELETE_ACCOUNT.step2.confirming : DELETE_ACCOUNT.step2.confirm}
              disabled={deleting}
              accessibilityState={{ busy: deleting, disabled: deleting }}
              onPress={confirm}
            />
            <View style={{ marginTop: 4 }}>
              <Button
                variant="outline"
                label={DELETE_ACCOUNT.step2.back}
                disabled={deleting}
                onPress={() => {
                  setError(null);
                  setStep(1);
                }}
              />
            </View>
          </>
        )}
      </FadeIn>
    </BottomSheet>
  );
}
