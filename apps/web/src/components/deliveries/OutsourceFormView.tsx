import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette, Plus, Ruler, Save, Trash2, UserPlus } from 'lucide-react';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { localIsoDate } from '../../lib/date';
import { PageLayout } from '../../components/layout/PageLayout';
import { usePermissions } from '../../hooks/use-permissions';
import { useSelectedBook } from '../../hooks/use-selected-book';
import { ColorManagerDialog } from '../cutting/ColorManagerDialog';
import { SizeManagerDialog, SIZES_QUERY_KEY } from '../cutting/SizeManagerDialog';
import type { Color, Size } from '../cutting/cutting-constants';
import type { Item } from '../items/item-constants';
import { PartyFormDialog, PARTIES_QUERY_KEY } from '../parties/PartyFormDialog';
import type { Party } from '../parties/party-constants';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { DatePicker } from '../ui/date-picker';
import { FormAlert } from '../ui/form-alert';
import { FormField } from '../ui/form-field';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { OUTSOURCE_QUERY_KEY, outsourceNumber, type OutsourceChallan } from './outsource-constants';

interface Row {
  key: string;
  colorId: string;
  quantities: Record<string, number | ''>;
}

let rowKeySeq = 0;
const newRow = (): Row => ({ key: `os-row-${++rowKeySeq}`, colorId: '', quantities: {} });
const rowTotal = (row: Row) => Object.values(row.quantities).reduce<number>((sum, q) => sum + (Number(q) || 0), 0);
const formatQty = (value: number) => value.toLocaleString('en-IN');
const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const rowsOf = (challan: OutsourceChallan | null): Row[] => {
  const byColor = new Map<string, Row>();
  for (const q of challan?.quantities ?? []) {
    const row = byColor.get(q.colorId) ?? { ...newRow(), colorId: q.colorId };
    row.quantities[q.sizeId] = q.quantity;
    byColor.set(q.colorId, row);
  }
  return byColor.size ? [...byColor.values()] : [newRow()];
};

interface OutsourceFormViewProps {
  challan: OutsourceChallan | null;
  onDone: (saved: OutsourceChallan) => void;
  onCancel: () => void;
}

