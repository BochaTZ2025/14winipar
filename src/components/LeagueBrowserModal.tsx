import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, Globe, Search, X } from 'lucide-react';
import { MarketViewHelper, MatchFilterHelper } from '../domain/businessLogic';
import { Lang, type League } from '../domain/types';
import { useApp } from '../state/AppContext';

const SPORT_ITEMS = [
  { slug: 'all', label: 'All Sports', icon: '🌐' },
  { slug: 'football', label: 'Football', icon: '⚽' },
  { slug: 'basketball', label: 'Basketball', icon: '🏀' },
  { slug: 'tennis', label: 'Tennis', icon: '🎾' },
  { slug: 'hockey', label: 'Ice Hockey', icon: '🏒' },
  { slug: 'american_football', label: 'NFL / US', icon: '🏈' },
  { slug: 'baseball', label: 'Baseball', icon: '⚾' },
  { slug: 'volleyball', label: 'Volleyball', icon: '🏐' },
  { slug: 'cricket', label: 'Cricket', icon: '🏏' },
  { slug: 'efootball', label: 'eFootball', icon: '🎮' },
];

const NATION_FLAGS: Record<string, string> = {
  africa: '🌍',
  algeria: '🇩🇿',
  americas: '🌎',
  argentina: '🇦🇷',
  asia: '🌏',
  australia: '🇦🇺',
  austria: '🇦🇹',
  belgium: '🇧🇪',
  bolivia: '🇧🇴',
  'bosnia & herzegovina': '🇧🇦',
  brazil: '🇧🇷',
  cambodia: '🇰🇭',
  chile: '🇨🇱',
  china: '🇨🇳',
  colombia: '🇨🇴',
  "cote d'ivoire": '🇨🇮',
  croatia: '🇭🇷',
  cyprus: '🇨🇾',
  czechia: '🇨🇿',
  denmark: '🇩🇰',
  'dominican republic': '🇩🇴',
  egypt: '🇪🇬',
  'el salvador': '🇸🇻',
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  esports: '🎮',
  europe: '🇪🇺',
  finland: '🇫🇮',
  france: '🇫🇷',
  germany: '🇩🇪',
  ghana: '🇬🇭',
  'great britain': '🇬🇧',
  greece: '🇬🇷',
  'hong kong': '🇭🇰',
  hungary: '🇭🇺',
  india: '🇮🇳',
  indonesia: '🇮🇩',
  international: '🌐',
  israel: '🇮🇱',
  italy: '🇮🇹',
  japan: '🇯🇵',
  kenya: '🇰🇪',
  lebanon: '🇱🇧',
  lithuania: '🇱🇹',
  malaysia: '🇲🇾',
  malta: '🇲🇹',
  mexico: '🇲🇽',
  morocco: '🇲🇦',
  myanmar: '🇲🇲',
  netherlands: '🇳🇱',
  'new zealand': '🇳🇿',
  nigeria: '🇳🇬',
  'north macedonia': '🇲🇰',
  norway: '🇳🇴',
  pakistan: '🇵🇰',
  peru: '🇵🇪',
  philippines: '🇵🇭',
  poland: '🇵🇱',
  portugal: '🇵🇹',
  romania: '🇷🇴',
  'saudi arabia': '🇸🇦',
  scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  serbia: '🇷🇸',
  singapore: '🇸🇬',
  slovakia: '🇸🇰',
  'south africa': '🇿🇦',
  'south america': '🌎',
  'south korea': '🇰🇷',
  spain: '🇪🇸',
  sweden: '🇸🇪',
  switzerland: '🇨🇭',
  taiwan: '🇹🇼',
  tanzania: '🇹🇿',
  thailand: '🇹🇭',
  tunisia: '🇹🇳',
  turkey: '🇹🇷',
  uae: '🇦🇪',
  uganda: '🇺🇬',
  ukraine: '🇺🇦',
  usa: '🇺🇸',
  vietnam: '🇻🇳',
};

function nationFlag(nation: string): string {
  return NATION_FLAGS[nation.trim().toLowerCase()] ?? '🏳️';
}

