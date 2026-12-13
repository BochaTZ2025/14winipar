import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ChevronRight,
  Flame,
  LayoutGrid,
  LayoutList,
  Plane,
  Radio,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  CountryHelper,
  CurrencyConverter,
  MatchFilterHelper,
  MoneyFormatter,
  TimeFormatter,
  detectDefaultCountryCode,
  getCountryByCode,
} from '../domain/businessLogic';
import { buildBoostedAccas } from '../domain/jackpotAndPromos';
import { BetMode, Lang, type MatchRow } from '../domain/types';
import { useApp } from '../state/AppContext';
import {
  EmptyFeedState,
  FullMarketsModal,
  LeagueGroupedMatchList,
  MatchCard,
  MatchSkeletonList,
  TeamBadge,
} from '../components/MatchComponents';
import { Footer } from '../components/Footer';

type QuickAccessTab = 'highlights' | 'live' | 'today' | 'results';

export const HomeScreen: React.FC = () => {
  const {
    lang,
    session,
    siteSettings,
    matches,
    selections,
    toggleSelection,
    replaceSelections,
    setBetMode,
    navigate,
    isLoadingFeed,
    favoriteTeamNames,
    favoriteLeagueIds,
    compactTableView,
    setCompactTableView,
    quickBetEnabled,
    setQuickBetEnabled,
    showToast,
  } = useApp();

  const sw = lang === Lang.SW;
  const activeCountryCode = session?.country || detectDefaultCountryCode();
  const activeCurrency = session?.currency || getCountryByCode(activeCountryCode).currency;
  const megaJackpotLocal = CurrencyConverter.convertFromTzs(100_000_000, activeCurrency);
  const trustedBadge = CountryHelper.trustedBadge(activeCountryCode, lang);
  const [heroIdx, setHeroIdx] = useState(0);
  const [quickTab, setQuickTab] = useState<QuickAccessTab>('highlights');
  const [sportTab, setSportTab] = useState('all');
  const [leagueChipId, setLeagueChipId] = useState<string>('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [maxOdds, setMaxOdds] = useState<number | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [modalMatch, setModalMatch] = useState<MatchRow | null>(null);

  const slides =
    siteSettings.heroSlideUrls.length > 0
      ? siteSettings.heroSlideUrls
      : ['/assets/img_hero_stadium.jpg'];

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => setHeroIdx((i) => (i + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  const activeMatches = useMemo(
    () => matches.filter((m) => MatchFilterHelper.isLive(m) || MatchFilterHelper.isUpcoming(m)),
    [matches]
  );
  const finishedMatches = useMemo(
    () => matches.filter((m) => MatchFilterHelper.isFinished(m)),
    [matches]
  );

  const summary = useMemo(() => MatchFilterHelper.summary(activeMatches), [activeMatches]);
  const boostedAccas = useMemo(() => buildBoostedAccas(activeMatches), [activeMatches]);

  const liveMatches = useMemo(() => {
    const live = activeMatches.filter((m) => MatchFilterHelper.isLive(m));
    return [...live].sort((a, b) => {
      const pa = MatchFilterHelper.leaguePriority(a.league);
      const pb = MatchFilterHelper.leaguePriority(b.league);
      if (pa !== pb) return pa - pb;
      return (b.liveMinute ?? 0) - (a.liveMinute ?? 0);
    });
  }, [activeMatches]);

  const sportCounts = useMemo(() => {
    const map = new Map<string, { total: number; live: number }>();
    for (const m of activeMatches) {
      const rawSlug = m.league.sport.slug.trim().toLowerCase();
      const slug = rawSlug === 'esoccer' ? 'efootball' : rawSlug;
      const cur = map.get(slug) ?? { total: 0, live: 0 };
      cur.total += 1;
      if (MatchFilterHelper.isLive(m)) cur.live += 1;
      map.set(slug, cur);
    }
    return map;
  }, [activeMatches]);

  const topLeagueChips = useMemo(() => {
    const bySport = MatchFilterHelper.bySport(activeMatches, sportTab);
    return MatchFilterHelper.groupAndSortByLeague(bySport).slice(0, 8);
  }, [activeMatches, sportTab]);

  const filteredMatches = useMemo(() => {
    let base = MatchFilterHelper.bySport(activeMatches, sportTab);
    if (quickTab === 'live') {
      base = base.filter((m) => MatchFilterHelper.isLive(m));
    } else if (quickTab === 'today') {
      base = MatchFilterHelper.upcomingWindow(
        base.filter((m) => MatchFilterHelper.isUpcoming(m)),
        'today'
      );
    }
    if (onlyFavorites) {
      base = base.filter(
        (m) =>
          favoriteTeamNames.includes(m.home.name) ||
          favoriteTeamNames.includes(m.away.name) ||
          favoriteLeagueIds.includes(m.league.id)
      );
    }
    const byLeague =
      leagueChipId === 'all' ? base : base.filter((m) => m.league.id === leagueChipId);
    const byMarket = MatchFilterHelper.withMarketAndOdds(byLeague, marketFilter, maxOdds);
    return MatchFilterHelper.sortByKickoff(byMarket);
  }, [
    activeMatches,
    sportTab,
    quickTab,
    leagueChipId,
    marketFilter,
    maxOdds,
    onlyFavorites,
    favoriteTeamNames,
    favoriteLeagueIds,
  ]);

  const resultsArchiveByDate = useMemo(() => {
    const scoped = MatchFilterHelper.bySport(finishedMatches, sportTab);
    const sorted = [...scoped].sort(
      (a, b) =>
        (TimeFormatter.parseIsoMs(b.kickoff) ?? 0) - (TimeFormatter.parseIsoMs(a.kickoff) ?? 0)
    );
    const dateMap = new Map<string, MatchRow[]>();
    for (const m of sorted) {
      const { date } = TimeFormatter.kickoffDateAndTime(m.kickoff);
      const key = date || 'Recent';
      const arr = dateMap.get(key) ?? [];
      arr.push(m);
      dateMap.set(key, arr);
    }
    return Array.from(dateMap.entries()).map(([dateLabel, items]) => ({
      dateLabel,
      leagues: MatchFilterHelper.groupAndSortByLeague(items),
    }));
  }, [finishedMatches, sportTab]);

  const liveModalMatch = useMemo(
    () => (modalMatch ? matches.find((m) => m.id === modalMatch.id) ?? modalMatch : null),
    [matches, modalMatch]
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3 pt-3">
      {/* Hero Banner Carousel */}
      <div className="relative h-44 overflow-hidden rounded-2xl border border-[var(--wp-border)] bg-[#0E141F] shadow-lg sm:h-52">
        <img
          src={slides[heroIdx % slides.length]}
          alt="WinPari Hero"
          className="h-full w-full object-cover opacity-75 transition duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 flex flex-col justify-end">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#EAB308] px-2.5 py-0.5 text-[10px] font-black text-[#2D1B06]">
              <Sparkles className="h-3 w-3" />
              {sw ? 'BONASI 100% KARIBU' : '100% WELCOME BONUS'}
            </span>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[10px] font-black text-white">
              {trustedBadge}
            </span>
          </div>
          <h1 className="mt-1.5 text-lg font-black text-white sm:text-xl">
            {sw ? siteSettings.tagline : siteSettings.taglineEn}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('aviator')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E60023] px-3 py-1.5 text-xs font-extrabold text-white shadow"
            >
              <Plane className="h-3.5 w-3.5" />
              {sw ? 'Cheza Aviator' : 'Play Aviator'}
            </button>
            <button
              type="button"
              onClick={() => navigate('jackpot')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#EAB308] px-3 py-1.5 text-xs font-black text-[#2D1B06]"
            >
              <Trophy className="h-3.5 w-3.5" />
              Jackpot {MoneyFormatter.money(megaJackpotLocal, activeCurrency)}
            </button>
            <button
              type="button"
              onClick={() => navigate('promotions')}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur"
            >
              {sw ? 'Ofa Zote' : 'Promotions'}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {slides.length > 1 && (
          <div className="absolute bottom-3 right-3 flex gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setHeroIdx(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === heroIdx ? 'w-5 bg-[#EAB308]' : 'w-1.5 bg-white/50'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* 4 Quick Summary Tiles */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: sw ? 'Mechi Zote' : 'Featured', count: summary.featuredCount, onClick: () => { setQuickTab('highlights'); setSportTab('all'); }, icon: Flame, accent: 'text-[#EAB308]' },
          { label: sw ? 'Zijazo' : 'Upcoming', count: summary.upcomingCount, onClick: () => navigate('upcoming'), icon: Trophy, accent: 'text-[#22C55E]' },
          { label: sw ? 'Masaa 6' : 'In 6h', count: summary.upcoming6hCount, onClick: () => navigate('upcoming?window=6h'), icon: Sparkles, accent: 'text-[#38BDF8]' },
          { label: 'Live Now', count: summary.liveCount, onClick: () => navigate('live'), icon: Radio, accent: 'text-[#EF4444]' },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={tile.onClick}
              className="flex flex-col items-center justify-center rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-2.5 text-center hover:border-[var(--wp-primary)]"
            >
              <Icon className={`h-4 w-4 ${tile.accent}`} />
              <span className="mt-1 text-base font-black tabular-nums">
                {isLoadingFeed && activeMatches.length === 0 ? '—' : tile.count}
              </span>
              <span className="text-[10px] font-bold text-[var(--wp-muted)]">{tile.label}</span>
            </button>
          );
        })}
      </div>

      {/* Daily Odds Boosts & Featured Accas */}
      {boostedAccas.length > 0 && quickTab === 'highlights' && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-[var(--wp-gold)]">
              <Zap className="h-4 w-4" />
              {sw ? 'Daily Boosted Accas (+15% Odds)' : 'Daily Odds Boosts & Accas'}
            </h2>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {boostedAccas.map((acca) => (
              <div
                key={acca.id}
                className="w-72 shrink-0 rounded-xl border border-[#EAB308]/40 bg-gradient-to-br from-[#1C2433] to-[#131924] p-3 text-white space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#EAB308] truncate">{acca.title}</span>
                  <span className="rounded bg-[#16A34A] px-2 py-0.5 text-[11px] font-black tabular-nums">
                    @{acca.boostedOdds.toFixed(2)}
                  </span>
                </div>
                <p className="text-[11px] text-[#9BA6B8]">{acca.subtitle}</p>
                <div className="space-y-1 text-[11px]">
                  {acca.selections.map((s) => (
                    <div key={s.oddId} className="flex justify-between gap-2 truncate">
                      <span className="truncate text-white/85">{s.matchLabel}</span>
                      <span className="font-bold text-[#EAB308] shrink-0">{s.label}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBetMode(BetMode.MULTIPLE);
                    replaceSelections(acca.selections);
                    showToast(`${acca.title} imewekwa kwenye Mkeka!`);
                    navigate('betslip');
                  }}
                  className="w-full rounded-lg bg-[#EAB308] py-1.5 text-xs font-black text-[#2D1B06]"
                >
                  {sw ? 'Pakia Mkeka Huu' : 'Load Boosted Acca'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Now Highlight Strip */}
      {liveMatches.length > 0 && quickTab === 'highlights' && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#EF4444]" />
              Live Now ({liveMatches.length})
            </h2>
            <button
              type="button"
              onClick={() => navigate('live')}
              className="text-xs font-bold text-[var(--wp-success)] hover:underline"
            >
              {sw ? 'Ona Zote' : 'See All'} →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {liveMatches.slice(0, 4).map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                selections={selections}
                preferredMarket={marketFilter}
                onToggleSelection={toggleSelection}
                onOpenMarkets={setModalMatch}
              />
            ))}
          </div>
        </section>
      )}

      {/* Horizontal Sports Bar with Live Match Count Badges + Quick-Access Tabs */}
      <div className="space-y-2.5">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all', label: sw ? 'Zote' : 'All', total: activeMatches.length, live: summary.liveCount },
            { id: 'football', label: '⚽ Football', ...(sportCounts.get('football') ?? { total: 0, live: 0 }) },
            { id: 'basketball', label: '🏀 Basketball', ...(sportCounts.get('basketball') ?? { total: 0, live: 0 }) },
            { id: 'tennis', label: '🎾 Tennis', ...(sportCounts.get('tennis') ?? { total: 0, live: 0 }) },
            { id: 'cricket', label: '🏏 Cricket', ...(sportCounts.get('cricket') ?? { total: 0, live: 0 }) },
            { id: 'hockey', label: '🏒 Hockey', ...(sportCounts.get('hockey') ?? { total: 0, live: 0 }) },
            { id: 'efootball', label: '🎮 eFootball', ...(sportCounts.get('efootball') ?? { total: 0, live: 0 }) },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSportTab(s.id);
                setLeagueChipId('all');
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                sportTab === s.id
                  ? 'bg-[var(--wp-primary)] text-white'
                  : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
              }`}
            >
              <span>{s.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                  sportTab === s.id ? 'bg-black/25 text-white' : 'bg-[var(--wp-surface-variant)] text-[var(--wp-text)]'
                }`}
              >
                {s.total}
              </span>
              {s.live > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#EF4444] px-1.5 py-0.5 text-[9px] font-black text-white tabular-nums">
                  {s.live} LIVE
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Quick-Access Filter Tabs: Highlights | Live In-Play | Today | Results Archive */}
        <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-1">
          {[
            { id: 'highlights' as const, label: sw ? 'Ligi Kuu' : 'Top Leagues', count: activeMatches.length },
            { id: 'live' as const, label: 'Live In-Play', count: liveMatches.length },
            { id: 'today' as const, label: sw ? 'Leo' : 'Today', count: MatchFilterHelper.upcomingWindow(activeMatches.filter((m) => MatchFilterHelper.isUpcoming(m)), 'today').length },
            { id: 'results' as const, label: sw ? 'Matokeo' : 'Results', count: finishedMatches.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setQuickTab(tab.id)}
              className={`min-h-[36px] rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
                quickTab === tab.id
                  ? 'bg-[#EAB308] text-[#2D1B06]'
                  : 'text-[var(--wp-muted)] hover:text-[var(--wp-text)]'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              <span className="text-[10px] opacity-80 tabular-nums">({tab.count})</span>
            </button>
          ))}
        </div>

        {quickTab !== 'results' && (
          <>
            {/* Top Leagues Quick Filter */}
            {topLeagueChips.length > 0 && (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px]">
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                    onlyFavorites
                      ? 'bg-[#EAB308] text-[#2D1B06]'
                      : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
                  }`}
                >
                  <Star className="h-3 w-3" fill={onlyFavorites ? 'currentColor' : 'none'} />
                  {sw ? 'Pendwa' : 'Pinned'} ({favoriteTeamNames.length + favoriteLeagueIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLeagueChipId('all')}
                  className={`shrink-0 rounded-lg px-2.5 py-1 font-bold ${
                    leagueChipId === 'all'
                      ? 'bg-white text-[#101622]'
                      : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
                  }`}
                >
                  {sw ? 'Ligi Zote' : 'All Leagues'}
                </button>
                {topLeagueChips.map((g) => (
                  <button
                    key={g.league.id}
                    type="button"
                    onClick={() => setLeagueChipId(leagueChipId === g.league.id ? 'all' : g.league.id)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 font-bold ${
                      leagueChipId === g.league.id
                        ? 'bg-[#EAB308] text-[#2D1B06]'
                        : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
                    }`}
                  >
                    {g.league.name} ({g.matches.length})
                  </button>
                ))}
              </div>
            )}

            {/* Market & Odds Quick Filters + Compact/QuickBet controls */}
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
              <button
                type="button"
                onClick={() => setQuickBetEnabled(!quickBetEnabled)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                  quickBetEnabled
                    ? 'bg-[#E60023] text-white'
                    : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
                }`}
                title="1-Click Instant Single Bet"
              >
                <Zap className="h-3 w-3" />
                QuickBet
              </button>
              <button
                type="button"
                onClick={() => setCompactTableView(!compactTableView)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                  compactTableView
                    ? 'bg-[var(--wp-primary)] text-white'
                    : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
                }`}
                title="Toggle Card / Compact Table View"
              >
                {compactTableView ? <LayoutList className="h-3 w-3" /> : <LayoutGrid className="h-3 w-3" />}
                {compactTableView ? 'Table' : 'Cards'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Main Feed Area: Results Archive vs Active Sportsbook */}
      {quickTab === 'results' ? (
        isLoadingFeed && matches.length === 0 ? (
          <MatchSkeletonList count={4} />
        ) : resultsArchiveByDate.length === 0 ? (
          <EmptyFeedState
            title={sw ? 'Hakuna matokeo ya mechi zilizokamilika bado' : 'No finished match results archived yet'}
            subtitle={sw ? 'Mechi zikimalizika zitahifadhiwa hapa kiotomatiki kwa mpangilio wa tarehe na ligi.' : 'Completed fixtures move automatically into this archive ordered by date and league.'}
          />
        ) : (
          <div className="space-y-4">
            {resultsArchiveByDate.map((dayGroup) => (
              <div key={dayGroup.dateLabel} className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[var(--wp-gold)]">
                  <Archive className="h-3.5 w-3.5" />
                  {dayGroup.dateLabel}
                </div>
                {dayGroup.leagues.map(({ league, matches: leagueItems }) => (
                  <div
                    key={`${dayGroup.dateLabel}-${league.id}`}
                    className="overflow-hidden rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)]"
                  >
                    <div className="border-b border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-3 py-2 text-xs font-extrabold uppercase text-[var(--wp-muted)]">
                      {league.country ? `${league.country} · ` : ''}
                      <span className="text-[var(--wp-gold)]">{league.name}</span>
                    </div>
                    <div className="divide-y divide-[var(--wp-border)]">
                      {leagueItems.map((m) => {
                        const { time } = TimeFormatter.kickoffDateAndTime(m.kickoff);
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                          >
                            <span className="w-12 shrink-0 font-bold text-[var(--wp-muted)] tabular-nums">
                              FT · {time}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 font-bold truncate">
                                <TeamBadge name={m.home.name} shortName={m.home.shortName} logoUrl={m.home.logoUrl} sportSlug={m.league.sport.slug} />
                                <span className="truncate">{m.home.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 font-bold truncate">
                                <TeamBadge name={m.away.name} shortName={m.away.shortName} logoUrl={m.away.logoUrl} sportSlug={m.league.sport.slug} />
                                <span className="truncate">{m.away.name}</span>
                              </div>
                            </div>
                            <div className="shrink-0 rounded-lg bg-[var(--wp-surface-variant)] px-3 py-1.5 text-sm font-black text-[var(--wp-gold)] tabular-nums">
                              {m.homeScore} - {m.awayScore}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      ) : isLoadingFeed && filteredMatches.length === 0 ? (
        <MatchSkeletonList count={6} />
      ) : filteredMatches.length === 0 ? (
        <EmptyFeedState
          title={
            activeMatches.length === 0
              ? 'No live matches available right now'
              : sw
                ? 'Hakuna mechi kwenye kichujio hiki.'
                : 'No matches found for this filter.'
          }
        />
      ) : (
        <LeagueGroupedMatchList
          matches={filteredMatches}
          selections={selections}
          preferredMarket={marketFilter}
          onToggleSelection={toggleSelection}
          onOpenMarkets={setModalMatch}
          autoExpandAll={
            leagueChipId !== 'all' ||
            sportTab !== 'all' ||
            marketFilter !== 'all' ||
            onlyFavorites ||
            quickTab !== 'highlights'
          }
          emptyText={
            activeMatches.length === 0
              ? 'No live matches available right now'
              : sw
                ? 'Hakuna mechi kwenye kichujio hiki.'
                : 'No matches found for this filter.'
          }
        />
      )}

      <FullMarketsModal
        match={liveModalMatch}
        selections={selections}
        onToggleSelection={toggleSelection}
        onEnableBetBuilder={() => {
          setBetMode(BetMode.BET_BUILDER);
        }}
        onDismiss={() => setModalMatch(null)}
      />

      <Footer />
    </div>
  );
};

