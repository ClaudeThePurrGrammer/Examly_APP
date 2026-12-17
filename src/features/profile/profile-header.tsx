import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroHeader } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { BookEmboss } from '@/features/profile/book-emboss';
import { PopIn } from '@/features/profile/profile-motion';
import { PROFILE_HEADER_TOP_OFFSET } from '@/features/profile/profile-scaffold';
import { useTheme } from '@/hooks/use-theme';
import type { AvatarChoice } from '@/types';

const AVATAR_SIZE = 84;

export type ProfileHeaderProps = {
  loading: boolean;
  initials: string;
  name: string;
  /** The account's address; absent in a development build without accounts. */
  email: string | null;
  line: string;
  avatar?: AvatarChoice;
};

/**
 * Profilo's tall green header: no large title, the person is the title, centred under the two
 * glass buttons (back and "Modifica profilo"). The header stays on screen while loading; only the
 * name block turns into bars.
 */
export function ProfileHeader({ loading, initials, name, email, line, avatar }: ProfileHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <HeroHeader
      style={{
        paddingTop: insets.top + PROFILE_HEADER_TOP_OFFSET - 12,
        paddingHorizontal: 24,
        paddingBottom: 58,
        alignItems: 'center',
      }}>
      <BookEmboss />

      <PopIn style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}>
        {loading ? (
          <View
            style={{
              width: AVATAR_SIZE,
              height: AVATAR_SIZE,
              borderRadius: Math.round(AVATAR_SIZE * (22 / 64)),
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.hero.glassFill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.hero.glassBorder,
            }}>
            <Icon name="user" size={34} strokeWidth={1.9} color={theme.hero.on} />
          </View>
        ) : (
          <Avatar size={AVATAR_SIZE} initials={initials} choice={avatar} />
        )}
      </PopIn>

      <FadeIn delay={60} style={{ alignSelf: 'stretch', alignItems: 'center', gap: 3, marginTop: 14 }}>
        {loading ? (
          <View style={{ gap: 10, paddingVertical: 4, alignItems: 'center' }}>
            <Skeleton tone="onHero" width={150} height={22} radius={8} />
            <Skeleton tone="onHero" soft width={200} height={13} radius={7} />
          </View>
        ) : (
          <>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 26,
                lineHeight: 31,
                letterSpacing: -0.78,
                color: theme.hero.on,
                textAlign: 'center',
              }}>
              {name}
            </Text>
            {email ? (
              <Text
                numberOfLines={1}
                style={{ ...theme.typeV2.bodySmall, color: theme.hero.onSoft, textAlign: 'center' }}>
                {email}
              </Text>
            ) : null}
            <Text
              numberOfLines={2}
              style={{
                fontFamily: theme.fontFamily.regular,
                fontSize: 13,
                lineHeight: 18,
                color: theme.hero.onMuted,
                textAlign: 'center',
              }}>
              {line}
            </Text>
          </>
        )}
      </FadeIn>
    </HeroHeader>
  );
}
