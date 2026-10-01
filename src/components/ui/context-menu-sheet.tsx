import { useEffect, type ReactNode } from 'react';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { hapticFor } from '@/components/ui/haptics';
import type { IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';

export type ContextMenuAction = {
  icon?: IconName;
  /** Overrides `icon` with an element — used for Aurey, who has a mark, not an icon. */
  leading?: ReactNode;
  label: string;
  /** One line on what it does, when the label alone leaves a doubt. */
  subtitle?: string;
  onPress: () => void;
  destructive?: boolean;
};

export type ContextMenuSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** What the menu is about — the row's own name. */
  title: string;
  actions: ContextMenuAction[];
};

/**
 * The app's one contextual menu: a short sheet of actions, opened by a long
 * press on a row or card.
 *
 * Built on `BottomSheet` rather than a second sheet system, and made of
 * ordinary `ListRow`s — which is also what makes it the *accessible*
 * counterpart to the swipe gestures: every action reachable by swiping a
 * row is reachable here by tapping, with a real label a screen reader can
 * read out.
 */
export function ContextMenuSheet({ visible, onClose, title, actions }: ContextMenuSheetProps) {
  // The haptic belongs to opening the menu, so it fires once here instead
  // of at each of the call sites that can open one.
  useEffect(() => {
    if (visible) void hapticFor('menuOpened');
  }, [visible]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <ListSection>
        {actions.map((action) => (
          <ListRow
            key={action.label}
            icon={action.destructive ? undefined : action.icon}
            leading={action.destructive ? undefined : action.leading}
            title={action.label}
            subtitle={action.subtitle}
            destructive={action.destructive}
            onPress={() => {
              onClose();
              action.onPress();
            }}
          />
        ))}
      </ListSection>
    </BottomSheet>
  );
}
