import { router } from 'expo-router';
import type { Href } from 'expo-router';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import type { IconName } from '@/components/ui/icon';

type AddEntry = { icon: IconName; title: string; subtitle: string; href: Href };

/**
 * The four things a student can create, in the order they usually need
 * them. Each one opens a form sheet that already exists — this menu is a
 * router, it owns no form of its own.
 */
const ENTRIES: AddEntry[] = [
  {
    icon: 'exam',
    title: 'Aggiungi esame',
    subtitle: 'Nome, data e corso: da qui nasce il piano',
    href: '/add/exam',
  },
  {
    icon: 'book',
    title: 'Aggiungi corso',
    subtitle: 'La materia a cui collegare gli esami',
    href: '/add/course',
  },
  {
    icon: 'check',
    title: 'Aggiungi promemoria',
    subtitle: 'Un impegno singolo con una scadenza',
    href: '/add/task',
  },
  {
    icon: 'calendar',
    title: 'Aggiungi evento',
    subtitle: 'Scadenza o lezione ricorrente',
    href: '/calendar-event/create',
  },
];

export type HomeAddMenuProps = {
  visible: boolean;
  onClose: () => void;
};

/**
 * Replaces the old "Altro" list at the bottom of Home: creation lives
 * behind the header's "+", not in a scrollable list competing with the
 * plan for attention.
 */
export function HomeAddMenu({ visible, onClose }: HomeAddMenuProps) {
  const open = (href: Href) => {
    onClose();
    router.push(href);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Cosa vuoi aggiungere?">
      <ListSection>
        {ENTRIES.map((entry) => (
          <ListRow
            key={entry.title}
            icon={entry.icon}
            title={entry.title}
            subtitle={entry.subtitle}
            onPress={() => open(entry.href)}
          />
        ))}
      </ListSection>
    </BottomSheet>
  );
}
