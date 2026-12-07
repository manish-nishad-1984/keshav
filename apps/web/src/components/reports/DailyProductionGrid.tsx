import { useEffect, useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnFiltersState,
  type FilterFn,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, IndianRupee, Layers, ListOrdered, Search, Shirt, Users, X } from 'lucide-react';
import { Pagination } from '../ui/pagination';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { fieldBase } from '../ui/field-styles';
import { cn } from '../../lib/utils';
import { formatDate } from '../../lib/date';
import { formatMoney } from '../../lib/format';

export interface ProductionLine {
  id: string;
  date: string;
  lotNumber: string | null;
  photoUrl: string | null;
  carrierQuantity: number;
  carrierRate: string | null;
  carrierTotal: string;
  carrier: { fullName: string };
  item: { itemName: string };
  cuttingEntry: { lotNumber: string } | null;
}

// One flat row per entry: what the grid shows, filters, sorts, prints and exports.
export interface GridRow {
  id: string;
  date: string;
  dateText: string;
  lot: string;
  karigar: string;
  design: string;
  qty: number;
  rate: number | null;
  amount: number;
}

const toRow = (e: ProductionLine): GridRow => ({
  id: e.id,
  date: e.date.slice(0, 10),
  dateText: formatDate(e.date),
  lot: e.cuttingEntry?.lotNumber ?? e.lotNumber ?? '',
  karigar: e.carrier.fullName,
  design: e.item.itemName,
  qty: e.carrierQuantity,
  rate: e.carrierRate == null ? null : Number(e.carrierRate),
  amount: Number(e.carrierTotal),
});

const exact: FilterFn<GridRow> = (row, id, value) => !value || row.getValue(id) === value;
const contains: FilterFn<GridRow> = (row, id, value) =>
  !value || String(row.getValue(id) ?? '').toLowerCase().includes(String(value).toLowerCase());

