import { useToastStore, type ToastType } from '../stores/toastStore';
import { useConfirmStore, type ConfirmOptions } from '../stores/confirmStore';
import { useActionSheetStore, type ActionSheetOptions } from '../stores/actionSheetStore';
import { triggerHaptic } from '../hooks/useHaptic';

const toastHapticMap: Record<ToastType, Parameters<typeof triggerHaptic>[0]> = {
  success: 'success',
  error: 'error',
  warning: 'warning',
  info: 'light',
};

function toast(type: ToastType, title: string, message?: string) {
  triggerHaptic(toastHapticMap[type]);
  useToastStore.getState().addToast({ type, title, message });
}

export const showToast = {
  success: (title: string, message?: string) => toast('success', title, message),
  error: (title: string, message?: string) => toast('error', title, message),
  info: (title: string, message?: string) => toast('info', title, message),
  warning: (title: string, message?: string) => toast('warning', title, message),
};

export function confirm(options: ConfirmOptions): Promise<boolean> {
  triggerHaptic(options.destructive ? 'warning' : 'light');
  return useConfirmStore.getState().show(options);
}

export function showActionSheet(options: ActionSheetOptions): void {
  useActionSheetStore.getState().show(options);
}
