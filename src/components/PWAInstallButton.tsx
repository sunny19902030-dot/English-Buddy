import React, {useState} from 'react';
import {Download, Share, X, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          compact
            ? 'min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#E1F5F3] text-[#1F6E6A] hover:bg-[#CCEBE8] text-sm'
            : 'min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#3A9E99] text-white hover:bg-[#2F8580] text-sm'
        }`}
        aria-label="Install My English Buddy app"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A333C]/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install My English Buddy instructions"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-[#EAE4D8]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#E6F4F9] flex items-center justify-center text-[#2B8CB5]">
                  {isIOS ? <Share className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                </div>
                <h3 className="font-display text-xl font-semibold text-[#2A333C]">
                  Add to Home Screen
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#5C6B77] hover:bg-[#F4F1EA]"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2A333C] leading-relaxed list-decimal list-inside">
                <li>Tap the <strong>Share</strong> button in Safari at the bottom of your screen.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> — Buddy will open full-screen like an app!</li>
              </ol>
            ) : isAndroid ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2A333C] leading-relaxed list-decimal list-inside">
                <li>Open this page in <strong>Google Chrome</strong> on your phone.</li>
                <li>Tap the <strong>three dots (⋮)</strong> menu in the top-right corner.</li>
                <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
                <li>Tap <strong>Install</strong> to put Buddy right beside your apps.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2A333C] leading-relaxed list-decimal list-inside">
                <li>In Chrome or Edge, look for the <strong>Install</strong> icon inside the address bar.</li>
                <li>Click <strong>Install</strong> to launch My English Buddy in its own window with offline lessons.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[48px] rounded-2xl bg-[#3A9E99] text-white font-semibold hover:bg-[#2F8580] transition-colors"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
};
