import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Theme } from '@/constants/theme';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

/**
 * Stack.Screen options for a "sheet form" route: a rounded, draggable form
 * sheet with no native header — every form sheet draws its own Annulla/Salva
 * bar via `FormSheetScaffold` instead, since native headers aren't reliably
 * supported inside a formSheet presentation on Android. Opens near-full
 * height by default (index 1 of the two detents) so a long form isn't
 * cramped, but stays draggable to the shorter detent.
 */
export function formSheetScreenOptions(theme: Theme) {
  return {
    headerShown: false,
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.92, 1],
    sheetInitialDetentIndex: 1,
    sheetGrabberVisible: true,
    sheetCornerRadius: theme.radius.sheet,
  };
}

export type FormSheetScaffoldProps = {
  title: string;
  onCancel: () => void;
  onSave: () => void;
  saveLabel?: string;
  cancelLabel?: string;
  saveDisabled?: boolean;
  children: ReactNode;
};

/**
 * The body of every "aggiungi/modifica" screen: a fixed Annulla/Salva bar
 * (Promemoria-style — Annulla left, Salva right, title centered) above a
 * scrollable form. Screens using this pass `presentation: 'formSheet'` via
 * `formSheetScreenOptions` and keep `headerShown: false`, since this bar
 * replaces the native header entirely (docs/design-language.md §2, pattern C).
 */
export function FormSheetScaffold({
  title,
  onCancel,
  onSave,
  saveLabel = 'Salva',
  cancelLabel = 'Annulla',
  saveDisabled = false,
  children,
}: FormSheetScaffoldProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          // No safe-area inset here: a formSheet is presented *below* the
          // status bar, so adding the window's top inset padded the bar by a
          // phantom ~55px and squeezed it against the content under it.
          paddingTop: theme.spacing.sm,
          paddingBottom: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          borderBottomWidth: theme.borderWidth.hairline,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.card,
        }}>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Text onPress={onCancel} accessibilityRole="button" variant="body" tone="muted">
            {cancelLabel}
          </Text>
        </View>

        <Text variant="heading" numberOfLines={1} style={{ flex: 2, textAlign: 'center' }}>
          {title}
        </Text>

        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Text
            onPress={saveDisabled ? undefined : onSave}
            accessibilityRole="button"
            accessibilityState={{ disabled: saveDisabled }}
            variant="bodyMedium"
            tone={saveDisabled ? 'subtle' : 'accent'}>
            {saveLabel}
          </Text>
        </View>
      </View>

      <ScrollView
        // Explicit flex so the form can never grow past the sheet and paint
        // over the bar above it — the bar is a sibling, not an overlay.
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: theme.spacing.xl,
          paddingBottom: theme.spacing.xl + insets.bottom,
          gap: theme.spacing.lg,
        }}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
