import { View } from 'react-native';

import { ADD } from '@/constants/copy';
import { DateBlock, NameField, Section, TuckedError } from '@/features/add/add-parts';
import type { GateError } from '@/features/add/use-add-gate';
import type { FloatingFieldProps } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';

export type TaskFieldsProps = {
  title: string;
  date: ISODate | null;
  onTitle: (title: string) => void;
  onDate: (date: ISODate) => void;
  error: GateError;
  shakeStyle: FloatingFieldProps['shakeStyle'];
  /**
   * The calendar sheet draws its own `Section` around whichever kind is
   * showing; the standalone "Aggiungi promemoria" sheet lets this one do it.
   */
  bare?: boolean;
  /** Editing: keep a reminder whose date has already passed. */
  allowPast?: boolean;
};

/** Title and date of a personal reminder. Shared by "Aggiungi promemoria" and the calendar's event sheet. */
export function TaskFields({
  title,
  date,
  onTitle,
  onDate,
  error,
  shakeStyle,
  bare,
  allowPast,
}: TaskFieldsProps) {
  const theme = useTheme();
  const body = (
    <>
      <View style={{ gap: theme.spacing.gutter }}>
        <NameField
          label={ADD.task.nameLabel}
          placeholder={ADD.task.namePlaceholder}
          value={title}
          hasValue={title.trim().length > 0}
          hasError={error?.field === 'name'}
          shakeStyle={shakeStyle}
          onChangeText={onTitle}
        />
        {error?.field === 'name' ? <TuckedError message={error.message} /> : null}
      </View>
      <DateBlock
        value={date}
        error={error?.field === 'date' ? error.message : null}
        accessibilityLabel="Scegli la data del promemoria"
        onChange={onDate}
        allowPast={allowPast}
      />
    </>
  );
  return bare ? body : <Section>{body}</Section>;
}
