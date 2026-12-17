import { Image, type ImageSourcePropType } from 'react-native';

/**
 * The Google and Apple marks on the sign-in buttons.
 *
 * They are the providers' own trademarks and their brand rules decide how they
 * look (Google: the standard "G" on a neutral button; Apple: the Apple logo on a
 * black, white or outlined button). So they are NOT drawn here: download the
 * official assets from each provider's brand kit, save them in
 * `assets/images/auth/` and point the two constants below at them:
 *
 *   export const GOOGLE_MARK = require('../../../assets/images/auth/google.png');
 *   export const APPLE_MARK = require('../../../assets/images/auth/apple.png');
 *
 * Until then the buttons are text only. [Unverified] The exact variants and
 * sizes the stores accept are in the Google Identity branding guidelines and
 * Apple's Human Interface Guidelines for Sign in with Apple; check them there.
 */
export const GOOGLE_MARK: ImageSourcePropType | null = require('../../../assets/images/auth/google.png');
export const APPLE_MARK: ImageSourcePropType | null = require('../../../assets/images/auth/apple.png');
/** Same logo in white, for the dark theme (Apple's black logo would vanish on dark surfaces). */
export const APPLE_MARK_ON_DARK: ImageSourcePropType | null = require('../../../assets/images/auth/apple-white.png');

const MARK_SIZE = 20;

/** The mark for a button's `leading` slot, or undefined while no asset is configured. */
export function providerMark(provider: 'google' | 'apple', dark = false) {
  const source = provider === 'google' ? GOOGLE_MARK : dark ? APPLE_MARK_ON_DARK : APPLE_MARK;
  if (!source) return undefined;
  return (
    <Image
      source={source}
      accessible={false}
      style={{ width: MARK_SIZE, height: MARK_SIZE }}
      resizeMode="contain"
    />
  );
}
