import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { BedDeviceContext, IcuDevice, IcuDeviceFormRow } from '@/types/icuDevice';
import { useRegisterDevices, useUpdateDevice } from '@/hooks/useIcuDevices';

interface AddDeviceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bedContext: BedDeviceContext | null;
  existingDevice?: IcuDevice | null;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onRefresh?: () => Promise<void>;
}

type RowErrors = Partial<Record<keyof Omit<IcuDeviceFormRow, 'id'>, string>>;

const createEmptyRow = (): IcuDeviceFormRow => ({
  id: crypto.randomUUID(),
  deviceSerial: '',
  deviceName: '',
});

export function AddDeviceModal({
  open,
  onOpenChange,
  bedContext,
  existingDevice,
  onSuccess,
  onError,
  onRefresh,
}: AddDeviceModalProps) {
  const [deviceRows, setDeviceRows] = useState<IcuDeviceFormRow[]>([createEmptyRow()]);
  const [rowErrors, setRowErrors] = useState<Record<string, RowErrors>>({});

  const registerMutation = useRegisterDevices();
  const updateMutation = useUpdateDevice();
  const isSubmitting = registerMutation.isPending || updateMutation.isPending;
  const isEditMode = !!existingDevice;

  useEffect(() => {
    if (!open) return;

    if (existingDevice) {
      setDeviceRows([
        {
          id: crypto.randomUUID(),
          deviceSerial: existingDevice.device_serial,
          deviceName: existingDevice.name,
        },
      ]);
    } else {
      setDeviceRows([createEmptyRow()]);
    }
    setRowErrors({});
  }, [open, existingDevice]);

  const updateRow = (rowId: string, field: keyof Omit<IcuDeviceFormRow, 'id'>, value: string) => {
    setDeviceRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
    setRowErrors((prev) => {
      if (!prev[rowId]?.[field]) return prev;
      const next = { ...prev };
      delete next[rowId][field];
      if (Object.keys(next[rowId]).length === 0) delete next[rowId];
      return next;
    });
  };

  const addDeviceRow = () => {
    setDeviceRows((prev) => [...prev, createEmptyRow()]);
  };

  const removeDeviceRow = (rowId: string) => {
    if (deviceRows.length === 1) return;
    setDeviceRows((prev) => prev.filter((row) => row.id !== rowId));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, RowErrors> = {};

    deviceRows.forEach((row) => {
      const errors: RowErrors = {};
      if (!row.deviceSerial.trim()) {
        errors.deviceSerial = 'Device Serial is required';
      }
      if (!row.deviceName.trim()) {
        errors.deviceName = 'Device Name is required';
      }
      if (Object.keys(errors).length > 0) {
        nextErrors[row.id] = errors;
      }
    });

    setRowErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onOpenChange(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bedContext || !validate()) return;

    try {
      if (isEditMode && existingDevice) {
        const row = deviceRows[0];
        await updateMutation.mutateAsync({
          deviceId: existingDevice.id,
          payload: {
            device_serial: row.deviceSerial.trim(),
            name: row.deviceName.trim(),
          },
        });
        onSuccess('ICU Device Updated Successfully');
      } else {
        await registerMutation.mutateAsync(
          deviceRows.map((row) => ({
            bed_id: Number(bedContext.bedId),
            device_serial: row.deviceSerial.trim(),
            name: row.deviceName.trim(),
          }))
        );
        const count = deviceRows.length;
        onSuccess(
          count === 1
            ? 'ICU Device Registered Successfully'
            : `${count} ICU Devices Registered Successfully`
        );
      }

      onOpenChange(false);
      await onRefresh?.();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Failed to register ICU device');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="max-w-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-800 bg-white dark:bg-neutral-900 dark:bg-neutral-900 p-0 shadow-2xl rounded-3xl text-neutral-900 dark:text-neutral-100 max-h-[90vh] flex flex-col">
        <DialogHeader className="border-b border-neutral-100 dark:border-neutral-800 px-6 py-4 text-left shrink-0">
          <DialogTitle className="text-lg font-black text-neutral-900 dark:text-neutral-100">
            {isEditMode ? 'Update ICU Device' : 'Register ICU Device'}
          </DialogTitle>
          {!isEditMode && (
            <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 mt-1">
              Add one or more devices for this bed
            </p>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="space-y-4 px-6 py-5 overflow-y-auto flex-1 text-left">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-500">
                  {isEditMode ? 'Device Details' : 'Devices'}
                </p>
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={addDeviceRow}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#5B2D6E] hover:text-[#4a2459] transition-colors disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Another Device
                  </button>
                )}
              </div>

              {deviceRows.map((row, index) => (
                <div
                  key={row.id}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/50 p-3 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-neutral-700 dark:text-neutral-300">
                      Device {index + 1}
                    </span>
                    {!isEditMode && deviceRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeDeviceRow(row.id)}
                        disabled={isSubmitting}
                        className="p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-rose-500 hover:bg-rose-50 transition-colors disabled:opacity-50"
                        title="Remove device"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 block mb-1">
                      Device Serial
                    </label>
                    <input
                      type="text"
                      placeholder="Enter Device Serial"
                      value={row.deviceSerial}
                      onChange={(e) => updateRow(row.id, 'deviceSerial', e.target.value)}
                      disabled={isSubmitting}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 dark:text-neutral-500 focus:outline-none focus:border-[#5B2D6E] disabled:opacity-60"
                    />
                    {rowErrors[row.id]?.deviceSerial && (
                      <p className="mt-1 text-xs font-semibold text-rose-500">
                        {rowErrors[row.id].deviceSerial}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 block mb-1">
                      Device Name
                    </label>
                    <input
                      type="text"
                      placeholder="Enter Device Name"
                      value={row.deviceName}
                      onChange={(e) => updateRow(row.id, 'deviceName', e.target.value)}
                      disabled={isSubmitting}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 dark:text-neutral-500 focus:outline-none focus:border-[#5B2D6E] disabled:opacity-60"
                    />
                    {rowErrors[row.id]?.deviceName && (
                      <p className="mt-1 text-xs font-semibold text-rose-500">
                        {rowErrors[row.id].deviceName}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/70 p-3 space-y-2">
              <p className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-500">Bed Information</p>
              <div className="grid grid-cols-1 gap-1.5 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-400 dark:text-neutral-500">Floor</span>
                  <span>{bedContext?.floorName ?? '—'}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-400 dark:text-neutral-500">Room</span>
                  <span>{bedContext?.roomName ?? '—'}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-400 dark:text-neutral-500">Bed</span>
                  <span>{bedContext?.bedName ?? '—'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-neutral-800 px-6 py-4 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="border-neutral-200 dark:border-neutral-800 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#5B2D6E] hover:bg-[#4a2459] text-white shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditMode ? 'Updating...' : 'Registering...'}
                </>
              ) : isEditMode ? (
                'Update Device'
              ) : deviceRows.length > 1 ? (
                `Register ${deviceRows.length} Devices`
              ) : (
                'Register Device'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
