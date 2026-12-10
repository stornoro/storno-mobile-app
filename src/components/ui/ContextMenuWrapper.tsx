import React from 'react';
import { Pressable } from 'react-native';
import { showActionSheet } from '../../utils/feedback';

export interface ContextMenuAction {
  key: string;
  title: string;
  destructive?: boolean;
  onSelect: () => void;
}

interface ContextMenuWrapperProps {
  actions: ContextMenuAction[];
  children: React.ReactNode;
}

export function ContextMenuWrapper({ actions, children }: ContextMenuWrapperProps) {
  if (actions.length === 0) return <>{children}</>;

  function handleLongPress() {
    showActionSheet({
      actions: actions.map((a) => ({
        label: a.title,
        onPress: a.onSelect,
        destructive: a.destructive,
      })),
    });
  }

  return (
    <Pressable onLongPress={handleLongPress}>
      {children}
    </Pressable>
  );
}
