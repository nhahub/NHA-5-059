'use client';

import { useParams } from 'next/navigation';
import PreviewListingDetail from '@/components/dashboard/PreviewListingDetail';

export default function PreviewListingPage() {
  const { listingId } = useParams();
  return (
    <main className="dash" style={{ paddingTop: '32px' }}>
      <PreviewListingDetail listingId={listingId} />
    </main>
  );
}
