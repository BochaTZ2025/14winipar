import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;

export function usePwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(cachedDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }
    const handler = (e: Event) => {
      e.preventDefault();
      cachedDeferredPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(cachedDeferredPrompt);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const triggerInstall = async (): Promise<boolean> => {
    const promptEv = deferredPrompt || cachedDeferredPrompt;
    if (!promptEv) return false;
    await promptEv.prompt();
    const res = await promptEv.userChoice;
    if (res.outcome === 'accepted') setIsInstalled(true);
    cachedDeferredPrompt = null;
    setDeferredPrompt(null);
    return true;
  };

  return { canPrompt: Boolean(deferredPrompt || cachedDeferredPrompt), isInstalled, triggerInstall };
}

export const PWAInstallButton: React.FC = () => {
  const { canPrompt, isInstalled, triggerInstall } = usePwaInstallPrompt();

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Ignore quietly in dev/sandbox preview
    },
  });

  const handleInstall = async () => {
    await triggerInstall();
  };

  return (
    <>
      {!isInstalled && canPrompt && (
        <button
          onClick={handleInstall}
          className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
          title="Install WinPari App"
        >
          <Download size={13} />
          <span className="hidden sm:inline">App</span>
        </button>
      )}
      {needRefresh && (
        <button
          onClick={() => {
            updateServiceWorker(true);
            setNeedRefresh(false);
          }}
          className="h-8 px-2.5 rounded-lg bg-amber-500 text-black text-[11px] font-bold inline-flex items-center gap-1"
          title="Update App"
        >
          <RefreshCw size={12} />
          <span>Update</span>
        </button>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (online) return null;

  return (
    <div className="bg-amber-500 text-black text-xs font-bold px-3 py-1.5 flex items-center justify-center gap-2">
      <WifiOff size={14} />
      <span>Offline Mode · Hali ya Mtandao Imekatika — Tiketi zilizohifadhiwa zinapatikana</span>
    </div>
  );
};
