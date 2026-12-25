import React, { useEffect } from 'react';
import { ActiveView } from '../../types';
import { TradeHeavenDataLoader } from './TradeHeavenDataLoader';

interface NotFoundViewProps {
  attemptedView?: string;
  onNavigate: (view: ActiveView | string) => void;
  onOpenContactModal?: () => void;
}

/**
 * Replaces the legacy 404 card with the Trade Heaven glowing logo only
 * and automatically redirects the visitor back to the homepage.
 */
export const NotFoundView: React.FC<NotFoundViewProps> = ({ onNavigate }) => {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.history.replaceState({}, '', '/');
      } catch {}
    }
    const timer = window.setTimeout(() => {
      onNavigate('HOMEPAGE');
    }, 50);
    return () => window.clearTimeout(timer);
  }, [onNavigate]);

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-50 flex items-center justify-center">
      <TradeHeavenDataLoader size="fullscreen" />
    </div>
  );
};
