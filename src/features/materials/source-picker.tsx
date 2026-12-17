import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { TactileButton } from '@/components/ui/tactile';
import { TextField } from '@/components/ui/text-field';
import { ChoiceTile } from '@/features/flow/flow-parts';
import { PICKER_MIME_TYPES, normalizeLink } from '@/features/materials/source-formats';
import { useTheme } from '@/hooks/use-theme';
import type { ConvertSource } from '@/services/material-convert.service';

type Mode = 'file' | 'photo' | 'link' | null;

export type SourcePickerProps = {
  disabled?: boolean;
  /** Called with a source the student picked; the parent converts it and shows progress. */
  onSource: (source: ConvertSource) => void;
  /** Something the picker itself could not do (permission refused, bad link): shown by the parent. */
  onProblem: (message: string) => void;
  /** When given, a fourth tile "Incolla testo" appears; the parent shows its own step for the text. */
  onPaste?: () => void;
};

/**
 * "Da dove lo prendiamo?": a file (PDF, Word, PowerPoint, image), a photo taken now, a link, or pasted
 * text, as four full-width tiles. The link field opens under its tile. Nothing here talks to the network.
 */
export function SourcePicker({ disabled = false, onSource, onProblem, onPaste }: SourcePickerProps) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>(null);
  const [link, setLink] = useState('');

  const pickFile = async () => {
    setMode('file');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: PICKER_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      onSource({
        kind: 'file',
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        size: asset.size,
      });
    } catch {
      onProblem('Non riesco ad aprire il selettore dei file.');
    } finally {
      setMode(null);
    }
  };

  const takePhoto = async () => {
    setMode('photo');
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        onProblem(
          'Per fotografare gli appunti serve il permesso alla fotocamera, nelle impostazioni del telefono.',
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        onProblem('Non sono riuscito a leggere la foto. Riprova.');
        return;
      }
      onSource({ kind: 'photo', base64: asset.base64, mimeType: asset.mimeType ?? 'image/jpeg' });
    } catch {
      onProblem('Non riesco ad aprire la fotocamera.');
    } finally {
      setMode(null);
    }
  };

  const readLink = () => {
    const url = normalizeLink(link);
    if (!url) {
      onProblem('Scrivi un link valido, per esempio esempio.it/appunti.');
      return;
    }
    onSource({ kind: 'link', url });
  };

  return (
    <View style={{ gap: theme.spacing.md }}>
      <ChoiceTile
        icon="exam"
        label="Documento"
        hint="PDF, Word, PowerPoint o immagine, fino a 12 MB"
        selected={mode === 'file'}
        disabled={disabled}
        onPress={pickFile}
      />
      <ChoiceTile
        icon="camera"
        label="Foto"
        hint="Fotografa appunti o pagine di un libro"
        selected={mode === 'photo'}
        disabled={disabled}
        onPress={takePhoto}
      />
      <ChoiceTile
        icon="link"
        label="Link"
        hint="Una pagina web pubblica"
        selected={mode === 'link'}
        disabled={disabled}
        onPress={() => setMode((current) => (current === 'link' ? null : 'link'))}
      />
      {mode === 'link' ? (
        <View style={{ gap: theme.spacing.md }}>
          <TextField
            accessibilityLabel="Link"
            placeholder="esempio.it/appunti"
            value={link}
            onChangeText={setLink}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            editable={!disabled}
            returnKeyType="go"
            onSubmitEditing={readLink}
            hint="I link ai video non sono ancora supportati."
          />
          <TactileButton
            label="Leggi il link"
            size="regular"
            onPress={readLink}
            disabled={disabled || link.trim() === ''}
          />
        </View>
      ) : null}
      {onPaste ? (
        <ChoiceTile
          icon="copy"
          label="Incolla testo"
          hint="Scrivi o incolla direttamente"
          disabled={disabled}
          onPress={onPaste}
        />
      ) : null}
    </View>
  );
}
