import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { formatDate } from '../../lib/date';
import { Button } from '../ui/button';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { FormAlert } from '../ui/form-alert';
import { FormField } from '../ui/form-field';
import { Input } from '../ui/input';
import type { Delivery } from './delivery-constants';
import { DELIVERIES_QUERY_KEY } from './delivery-constants';

interface GstBillDialogProps {
  delivery: Delivery | null;
  onClose: () => void;
}

// Adds, changes or removes only the GST bill number of a delivery. Works on a closed lot too: the GST
// bill is often made after the lot is finished.
export const GstBillDialog = ({ delivery, onClose }: GstBillDialogProps) => {
  const queryClient = useQueryClient();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setValue(delivery?.gstBillNumber ?? '');
    setError(null);
  }, [delivery]);

  const mutation = useMutation({
    mutationFn: (gstBillNumber: string | null) => apiClient.patch<Delivery>(`/deliveries/${delivery?.id}/gst-bill`, { gstBillNumber }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DELIVERIES_QUERY_KEY });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : 'Something went wrong. Please try again.'),
  });
  const current = delivery?.gstBillNumber ?? null;
  const next = value.trim();

  return (
    <Dialog open={Boolean(delivery)} onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{current ? 'Edit GST Bill Number' : 'Add GST Bill Number'}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!next || next === current) return;
            setError(null);
            mutation.mutate(next);
          }}
        >
          <DialogBody className="space-y-3">
            {error ? <FormAlert tone="error">{error}</FormAlert> : null}
            {delivery ? (
              <p className="rounded-md bg-muted px-3 py-2 text-sm">
                <span className="font-semibold">Challan #{delivery.challanNumber}</span> · {delivery.party.name}
                <span className="block text-xs text-muted-foreground">
                  Lot {delivery.cuttingEntry.lotNumber} · {delivery.cuttingEntry.item.itemName} · {delivery.totalQuantity.toLocaleString('en-IN')} pcs ·{' '}
                  {formatDate(delivery.date)}
                </span>
              </p>
            ) : null}
            <FormField label="GST Bill Number" required htmlFor="gst-bill-number">
              <Input id="gst-bill-number" autoFocus autoComplete="off" maxLength={50} value={value} onChange={(e) => setValue(e.target.value)} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            {current ? (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive"
                disabled={mutation.isPending}
                onClick={() => {
                  setError(null);
                  mutation.mutate(null);
                }}
              >
                Remove
              </Button>
            ) : null}
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending} disabled={!next || next === current}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
