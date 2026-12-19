import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, Eye, Trash2, MessageCircle, CircleCheck, ReceiptIndianRupee } from 'lucide-react';
import { apiClient, ApiRequestError } from '../../lib/api-client';
import { PageLayout } from '../../components/layout/PageLayout';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { FormAlert } from '../ui/form-alert';
import { LoadingState } from '../ui/loading-state';
import { Pagination } from '../ui/pagination';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { usePermissions } from '../../hooks/use-permissions';
import { useSelectedBook } from '../../hooks/use-selected-book';
import { formatDate } from '../../lib/date';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { GstBillDialog } from './GstBillDialog';
import type { Delivery, GstFilter, GstSummary } from './delivery-constants';
import { DELIVERIES_QUERY_KEY } from './delivery-constants';

const colourNames = (d: Delivery) => [...new Set(d.quantities.map((q) => q.color.name))].join(', ');

const GST_FILTERS: { key: GstFilter; label: string; count: keyof GstSummary }[] = [
  { key: 'ALL', label: 'All', count: 'all' },
  { key: 'PENDING', label: 'GST bill pending', count: 'pending' },
  { key: 'ADDED', label: 'GST bill added', count: 'added' },
];

interface DeliveryListViewProps {
  onAdd: () => void;
  onEdit: (delivery: Delivery) => void;
  onChallan: (delivery: Delivery) => void;
  onWhatsapp: (delivery: Delivery) => void;
}

