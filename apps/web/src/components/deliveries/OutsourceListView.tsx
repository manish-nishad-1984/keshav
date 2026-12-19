import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, MessageCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { formatDate } from '../../lib/date';
import { PageLayout } from '../../components/layout/PageLayout';
import { usePermissions } from '../../hooks/use-permissions';
import { useSelectedBook } from '../../hooks/use-selected-book';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { PARTIES_QUERY_KEY } from '../parties/PartyFormDialog';
import type { Party } from '../parties/party-constants';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { FormAlert } from '../ui/form-alert';
import { Input } from '../ui/input';
import { LoadingState } from '../ui/loading-state';
import { Pagination } from '../ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { GstBillDialog } from './GstBillDialog';
import { GstBillCell, GstFilterButtons } from './gst-bill-controls';
import type { GstFilter } from './delivery-constants';
import { OUTSOURCE_QUERY_KEY, outsourceNumber, type OutsourceChallan, type OutsourceSummary } from './outsource-constants';

const ALL_PARTIES = '__all';
const colourNames = (c: OutsourceChallan) => [...new Set(c.quantities.map((q) => q.color.name))].join(', ');

interface OutsourceListViewProps {
  /** The Lot Delivery / Outsource Delivery switch. */
  tabs: ReactNode;
  onAdd: () => void;
  onEdit: (challan: OutsourceChallan) => void;
  onChallan: (challan: OutsourceChallan, openWhatsapp?: boolean) => void;
}

