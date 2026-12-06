import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { FormAlert } from '../ui/form-alert';
import { usePermissions } from '../../hooks/use-permissions';
import { CUTTING_AUTO_TYPE_IDS, CUTTING_RATES_QUERY_KEY, type CuttingRateTypeDef } from '../cutting/cutting-constants';

interface Row {
  key: string;
  id?: string;
  name: string;
  rate: string;
}

let seq = 0;
const toRows = (types: CuttingRateTypeDef[]): Row[] => types.map((t) => ({ key: t.id, id: t.id, name: t.name, rate: String(t.rate) }));

// Cutting labour formula for every Variable cutting karigar: lot pieces × the rate of the lot's rate
// type. Offline / Online are picked automatically from the lot; the client adds other types (co-ord
// sets etc.) here. A saved lot keeps the rate it was made with, so changes here never alter old lots.
export const CuttingRatesCard = () => {
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canUpdate = isSuperAdmin || hasPermission('company_settings:update');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const { data } = useQuery({
    queryKey: CUTTING_RATES_QUERY_KEY,
    queryFn: () => apiClient.get<CuttingRateTypeDef[]>('/cutting/rates'),
  });
  useEffect(() => {
    if (data) setRows(toRows(data));
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.put('/cutting/rates', { types: rows.map((r) => ({ id: r.id, name: r.name.trim(), rate: Number(r.rate) })) }),
    onSuccess: () => {
      setError(null);
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: CUTTING_RATES_QUERY_KEY });
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : 'Could not save rates.'),
  });

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const valid = rows.length > 0 && rows.every((r) => r.name.trim() && Number(r.rate) > 0);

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
              Cutting labour for any Variable karigar chosen on a Cutting Entry = lot pieces × rate. Offline / Online follow the lot;
              add your own types (co-ord sets etc.). Old lots keep the rate they were saved with.
            </p>
          </div>
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}
          {saved ? <FormAlert tone="success">Cutting rates saved.</FormAlert> : null}

          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_7rem_2.25rem] gap-2 px-0.5 text-xs font-medium text-muted-foreground">
              <span>Rate type</span>
              <span className="text-right">₹ / pc</span>
              <span />
            </div>
            {rows.map((r) => {
              const auto = !!r.id && CUTTING_AUTO_TYPE_IDS.includes(r.id);
              return (
                <div key={r.key} className="grid grid-cols-[1fr_7rem_2.25rem] items-center gap-2">
                  <Input
                    aria-label="Rate type name"
                    value={r.name}
                    maxLength={60}
                    disabled={!canUpdate || auto}
                    title={auto ? 'Picked automatically from the lot’s Online / Offline' : undefined}
                    onChange={(e) => update(r.key, { name: e.target.value })}
                  />
                  <Input
                    aria-label={`${r.name || 'Rate type'} rate`}
                    type="number"
                    min={0.01}
                    step="0.01"
                    inputMode="decimal"
                    className="numeric text-right"
                    disabled={!canUpdate}
                    value={r.rate}
                    onChange={(e) => update(r.key, { rate: e.target.value })}
                  />
                  {canUpdate && !auto ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${r.name || 'rate type'}`}
                      onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  ) : (
                    <span />
                  )}
                </div>
              );
            })}
          </div>

          {canUpdate ? (
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRows((rs) => [...rs, { key: `new-${++seq}`, name: '', rate: '' }])}
              >
                <Plus className="size-4" /> Add rate type
              </Button>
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