export const LeagueBrowserModal: React.FC = () => {
  const {
    lang,
    leagueBrowserOpen,
    setLeagueBrowserOpen,
    leagues,
    matches,
    setSelectedLeagueFilter,
    setSearchQuery,
    navigate,
  } = useApp();

  const sw = lang === Lang.SW;
  const [sport, setSport] = useState('all');
  const [search, setSearch] = useState('');
  const [letterFilter, setLetterFilter] = useState<string>('ALL');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const term = search.trim().toLowerCase();

  const activeMatches = useMemo(
    () => matches.filter((m) => !MatchFilterHelper.isFinished(m)),
    [matches]
  );

  const sportCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set('all', activeMatches.length);
    for (const m of activeMatches) {
      const s = m.league.sport.slug.trim().toLowerCase();
      const normalized = s === 'esoccer' ? 'efootball' : s;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
    return counts;
  }, [activeMatches]);

  const groupsByNation = useMemo(() => {
    const map = new Map<
      string,
      {
        items: Array<{ league: League; count: number; liveCount: number; maxOpts: number }>;
        totalMatches: number;
        totalLive: number;
      }
    >();

    for (const league of leagues) {
      const leagueSportSlug =
        league.sport.slug === 'esoccer' ? 'efootball' : league.sport.slug.toLowerCase();
      if (sport !== 'all' && leagueSportSlug !== sport) continue;

      const leagueMatches = activeMatches.filter((m) => m.league.id === league.id);
      if (leagueMatches.length === 0) continue;

      const country = (league.country || 'International').trim() || 'International';
      const matchesSearch =
        !term ||
        country.toLowerCase().includes(term) ||
        league.name.toLowerCase().includes(term) ||
        leagueMatches.some(
          (m) => m.home.name.toLowerCase().includes(term) || m.away.name.toLowerCase().includes(term)
        );
      if (!matchesSearch) continue;

      const liveCount = leagueMatches.filter((m) => MatchFilterHelper.isLive(m)).length;
      const maxOpts = leagueMatches.reduce(
        (mx, m) => Math.max(mx, MarketViewHelper.totalOddsCount(m)),
        0
      );

      const entry = map.get(country) ?? { items: [], totalMatches: 0, totalLive: 0 };
      entry.items.push({ league, count: leagueMatches.length, liveCount, maxOpts });
      entry.totalMatches += leagueMatches.length;
      entry.totalLive += liveCount;
      map.set(country, entry);
    }

    const list = Array.from(map.entries()).map(([country, data]) => ({
      country,
      items: data.items.sort((a, b) => b.liveCount - a.liveCount || a.league.name.localeCompare(b.league.name)),
      totalMatches: data.totalMatches,
      totalLive: data.totalLive,
    }));

    return list.sort((a, b) => {
      if (a.country === 'International' && b.country !== 'International') return 1;
      if (b.country === 'International' && a.country !== 'International') return -1;
      return a.country.localeCompare(b.country);
    });
  }, [leagues, activeMatches, sport, term]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const g of groupsByNation) {
      const ch = g.country.charAt(0).toUpperCase();
      if (/[A-Z]/.test(ch)) set.add(ch);
    }
    return Array.from(set).sort();
  }, [groupsByNation]);

  const visibleGroups = useMemo(() => {
    if (letterFilter === 'ALL' || term.length > 0) return groupsByNation;
    return groupsByNation.filter((g) => g.country.toUpperCase().startsWith(letterFilter));
  }, [groupsByNation, letterFilter, term]);

  const totalVisibleLeagues = useMemo(
    () => visibleGroups.reduce((sum, g) => sum + g.items.length, 0),
    [visibleGroups]
  );

  if (!leagueBrowserOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--wp-border)] px-4 py-3">
          <div>
            <h3 className="text-lg font-extrabold">
              WinPari · {sw ? 'A–Z Nchi & Ligi' : 'A–Z Nations & Leagues'}
            </h3>
            <p className="text-[11px] font-semibold text-[var(--wp-muted)]">
              {visibleGroups.length} {sw ? 'Nchi' : 'Nations'} · {totalVisibleLeagues}{' '}
              {sw ? 'Ligi' : 'Leagues'} · {activeMatches.length} {sw ? 'Mechi' : 'Matches'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLeagueBrowserOpen(false)}
            className="rounded-full p-1 hover:bg-[var(--wp-surface-variant)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sports Filter Bar */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 py-2.5">
          {SPORT_ITEMS.filter((item) => item.slug === 'all' || (sportCounts.get(item.slug) ?? 0) > 0).map(
            (item) => {
              const active = sport === item.slug;
              const cnt = sportCounts.get(item.slug) ?? 0;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => {
                    setSport(item.slug);
                    setLetterFilter('ALL');
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[var(--wp-primary)] text-white'
                      : 'bg-[var(--wp-surface-variant)] text-[var(--wp-text)] hover:brightness-110'
                  }`}
                >
                  {item.icon} {item.label}{' '}
                  <span className="opacity-80 tabular-nums">({cnt})</span>
                </button>
              );
            }
          )}
        </div>

        {/* Search Input */}
        <div className="px-3 pb-2">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2">
            <Search className="h-4 w-4 text-[var(--wp-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                sw ? 'Tafuta nchi, ligi au timu (mf. Kenya, EPL, Brazil)' : 'Search nation, league or team (e.g. Kenya, EPL, Brazil)'
              }
              className="w-full bg-transparent text-sm focus:outline-none"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="text-[var(--wp-muted)]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* A-Z Quick Jump Strip */}
        {availableLetters.length > 1 && !term && (
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-[var(--wp-border)]/60 px-3 py-1.5">
            <button
              type="button"
              onClick={() => setLetterFilter('ALL')}
              className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-black ${
                letterFilter === 'ALL'
                  ? 'bg-[#EAB308] text-[#2D1B06]'
                  : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
              }`}
            >
              A–Z
            </button>
            {availableLetters.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setLetterFilter(ch)}
                className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-black ${
                  letterFilter === ch
                    ? 'bg-[var(--wp-primary)] text-white'
                    : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)] hover:text-[var(--wp-text)]'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        )}

        {/* Nations & Leagues List */}
        <div className="flex-1 divide-y divide-[var(--wp-border)] overflow-y-auto border-t border-[var(--wp-border)]">
          {visibleGroups.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--wp-muted)]">
              {sw ? 'Hakuna nchi au ligi zinazopatikana.' : 'No nations or leagues available.'}
            </p>
          ) : (
            visibleGroups.map(({ country, items, totalMatches, totalLive }) => {
              const isOpen = term.length > 0 || letterFilter !== 'ALL' || Boolean(expanded[country]);
              const flag = nationFlag(country);
              return (
                <div key={country}>
                  <button
                    type="button"
                    onClick={() => setExpanded((p) => ({ ...p, [country]: !isOpen }))}
                    className="flex w-full items-center justify-between px-4 py-3 hover:bg-[var(--wp-surface-variant)]/50"
                  >
                    <div className="flex items-center gap-2.5 text-sm font-bold">
                      {flag !== '🏳️' ? (
                        <span className="text-base leading-none">{flag}</span>
                      ) : (
                        <Globe className="h-4 w-4 text-[var(--wp-success)]" />
                      )}
                      <span>{country}</span>
                      {totalLive > 0 && (
                        <span className="rounded bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-black text-[#EF4444]">
                          {totalLive} LIVE
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--wp-muted)]">
                      <span>
                        {items.length} {sw ? 'ligi' : items.length === 1 ? 'league' : 'leagues'} · {totalMatches}
                      </span>
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="bg-[var(--wp-surface-variant)]/50 divide-y divide-[var(--wp-border)]/40">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLeagueFilter(null);
                            setSearchQuery(country);
                            setLeagueBrowserOpen(false);
                            navigate('search');
                          }}
                          className="flex w-full items-center justify-between py-2 pl-10 pr-4 text-left text-xs font-extrabold text-[var(--wp-success)] hover:bg-[var(--wp-surface-variant)]"
                        >
                          <span>
                            {sw ? `Tazama mechi zote za ${country}` : `View all ${country} matches`}
                          </span>
                          <span className="flex items-center gap-1 tabular-nums">
                            {totalMatches}
                            <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      )}
                      {items.map(({ league, count, liveCount, maxOpts }) => (
                        <button
                          key={league.id}
                          type="button"
                          onClick={() => {
                            setSelectedLeagueFilter(league);
                            setLeagueBrowserOpen(false);
                            navigate(`upcoming?sport=${league.sport.slug}`);
                          }}
                          className="flex w-full items-center justify-between py-2.5 pl-10 pr-4 text-left text-sm hover:bg-[var(--wp-surface-variant)]"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate font-semibold">{league.name}</div>
                            <div className="flex items-center gap-2 text-[10px] text-[var(--wp-muted)]">
                              <span>{league.sport.name}</span>
                              {maxOpts > 0 && <span>· {maxOpts}+ opts</span>}
                              {liveCount > 0 && (
                                <span className="font-bold text-[#EF4444]">· {liveCount} live</span>
                              )}
                            </div>
                          </div>
                          <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--wp-muted)] tabular-nums">
                            {count}
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
