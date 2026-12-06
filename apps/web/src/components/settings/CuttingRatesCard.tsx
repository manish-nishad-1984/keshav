import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { FormAlert } from '../ui/form-alert';
import { FormField } from '../ui/form-field';
import { usePermissions } from '../../hooks/use-permissions';
import { CUTTING_RATES_QUERY_KEY, type CuttingRates } from '../cutting/cutting-constants';

const FIELDS: { key: keyof CuttingRates; label: string; hint: string }[] = [
  { key: 'offline', label: 'Offline lot (₹ / pc)', hint: 'Lot marked Offline' },
  { key: 'online', label: 'Online lot (₹ / pc)', hint: 'Lot marked Online' },
  { key: 'set', label: 'Co-ord set (₹ / pc)', hint: 'T-shirt + pant, shirt + pant, shorts set' },
];

// Per-piece cutting labour for a Variable cutting karigar, picked on the Cutting Entry. A saved lot
// keeps the rate it was made with, so changing these never alters old lots.
export const CuttingRatesCard = () => {
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canUpdate = isSuperAdmin || hasPermission('company_settings:update');
  const [rates, setRates] = useState<Record<keyof CuttingRates, string>>({ offline: '', online: '', set: '' });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const { data } = useQuery({
    queryKey: CUTTING_RATES_QUERY_KEY,
    queryFn: () => apiClient.get<CuttingRates>('/cutting/rates'),
  });
  useEffect(() => {
    if (data) setRates({ offline: String(data.offline), online: String(data.online), set: String(data.set) });
  }, [data]);

  const mutation = useMutation({
    mutationFn: () => apiClient.put('/cutting/rates', { offline: Number(rates.offline), online: Number(rates.online), set: Number(rates.set) }),
    onSuccess: () => {
      setError(null);
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: CUTTING_RATES_QUERY_KEY });
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : 'Could not save rates.'),
  });

  const valid = FIELDS.every((f) => Number(rates[f.key]) > 0);

  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div>
            <h3 className="text-sm font-semibold">Cutting rates</h3>
            <p className="text-xs text-muted-foreground">
              Per-piece cutting labour for a Variable cutting karigar (chosen on the Cutting Entry). Old lots keep their rate.
            </p>
          </div>
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}
          {saved ? <FormAlert tone="success">Cutting rates saved.</FormAlert> : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {FIELDS.map((f) => (
              <FormField key={f.key} label={f.label} htmlFor={`cutting-rate-${f.key}`} hint={f.hint}>
                <Input
                  id={`cutting-rate-${f.key}`}
                  type="number"
                  min={0.01}
                  step="0.01"
                  inputMode="decimal"
                  className="numeric text-right"
                  disabled={!canUpdate}
                  value={rates[f.key]}
                  onChange={(e) => setRates((r) => ({ ...r, [f.key]: e.target.value }))}
                />
              </FormField>
            ))}
          </div>
          {canUpdate ? (
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={mutation.isPending} disabled={!valid}>
                Save rates
              </Button>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
};
