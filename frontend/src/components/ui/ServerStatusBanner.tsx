import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Non-blocking status pill shown only when API requests experience startup latency
 * (e.g., Render Free tier cold start waking up). Disappears automatically once ready.
 */
export const ServerStatusBanner: React.FC = () => {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ waking?: boolean }>).detail;
      setWaking(Boolean(detail?.waking));
    };
    window.addEventListener('bp:server-waking', handler);
    return () => window.removeEventListener('bp:server-waking', handler);
  }, []);

  if (!waking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 max-w-sm rounded-xl bg-[#101626] dark:bg-[#151C2E] text-[#F8FAFC] border border-[#293044] px-3.5 py-2.5 shadow-lg flex items-center gap-2.5 text-xs"
    >
      <Loader2 className="h-4 w-4 text-[#818CF8] animate-spin shrink-0" />
      <span>
        Connecting to server… Free-tier hosting may take a few seconds to wake up.
      </span>
    </div>
  );
};
