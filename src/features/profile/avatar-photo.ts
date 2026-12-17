import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/**
 * The profile photo: picked from the gallery, cropped square by the system
 * picker, then copied into the app's own document folder. The picker's result
 * lives in a cache the system may empty, and its absolute path is not stable
 * across app updates (iOS moves the container), so what the profile stores is
 * only the file NAME; the full URI is rebuilt each time it is drawn.
 */

const PREFIX = 'avatar-';

export type PickPhotoResult =
  { status: 'picked'; name: string } | { status: 'cancelled' } | { status: 'denied' } | { status: 'failed' };

/** Full URI of a stored photo name, or null when the name is empty or the file is gone. */
export function avatarPhotoUri(name: string | undefined): string | null {
  if (!name || !name.startsWith(PREFIX)) return null;
  try {
    const file = new File(Paths.document, name);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** Opens the gallery, lets the student crop a square, and stores the result. */
export async function pickAvatarPhoto(): Promise<PickPhotoResult> {
  try {
    // Only needed on some Android versions and when iOS has the limited-access picker;
    // the system picker itself works without it on current OS versions.
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted && !permission.canAskAgain) return { status: 'denied' };

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return { status: 'cancelled' };

    const source = new File(result.assets[0].uri);
    // A new name every time, so the image component never serves the previous photo from its cache.
    const name = `${PREFIX}${Date.now()}.jpg`;
    source.copy(new File(Paths.document, name));
    return { status: 'picked', name };
  } catch {
    return { status: 'failed' };
  }
}

/** Deletes one stored photo. Never throws: a missing file is already the goal. */
export function removeAvatarPhoto(name: string | undefined): void {
  if (!name || !name.startsWith(PREFIX)) return;
  try {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  } catch {
    // Nothing useful to do: the profile no longer points at it either way.
  }
}
