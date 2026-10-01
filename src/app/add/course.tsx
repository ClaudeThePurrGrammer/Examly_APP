import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { addCourse } from '@/services/semester.service';

export default function AddCourseScreen() {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) {
      setError('Dai un nome al corso.');
      return;
    }
    await addCourse(name);
    router.back();
  };

  return (
    <FormSheetScaffold title="Aggiungi corso" onCancel={() => router.back()} onSave={submit}>
      <Text variant="body" tone="muted">
        Il contenitore di esami e materiale. Puoi aggiungere orario e docente più avanti.
      </Text>

      <View style={{ gap: theme.spacing.md }}>
        <TextField
          label="Nome del corso"
          placeholder="Es. Programmazione II"
          value={name}
          onChangeText={setName}
          onSubmitEditing={submit}
          returnKeyType="done"
          error={error}
        />
      </View>
    </FormSheetScaffold>
  );
}
