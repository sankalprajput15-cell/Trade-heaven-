import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export const MapsQuotaBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setVisible(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-[1200] w-full bg-amber-50 border-b border-amber-300 text-amber-950 px-4 py-2.5 shadow-sm"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="truncate sm:whitespace-normal">
            You have exceeded the shared Google Maps Platform request quota for this preview key.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold underline text-amber-900 hover:text-amber-700"
            >
              Learn how to switch to your own Google Cloud key
            </a>
            .
          </span>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss Google Maps quota notice"
          className="p-1 rounded-lg hover:bg-amber-200/70 text-amber-800 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
