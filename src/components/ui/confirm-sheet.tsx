import { View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ConfirmSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  /** Defaults to "Annulla". */
  cancelLabel?: string;
  /** Called after the sheet is asked to close, so the caller never has to close it itself. */
  onConfirm: () => void;
  /** `warm` is the only tone: a confirmation is a consequence, not an alarm (no red). */
  tone?: 'warm';
};

/**
 * The in-app replacement for `Alert.alert` confirmations: same copy and
 * actions, but a sheet that matches the design system instead of a system
 * dialog. Motion belongs entirely to `BottomSheet`.
 */
export function ConfirmSheet({
  visible,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Annulla',
  onConfirm,
  tone = 'warm',
}: ConfirmSheetProps) {
  const theme = useTheme();

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} variant="confirm">
      {description ? (
        <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted, paddingBottom: 14 }}>
          {description}
        </Text>
      ) : null}
      <Button
        variant={tone}
        label={confirmLabel}
        accessibilityHint="Conferma l'azione"
        // The sheet stays mounted through its exit animation: without this a second
        // tap would run the (often destructive) action twice.
        disabled={!visible}
        onPress={() => {
          onClose();
          onConfirm();
        }}
      />
      {/* 6 gap + 4 margin: the board's Annulla sits 10 under the confirm button. */}
      <View style={{ marginTop: 4 }}>
        <Button variant="outline" label={cancelLabel} disabled={!visible} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}
