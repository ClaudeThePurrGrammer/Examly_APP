import { KeyboardAvoidingView, Platform, ScrollView, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FadeIn } from '@/components/ui/fade-in';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export const ONBOARDING_STEPS = 4;

export type StepLayoutProps = ViewProps & {
  step: number;
  title: string;
  subtitle: string;
  /** Shown centered above the title — the welcome step's logo, others skip it. */
  headerVisual?: React.ReactNode;
  /** Pinned to the bottom, above the safe-area inset: the step's CTA. */
  footer: React.ReactNode;
};

/** Shared frame for the four onboarding screens: progress, copy, body, CTA. */
export function StepLayout({ step, title, subtitle, headerVisual, footer, children }: StepLayoutProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.xl,
          paddingTop: insets.top + theme.spacing.xl,
          paddingBottom: theme.spacing.xl,
          gap: theme.spacing.xl,
        }}>
        <View style={{ gap: theme.spacing.md }}>
          <StepIndicator step={step} />
          <FadeIn style={{ gap: theme.spacing.md }}>
            {headerVisual ? (
              <View style={{ alignItems: 'center', paddingVertical: theme.spacing.md }}>
                {headerVisual}
              </View>
            ) : null}
            <View style={{ gap: theme.spacing.sm }}>
              <Text variant="title" style={headerVisual ? { textAlign: 'center' } : undefined}>
                {title}
              </Text>
              <Text
                variant="body"
                tone="muted"
                style={headerVisual ? { textAlign: 'center' } : undefined}>
                {subtitle}
              </Text>
            </View>
          </FadeIn>
        </View>

        <FadeIn delay={60}>{children}</FadeIn>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: theme.spacing.xl,
          paddingTop: theme.spacing.md,
          paddingBottom: insets.bottom + theme.spacing.lg,
          gap: theme.spacing.sm,
          borderTopWidth: theme.borderWidth.hairline,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.background,
        }}>
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
}

function StepIndicator({ step }: { step: number }) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
      {Array.from({ length: ONBOARDING_STEPS }, (_, index) => (
        <View
          key={index}
          style={{
            height: 3,
            flex: 1,
            borderRadius: theme.radius.sm,
            backgroundColor: index < step ? theme.colors.accent : theme.colors.border,
          }}
        />
      ))}
      <Text variant="label" tone="subtle">
        {step}/{ONBOARDING_STEPS}
      </Text>
    </View>
  );
}
