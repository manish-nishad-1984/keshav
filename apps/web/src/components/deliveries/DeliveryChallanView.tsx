import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { LoadingState } from '../ui/loading-state';
import { formatDate } from '../../lib/date';
import { useLotColorPhotos } from '../../hooks/use-lot-color-photos';
import { ChallanView } from './ChallanView';
import type { Challan } from './delivery-constants';
import { DELIVERIES_QUERY_KEY } from './delivery-constants';

interface DeliveryChallanViewProps {
  deliveryId: string;
  onBack: () => void;
  openWhatsapp?: boolean;
}

// The challan of a lot's delivery.
export const DeliveryChallanView = ({ deliveryId, onBack, openWhatsapp }: DeliveryChallanViewProps) => {
  const { data, isLoading } = useQuery({
    queryKey: [...DELIVERIES_QUERY_KEY, 'challan', deliveryId],
    queryFn: () => apiClient.get<Challan>(`/deliveries/${deliveryId}/challan`),
  });
  // Hooks first: called before the loading return, or the screen breaks when the data arrives.
  const colorPhotos = useLotColorPhotos(data?.delivery.cuttingEntryId);

  if (isLoading || !data) return <LoadingState variant="page" />;
  const { delivery, company } = data;
  const { lotNumber, item } = delivery.cuttingEntry;
  return (
    <ChallanView
      company={company}
      onBack={onBack}
      openWhatsapp={openWhatsapp}
      doc={{
        ...delivery,
        event: 'DELIVERY',
        number: String(delivery.challanNumber),
        lotNumber,
        designName: item.itemName,
        photoUrl: item.photoUrl,
        colorPhotos,
        fileName: `Challan-${delivery.challanNumber}-Lot-${lotNumber}.pdf`,
        shareText:
          `Delivery Challan No. ${delivery.challanNumber} — Lot ${lotNumber} (${item.itemName}), ${delivery.totalQuantity} pcs, ${formatDate(delivery.date)}. ${company?.name ?? ''}`.trim(),
      }}
    />
  );
};
