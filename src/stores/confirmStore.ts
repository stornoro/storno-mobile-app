import { create } from 'zustand';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface ConfirmState {
  visible: boolean;
  options: ConfirmOptions | null;
  resolve: ((value: boolean) => void) | null;
  show: (options: ConfirmOptions) => Promise<boolean>;
  respond: (value: boolean) => void;
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  visible: false,
  options: null,
  resolve: null,

  show: (options) => {
    return new Promise<boolean>((resolve) => {
      set({ visible: true, options, resolve });
    });
  },

  respond: (value) => {
    const { resolve } = get();
    resolve?.(value);
    set({ visible: false, options: null, resolve: null });
  },
}));
