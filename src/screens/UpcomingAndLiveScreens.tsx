import React, { useEffect, useMemo, useState } from 'react';
import { Radio, Search, X } from 'lucide-react';
import { MatchFilterHelper } from '../domain/businessLogic';
import { BetMode, Lang, type MatchRow } from '../domain/types';
import { useApp } from '../state/AppContext';
import {
  EmptyFeedState,
  FullMarketsModal,
  LeagueGroupedMatchList,
  MatchSkeletonList,
} from '../components/MatchComponents';
import { Footer } from '../components/Footer';

export const UpcomingScreen: React.FC<{ initialSport?: string; initialWindow?: string }> = ({
  initialSport = 'all',
  initialWindow = 'all',
}) => {
  const {
    lang,
    matches,
    isLoadingFeed,
    selections,
    toggleSelection,
    setBetMode,
    selectedLeagueFilter,
    setSelectedLeagueFilter,
  } = useApp();

  const sw = lang === Lang.SW;
  const [sport, setSport] = useState(initialSport);
  const [windowKey, setWindowKey] = useState(initialWindow);
  const [marketFilter, setMarketFilter] = useState('all');
  const [maxOdds, setMaxOdds] = useState<number | null>(null);
  const [modalMatch, setModalMatch] = useState<MatchRow | null>(null);

  useEffect(() => {
    setSport(initialSport);
  }, [initialSport]);

  useEffect(() => {
    setWindowKey(initialWindow);
  }, [initialWindow]);

  const list = useMemo(() => {
    let base = selectedLeagueFilter
      ? matches.filter((m) => !MatchFilterHelper.isFinished(m) && m.league.id === selectedLeagueFilter.id)
      : MatchFilterHelper.bySport(
          matches.filter((m) => MatchFilterHelper.isUpcoming(m)),
          sport
        );
    base = MatchFilterHelper.upcomingWindow(base, windowKey);
    base = MatchFilterHelper.withMarketAndOdds(base, marketFilter, maxOdds);
    return MatchFilterHelper.sortByKickoff(base);
  }, [matches, sport, windowKey, marketFilter, maxOdds, selectedLeagueFilter]);

  const liveModalMatch = useMemo(
    () => (modalMatch ? matches.find((m) => m.id === modalMatch.id) ?? modalMatch : null),
    [matches, modalMatch]
  );

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-3 pt-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-black tabular-nums">
          {sw ? 'Mechi Zijazo' : 'Upcoming Matches'} ({list.length})
        </h1>
      </div>

      {selectedLeagueFilter && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--wp-primary)] bg-[var(--wp-primary)]/15 px-3 py-2 text-xs font-bold">
          <span>
            {selectedLeagueFilter.country ? `${selectedLeagueFilter.country} · ` : ''}
            {selectedLeagueFilter.name}
          </span>
          <button
            type="button"
            onClick={() => setSelectedLeagueFilter(null)}
            className="inline-flex items-center gap-1 rounded bg-black/20 px-2 py-0.5 text-[11px]"
          >
            <X className="h-3 w-3" />
            {sw ? 'Ondoa' : 'Clear'}
          </button>
        </div>
      )}

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'all', label: sw ? 'Zote' : 'All' },
          { id: 'football', label: '⚽ Football' },
          { id: 'basketball', label: '🏀 Basketball' },
          { id: 'tennis', label: '🎾 Tennis' },
          { id: 'cricket', label: '🏏 Cricket' },
          { id: 'hockey', label: '🏒 Hockey' },
          { id: 'american_football', label: '🏈 NFL / US' },
          { id: 'baseball', label: '⚾ Baseball' },
          { id: 'volleyball', label: '🏐 Volleyball' },
          { id: 'efootball', label: '🎮 eFootball' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setSelectedLeagueFilter(null);
              setSport(s.id);
            }}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-extrabold ${
              sport === s.id && !selectedLeagueFilter
                ? 'bg-[var(--wp-primary)] text-white'
                : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto text-xs">
        {[
          { id: 'all', label: sw ? 'Muda Wote' : 'All Time' },
          { id: '1h', label: sw ? 'Saa 1' : '1h' },
          { id: '3h', label: sw ? 'Masaa 3' : '3h' },
          { id: '6h', label: sw ? 'Masaa 6' : '6h' },
          { id: 'today', label: sw ? 'Leo' : 'Today' },
          { id: 'tomorrow', label: sw ? 'Kesho' : 'Tomorrow' },
          { id: 'weekend', label: sw ? 'Wikendi' : 'Weekend' },
        ].map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => setWindowKey(w.id)}
            className={`shrink-0 rounded-full px-3 py-1 font-bold ${
              windowKey === w.id
                ? 'bg-[#EAB308] text-[#2D1B06]'
                : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px]">
        {[
          { id: 'all', label: sw ? 'Masoko Yote' : 'All Markets' },
          { id: '1X2', label: '1X2 / ML' },
          { id: 'O/U 2.5', label: 'O/U 2.5' },
          { id: 'DC', label: 'Double Chance' },
          { id: 'GG/NG', label: 'GG/NG' },
          { id: 'DNB', label: 'DNB' },
          { id: 'HANDICAP', label: 'Handicap' },
          { id: 'CORNERS', label: 'Corners' },
        ].map((mk) => (
          <button
            key={mk.id}
            type="button"
            onClick={() => setMarketFilter(mk.id)}
            className={`shrink-0 rounded-full px-3 py-1 font-bold ${
              marketFilter === mk.id
                ? 'bg-[#EAB308] text-[#2D1B06]'
                : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
            }`}
          >
            {mk.label}
          </button>
        ))}
        <span className="px-1 text-[var(--wp-border)]">|</span>
        {[
          { val: null, label: sw ? 'Odds Zote' : 'Any Odds' },
          { val: 2.0, label: '≤ 2.00' },
          { val: 3.5, label: '≤ 3.50' },
        ].map((o) => (
          <button
            key={String(o.val)}
            type="button"
            onClick={() => setMaxOdds(o.val)}
            className={`shrink-0 rounded-full px-3 py-1 font-bold ${
              maxOdds === o.val
                ? 'bg-[var(--wp-primary)] text-white'
                : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {isLoadingFeed && list.length === 0 ? (
        <MatchSkeletonList count={6} />
      ) : list.length === 0 ? (
        <EmptyFeedState title="No live matches available right now" />
      ) : (
        <LeagueGroupedMatchList
          matches={list}
          selections={selections}
          preferredMarket={marketFilter}
          onToggleSelection={toggleSelection}
          onOpenMarkets={setModalMatch}
          emptyText="No live matches available right now"
        />
      )}

      <FullMarketsModal
        match={liveModalMatch}
        selections={selections}
        onToggleSelection={toggleSelection}
        onEnableBetBuilder={() => setBetMode(BetMode.BET_BUILDER)}
        onDismiss={() => setModalMatch(null)}
      />

      <Footer />
    </div>
  );
};

export const LiveScreen: React.FC = () => {
  const { lang, matches, isLoadingFeed, selections, toggleSelection, setBetMode } = useApp();
  const sw = lang === Lang.SW;
  const [sport, setSport] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [modalMatch, setModalMatch] = useState<MatchRow | null>(null);

  const liveList = useMemo(() => {
    const base = matches.filter((m) => MatchFilterHelper.isLive(m));
    const bySport = MatchFilterHelper.bySport(base, sport);
    return MatchFilterHelper.withMarketAndOdds(bySport, marketFilter, null);
  }, [matches, sport, marketFilter]);

  const liveModalMatch = useMemo(
    () => (modalMatch ? matches.find((m) => m.id === modalMatch.id) ?? modalMatch : null),
    [matches, modalMatch]
  );

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-3 pt-3">
      <div className="flex items-center gap-2">
        <Radio className="h-5 w-5 animate-pulse text-[#EF4444]" />
        <h1 className="text-lg font-black tabular-nums">
          Live In-Play ({liveList.length})
        </h1>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'all', label: sw ? 'Zote' : 'All' },
          { id: 'football', label: '⚽ Football' },
          { id: 'basketball', label: '🏀 Basketball' },
          { id: 'tennis', label: '🎾 Tennis' },
          { id: 'cricket', label: '🏏 Cricket' },
          { id: 'hockey', label: '🏒 Hockey' },
          { id: 'efootball', label: '🎮 eFootball' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSport(s.id)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-extrabold ${
              sport === s.id
                ? 'bg-[#EF4444] text-white'
                : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px]">
        {[
          { id: 'all', label: sw ? 'Masoko Yote' : 'All Markets' },
          { id: '1X2', label: '1X2 / ML' },
          { id: 'O/U 2.5', label: 'O/U 2.5' },
          { id: 'DC', label: 'Double Chance' },
          { id: 'GG/NG', label: 'GG/NG' },
          { id: 'HANDICAP', label: 'Handicap' },
        ].map((mk) => (
          <button
            key={mk.id}
            type="button"
            onClick={() => setMarketFilter(mk.id)}
            className={`shrink-0 rounded-full px-3 py-1 font-bold ${
              marketFilter === mk.id
                ? 'bg-[#EAB308] text-[#2D1B06]'
                : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
            }`}
          >
            {mk.label}
          </button>
        ))}
      </div>

      {isLoadingFeed && liveList.length === 0 ? (
        <MatchSkeletonList count={4} />
      ) : liveList.length === 0 ? (
        <EmptyFeedState title="No live matches available right now" />
      ) : (
        <LeagueGroupedMatchList
          matches={liveList}
          selections={selections}
          preferredMarket={marketFilter}
          onToggleSelection={toggleSelection}
          onOpenMarkets={setModalMatch}
          autoExpandAll
          emptyText="No live matches available right now"
        />
      )}

      <FullMarketsModal
        match={liveModalMatch}
        selections={selections}
        onToggleSelection={toggleSelection}
        onEnableBetBuilder={() => setBetMode(BetMode.BET_BUILDER)}
        onDismiss={() => setModalMatch(null)}
      />

      <Footer />
    </div>
  );
};

