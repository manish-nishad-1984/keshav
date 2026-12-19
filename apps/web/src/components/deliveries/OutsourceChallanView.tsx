import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api-client';
import { formatDate } from '../../lib/date';
import { LoadingState } from '../ui/loading-state';
import { ChallanView } from './ChallanView';
import { OUTSOURCE_QUERY_KEY, outsourceNumber, type OutsourceChallanDetail } from './outsource-constants';

interface OutsourceChallanViewProps {
  challanId: string;
  onBack: () => void;
  openWhatsapp?: boolean;
}

export const OutsourceChallanView = ({ challanId, onBack, openWhatsapp }: OutsourceChallanViewProps) => {
  const { data, isLoading } = useQuery({
    queryKey: [...OUTSOURCE_QUERY_KEY, 'challan', challanId],
    queryFn: () => apiClient.get<OutsourceChallanDetail>(`/outsource-challans/${challanId}/challan`),
  });

  if (isLoading || !data) return <LoadingState variant="page" />;
  const { challan, company } = data;
  const number = outsourceNumber(challan);
  return (
    <ChallanView
      company={company}
      onBack={onBack}
      openWhatsapp={openWhatsapp}
      doc={{
        ...challan,
        event: 'OUTSOURCE_CHALLAN',
        number,
        fileName: `Challan-${number}.pdf`,
        shareText:
          `Delivery Challan No. ${number} — ${challan.designName}, ${challan.totalQuantity} pcs, ${formatDate(challan.date)}. ${company?.name ?? ''}`.trim(),
      }}
    />
  );
};
