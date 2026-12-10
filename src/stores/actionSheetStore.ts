import { create } from 'zustand';

export interface ActionSheetAction {
  label: string;
  icon?: string;
  destructive?: boolean;
  onPress: () => void;
}

export interface ActionSheetOptions {
  title?: string;
  message?: string;
  actions: ActionSheetAction[];
  cancelLabel?: string;
}

interface ActionSheetState {
  visible: boolean;
  options: ActionSheetOptions | null;
  show: (options: ActionSheetOptions) => void;
  dismiss: () => void;
}

export const useActionSheetStore = create<ActionSheetState>((set) => ({
  visible: false,
  options: null,

  show: (options) => {
    set({ visible: true, options });
  },

  dismiss: () => {
    set({ visible: false, options: null });
  },
}));