// Entry only: party, design and pieces per colour and size. No lot, karigar or stock is involved.
export const OutsourceFormView = ({ challan, onDone, onCancel }: OutsourceFormViewProps) => {
  const queryClient = useQueryClient();
  const { selectedBook } = useSelectedBook();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canAddParty = isSuperAdmin || hasPermission('parties:create');
  const canManageMasters = isSuperAdmin || hasPermission('cutting:manage');
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'party' | 'colors' | 'sizes' | null>(null);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(challan));
  const [form, setForm] = useState(() => ({
    partyId: challan?.partyId ?? '',
    designName: challan?.designName ?? '',
    madeBy: challan?.madeBy ?? '',
    gstBillNumber: challan?.gstBillNumber ?? '',
    date: challan?.date.slice(0, 10) ?? localIsoDate(),
    entryTime: challan ? (challan.entryTime ?? '') : nowTime(),
    remarks: challan?.remarks ?? '',
  }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const { data: colors } = useQuery({ queryKey: ['colors'], queryFn: () => apiClient.get<Color[]>('/cutting/colors') });
  const { data: sizes } = useQuery({ queryKey: SIZES_QUERY_KEY, queryFn: () => apiClient.get<Size[]>('/cutting/sizes') });
  const { data: parties } = useQuery({ queryKey: PARTIES_QUERY_KEY, queryFn: () => apiClient.get<Party[]>('/parties') });
  // Only suggestions: an outside design need not be in Design Master.
  const { data: items } = useQuery({
    queryKey: ['items', { page: 1, pageSize: 100 }],
    queryFn: () => apiClient.list<Item>('/items', { page: 1, pageSize: 100 }),
  });

  // Active options, plus whatever this challan already uses (even if deactivated since).
  const partyOptions = parties?.filter((p) => p.isActive || p.id === challan?.partyId) ?? [];
  const colorOptions = colors?.filter((c) => c.isActive || challan?.quantities.some((q) => q.colorId === c.id)) ?? [];
  const sizeColumns = useMemo(
    () => (sizes ?? []).filter((s) => s.isActive || challan?.quantities.some((q) => q.sizeId === s.id)),
    [sizes, challan],
  );

  const updateRow = (key: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const sizeTotals = sizeColumns.map((size) => rows.reduce((sum, r) => sum + (Number(r.quantities[size.id]) || 0), 0));
  const grandTotal = sizeTotals.reduce((sum, t) => sum + t, 0);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        entryTime: form.entryTime || null,
        quantities: rows.flatMap((r) =>
          sizeColumns
            .map((s) => ({ colorId: r.colorId, sizeId: s.id, quantity: Number(r.quantities[s.id]) || 0 }))
            .filter((c) => c.quantity > 0),
        ),
      };
      return challan
        ? apiClient.patch<OutsourceChallan>(`/outsource-challans/${challan.id}`, payload)
        : apiClient.post<OutsourceChallan>('/outsource-challans', { ...payload, bookId: selectedBook?.id });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: OUTSOURCE_QUERY_KEY });
      onDone(saved);
    },
    onError: (err) => setError(err instanceof ApiRequestError ? err.message : 'Something went wrong. Please try again.'),
  });

  const usedColors = new Set(rows.map((r) => r.colorId));
  const canSubmit = Boolean(
    (challan || selectedBook) &&
      sizeColumns.length &&
      form.partyId &&
      form.designName.trim() &&
      form.date &&
      rows.every((r) => r.colorId && rowTotal(r) > 0),
  );

  return (
    <PageLayout
      title={challan ? `Edit Outsource Challan ${outsourceNumber(challan)}` : 'New Outsource Challan'}
      description={challan ? 'Goods made outside and sent to a party.' : 'Goods made outside and sent to a party. The challan number is given on save.'}
    >
      <Card>
        <CardContent className="p-3 sm:p-4">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canSubmit) return;
              setError(null);
              mutation.mutate();
            }}
          >
            {error ? <FormAlert tone="error">{error}</FormAlert> : null}
            {!challan && !selectedBook ? (
              <FormAlert tone="error">No active book is selected. Add a book in Book Master, then select it in the header.</FormAlert>
            ) : null}

            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <FormField label="Party" required htmlFor="os-party">
                <div className="flex">
                  <Select value={form.partyId} onValueChange={(partyId) => set({ partyId })}>
                    <SelectTrigger id="os-party" className={canAddParty ? 'min-w-0 flex-1 rounded-r-none' : undefined}>
                      <SelectValue placeholder={partyOptions.length ? 'Select party' : 'No parties yet'} />
                    </SelectTrigger>
                    <SelectContent>
                      {partyOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.isActive ? p.name : `${p.name} (inactive)`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {canAddParty ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0 rounded-l-none border-l-0 text-muted-foreground shadow-sm hover:text-foreground"
                      aria-label="Add party"
                      title="Add party"
                      onClick={() => setDialog('party')}
                    >
                      <UserPlus />
                    </Button>
                  ) : null}
                </div>
              </FormField>
              <FormField label="Design" required htmlFor="os-design" hint="Type any name or pick a design">
                <Input
                  id="os-design"
                  list="os-designs"
                  autoComplete="off"
                  maxLength={100}
                  value={form.designName}
                  onChange={(e) => set({ designName: e.target.value })}
                />
                <datalist id="os-designs">
                  {items?.items.filter((i) => i.isActive).map((i) => <option key={i.id} value={i.itemName} />)}
                </datalist>
              </FormField>
              <FormField label="Date & Time" required htmlFor="os-date">
                <div className="flex gap-2">
                  <DatePicker id="os-date" required className="min-w-0 flex-1" value={form.date} onChange={(date) => set({ date })} />
                  <Input
                    type="time"
                    aria-label="Time"
                    className="w-[7.5rem] shrink-0"
                    value={form.entryTime}
                    onChange={(e) => set({ entryTime: e.target.value })}
                  />
                </div>
              </FormField>
              <FormField label="GST Bill Number" htmlFor="os-gst" hint="Optional, can be added later">
                <Input id="os-gst" autoComplete="off" maxLength={50} value={form.gstBillNumber} onChange={(e) => set({ gstBillNumber: e.target.value })} />
              </FormField>
              <FormField label="Made By" htmlFor="os-made-by" hint="Who did the work (optional, not printed)">
                <Input id="os-made-by" autoComplete="off" maxLength={100} value={form.madeBy} onChange={(e) => set({ madeBy: e.target.value })} />
              </FormField>
              <FormField label="Remarks" htmlFor="os-remarks" hint="Printed on the challan (optional)">
                <Input id="os-remarks" autoComplete="off" maxLength={500} value={form.remarks} onChange={(e) => set({ remarks: e.target.value })} />
              </FormField>
            </div>

            <section aria-labelledby="os-pieces-heading" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="os-pieces-heading" className="text-sm font-semibold">
                  Pieces
                </h3>
                {canManageMasters ? (
                  <div className="flex gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDialog('colors')}>
                      <Palette />
                      Colours
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDialog('sizes')}>
                      <Ruler />
                      Sizes
                    </Button>
                  </div>
                ) : null}
              </div>

              {sizes && !sizeColumns.length ? (
                <FormAlert tone="error">No sizes in Size Master. Add them in the Cutting form first.</FormAlert>
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="data-table w-full min-w-max text-sm">
                    <thead className="border-b border-border text-2xs uppercase tracking-wider">
                      <tr>
                        <th className="w-52 min-w-[11rem] px-2 py-2 text-left">Colour</th>
                        {sizeColumns.map((size) => (
                          <th key={size.id} className="min-w-[4.5rem] px-1.5 py-1.5 text-center normal-case tracking-normal">
                            <span className="block text-xs font-semibold">{size.name}</span>
                            {size.detail ? <span className="block text-2xs font-normal opacity-80">{size.detail}</span> : null}
                          </th>
                        ))}
                        <th className="w-20 px-2 py-2 text-right">Total</th>
                        <th className="w-10 px-1 py-2">
                          <span className="sr-only">Remove</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={row.key} className="border-b border-border last:border-0">
                          <td className="px-2 py-1.5">
                            <Select value={row.colorId} onValueChange={(colorId) => updateRow(row.key, { colorId })}>
                              <SelectTrigger aria-label={`Colour for row ${index + 1}`} className="h-9">
                                <SelectValue placeholder="Select colour" />
                              </SelectTrigger>
                              <SelectContent>
                                {/* A colour has one row only. */}
                                {colorOptions
                                  .filter((c) => c.id === row.colorId || !usedColors.has(c.id))
                                  .map((c) => (
                                    <SelectItem key={c.id} value={c.id}>
                                      {c.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </td>
                          {sizeColumns.map((size) => (
                            <td key={size.id} className="px-1 py-1.5 text-center">
                              <Input
                                type="number"
                                min={0}
                                step={1}
                                inputMode="numeric"
                                aria-label={`Row ${index + 1}, size ${size.name}`}
                                className="numeric mx-auto h-9 w-[4.75rem] px-2 text-center"
                                value={row.quantities[size.id] ?? ''}
                                onChange={(e) =>
                                  updateRow(row.key, {
                                    quantities: { ...row.quantities, [size.id]: e.target.value === '' ? '' : Number(e.target.value) },
                                  })
                                }
                              />
                            </td>
                          ))}
                          <td className="numeric px-2 py-1.5 text-right font-semibold">{formatQty(rowTotal(row))}</td>
                          <td className="px-1 py-1.5 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 hover:text-destructive [&_svg]:size-3.5"
                              aria-label={`Remove colour row ${index + 1}`}
                              disabled={rows.length === 1}
                              onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                            >
                              <Trash2 />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-border">
                        <td className="px-2 py-2 text-left">Total</td>
                        {sizeTotals.map((total, i) => (
                          <td key={sizeColumns[i].id} className="numeric px-2 py-2 text-center">
                            {total ? formatQty(total) : '—'}
                          </td>
                        ))}
                        <td className="numeric px-2 py-2 text-right">{formatQty(grandTotal)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => setRows((prev) => [...prev, newRow()])}>
                <Plus />
                Add Colour
              </Button>
            </section>

            <div className="flex gap-2 border-t border-border pt-4 sm:justify-end">
              <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={onCancel}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 sm:min-w-24 sm:flex-none" loading={mutation.isPending} disabled={!canSubmit}>
                <Save />
                Save
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ColorManagerDialog open={dialog === 'colors'} onOpenChange={(open) => setDialog(open ? 'colors' : null)} />
      <SizeManagerDialog open={dialog === 'sizes'} onOpenChange={(open) => setDialog(open ? 'sizes' : null)} />
      <PartyFormDialog
        open={dialog === 'party'}
        onOpenChange={(open) => setDialog(open ? 'party' : null)}
        onSaved={(party) => set({ partyId: party.id })}
      />
    </PageLayout>
  );
};
