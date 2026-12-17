import { Image, View } from 'react-native';

import { GradientFill } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { avatarPhotoUri } from '@/features/profile/avatar-photo';
import { findAvatarColor, normalizeAvatar } from '@/features/profile/avatar-logic';
import { useTheme } from '@/hooks/use-theme';
import type { AvatarChoice } from '@/types';

export type AvatarProps = {
  size: number;
  initials: string;
  /** Absent = the translucent glass tile of the green header. */
  choice?: AvatarChoice;
  /** Draw the pale ring that separates the tile from the green header. */
  ring?: boolean;
};

/**
 * The profile picture: a rounded tile with the student's initials or a symbol.
 * Radius is a fixed share of the size (22/64 on the header), so a bigger
 * preview keeps the same shape.
 */
export function Avatar({ size, initials, choice, ring = true }: AvatarProps) {
  const theme = useTheme();
  const safe = normalizeAvatar(choice);
  const color = findAvatarColor(safe?.color);
  const photoUri = avatarPhotoUri(safe?.photo);
  const radius = Math.round(size * (22 / 64));
  const fontSize = Math.round(size * 0.4);

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color ? undefined : theme.hero.glassFill,
        borderWidth: ring ? theme.borderWidth.hairline : 0,
        borderColor: theme.hero.glassBorder,
      }}>
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {!photoUri && color ? (
        <GradientFill
          gradient={{
            angle: 145,
            stops: [
              ['0', color.from],
              ['1', color.to],
            ],
          }}
        />
      ) : null}
      {photoUri ? null : safe?.symbol ? (
        <Icon
          name={safe.symbol as IconName}
          size={Math.round(size * 0.46)}
          strokeWidth={1.9}
          color={theme.hero.on}
        />
      ) : (
        <Text
          style={{
            fontFamily: theme.fontFamily.semibold,
            fontSize,
            lineHeight: Math.round(fontSize * 1.2),
            letterSpacing: -fontSize * 0.02,
            color: theme.hero.on,
          }}>
          {initials}
        </Text>
      )}
    </View>
  );
}
