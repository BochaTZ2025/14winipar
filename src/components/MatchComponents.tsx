import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronRight, Lock, Radio, RefreshCw, Sparkles, Star, X } from 'lucide-react';
import { resolveFootballLogoUrl, resolveLeagueBadge } from '../data/footballLogos';
import { RemoteFeedClient } from '../data/remoteClients';
import { MarketViewHelper, MatchFilterHelper, MatchTimeFormatter, OddsFormatter, TimeFormatter } from '../domain/businessLogic';
import { Lang, type MatchRow, type MatchStats, type Odd, type Selection } from '../domain/types';
import { useApp } from '../state/AppContext';
import { LivePitchTracker, MatchFormAndH2HPanel, MatchLineupsPanel } from './LivePitchTracker';

export const TeamBadge: React.FC<{
  name: string;
  shortName?: string | null;
  logoUrl?: string | null;
  sportSlug?: string;
  accent?: 'gold' | 'muted';
  size?: 'sm' | 'md';
}> = ({ name, logoUrl, sportSlug, size = 'sm' }) => {
  const candidate =
    (typeof logoUrl === 'string' && logoUrl.trim()) ||
    (sportSlug === 'football' || sportSlug === 'efootball' ? resolveFootballLogoUrl(name) : null);
  const resolvedUrl =
    candidate && !candidate.startsWith('data:image/svg+xml') ? candidate : null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedUrl]);

  if (!resolvedUrl || failed) {
    return null;
  }

  const dim = size === 'md' ? 'h-8 w-8' : 'h-6 w-6';

  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/95 p-0.5 shadow-xs`}
    >
      <img
        src={resolvedUrl}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </span>
  );
};

export function makeSelection(match: MatchRow, marketName: string, odd: Odd): Selection {
  return {
    oddId: odd.id,
    matchId: match.id,
    matchLabel: `${match.home.name} vs ${match.away.name}`,
    marketName,
    label: odd.label,
    price: odd.price,
    kickoff: match.kickoff,
  };
}

export const OddButton: React.FC<{
  oddId?: string;
  label: string;
  price: number;
  selected: boolean;
  suspended?: boolean;
  compact?: boolean;
  onClick: () => void;
}> = ({ oddId, label, price, selected, suspended = false, compact = false, onClick }) => {
  const { oddsFormat, oddsDirections } = useApp();
  const dir = oddId ? oddsDirections[oddId] : undefined;
  const flashClass = dir === 'up' ? 'wp-odd-up' : dir === 'down' ? 'wp-odd-down' : '';

  return (
    <button
      type="button"
      disabled={suspended}
      onClick={onClick}
      aria-pressed={selected}
      className={`flex flex-1 flex-col items-center justify-center rounded-md border transition ${
        compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
      } ${flashClass} ${
        suspended
          ? 'cursor-not-allowed border-[var(--wp-border)] bg-[var(--wp-surface-variant)]/60 opacity-60'
          : selected
            ? 'border-[#16A34A] bg-[#16A34A] text-white shadow'
            : 'border-[var(--wp-border)] bg-[var(--wp-surface-variant)] hover:border-[#16A34A]/60'
      }`}
    >
      {!compact && (
        <span className={`truncate max-w-full text-[10px] font-bold ${selected ? 'text-white/90' : 'text-[var(--wp-muted)]'}`}>
          {label}
        </span>
      )}
      {suspended ? (
        <span className="mt-0.5 inline-flex h-4 items-center justify-center text-[var(--wp-muted)]" title="Suspended">
          <Lock className="h-3.5 w-3.5" />
        </span>
      ) : (
        <span className="inline-flex h-4 items-center gap-0.5 text-xs font-extrabold tabular-nums">
          {OddsFormatter.format(price, oddsFormat)}
          {dir === 'up' && <span className="text-[9px] text-emerald-400">▲</span>}
          {dir === 'down' && <span className="text-[9px] text-rose-400">▼</span>}
        </span>
      )}
    </button>
  );
};

export const EmptyFeedState: React.FC<{
  title?: string;
  subtitle?: string;
  onRetry?: () => void;
  isLoading?: boolean;
}> = ({ title, subtitle, onRetry, isLoading = false }) => {
  const { lang, feedError, retryFeed, isLoadingFeed } = useApp();
  const sw = lang === Lang.SW;
  const busy = isLoading || isLoadingFeed;
  const handleRetry = onRetry ?? retryFeed;

  return (
    <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] px-5 py-10 text-center space-y-3">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]">
        <Radio className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-black text-[var(--wp-text)]">
          {title || 'No live matches available right now'}
        </h3>
        <p className="mx-auto max-w-md text-xs text-[var(--wp-muted)]">
          {subtitle ||
            feedError ||
            (sw
              ? 'Hakuna mechi za moja kwa moja au zijazo zilizopatikana kwa sasa. Jaribu kupakia upya.'
              : 'Live sports fixtures could not be loaded or none are currently active.')}
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleRetry()}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--wp-primary)] px-4 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
        {busy ? (sw ? 'Inapakia…' : 'Loading…') : sw ? 'Jaribu Tena (Retry)' : 'Retry'}
      </button>
    </div>
  );
};

export const MatchSkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2" aria-busy="true" aria-label="Loading matches">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 space-y-3"
      >
        <div className="flex justify-between">
          <div className="h-3 w-32 rounded wp-skeleton" />
          <div className="h-3 w-16 rounded wp-skeleton" />
        </div>
        <div className="space-y-2">
          <div className="h-4 w-44 rounded wp-skeleton" />
          <div className="h-4 w-40 rounded wp-skeleton" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 flex-1 rounded wp-skeleton" />
          <div className="h-9 flex-1 rounded wp-skeleton" />
          <div className="h-9 flex-1 rounded wp-skeleton" />
        </div>
      </div>
    ))}
  </div>
);

function quickMarketOptions(match: MatchRow): Array<{ code: string; label: string }> {
  const candidates = [
    { code: '1X2', label: '1X2' },
    { code: 'O/U 2.5', label: 'O/U 2.5' },
    { code: 'GG/NG', label: 'GG/NG' },
    { code: 'DC', label: 'DC' },
  ];
  const available = candidates.filter((c) =>
    match.markets.some((mk) => MarketViewHelper.matchesCode(mk.code, c.code))
  );
  return available.length > 0 ? available : [{ code: 'all', label: match.markets[0]?.code || '1X2' }];
}

export const MatchCard: React.FC<{
  match: MatchRow;
  selections: Selection[];
  preferredMarket?: string;
  onToggleSelection: (sel: Selection) => void;
  onOpenMarkets: (match: MatchRow) => void;
}> = ({ match, selections, preferredMarket = 'all', onToggleSelection, onOpenMarkets }) => {
  const { favoriteTeamNames, toggleFavoriteTeam, quickBetEnabled, quickBetSingle } = useApp();
  const [localMarket, setLocalMarket] = useState<string | null>(null);
  const activeMarket = localMarket ?? preferredMarket;
  const isLive = MatchFilterHelper.isLive(match);
  const featured = MarketViewHelper.pickFeaturedRow(match, activeMarket);
  const selectedIds = new Set(selections.map((s) => s.oddId));
  const { date, time } = TimeFormatter.kickoffDateAndTime(match.kickoff);
  const totalMarkets = MarketViewHelper.totalOddsCount(match);
  const quickOptions = useMemo(() => quickMarketOptions(match), [match]);

  const sportSlug = match.league.sport.slug;
  const isFav = favoriteTeamNames.includes(match.home.name) || favoriteTeamNames.includes(match.away.name);

  useEffect(() => {
    setLocalMarket(null);
  }, [preferredMarket, match.id]);

  const handleOddClick = (sel: Selection) => {
    if (quickBetEnabled) {
      quickBetSingle(sel);
    } else {
      onToggleSelection(sel);
    }
  };

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 shadow-sm transition hover:border-[var(--wp-primary)]/50">
      <div>
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5 truncate text-[var(--wp-muted)]">
            <button
              type="button"
              onClick={() => toggleFavoriteTeam(match.home.name)}
              title="Pin Favorite Match"
              className={`shrink-0 ${isFav ? 'text-[#EAB308]' : 'text-[var(--wp-muted)] hover:text-[#EAB308]'}`}
            >
              <Star className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
            </button>
            <span className="truncate font-semibold text-[var(--wp-muted)]">
              {match.league.country ? `${match.league.country} · ` : ''}
              {match.league.name}
            </span>
          </div>
          {isLive ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#EF4444]/15 px-2 py-0.5 font-extrabold text-[#EF4444] tabular-nums">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#EF4444]" />
              LIVE {MatchTimeFormatter.formatLiveClockBadge(match)}
            </span>
          ) : (
            <span className="shrink-0 rounded bg-[var(--wp-surface-variant)] px-2 py-0.5 text-[10px] font-bold text-[var(--wp-muted)] tabular-nums">
              {date} · {time}
            </span>
          )}
        </div>

        <div className="mb-2.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <TeamBadge
                  name={match.home.name}
                  shortName={match.home.shortName}
                  logoUrl={match.home.logoUrl}
                  sportSlug={sportSlug}
                  accent="gold"
                />
                <span className="truncate text-sm font-bold">{match.home.name}</span>
              </div>
              {isLive && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#EAB308]/15 px-1.5 py-0.5 text-xs font-black text-[var(--wp-gold)] tabular-nums">
                  {match.homeScore}
                  {sportSlug === 'basketball' && (
                    <span className="text-[9px] font-bold opacity-75">PTS</span>
                  )}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <TeamBadge
                  name={match.away.name}
                  shortName={match.away.shortName}
                  logoUrl={match.away.logoUrl}
                  sportSlug={sportSlug}
                />
                <span className="truncate text-sm font-bold">{match.away.name}</span>
              </div>
              {isLive && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#EAB308]/15 px-1.5 py-0.5 text-xs font-black text-[var(--wp-gold)] tabular-nums">
                  {match.awayScore}
                  {sportSlug === 'basketball' && (
                    <span className="text-[9px] font-bold opacity-75">PTS</span>
                  )}
                </span>
              )}
            </div>
            {isLive && sportSlug === 'basketball' && match.quarterScores && match.quarterScores.home.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] font-semibold text-[var(--wp-muted)] tabular-nums">
                {match.quarterScores.home.map((hp, qIdx) => (
                  <span key={qIdx} className="rounded bg-[var(--wp-surface-variant)] px-1.5 py-0.5">
                    {qIdx < 4 ? `Q${qIdx + 1}` : qIdx === 4 ? 'OT' : `OT${qIdx - 3}`}: {hp}-{match.quarterScores!.away[qIdx] ?? 0}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenMarkets(match)}
            className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-2.5 py-2 text-xs font-extrabold text-[var(--wp-success)] tabular-nums hover:border-[var(--wp-success)]"
            title="All markets"
          >
            +{totalMarkets}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between gap-2 text-[10px] text-[var(--wp-muted)]">
          <span className="truncate font-bold text-[var(--wp-text)]/80">
            {featured.marketName} {quickBetEnabled ? '· ⚡1-Click' : ''}
          </span>
          {quickOptions.length > 1 && (
            <select
              aria-label={`Market switcher for ${match.home.name} vs ${match.away.name}`}
              value={activeMarket === 'all' ? quickOptions[0]?.code : activeMarket}
              onChange={(e) => setLocalMarket(e.target.value)}
              className="shrink-0 rounded border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--wp-text)] focus:border-[var(--wp-primary)] focus:outline-none"
            >
              {quickOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {featured.slots.map((slot, idx) =>
          slot.odd ? (
            <OddButton
              key={slot.odd.id}
              oddId={slot.odd.id}
              label={slot.header}
              price={slot.odd.price}
              selected={selectedIds.has(slot.odd.id)}
              suspended={slot.odd.status !== 'open'}
              onClick={() => handleOddClick(makeSelection(match, featured.marketName, slot.odd!))}
            />
          ) : (
            <div
              key={idx}
              className="flex-1 rounded-md border border-[var(--wp-border)]/40 py-2 text-center text-xs text-[var(--wp-muted)]"
            >
              -
            </div>
          )
        )}
      </div>
    </div>
  );
};

const CompactAsianTableRow: React.FC<{
  match: MatchRow;
  selections: Selection[];
  preferredMarket: string;
  onToggleSelection: (sel: Selection) => void;
  onOpenMarkets: (match: MatchRow) => void;
}> = ({ match, selections, preferredMarket, onToggleSelection, onOpenMarkets }) => {
  const { quickBetEnabled, quickBetSingle } = useApp();
  const [localMarket, setLocalMarket] = useState<string | null>(null);
  const activeMarket = localMarket ?? preferredMarket;
  const isLive = MatchFilterHelper.isLive(match);
  const featured = MarketViewHelper.pickFeaturedRow(match, activeMarket);
  const selectedIds = new Set(selections.map((s) => s.oddId));
  const { time } = TimeFormatter.kickoffDateAndTime(match.kickoff);
  const quickOptions = useMemo(() => quickMarketOptions(match), [match]);

  useEffect(() => {
    setLocalMarket(null);
  }, [preferredMarket, match.id]);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b last:border-b-0 border-[var(--wp-border)] px-3 py-2 bg-[var(--wp-surface)] hover:bg-[var(--wp-surface-variant)]/50 transition">
      <div className="min-w-0 flex-1 flex items-center gap-2.5">
        <span className="w-16 shrink-0 text-[11px] font-bold text-[var(--wp-muted)] tabular-nums">
          {isLive ? (
            <span className="text-[var(--wp-live)] font-black leading-tight">
              {MatchTimeFormatter.formatCompactLiveTime(match)}
            </span>
          ) : (
            time
          )}
        </span>
        <div className="min-w-0 flex-1 text-xs">
          <div className="flex items-center gap-1.5 font-bold truncate">
            <TeamBadge name={match.home.name} shortName={match.home.shortName} logoUrl={match.home.logoUrl} sportSlug={match.league.sport.slug} />
            <span className="truncate">{match.home.name}</span>
            {isLive && <span className="ml-auto font-black text-[var(--wp-gold)] tabular-nums">{match.homeScore}</span>}
          </div>
          <div className="flex items-center gap-1.5 font-bold truncate mt-0.5">
            <TeamBadge name={match.away.name} shortName={match.away.shortName} logoUrl={match.away.logoUrl} sportSlug={match.league.sport.slug} />
            <span className="truncate">{match.away.name}</span>
            {isLive && <span className="ml-auto font-black text-[var(--wp-gold)] tabular-nums">{match.awayScore}</span>}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:w-80 shrink-0">
        {quickOptions.length > 1 && (
          <select
            aria-label={`Quick market ${match.home.name}`}
            value={activeMarket === 'all' ? quickOptions[0]?.code : activeMarket}
            onChange={(e) => setLocalMarket(e.target.value)}
            className="w-16 shrink-0 rounded border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-1 py-1 text-[10px] font-bold text-[var(--wp-text)]"
          >
            {quickOptions.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        {featured.slots.map((slot, idx) =>
          slot.odd ? (
            <OddButton
              key={slot.odd.id}
              oddId={slot.odd.id}
              label={slot.header}
              price={slot.odd.price}
              selected={selectedIds.has(slot.odd.id)}
              suspended={slot.odd.status !== 'open'}
              compact
              onClick={() => {
                const sel = makeSelection(match, featured.marketName, slot.odd!);
                if (quickBetEnabled) quickBetSingle(sel);
                else onToggleSelection(sel);
              }}
            />
          ) : (
            <div key={idx} className="flex-1 text-center text-xs text-[var(--wp-muted)]">-</div>
          )
        )}
        <button
          type="button"
          onClick={() => onOpenMarkets(match)}
          className="px-2 py-1 rounded border border-[var(--wp-border)] text-[11px] font-bold text-[var(--wp-success)] tabular-nums"
        >
          +{MarketViewHelper.totalOddsCount(match)}
        </button>
      </div>
    </div>
  );
};

export const LeagueGroupedMatchList: React.FC<{
  matches: MatchRow[];
  selections: Selection[];
  preferredMarket?: string;
  onToggleSelection: (sel: Selection) => void;
  onOpenMarkets: (match: MatchRow) => void;
  emptyText?: string;
  autoExpandAll?: boolean;
}> = ({
  matches,
  selections,
  preferredMarket = 'all',
  onToggleSelection,
  onOpenMarkets,
  emptyText = 'Hakuna mechi zinazopatikana.',
  autoExpandAll = false,
}) => {
  const { compactTableView, favoriteLeagueIds, toggleFavoriteLeague } = useApp();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const raw = MatchFilterHelper.groupAndSortByLeague(matches);
    if (favoriteLeagueIds.length === 0) return raw;
    const favSet = new Set(favoriteLeagueIds);
    return [...raw].sort((a, b) => {
      const af = favSet.has(a.league.id) ? 0 : 1;
      const bf = favSet.has(b.league.id) ? 0 : 1;
      return af - bf;
    });
  }, [matches, favoriteLeagueIds]);

  const isGroupCollapsed = (leagueId: string, idx: number) => {
    if (leagueId in collapsed) return collapsed[leagueId];
    if (autoExpandAll || groups.length <= 6) return false;
    return idx >= 6;
  };

  const anyCollapsed = groups.some((g, idx) => isGroupCollapsed(g.league.id, idx));

  const toggleAllGroups = () => {
    const next: Record<string, boolean> = {};
    const targetCollapsed = !anyCollapsed;
    for (const g of groups) {
      next[g.league.id] = targetCollapsed;
    }
    setCollapsed(next);
  };

  if (matches.length === 0) {
    return <EmptyFeedState title={emptyText} />;
  }

  return (
    <div className="space-y-3">
      {groups.length > 2 && (
        <div className="flex items-center justify-between px-0.5 text-[11px] font-bold text-[var(--wp-muted)]">
          <span>
            {groups.length} Ligi · {matches.length} Mechi
          </span>
          <button
            type="button"
            onClick={toggleAllGroups}
            className="text-[var(--wp-success)] hover:underline"
          >
            {anyCollapsed ? 'Fungua Zote (Expand All)' : 'Kunja Zote (Collapse All)'}
          </button>
        </div>
      )}

      {groups.map(({ league, matches: list, liveCount }, idx) => {
        const isCollapsed = isGroupCollapsed(league.id, idx);
        const badge = resolveLeagueBadge(league.name, league.country);
        const isFavLeague = favoriteLeagueIds.includes(league.id);

        return (
          <div key={league.id} className="space-y-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-[var(--wp-border)]/70 bg-[var(--wp-surface-variant)] px-3 py-2">
              <button
                type="button"
                onClick={() => toggleFavoriteLeague(league.id)}
                title="Pin League"
                className={`shrink-0 ${isFavLeague ? 'text-[#EAB308]' : 'text-[var(--wp-muted)] hover:text-[#EAB308]'}`}
              >
                <Star className="h-3.5 w-3.5" fill={isFavLeague ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => setCollapsed((p) => ({ ...p, [league.id]: !isCollapsed }))}
                className="flex flex-1 min-w-0 items-center justify-between text-left"
              >
                <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black"
                    style={{ backgroundColor: badge.bg, color: badge.fg }}
                  >
                    {badge.code}
                  </span>
                  {league.country && (
                    <span className="hidden sm:inline shrink-0 text-[var(--wp-muted)]">{league.country} ·</span>
                  )}
                  <span className="truncate text-[var(--wp-gold)]">{league.name}</span>
                  {liveCount > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#EF4444]/20 px-1.5 py-0.5 text-[10px] font-black text-[#EF4444]">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#EF4444]" />
                      {liveCount} LIVE
                    </span>
                  )}
                  <span className="shrink-0 rounded bg-black/25 px-1.5 py-0.5 text-[10px] text-[var(--wp-muted)]">
                    {list.length}
                  </span>
                </div>
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                )}
              </button>
            </div>
            {!isCollapsed &&
              (compactTableView ? (
                <div className="overflow-hidden rounded-xl border border-[var(--wp-border)]">
                  {list.map((m) => (
                    <CompactAsianTableRow
                      key={m.id}
                      match={m}
                      selections={selections}
                      preferredMarket={preferredMarket}
                      onToggleSelection={onToggleSelection}
                      onOpenMarkets={onOpenMarkets}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {list.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      selections={selections}
                      preferredMarket={preferredMarket}
                      onToggleSelection={onToggleSelection}
                      onOpenMarkets={onOpenMarkets}
                    />
                  ))}
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
};

function marketPriority(code: string): number {
  const c = code.trim().toUpperCase();
  if (c === '1X2' || c === 'ML') return 1;
  if (c === 'DC') return 2;
  if (c.startsWith('O/U') || c === 'TOTAL') return 3;
  if (c === 'GG/NG') return 4;
  if (c === 'DNB') return 5;
  if (c === 'HANDICAP') return 6;
  if (c === 'CORNERS') return 7;
  if (c === 'CARDS') return 8;
  return 20;
}

export const FullMarketsModal: React.FC<{
  match: MatchRow | null;
  selections: Selection[];
  onToggleSelection: (sel: Selection) => void;
  onEnableBetBuilder: () => void;
  onDismiss: () => void;
}> = ({ match, selections, onToggleSelection, onEnableBetBuilder, onDismiss }) => {
  const { lang } = useApp();
  const [tab, setTab] = useState<'markets' | 'stats' | 'form' | 'lineups'>('markets');
  const [filterQuery, setFilterQuery] = useState('');
  const [remoteStats, setRemoteStats] = useState<MatchStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    setRemoteStats(null);
    setTab('markets');
    setFilterQuery('');
  }, [match?.id]);

  useEffect(() => {
    if (!match || tab !== 'stats' || match.stats || remoteStats) return;
    let active = true;
    setLoadingStats(true);
    RemoteFeedClient.fetchSportScoreMatchDetail(match.id, match.league.sport.slug)
      .then((res) => {
        if (active && res) setRemoteStats(res);
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, [match, tab, remoteStats]);

  if (!match) return null;

  const activeStats = match.stats ?? remoteStats;
  const isLive = MatchFilterHelper.isLive(match);
  const selectedIds = new Set(selections.map((s) => s.oddId));
  const matchLegCount = selections.filter((s) => s.matchId === match.id).length;

  const filteredMarkets = [...match.markets]
    .sort((a, b) => marketPriority(a.code) - marketPriority(b.code))
    .filter(
      (mk) =>
        !filterQuery.trim() ||
        mk.name.toLowerCase().includes(filterQuery.trim().toLowerCase()) ||
        mk.code.toLowerCase().includes(filterQuery.trim().toLowerCase())
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] shadow-2xl">
        {/* Header */}
        <div className="border-b border-[var(--wp-border)] bg-[#141A24] p-4 text-white">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase text-[#9BA6B8]">
                {match.league.country ? `${match.league.country} · ` : ''}
                {match.league.name}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-base font-extrabold">
                <TeamBadge
                  name={match.home.name}
                  shortName={match.home.shortName}
                  logoUrl={match.home.logoUrl}
                  sportSlug={match.league.sport.slug}
                  accent="gold"
                  size="md"
                />
                <span>{match.home.name}</span>
                <span className="text-[#EAB308]">
                  {isLive ? `${match.homeScore} - ${match.awayScore}` : 'vs'}
                </span>
                <span>{match.away.name}</span>
                <TeamBadge
                  name={match.away.name}
                  shortName={match.away.shortName}
                  logoUrl={match.away.logoUrl}
                  sportSlug={match.league.sport.slug}
                  size="md"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#EAB308] tabular-nums">
                <span>
                  {isLive
                    ? `LIVE ${MatchTimeFormatter.formatLiveClockBadge(match)}${
                        match.league.sport.slug === 'basketball'
                          ? ` · ${match.homeScore} - ${match.awayScore} PTS`
                          : ''
                      }`
                    : TimeFormatter.ticketTime(match.kickoff)}
                </span>
                {isLive &&
                  match.league.sport.slug === 'basketball' &&
                  match.quarterScores &&
                  match.quarterScores.home.length > 0 && (
                    <span className="inline-flex flex-wrap items-center gap-1 text-[10px] font-bold text-white/80">
                      {match.quarterScores.home.map((hp, qIdx) => (
                        <span key={qIdx} className="rounded bg-white/10 px-1.5 py-0.5">
                          {qIdx < 4 ? `Q${qIdx + 1}` : qIdx === 4 ? 'OT' : `OT${qIdx - 3}`}: {hp}-
                          {match.quarterScores!.away[qIdx] ?? 0}
                        </span>
                      ))}
                    </span>
                  )}
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close modal"
              className="rounded-full bg-white/10 p-1.5 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('markets')}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                tab === 'markets' ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-white/75'
              }`}
            >
              Masoko ({match.markets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                tab === 'stats' ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-white/75'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              2D Pitch & Stats
            </button>
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                tab === 'form' ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-white/75'
              }`}
            >
              Form & H2H
            </button>
            <button
              type="button"
              onClick={() => setTab('lineups')}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                tab === 'lineups' ? 'bg-[#16A34A] text-white' : 'bg-white/10 text-white/75'
              }`}
            >
              Lineups
            </button>
            <button
              type="button"
              onClick={onEnableBetBuilder}
              className="ml-auto shrink-0 inline-flex items-center gap-1 rounded-full bg-[#EAB308]/20 px-2.5 py-1 text-[11px] font-extrabold text-[#EAB308]"
            >
              <Sparkles className="h-3 w-3" />
              Builder {matchLegCount > 0 ? `(${matchLegCount})` : ''}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'markets' && (
            <div className="space-y-3">
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Tafuta soko (mf. 1X2, DNB, Corners, Over 2.5)…"
                className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-3 py-2 text-sm focus:border-[var(--wp-primary)] focus:outline-none"
              />
              {filteredMarkets.map((mk) => (
                <div
                  key={mk.id}
                  className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-bg)] p-3"
                >
                  <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[var(--wp-muted)]">
                    {mk.name}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {mk.odds.map((o) => (
                      <OddButton
                        key={o.id}
                        oddId={o.id}
                        label={o.label}
                        price={o.price}
                        selected={selectedIds.has(o.id)}
                        suspended={o.status !== 'open'}
                        onClick={() => onToggleSelection(makeSelection(match, mk.name, o))}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-4">
              <LivePitchTracker match={match} stats={activeStats} lang={lang} />
              {loadingStats && !activeStats && (
                <p className="text-center text-xs text-[var(--wp-muted)]">Inapakia takwimu…</p>
              )}
              {activeStats && (
                <div className="pt-2">
                  <h4 className="mb-2 text-xs font-extrabold uppercase text-[var(--wp-muted)]">
                    Match Events
                  </h4>
                  {activeStats.events.length === 0 ? (
                    <p className="text-xs text-[var(--wp-muted)]">Hakuna matukio bado.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeStats.events.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
                        >
                          <span className="font-bold text-[var(--wp-gold)]">{ev.minute}'</span>
                          <span className="font-semibold">
                            {ev.type === 'goal' ? '⚽ Goal' : ev.type === 'yellow_card' ? '🟨 Card' : ev.type} ·{' '}
                            {ev.playerName}
                          </span>
                          <span className="text-[var(--wp-muted)]">
                            {ev.team === 'home' ? match.home.shortName : match.away.shortName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'form' && <MatchFormAndH2HPanel match={match} lang={lang} />}
          {tab === 'lineups' && <MatchLineupsPanel match={match} lang={lang} />}
        </div>
      </div>
    </div>
  );
};
