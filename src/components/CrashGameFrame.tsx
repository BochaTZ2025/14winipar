import React, { useCallback, useEffect, useRef } from 'react';
import { LogIn, Plus, Wallet } from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { syncArcadeSoundPrefs } from '../data/storage';
import { MoneyFormatter } from '../domain/businessLogic';
import { useApp } from '../state/AppContext';

export type CasinoHtmlAsset =
  | 'aviator.html'
  | 'jetx.html'
  | 'golden777.html'
  | 'fruit-fiesta.html'
  | 'safari-lion.html'
  | 'royal-roulette.html'
  | 'vip-blackjack.html'
  | 'lucky-wheel.html'
  | 'winpari-casino.html';

const ASSET_TITLES: Record<CasinoHtmlAsset, string> = {
  'aviator.html': 'Aviator HTML5 Crash',
  'jetx.html': 'JetX HTML5 Crash',
  'golden777.html': 'Golden 777 HTML5 Slot',
  'fruit-fiesta.html': 'Fruit Fiesta HTML5 Slot',
  'safari-lion.html': 'Safari Lion HTML5 Slot',
  'royal-roulette.html': 'Royal Roulette HTML5 Table',
  'vip-blackjack.html': 'Royal Blackjack HTML5 Table',
  'lucky-wheel.html': 'Lucky Wheel HTML5 Fortune',
  'winpari-casino.html': 'WinPari HTML5 Casino Lobby',
};

interface CrashGameFrameProps {
  assetFileName: CasinoHtmlAsset;
  backgroundHex: string;
  soundEnabled: boolean;
  className?: string;
}

export const CrashGameFrame: React.FC<CrashGameFrameProps> = ({
  assetFileName,
  backgroundHex,
  soundEnabled,
  className = 'w-full h-[78vh] min-h-[580px]',
}) => {
  const { session, wallet, navigate, refreshAll, showToast } = useApp();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const postSync = useCallback(() => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      const curSession = localEngine.getSession();
      const curWallet = localEngine.getWallet();
      const limits = localEngine.getCountryLimits(curSession?.country, curSession?.currency);
      win.postMessage(
        {
          type: 'winpari-wallet-sync',
          balance: curWallet?.balance ?? 0,
          currency: curSession?.currency ?? 'TZS',
          signedIn: Boolean(curSession),
          minBet: Math.min(100, limits.minBet),
          maxBet: limits.maxBet,
        },
        '*'
      );
      win.postMessage({ type: 'winpari-sound', enabled: soundEnabled }, '*');
    } catch {
      // ignore cross-frame errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    syncArcadeSoundPrefs(soundEnabled);
    postSync();
  }, [soundEnabled, wallet?.balance, session?.userId, session?.currency, postSync]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const win = iframeRef.current?.contentWindow;
      if (!win || ev.source !== win) return;
      const d = ev.data as Record<string, unknown> | null;
      if (!d || typeof d !== 'object') return;

      if (d.type === 'winpari-request-sync') {
        postSync();
        return;
      }
      if (d.type === 'winpari-open-deposit') {
        if (localEngine.getSession()) {
          navigate('wallet?tab=deposit');
        } else {
          navigate('auth?mode=login');
        }
        return;
      }
      if (d.type === 'winpari-open-login') {
        navigate('auth?mode=login');
        return;
      }
      if (d.type === 'winpari-toast' && typeof d.message === 'string') {
        showToast(d.message);
        return;
      }
      if (d.type === 'winpari-tx') {
        const txId = String(d.txId || '');
        const action = String(d.action || '');
        const gameId = String(d.gameId || 'cg-casino');
        const gameName = String(d.gameName || 'WinPari Casino');
        try {
          let newBalance = localEngine.getWallet()?.balance ?? 0;
          if (action === 'debit') {
            newBalance = localEngine.debitCasinoFrameStake(gameId, gameName, Number(d.amount));
          } else if (action === 'refund') {
            newBalance = localEngine.refundCasinoStake(gameId, gameName, Number(d.amount));
          } else if (action === 'settle') {
            const outcomeRaw = String(d.outcome || 'loss');
            const outcome = outcomeRaw === 'win' || outcomeRaw === 'push' ? outcomeRaw : 'loss';
            newBalance = localEngine.settleCasinoFrameRound(
              gameId,
              gameName,
              Number(d.stake || 0),
              Number(d.payout || 0),
              outcome,
              String(d.summary || gameName)
            );
          }
          refreshAll();
          const curSession = localEngine.getSession();
          win.postMessage(
            {
              type: 'winpari-tx-reply',
              txId,
              ok: true,
              balance: newBalance,
              currency: curSession?.currency ?? 'TZS',
              signedIn: Boolean(curSession),
            },
            '*'
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Transaction failed';
          const curSession = localEngine.getSession();
          const curWallet = localEngine.getWallet();
          showToast(msg);
          win.postMessage(
            {
              type: 'winpari-tx-reply',
              txId,
              ok: false,
              error: msg,
              balance: curWallet?.balance ?? 0,
              currency: curSession?.currency ?? 'TZS',
              signedIn: Boolean(curSession),
            },
            '*'
          );
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [navigate, postSync, refreshAll, showToast]);

  const balance = wallet?.balance ?? 0;
  const currency = session?.currency ?? 'TZS';

  return (
    <div className="space-y-2">
      {!session ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
          <span className="font-bold text-amber-200">
            Ingia au jisajili kucheza kwa pesa halisi za akaunti yako.
          </span>
          <button
            type="button"
            onClick={() => navigate('auth?mode=login')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-amber-300"
          >
            <LogIn className="h-3.5 w-3.5" />
            Login / Register
          </button>
        </div>
      ) : balance <= 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200">
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            Salio lako ni {MoneyFormatter.money(balance, currency)}. Weka pesa kucheza.
          </span>
          <button
            type="button"
            onClick={() => navigate('wallet?tab=deposit')}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Deposit
          </button>
        </div>
      ) : null}

      <div
        className={`overflow-hidden rounded-2xl border border-white/10 shadow-2xl ${className}`}
        style={{ backgroundColor: backgroundHex }}
      >
        <iframe
          ref={iframeRef}
          src={`/assets/${assetFileName}`}
          title={ASSET_TITLES[assetFileName]}
          className="h-full w-full border-0"
          allow="autoplay"
          onLoad={postSync}
        />
      </div>
    </div>
  );
};
