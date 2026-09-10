/**
 * Utility to generate standard update success messages and handle success toast alerts.
 */
export const getUpdateSuccessMessage = (moduleName: string): string => {
  return `${moduleName} updated successfully`;
};

export const showUpdateSuccessToast = (
  moduleName: string,
  showToastFn: (message: string, type: 'success' | 'error') => void
): void => {
  showToastFn(getUpdateSuccessMessage(moduleName), 'success');
};

export { SuccessPopup } from '@/components/ui/SuccessPopup';
export type { SuccessPopupProps } from '@/components/ui/SuccessPopup';
export { StatusMessagePopup } from '@/components/ui/StatusMessagePopup';
export type { StatusMessagePopupProps } from '@/components/ui/StatusMessagePopup';
