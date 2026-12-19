import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { IndianRupee, Layers, ListOrdered, Shirt, Users } from 'lucide-react';
import { formatDate } from '../../lib/date';
import { formatMoney } from '../../lib/format';
import { ReportGrid, contains, exact, type ReportStat } from './ReportGrid';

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

const sum = (rows: GridRow[], key: 'qty' | 'amount') => rows.reduce((s, r) => s + r[key], 0);
const distinct = (rows: GridRow[], key: 'karigar' | 'design') => new Set(rows.map((r) => r[key])).size.toLocaleString('en-IN');

const col = createColumnHelper<GridRow>();
const columns = [
  col.accessor('date', { header: 'Date', cell: (c) => c.row.original.dateText, filterFn: exact, meta: { filter: 'select', label: (v: string) => formatDate(v) } }),
  col.accessor('lot', { header: 'Lot', cell: (c) => c.getValue() || '—', filterFn: contains, meta: { filter: 'text' } }),
  col.accessor('karigar', { header: 'Karigar', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('design', { header: 'Design', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('qty', { header: 'Qty', enableColumnFilter: false, meta: { numeric: true, total: (rows: GridRow[]) => sum(rows, 'qty').toLocaleString('en-IN') } }),
  col.accessor('rate', { header: 'Rate', enableColumnFilter: false, cell: (c) => (c.getValue() == null ? '—' : formatMoney(c.getValue()!)), meta: { numeric: true } }),
  col.accessor('amount', { header: 'Amount', enableColumnFilter: false, cell: (c) => formatMoney(c.getValue()), meta: { numeric: true, total: (rows: GridRow[]) => formatMoney(sum(rows, 'amount')) } }),
];

const stats = (rows: GridRow[]): ReportStat[] => [
  { label: 'Entries', value: rows.length.toLocaleString('en-IN'), icon: ListOrdered, tone: 'sky' },
  { label: 'Total pieces', value: sum(rows, 'qty').toLocaleString('en-IN'), icon: Layers, tone: 'violet' },
  { label: 'Total amount', value: `₹ ${formatMoney(sum(rows, 'amount'))}`, icon: IndianRupee, tone: 'emerald' },
  { label: 'Karigars', value: distinct(rows, 'karigar'), icon: Users, tone: 'amber' },
  { label: 'Designs', value: distinct(rows, 'design'), icon: Shirt, tone: 'rose' },
];
const searchIn = (r: GridRow) => [r.dateText, r.lot, r.karigar, r.design];

interface DailyProductionGridProps {
  lines: ProductionLine[];
  onVisibleRowsChange?: (rows: GridRow[]) => void;
}

export const DailyProductionGrid = ({ lines, onVisibleRowsChange }: DailyProductionGridProps) => {
  const data = useMemo(() => lines.map(toRow), [lines]);
  return (
    <ReportGrid
      data={data}
      columns={columns}
      stats={stats}
      searchIn={searchIn}
      searchPlaceholder="Search karigar, design, lot, date…"
      onVisibleRowsChange={onVisibleRowsChange}
    />
  );
};
