import React from 'react';
import { MoneyFormatter, TimeFormatter } from '../../domain/businessLogic';
import { type CasinoPlayRecord, Lang, type LiveCasinoFeedRow } from '../../domain/types';

export function buildSimulatedFeed(gameId: string, gameName: string): LiveCasinoFeedRow[] {
  const players = [
    { mask: '075***812', flag: '🇹🇿' },
    { mask: '071***409', flag: '🇹🇿' },
    { mask: '078***194', flag: '🇹🇿' },
    { mask: '077***553', flag: '🇺🇬' },
    { mask: '065***921', flag: '🇹🇿' },
  ];
  const stakes = [1000, 2500, 5000, 10000, 20000];
  return players.map((p, i) => {
    const stake = stakes[i % stakes.length];
    const mult = [1.45, 2.15, 3.8, 1.85, 5.2][i % 5];
    const cashed = i !== 2;
    return {
      id: `sim-${gameId}-${i}`,
      playerMask: p.mask,
      countryFlag: p.flag,
      gameId,
      gameName,
      stake,
      targetMult: mult,
      multiplier: cashed ? mult : 0,
      payout: cashed ? Math.round(stake * mult) : 0,
      status: cashed ? 'cashed' : 'crashed',
      isRealUser: false,
      timeAgo: `${i + 1}s`,
    };
  });
}

export const LiveCasinoPlayersSection: React.FC<{
  feed: LiveCasinoFeedRow[];
  currency: string;
  lang: Lang;
  liveMultiplier?: number;
  roundFlying?: boolean;
}> = ({ feed, currency, lang, liveMultiplier, roundFlying }) => {
  const sw = lang === Lang.SW;
  return (
    <div className="rounded-xl border border-white/10 bg-[#181A20] p-3 text-white space-y-2">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span>{sw ? 'Wachezaji Waliopo Moja kwa Moja' : 'Live Players Feed'}</span>
        {roundFlying && liveMultiplier != null && (
          <span className="text-[#38BDF8]">@{liveMultiplier.toFixed(2)}x</span>
        )}
      </div>
      <div className="divide-y divide-white/5 text-xs">
        {feed.map((row) => (
          <div key={row.id} className="flex items-center justify-between py-1.5">
            <div className="flex items-center gap-2">
              <span>{row.countryFlag}</span>
              <span className="font-semibold text-white/90">{row.playerMask}</span>
              <span className="text-[11px] text-white/50">
                {MoneyFormatter.money(row.stake, currency)}
              </span>
            </div>
            {row.status === 'cashed' || row.status === 'win' ? (
              <span className="font-extrabold text-[#22C55E]">
                +{MoneyFormatter.money(row.payout, currency)} ({row.multiplier.toFixed(2)}x)
              </span>
            ) : row.status === 'flying' ? (
              <span className="font-bold text-[#38BDF8]">Flying…</span>
            ) : (
              <span className="font-bold text-[#EF4444]">Bust</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CasinoMyHistorySection: React.FC<{
  records: CasinoPlayRecord[];
  currency: string;
  lang: Lang;
}> = ({ records, currency, lang }) => {
  if (records.length === 0) return null;
  const sw = lang === Lang.SW;
  return (
    <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 space-y-2">
      <div className="text-xs font-extrabold">
        {sw ? 'Historia Yako ya Kasino' : 'Your Casino History'} ({records.length})
      </div>
      <div className="divide-y divide-[var(--wp-border)] text-xs">
        {records.slice(0, 10).map((r) => (
          <div key={r.id} className="flex items-center justify-between py-2">
            <div>
              <div className="font-bold">{r.gameName}</div>
              <div className="text-[11px] text-[var(--wp-muted)]">
                {r.summary} · {TimeFormatter.statementDate(r.createdAt)}
              </div>
            </div>
            <div className="text-right">
              <div
                className={`font-black ${
                  r.outcome === 'win'
                    ? 'text-[#22C55E]'
                    : r.outcome === 'push'
                      ? 'text-[#EAB308]'
                      : 'text-[#EF4444]'
                }`}
              >
                {r.payout > 0 ? `+${MoneyFormatter.money(r.payout, currency)}` : `-${MoneyFormatter.money(r.stake, currency)}`}
              </div>
              <div className="text-[10px] text-[var(--wp-muted)]">Dau {MoneyFormatter.intComma(r.stake)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
