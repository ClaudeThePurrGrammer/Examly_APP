import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { GradientFill } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { AvatarPalette } from '@/constants/theme';
import { pickAvatarPhoto, removeAvatarPhoto } from '@/features/profile/avatar-photo';
import { AVATAR_SYMBOLS, avatarSymbolLabel, normalizeAvatar } from '@/features/profile/avatar-logic';
import { useTheme } from '@/hooks/use-theme';
import type { AvatarChoice, StudentProfile } from '@/types';

export type ProfileEditSheetProps = {
  visible: boolean;
  onClose: () => void;
  draft: StudentProfile;
  /** The photo already stored in the profile; a draft photo different from it is only a candidate. */
  savedPhoto?: string;
  /** Initials of the draft's name, so the preview follows what is being typed. */
  initials: string;
  onChange: (draft: StudentProfile) => void;
  saving: boolean;
  failed: boolean;
  onSave: () => void;
};

const SWATCH = 40;
const SYMBOL_TILE = 46;

/**
 * "Modifica profilo": the picture (colour and symbol, with a live preview),
 * then name, university and course. The draft lives in the screen so the sheet
 * can close without losing its animation.
 */
export function ProfileEditSheet({
  visible,
  onClose,
  draft,
  savedPhoto,
  initials,
  onChange,
  saving,
  failed,
  onSave,
}: ProfileEditSheetProps) {
  const theme = useTheme();
  const avatar = normalizeAvatar(draft.avatar);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  // A photo picked in this sheet and then replaced or dropped was never saved: its file goes now.
  const dropCandidatePhoto = () => {
    if (avatar?.photo && avatar.photo !== savedPhoto) removeAvatarPhoto(avatar.photo);
  };
  const choosePhoto = async () => {
    setPhotoNotice(null);
    const result = await pickAvatarPhoto();
    if (result.status === 'picked') {
      dropCandidatePhoto();
      onChange({
        ...draft,
        avatar: {
          color: avatar?.color ?? AvatarPalette[0].id,
          symbol: null,
          photo: result.name,
        },
      });
    } else if (result.status === 'denied') {
      setPhotoNotice('Examly non può leggere le tue foto. Puoi consentirlo dalle impostazioni del telefono.');
    } else if (result.status === 'failed') {
      setPhotoNotice('Non sono riuscito a caricare la foto. Riprova.');
    }
  };
  const clearPhoto = () => {
    dropCandidatePhoto();
    setPhotoNotice(null);
    onChange({
      ...draft,
      avatar: avatar ? { color: avatar.color, symbol: avatar.symbol } : undefined,
    });
  };

  // Choosing a colour keeps the symbol; choosing "Predefinito" clears both,
  // because the default tile is the glass one and has no colour to hold it.
  const setColor = (color: string | null) =>
    onChange({
      ...draft,
      avatar: color === null ? undefined : ({ color, symbol: avatar?.symbol ?? null } satisfies AvatarChoice),
    });
  // A symbol needs a colour to sit on; the first one is the fallback.
  const setSymbol = (symbol: string | null) =>
    onChange({
      ...draft,
      avatar: { color: avatar?.color ?? AvatarPalette[0].id, symbol },
    });

  const sectionLabel = {
    ...theme.typeV2.sectionLabel,
    color: theme.colors.textMuted,
    textTransform: 'uppercase' as const,
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Modifica profilo">
      <View style={{ gap: theme.spacing.lg }}>
        <View style={{ alignItems: 'center', paddingVertical: 4 }}>
          {/* The preview sits on the sheet's paper, so it gets the green it would have on the header. */}
          <View
            style={{
              padding: 10,
              borderRadius: 34,
              overflow: 'hidden',
              backgroundColor: theme.colors.accentFill,
            }}>
            <Avatar size={84} initials={initials} choice={draft.avatar} />
          </View>
        </View>

        <View style={{ gap: theme.spacing.sm }}>
          <Text style={sectionLabel}>Foto</Text>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                label={avatar?.photo ? 'Cambia foto' : 'Scegli dalla galleria'}
                variant="secondary"
                onPress={choosePhoto}
              />
            </View>
            {avatar?.photo ? (
              <View style={{ flex: 1 }}>
                <Button label="Rimuovi foto" variant="secondary" onPress={clearPhoto} />
              </View>
            ) : null}
          </View>
          {photoNotice ? (
            <Text
              style={{
                ...theme.typeV2.footnote,
                color: theme.colors.textMuted,
              }}
              accessibilityRole="alert">
              {photoNotice}
            </Text>
          ) : null}
        </View>

        {/* With a photo, colour and symbol have nothing to colour: they come back after "Rimuovi foto". */}
        {avatar?.photo ? null : (
          <>
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={sectionLabel}>Colore</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 12,
                  paddingVertical: 4,
                  paddingHorizontal: 2,
                }}>
                <Swatch
                  label="Predefinito"
                  selected={!avatar}
                  onPress={() => setColor(null)}
                  gradient={theme.hero.card}
                />
                {AvatarPalette.map((entry) => (
                  <Swatch
                    key={entry.id}
                    label={entry.label}
                    selected={avatar?.color === entry.id}
                    onPress={() => setColor(entry.id)}
                    gradient={{
                      angle: 145,
                      stops: [
                        ['0', entry.from],
                        ['1', entry.to],
                      ],
                    }}
                  />
                ))}
              </ScrollView>
            </View>

            <View style={{ gap: theme.spacing.sm }}>
              <Text style={sectionLabel}>Simbolo</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 10,
                  paddingVertical: 4,
                  paddingHorizontal: 2,
                }}>
                <SymbolTile label="Iniziali" selected={!avatar?.symbol} onPress={() => setSymbol(null)}>
                  <Text
                    style={{
                      fontFamily: theme.fontFamily.semibold,
                      fontSize: 16,
                      color: !avatar?.symbol ? theme.colors.accent : theme.colors.textMuted,
                    }}>
                    Aa
                  </Text>
                </SymbolTile>
                {AVATAR_SYMBOLS.map((symbol) => (
                  <SymbolTile
                    key={symbol}
                    label={avatarSymbolLabel(symbol)}
                    selected={avatar?.symbol === symbol}
                    onPress={() => setSymbol(symbol)}>
                    <Icon
                      name={symbol}
                      size={22}
                      strokeWidth={1.9}
                      color={avatar?.symbol === symbol ? theme.colors.accent : theme.colors.textMuted}
                    />
                  </SymbolTile>
                ))}
              </ScrollView>
            </View>
          </>
        )}

        <View style={{ gap: theme.spacing.md }}>
          <TextField
            label="Come ti chiami"
            placeholder="Il tuo nome"
            value={draft.name}
            onChangeText={(value) => onChange({ ...draft, name: value })}
            autoCapitalize="words"
          />
          <TextField
            label="Università"
            placeholder="Es. Università di Bologna"
            value={draft.university}
            onChangeText={(value) => onChange({ ...draft, university: value })}
          />
          <TextField
            label="Corso di studi"
            placeholder="Es. Ingegneria Informatica"
            value={draft.degree}
            onChangeText={(value) => onChange({ ...draft, degree: value })}
          />
        </View>

        {failed ? (
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }} accessibilityRole="alert">
            Non sono riuscito a salvare. Riprova.
          </Text>
        ) : null}
        <Button label={saving ? 'Salvo…' : 'Salva'} disabled={saving} onPress={onSave} />
      </View>
    </BottomSheet>
  );
}

function Swatch({
  label,
  selected,
  onPress,
  gradient,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  gradient: Parameters<typeof GradientFill>[0]['gradient'];
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={4}
      onPress={onPress}
      // The ring is a separate, larger circle around the swatch so the colour itself keeps its full size.
      style={{
        width: SWATCH + 8,
        height: SWATCH + 8,
        borderRadius: (SWATCH + 8) / 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: selected ? theme.colors.accent : 'transparent',
      }}>
      <View
        style={{
          width: SWATCH,
          height: SWATCH,
          borderRadius: SWATCH / 2,
          overflow: 'hidden',
        }}>
        <GradientFill gradient={gradient} />
        {selected ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={18} strokeWidth={2.2} color={theme.hero.on} />
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

function SymbolTile({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        width: SYMBOL_TILE,
        height: SYMBOL_TILE,
        borderRadius: theme.radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? theme.colors.accentMuted : theme.colors.muted,
        borderWidth: 1.5,
        borderColor: selected ? theme.colors.accent : 'transparent',
      }}>
      {children}
    </PressableScale>
  );
}
