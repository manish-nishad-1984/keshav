import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { Layers, Lock, LockOpen, Scissors, Users } from 'lucide-react';
import { formatDate } from '../../lib/date';
import { Badge } from '../ui/badge';
import { ReportGrid, contains, exact, type ReportStat } from './ReportGrid';

export interface AlterationLine {
  id: string;
  date: string;
  alterationQuantity: number;
  remarks: string | null;
  carrier: { fullName: string };
  item: { itemName: string };
  cuttingEntry: { id: string; lotNumber: string; closedAt: string | null; closeNote: string | null; party: { name: string } } | null;
}

export interface AlterationRow {
  id: string;
  date: string;
  dateText: string;
  /** Lot numbers repeat between books, so lots are counted by id. */
  lotKey: string;
  lot: string;
  karigar: string;
  design: string;
  party: string;
  qty: number;
  status: 'Open' | 'Closed';
  closedText: string;
  note: string;
}

const toRow = (e: AlterationLine): AlterationRow => ({
  id: e.id,
  date: e.date.slice(0, 10),
  dateText: formatDate(e.date),
  lotKey: e.cuttingEntry?.id ?? e.id,
  lot: e.cuttingEntry?.lotNumber ?? '',
  karigar: e.carrier.fullName,
  design: e.item.itemName,
  party: e.cuttingEntry?.party.name ?? '',
  qty: e.alterationQuantity,
  status: e.cuttingEntry?.closedAt ? 'Closed' : 'Open',
  closedText: e.cuttingEntry?.closedAt ? formatDate(e.cuttingEntry.closedAt) : '',
  note: [e.remarks, e.cuttingEntry?.closeNote].filter(Boolean).join(' · '),
});

const pcs = (rows: AlterationRow[]) => rows.reduce((s, r) => s + r.qty, 0).toLocaleString('en-IN');

const col = createColumnHelper<AlterationRow>();
const columns = [
  col.accessor('date', { header: 'Date', cell: (c) => c.row.original.dateText, filterFn: exact, meta: { filter: 'select', label: (v: string) => formatDate(v) } }),
  col.accessor('lot', { header: 'Lot', cell: (c) => c.getValue() || '—', filterFn: contains, meta: { filter: 'text' } }),
  col.accessor('karigar', { header: 'Karigar', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('design', { header: 'Design', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('party', { header: 'Party', cell: (c) => c.getValue() || '—', filterFn: exact, meta: { filter: 'select' } }),
  col.accessor('qty', { header: 'Alteration pcs', enableColumnFilter: false, meta: { numeric: true, total: pcs } }),
  col.accessor('status', {
    header: 'Lot status',
    filterFn: exact,
    cell: (c) => (
      <span className="whitespace-nowrap">
        <Badge variant={c.getValue() === 'Closed' ? 'neutral' : 'warning'}>{c.getValue()}</Badge>
        {c.row.original.closedText ? <span className="ml-1.5 text-xs text-muted-foreground">{c.row.original.closedText}</span> : null}
      </span>
    ),
    meta: { filter: 'select' },
  }),
  col.accessor('note', { header: 'Remarks', enableColumnFilter: false, cell: (c) => c.getValue() || '—' }),
];

const stats = (rows: AlterationRow[]): ReportStat[] => [
  { label: 'Alteration pieces', value: pcs(rows), icon: Scissors, tone: 'violet' },
  { label: 'In open lots', value: pcs(rows.filter((r) => r.status === 'Open')), icon: LockOpen, tone: 'amber' },
  { label: 'In closed lots', value: pcs(rows.filter((r) => r.status === 'Closed')), icon: Lock, tone: 'sky' },
  { label: 'Lots', value: new Set(rows.map((r) => r.lotKey)).size.toLocaleString('en-IN'), icon: Layers, tone: 'emerald' },
  { label: 'Karigars', value: new Set(rows.map((r) => r.karigar)).size.toLocaleString('en-IN'), icon: Users, tone: 'rose' },
];
const searchIn = (r: AlterationRow) => [r.dateText, r.lot, r.karigar, r.design, r.party, r.note];

interface AlterationGridProps {
  lines: AlterationLine[];
  onVisibleRowsChange?: (rows: AlterationRow[]) => void;
}

// Pieces entered as alteration on Production Entry. They stay listed after the lot is closed.
export const AlterationGrid = ({ lines, onVisibleRowsChange }: AlterationGridProps) => {
  const data = useMemo(() => lines.map(toRow), [lines]);
  return (
    <ReportGrid
      data={data}
      columns={columns}
      stats={stats}
      searchIn={searchIn}
      searchPlaceholder="Search karigar, lot, design, party…"
      onVisibleRowsChange={onVisibleRowsChange}
    />
  );
};