export const SearchScreen: React.FC = () => {
  const { lang, matches, isLoadingFeed, selections, toggleSelection, setBetMode, searchQuery, setSearchQuery } = useApp();
  const sw = lang === Lang.SW;
  const [modalMatch, setModalMatch] = useState<MatchRow | null>(null);

  const trimmed = searchQuery.trim();
  const activePool = useMemo(
    () => matches.filter((m) => !MatchFilterHelper.isFinished(m)),
    [matches]
  );
  const results = useMemo(
    () => (trimmed.length >= 2 ? MatchFilterHelper.search(activePool, trimmed) : []),
    [activePool, trimmed]
  );
  const liveModalMatch = useMemo(
    () => (modalMatch ? matches.find((m) => m.id === modalMatch.id) ?? modalMatch : null),
    [matches, modalMatch]
  );

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-3 pt-3">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] px-3 py-2.5">
        <Search className="h-4 w-4 text-[var(--wp-muted)]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={sw ? 'Andika jina la timu, ligi au nchi…' : 'Type team, league or country…'}
          className="w-full bg-transparent text-sm focus:outline-none"
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery('')} className="text-[var(--wp-muted)]">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {isLoadingFeed && matches.length === 0 ? (
        <MatchSkeletonList count={4} />
      ) : trimmed.length < 2 ? (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-8 text-center text-sm text-[var(--wp-muted)]">
          {sw
            ? 'Andika angalau herufi 2 za jina la timu au ligi kutafuta mechi.'
            : 'Type at least 2 characters to search teams, leagues or matches.'}
        </div>
      ) : (
        <LeagueGroupedMatchList
          matches={results}
          selections={selections}
          onToggleSelection={toggleSelection}
          onOpenMarkets={setModalMatch}
          autoExpandAll
          emptyText={sw ? `Hakuna matokeo kwa "${trimmed}".` : `No matches found for "${trimmed}".`}
        />
      )}

      <FullMarketsModal
        match={liveModalMatch}
        selections={selections}
        onToggleSelection={toggleSelection}
        onEnableBetBuilder={() => setBetMode(BetMode.BET_BUILDER)}
        onDismiss={() => setModalMatch(null)}
      />

      <Footer />
    </div>
  );
};