// Challans of goods made outside and sent to a party: their own list and totals, apart from the lots.
export const OutsourceListView = ({ tabs, onAdd, onEdit, onChallan }: OutsourceListViewProps) => {
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const { selectedBook, isLoading: booksLoading } = useSelectedBook();
  const bookId = selectedBook?.id;
  const [search, setSearch] = useState('');
  const [partyId, setPartyId] = useState(ALL_PARTIES);
  const [gst, setGst] = useState<GstFilter>('ALL');
  const [page, setPage] = useState(1);
  const [gstFor, setGstFor] = useState<OutsourceChallan | null>(null);
  const [toDelete, setToDelete] = useState<OutsourceChallan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canCreate = isSuperAdmin || hasPermission('deliveries:create');
  const canUpdate = isSuperAdmin || hasPermission('deliveries:update');
  const canDelete = isSuperAdmin || hasPermission('deliveries:delete');

  const filters = { bookId, search: search.trim() || undefined, partyId: partyId === ALL_PARTIES ? undefined : partyId };
  const { data, isLoading, isError } = useQuery({
    queryKey: [...OUTSOURCE_QUERY_KEY, { ...filters, gst, page }],
    queryFn: () =>
      apiClient.list<OutsourceChallan>('/outsource-challans', { ...filters, page, pageSize: 10, gst: gst === 'ALL' ? undefined : gst }),
    enabled: Boolean(bookId),
  });
  const { data: summary } = useQuery({
    queryKey: [...OUTSOURCE_QUERY_KEY, 'summary', filters],
    queryFn: () => apiClient.get<OutsourceSummary>('/outsource-challans/summary', filters),
    enabled: Boolean(bookId),
  });
  const { data: parties } = useQuery({ queryKey: PARTIES_QUERY_KEY, queryFn: () => apiClient.get<Party[]>('/parties') });

  // Deleting, or adding a GST bill under "pending", can empty the last page: step back.
  useEffect(() => {
    if (data && !data.items.length && page > 1) setPage(page - 1);
  }, [data, page]);

  const gstTarget = useMemo(
    () =>
      gstFor && {
        path: `/outsource-challans/${gstFor.id}`,
        queryKey: OUTSOURCE_QUERY_KEY,
        number: outsourceNumber(gstFor),
        partyName: gstFor.party.name,
        gstBillNumber: gstFor.gstBillNumber,
        detail: `${gstFor.designName} · ${gstFor.totalQuantity.toLocaleString('en-IN')} pcs · ${formatDate(gstFor.date)}`,
      },
    [gstFor],
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/outsource-challans/${id}`),
    onSuccess: () => {
      setToDelete(null);
      void queryClient.invalidateQueries({ queryKey: OUTSOURCE_QUERY_KEY });
    },
    onError: (err) => {
      setToDelete(null);
      setError(err instanceof ApiRequestError ? err.message : 'Something went wrong. Please try again.');
    },
  });

  const filtered = Boolean(search || gst !== 'ALL' || partyId !== ALL_PARTIES);

  return (
    <PageLayout
      title="Delivery"
      description={`Goods made outside and sent to a party, separate from the lots${selectedBook ? ' · book ' + selectedBook.name : ''}.`}
      actions={
        canCreate ? (
          <Button onClick={onAdd} disabled={!selectedBook}>
            <Plus />
            New Outsource Challan
          </Button>
        ) : null
      }
    >
      {tabs}
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {isError ? <FormAlert tone="error">Could not load the challans. Please refresh the page.</FormAlert> : null}

      <dl className="grid grid-cols-2 gap-3 sm:max-w-md" aria-label="Totals">
        {[
          { label: 'Challans', value: summary?.all, tone: 'border-sky-200 bg-sky-50 text-sky-900' },
          { label: 'Total pieces', value: summary?.pieces, tone: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
        ].map((box) => (
          <div key={box.label} className={`rounded-md border px-4 py-2.5 ${box.tone}`}>
            <dt className="text-xs">{box.label}</dt>
            <dd className="numeric text-xl font-semibold">{box.value?.toLocaleString('en-IN') ?? '—'}</dd>
          </div>
        ))}
      </dl>

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search challan, GST bill, design, party…"
              className="pl-8"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <div className="w-full max-w-xs sm:w-48">
            <Select
              value={partyId}
              onValueChange={(value) => {
                setPage(1);
                setPartyId(value);
              }}
            >
              <SelectTrigger aria-label="Filter by party">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_PARTIES}>All parties</SelectItem>
                {parties?.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <GstFilterButtons
            value={gst}
            counts={summary}
            onChange={(value) => {
              setPage(1);
              setGst(value);
            }}
          />
        </div>

        {isLoading || booksLoading ? (
          <LoadingState variant="page" />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full text-left text-sm">
              <thead className="border-b border-border text-2xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Challan</th>
                  <th className="px-4 py-2 font-medium">GST Bill</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Party</th>
                  <th className="px-4 py-2 font-medium">Design</th>
                  <th className="px-4 py-2 font-medium">Made By</th>
                  <th className="px-4 py-2 font-medium">Colours</th>
                  <th className="px-4 py-2 font-medium text-right">Pcs</th>
                  <th className="px-4 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((c) => {
                  const number = outsourceNumber(c);
                  return (
                    <tr key={c.id} className="border-b border-border last:border-0">
                      <td className="numeric whitespace-nowrap px-4 py-2.5 font-semibold">{number}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <GstBillCell gstBillNumber={c.gstBillNumber} number={number} canUpdate={canUpdate} onOpen={() => setGstFor(c)} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {formatDate(c.date)}
                        {c.entryTime ? <span className="ml-1.5 text-2xs">{c.entryTime}</span> : null}
                      </td>
                      <td className="px-4 py-2.5">{c.party.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{c.designName}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{c.madeBy ?? '—'}</td>
                      <td className="max-w-[14rem] truncate px-4 py-2.5 text-muted-foreground" title={colourNames(c)}>
                        {colourNames(c)}
                      </td>
                      <td className="numeric px-4 py-2.5 text-right font-medium">{c.totalQuantity.toLocaleString('en-IN')}</td>
                      <td className="whitespace-nowrap px-2 py-2.5">
                        <Button variant="ghost" size="icon" aria-label={`Preview challan ${number}`} title="Preview · print · PDF · WhatsApp" onClick={() => onChallan(c)}>
                          <Eye />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`WhatsApp challan ${number}`}
                          title="Send challan PDF on WhatsApp"
                          className="hover:text-emerald-600"
                          onClick={() => onChallan(c, true)}
                        >
                          <MessageCircle />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Edit challan ${number}`} disabled={!canUpdate} onClick={() => onEdit(c)}>
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="hover:text-destructive"
                          aria-label={`Delete challan ${number}`}
                          disabled={!canDelete}
                          onClick={() => {
                            setError(null);
                            setToDelete(c);
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {!data?.items.length && !isError ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                      {!selectedBook
                        ? 'Add a book in Book Master and select it in the header.'
                        : filtered
                          ? 'No outsource challans match this filter.'
                          : 'No outsource challans in this book yet.'}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}

        {data ? <Pagination meta={data.pagination} onPageChange={setPage} className="border-t border-border" /> : null}
      </Card>

      <GstBillDialog target={gstTarget} onClose={() => setGstFor(null)} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete outsource challan?"
        description={toDelete ? `Challan ${outsourceNumber(toDelete)}: ${toDelete.totalQuantity} pcs to ${toDelete.party.name}. This cannot be undone.` : undefined}
        confirmLabel="Delete"
        tone="destructive"
        isSubmitting={deleteMutation.isPending}
        onConfirm={() => toDelete && deleteMutation.mutate(toDelete.id)}
      />
    </PageLayout>
  );
};
