import React, { useState } from 'react';
import { Download, Smartphone, Share, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface DownloadAppButtonProps {
  variant?: 'header' | 'footer';
  className?: string;
}

export const DownloadAppButton: React.FC<DownloadAppButtonProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { isInstalled, isIOS, installApp } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    const result = await installApp();
    if (result === 'ios' || result === 'unavailable') {
      setGuideOpen(true);
    }
  };

  const buttonClasses =
    variant === 'header'
      ? `hidden sm:flex h-8 sm:h-9 px-2.5 rounded-lg font-bold text-xs items-center gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap border bg-slate-900 hover:bg-slate-800 text-white border-slate-900 ${className}`
      : `inline-flex items-center gap-1.5 font-bold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer underline decoration-blue-300 underline-offset-4 ${className}`;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClasses}
        title="Install Trade Heaven App on mobile or desktop"
      >
        {variant === 'header' ? (
          <>
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline">Get App</span>
            <span className="xl:hidden">App</span>
          </>
        ) : (
          <>
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Download Trade Heaven App</span>
          </>
        )}
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="th-install-app-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="th-install-app-title" className="text-base font-black text-slate-900">
                    Install Trade Heaven App
                  </h3>
                  <p className="text-xs text-slate-500">Fast, full-screen access with zero app store wait</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-700 mb-5 list-decimal pl-5">
                <li>
                  Tap the <Share className="w-4 h-4 inline text-blue-600 mx-0.5" /> <strong>Share</strong> icon in Safari.
                </li>
                <li>
                  Scroll down and select <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> in the top-right corner to launch Trade Heaven as an app.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700 mb-5 list-decimal pl-5">
                <li>Open your browser menu (three dots in Chrome, Edge, or Brave).</li>
                <li>
                  Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>Confirm to place Trade Heaven directly on your device.</li>
              </ol>
            )}

            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mb-4">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Secured by HTTPS &mdash; no third-party APK or private data cached offline.</span>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
