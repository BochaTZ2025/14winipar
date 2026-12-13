import React from 'react';
import { Radio } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { MatchTimeFormatter } from '../domain/businessLogic';
import { Lang } from '../domain/types';

export const TicketStatusTicker: React.FC = () => {
  const { bets, matches, navigate, lang } = useApp();
  const sw = lang === Lang.SW;

  const openBets = bets.filter((b) => b.status === 'pending');
  if (openBets.length === 0) return null;

  const trackedLegIds = new Set<string>();
  const liveLegMatches = openBets
    .flatMap((b) => b.legs.map((l) => ({ bet: b, leg: l })))
    .filter(({ leg }) => {
      if (trackedLegIds.has(leg.matchId)) return false;
      const m = matches.find((row) => row.id === leg.matchId);
      if (m && m.status === 'live') {
        trackedLegIds.add(leg.matchId);
        return true;
      }
      return false;
    })
    .slice(0, 4);

  if (liveLegMatches.length === 0) return null;

  return (
    <div className="no-print bg-[#0E1722] border-b border-emerald-500/30 text-[11px] py-1.5 px-3">
      <div className="max-w-7xl mx-auto flex items-center gap-3 overflow-x-auto no-scrollbar">
        <span className="shrink-0 inline-flex items-center gap-1 font-extrabold text-emerald-400">
          <Radio size={12} className="animate-pulse text-rose-400" />
          {sw ? 'Tiketi Zako Live:' : 'Your Open Tickets Live:'}
        </span>
        {liveLegMatches.map(({ bet, leg }) => {
          const m = matches.find((x) => x.id === leg.matchId)!;
          return (
            <button
              key={`${bet.id}-${leg.id}`}
              onClick={() => navigate(`bet/${bet.id}`)}
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[var(--wp-surface)] border border-[var(--wp-border)] hover:border-[var(--wp-primary)] transition"
            >
              <span className="text-[var(--wp-live)] font-bold">
                {MatchTimeFormatter.formatCompactLiveTime(m)}
              </span>
              <span className="font-semibold text-[var(--wp-text)]">
                {m.home.shortName || m.home.name.slice(0, 3)} {m.homeScore}-{m.awayScore}{' '}
                {m.away.shortName || m.away.name.slice(0, 3)}
              </span>
              <span className="text-[var(--wp-gold)] font-bold">({leg.selectionLabel})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
