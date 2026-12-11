'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const SiteTour = dynamic(() => import('@/components/onboarding/SiteTour'), { ssr: false });
const SupportChatWidget = dynamic(() => import('@/components/support/SupportChatWidget'), { ssr: false });
const BikoAssistant = dynamic(() => import('@/components/chatbot/BikoAssistant'), { ssr: false });

export default function LazyWidgets() {
  const pathname = usePathname();
  const hideChatWidgets = pathname?.startsWith('/dashboard/chats');
  return (
    <>
      <SiteTour />
      {!hideChatWidgets && <SupportChatWidget className="support-fab" />}
      {!hideChatWidgets && <BikoAssistant />}
    </>
  );
}
