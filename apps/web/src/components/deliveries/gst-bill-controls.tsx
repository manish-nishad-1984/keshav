import { CircleCheck, ReceiptIndianRupee } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import type { GstFilter, GstSummary } from './delivery-constants';

const GST_FILTERS: { key: GstFilter; label: string; count: keyof GstSummary }[] = [
  { key: 'ALL', label: 'All', count: 'all' },
  { key: 'PENDING', label: 'GST bill pending', count: 'pending' },
  { key: 'ADDED', label: 'GST bill added', count: 'added' },
];

interface GstFilterButtonsProps {
  value: GstFilter;
  counts?: GstSummary;
  onChange: (value: GstFilter) => void;
}

// All / GST bill pending / GST bill added, with how many challans each has.
export const GstFilterButtons = ({ value, counts, onChange }: GstFilterButtonsProps) => (
  <div className="flex flex-wrap gap-1.5 sm:ml-auto" role="group" aria-label="Filter by GST bill">
    {GST_FILTERS.map((f) => (
      <button
        key={f.key}
        type="button"
        aria-pressed={value === f.key}
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors max-sm:h-10',
          value === f.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-accent',
        )}
        onClick={() => onChange(f.key)}
      >
        {f.label}
        {counts ? <span className="numeric">({counts[f.count].toLocaleString('en-IN')})</span> : null}
      </button>
    ))}
  </div>
);

interface GstBillCellProps {
  gstBillNumber: string | null;
  /** Challan number as shown, for screen readers. */
  number: string;
  canUpdate: boolean;
  onOpen: () => void;
}

// The GST Bill column of a challan list: green number once added, otherwise the Add button.
export const GstBillCell = ({ gstBillNumber, number, canUpdate, onOpen }: GstBillCellProps) =>
  gstBillNumber ? (
    <button
      type="button"
      className="rounded-md disabled:cursor-default"
      disabled={!canUpdate}
      title={canUpdate ? 'Change GST bill number' : undefined}
      aria-label={`GST bill ${gstBillNumber} of challan ${number}`}
      onClick={onOpen}
    >
      <Badge variant="success" className="gap-1">
        <CircleCheck className="size-3.5" />
        {gstBillNumber}
      </Badge>
    </button>
  ) : canUpdate ? (
    <Button variant="outline" size="sm" aria-label={`Add GST bill number to challan ${number}`} onClick={onOpen}>
      <ReceiptIndianRupee />
      Add GST Bill
    </Button>
  ) : (
    <Badge variant="warning">Pending</Badge>
  );