export const DeliveryListView = ({ onAdd, onEdit, onChallan, onWhatsapp }: DeliveryListViewProps) => {
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [gst, setGst] = useState<GstFilter>('ALL');
  const [gstFor, setGstFor] = useState<Delivery | null>(null);
  const [toDelete, setToDelete] = useState<Delivery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { selectedBook, isLoading: booksLoading } = useSelectedBook();
  const bookId = selectedBook?.id;

  const canCreate = isSuperAdmin || hasPermission('deliveries:create');
  const canUpdate = isSuperAdmin || hasPermission('deliveries:update');
  const canDelete = isSuperAdmin || hasPermission('deliveries:delete');

  const { data, isLoading } = useQuery({
    queryKey: [...DELIVERIES_QUERY_KEY, { page, search, bookId, gst }],
    queryFn: () => apiClient.list<Delivery>('/deliveries', { page, pageSize: 10, search: search || undefined, bookId, gst: gst === 'ALL' ? undefined : gst }),
    enabled: Boolean(bookId),
  });
  const { data: gstCounts } = useQuery({
    queryKey: [...DELIVERIES_QUERY_KEY, 'gst-summary', { search, bookId }],
    queryFn: () => apiClient.get<GstSummary>('/deliveries/gst-summary', { search: search || undefined, bookId }),
    enabled: Boolean(bookId),
  });
  // Adding a GST bill under "pending" can empty the last page: step back to the one before.
  useEffect(() => {
    if (data && !data.items.length && page > 1) setPage(page - 1);
  }, [data, page]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/deliveries/${id}`),
    onSuccess: () => {
      setToDelete(null);
      void queryClient.invalidateQueries({ queryKey: DELIVERIES_QUERY_KEY });
    },
    onError: (err) => {
      setToDelete(null);
      setError(err instanceof ApiRequestError ? err.message : 'Something went wrong. Please try again.');
    },
  });

  return (
    <PageLayout
      title="Delivery"
      description={
        selectedBook ? 'Finished pieces sent to parties · book ' + selectedBook.name + '.' : 'Finished pieces of a lot sent to its party.'
      }
      actions={
        canCreate ? (
          <Button onClick={onAdd} disabled={!selectedBook}>
            <Plus />
            New Delivery
          </Button>
        ) : null
      }
    >
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search challan, bill, GST bill, lot…"
              className="pl-8"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5 sm:ml-auto" role="group" aria-label="Filter by GST bill">
            {GST_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={gst === f.key}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors max-sm:h-10',
                  gst === f.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-accent',
                )}
                onClick={() => {
                  setPage(1);
                  setGst(f.key);
                }}
              >
                {f.label}
                {gstCounts ? <span className="numeric">({gstCounts[f.count].toLocaleString('en-IN')})</span> : null}
              </button>
            ))}
          </div>
        </div>

        {isLoading || booksLoading ? (
          <LoadingState variant="page" />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full text-left text-sm">
              <thead className="border-b border-border text-2xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Challan</th>
                  <th className="px-4 py-2 font-medium">Bill No.</th>
                  <th className="px-4 py-2 font-medium">GST Bill</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Lot No.</th>
                  <th className="px-4 py-2 font-medium">Design</th>
                  <th className="px-4 py-2 font-medium">Party</th>
                  <th className="px-4 py-2 font-medium">Colours</th>
                  <th className="px-4 py-2 font-medium text-right">Pcs</th>
                  <th className="px-4 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((d) => (
                  <tr key={d.id} className="border-b border-border last:border-0">
                    <td className="numeric px-4 py-2.5 font-semibold">#{d.challanNumber}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{d.billNumber ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {d.gstBillNumber ? (
                        <button
                          type="button"
                          className="rounded-md disabled:cursor-default"
                          disabled={!canUpdate}
                          title={canUpdate ? 'Change GST bill number' : undefined}
                          aria-label={`GST bill ${d.gstBillNumber} of challan ${d.challanNumber}`}
                          onClick={() => setGstFor(d)}
                        >
                          <Badge variant="success" className="gap-1">
                            <CircleCheck className="size-3.5" />
                            {d.gstBillNumber}
                          </Badge>
                        </button>
                      ) : canUpdate ? (
                        <Button variant="outline" size="sm" aria-label={`Add GST bill number to challan ${d.challanNumber}`} onClick={() => setGstFor(d)}>
                          <ReceiptIndianRupee />
                          Add GST Bill
                        </Button>
                      ) : (
                        <Badge variant="warning">Pending</Badge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {formatDate(d.date)}
                      {d.entryTime ? <span className="ml-1.5 text-2xs">{d.entryTime}</span> : null}
                    </td>
                    <td className="numeric px-4 py-2.5 font-medium">{d.cuttingEntry.lotNumber}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{d.cuttingEntry.item.itemName}</td>
                    <td className="px-4 py-2.5">{d.party.name}</td>
                    <td className="max-w-[14rem] truncate px-4 py-2.5 text-muted-foreground" title={colourNames(d)}>
                      {colourNames(d)}
                    </td>
                    <td className="numeric px-4 py-2.5 text-right font-medium">{d.totalQuantity.toLocaleString('en-IN')}</td>
                    <td className="whitespace-nowrap px-2 py-2.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Preview challan ${d.challanNumber}`}
                        title="Preview · print · PDF · WhatsApp"
                        onClick={() => onChallan(d)}
                      >
                        <Eye />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`WhatsApp challan ${d.challanNumber}`}
                        title="Send challan PDF on WhatsApp"
                        className="hover:text-emerald-600"
                        onClick={() => onWhatsapp(d)}
                      >
                        <MessageCircle />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Edit challan ${d.challanNumber}`} disabled={!canUpdate} onClick={() => onEdit(d)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="hover:text-destructive"
                        aria-label={`Delete challan ${d.challanNumber}`}
                        disabled={!canDelete}
                        onClick={() => {
                          setError(null);
                          setToDelete(d);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
                {!data?.items.length ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                      {!selectedBook
                        ? 'Add a book in Book Master and select it in the header.'
                        : search || gst !== 'ALL'
                          ? 'No deliveries match this filter.'
                          : 'No deliveries in this book yet.'}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}

        {data ? <Pagination meta={data.pagination} onPageChange={setPage} className="border-t border-border" /> : null}
      </Card>

      <GstBillDialog delivery={gstFor} onClose={() => setGstFor(null)} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete delivery?"
        description={
          toDelete
            ? `Challan #${toDelete.challanNumber}: ${toDelete.totalQuantity} pcs of lot ${toDelete.cuttingEntry.lotNumber} go back to ready-to-deliver.`
            : undefined
        }
        confirmLabel="Delete"
        tone="destructive"
        isSubmitting={deleteMutation.isPending}
        onConfirm={() => toDelete && deleteMutation.mutate(toDelete.id)}
      />
    </PageLayout>
  );
};
