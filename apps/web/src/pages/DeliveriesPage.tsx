import { useState } from 'react';
import { DeliveryListView } from '../components/deliveries/DeliveryListView';
import { DeliveryFormView } from '../components/deliveries/DeliveryFormView';
import { DeliveryChallanView } from '../components/deliveries/DeliveryChallanView';
import { OutsourceListView } from '../components/deliveries/OutsourceListView';
import { OutsourceFormView } from '../components/deliveries/OutsourceFormView';
import { OutsourceChallanView } from '../components/deliveries/OutsourceChallanView';
import type { Delivery } from '../components/deliveries/delivery-constants';
import type { OutsourceChallan } from '../components/deliveries/outsource-constants';
import { cn } from '../lib/utils';

type ViewState =
  | { mode: 'list' }
  | { mode: 'form'; delivery: Delivery | null }
  | { mode: 'challan'; deliveryId: string; openWhatsapp?: boolean }
  | { mode: 'outsource-form'; challan: OutsourceChallan | null }
  | { mode: 'outsource-challan'; challanId: string; openWhatsapp?: boolean };

const TABS = [
  { value: 'lot', label: 'Lot Delivery' },
  { value: 'outsource', label: 'Outsource Delivery' },
] as const;

export const DeliveriesPage = () => {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('lot');
  const [view, setView] = useState<ViewState>({ mode: 'list' });
  const toList = () => setView({ mode: 'list' });

  if (view.mode === 'form') {
    return (
      <DeliveryFormView
        delivery={view.delivery}
        onDone={(saved) => setView({ mode: 'challan', deliveryId: saved.id })}
        onCancel={toList}
      />
    );
  }

  if (view.mode === 'challan') return <DeliveryChallanView deliveryId={view.deliveryId} openWhatsapp={view.openWhatsapp} onBack={toList} />;

  if (view.mode === 'outsource-form') {
    return (
      <OutsourceFormView
        challan={view.challan}
        onDone={(saved) => setView({ mode: 'outsource-challan', challanId: saved.id })}
        onCancel={toList}
      />
    );
  }

  if (view.mode === 'outsource-challan') {
    return <OutsourceChallanView challanId={view.challanId} openWhatsapp={view.openWhatsapp} onBack={toList} />;
  }

  const tabs = (
    <div role="tablist" aria-label="Delivery type" className="inline-flex rounded-md border border-border bg-muted p-0.5">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={tab === t.value}
          onClick={() => setTab(t.value)}
          className={cn(
            'rounded px-3 py-1.5 text-sm transition-colors',
            tab === t.value ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  if (tab === 'outsource') {
    return (
      <OutsourceListView
        tabs={tabs}
        onAdd={() => setView({ mode: 'outsource-form', challan: null })}
        onEdit={(challan) => setView({ mode: 'outsource-form', challan })}
        onChallan={(challan, openWhatsapp) => setView({ mode: 'outsource-challan', challanId: challan.id, openWhatsapp })}
      />
    );
  }

  return (
    <DeliveryListView
      tabs={tabs}
      onAdd={() => setView({ mode: 'form', delivery: null })}
      onEdit={(delivery) => setView({ mode: 'form', delivery })}
      onChallan={(delivery) => setView({ mode: 'challan', deliveryId: delivery.id })}
      onWhatsapp={(delivery) => setView({ mode: 'challan', deliveryId: delivery.id, openWhatsapp: true })}
    />
  );
};