const col = createColumnHelper<GridRow>();
const columns = [
  col.accessor('date', { header: 'Date', cell: (c) => c.row.original.dateText, filterFn: exact, meta: { filter: 'select', label: (v: string) => formatDate(v) } }),
  col.accessor('lot', { header: 'Lot', cell: (c) => c.getValue() || '—', filterFn: contains, meta: { filter: 'text' } }),
  col.accessor('karigar', { header: 'Karigar', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('design', { header: 'Design', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('qty', { header: 'Qty', enableColumnFilter: false, meta: { numeric: true } }),
  col.accessor('rate', { header: 'Rate', enableColumnFilter: false, cell: (c) => (c.getValue() == null ? '—' : formatMoney(c.getValue()!)), meta: { numeric: true } }),
  col.accessor('amount', { header: 'Amount', enableColumnFilter: false, cell: (c) => formatMoney(c.getValue()), meta: { numeric: true } }),
];

interface ColumnMeta {
  filter?: 'select' | 'text';
  numeric?: boolean;
  label?: (v: string) => string;
}
const metaOf = (column: Column<GridRow, unknown>) => (column.columnDef.meta ?? {}) as ColumnMeta;

const filterClass = cn(fieldBase, 'h-8 w-full px-2 text-xs font-normal normal-case tracking-normal');

const ColumnFilter = ({ column }: { column: Column<GridRow, unknown> }) => {
  const meta = metaOf(column);
  const value = (column.getFilterValue() as string | undefined) ?? '';
  if (!column.getCanFilter() || !meta.filter) return null;
  if (meta.filter === 'text') {
    return (
      <input
        className={filterClass}
        placeholder="Filter…"
        aria-label={`Filter ${String(column.columnDef.header)}`}
        value={value}
        onChange={(e) => column.setFilterValue(e.target.value || undefined)}
      />
    );
  }
  // Choices come from the rows left by the other filters, so only real combinations are offered.
  const options = [...column.getFacetedUniqueValues().keys()].map(String).sort();
  return (
    <select
      className={filterClass}
      aria-label={`Filter ${String(column.columnDef.header)}`}
      value={value}
      onChange={(e) => column.setFilterValue(e.target.value || undefined)}
    >
      <option value="">All</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {meta.label ? meta.label(o) : o}
        </option>
      ))}
    </select>
  );
};

interface DailyProductionGridProps {
  lines: ProductionLine[];
  /** The rows left after filters and sorting, in order — for Export. */
  onVisibleRowsChange?: (rows: GridRow[]) => void;
}

// Daily Production report as a grid: search, per-column filters (date / lot / karigar / design),
// click a header to sort, totals of what is shown. Print and Export follow the filters.
export const DailyProductionGrid = ({ lines, onVisibleRowsChange }: DailyProductionGridProps) => {
  const data = useMemo(() => lines.map(toRow), [lines]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, globalFilter, pagination },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: (row, _id, value: string) => {
      const q = value.trim().toLowerCase();
      if (!q) return true;
      const r = row.original;
      return [r.dateText, r.lot, r.karigar, r.design].some((v) => v.toLowerCase().includes(q));
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  // All rows left by the filters (every page): summary, totals, Print and Export use these.
  const allRows = table.getPrePaginationRowModel().rows;
  const pageRowIds = new Set(table.getRowModel().rows.map((r) => r.id));
  const totalQty = allRows.reduce((s, r) => s + r.original.qty, 0);
  const totalAmount = allRows.reduce((s, r) => s + r.original.amount, 0);
  const karigarCount = new Set(allRows.map((r) => r.original.karigar)).size;
  const designCount = new Set(allRows.map((r) => r.original.design)).size;
  const filtered = globalFilter.trim() !== '' || columnFilters.length > 0;
  const pageCount = table.getPageCount();

  useEffect(() => {
    onVisibleRowsChange?.(allRows.map((r) => r.original));
  }, [allRows, onVisibleRowsChange]);

  const stats = [
    { label: 'Entries', value: allRows.length.toLocaleString('en-IN'), icon: ListOrdered, tone: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300' },
    { label: 'Total pieces', value: totalQty.toLocaleString('en-IN'), icon: Layers, tone: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300' },
    { label: 'Total amount', value: `₹ ${formatMoney(totalAmount)}`, icon: IndianRupee, tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
    { label: 'Karigars', value: karigarCount.toLocaleString('en-IN'), icon: Users, tone: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
    { label: 'Designs', value: designCount.toLocaleString('en-IN'), icon: Shirt, tone: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  ];

  return (
    <div>
      {/* Summary of what the filters leave (all pages) */}
      <div className="grid grid-cols-2 gap-3 border-b border-border p-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((st) => (
          <div key={st.label} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2.5', st.tone)}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-background/70">
              <st.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-2xs font-medium uppercase tracking-wider opacity-80">{st.label}</p>
              <p className="numeric truncate text-base font-semibold text-foreground">{st.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="no-print flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search karigar, design, lot, date…"
            aria-label="Search report"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </div>
        {filtered ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setGlobalFilter('');
              setColumnFilters([]);
            }}
          >
            <X /> Clear filters
          </Button>
        ) : null}
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          Rows per page
          <select
            className={cn(fieldBase, 'h-8 px-2 text-xs')}
            value={pagination.pageSize}
            onChange={(e) => setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })}
          >
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      <table className="data-table w-full text-left text-sm">
        <thead className="border-b border-border text-2xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Sr.</th>
            {table.getFlatHeaders().map((h) => {
              const sorted = h.column.getIsSorted();
              const numeric = metaOf(h.column).numeric;
              return (
                <th key={h.id} className={cn('px-3 py-2 font-medium', numeric && 'text-right')} aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button
                    type="button"
                    className={cn('inline-flex items-center gap-1 uppercase hover:text-foreground', numeric && 'flex-row-reverse')}
                    onClick={h.column.getToggleSortingHandler()}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    <span className="no-print">
                      {sorted === 'asc' ? <ArrowUp className="size-3" /> : sorted === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
          <tr className="no-print">
            <th className="px-3 pb-2" />
            {table.getFlatHeaders().map((h) => (
              <th key={h.id} className="px-3 pb-2">
                <ColumnFilter column={h.column} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* Every filtered row is rendered; rows of other pages show only when printing. */}
          {allRows.map((row, i) => (
            <tr key={row.id} className={cn('border-b border-border last:border-0', !pageRowIds.has(row.id) && 'hidden print:table-row')}>
              <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className={cn('px-3 py-2', metaOf(cell.column).numeric && 'numeric text-right')}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {!allRows.length ? (
            <tr>
              <td colSpan={columns.length + 1} className="px-3 py-8 text-center text-muted-foreground">
                {data.length ? 'No entries match these filters.' : 'No data for this range.'}
              </td>
            </tr>
          ) : null}
        </tbody>
        {allRows.length ? (
          <tfoot>
            <tr className="border-t border-border font-semibold">
              <td colSpan={5} className="px-3 py-2 text-right">
                Total{pageCount > 1 ? <span className="no-print font-normal text-muted-foreground"> (all {allRows.length} entries)</span> : null}
              </td>
              <td className="numeric px-3 py-2 text-right">{totalQty.toLocaleString('en-IN')}</td>
              <td />
              <td className="numeric px-3 py-2 text-right">{formatMoney(totalAmount)}</td>
            </tr>
          </tfoot>
        ) : null}
      </table>

      <Pagination
        className="no-print border-t border-border"
        meta={{
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
          total: allRows.length,
          totalPages: Math.max(1, pageCount),
          hasPrev: table.getCanPreviousPage(),
          hasNext: table.getCanNextPage(),
        }}
        onPageChange={(p) => table.setPageIndex(p - 1)}
      />
    </div>
  );
};
