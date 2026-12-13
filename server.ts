import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { CrashRoomServer } from './server/crashRoom';
import {
  CountryHelper,
  CurrencyConverter,
  DEFAULT_PAYOUT_CONFIG,
  PaymentRouting,
  PayoutCalculator,
  SUPPORTED_CURRENCIES,
  SystemBetCalculator,
  TicketCodeHelper,
  getCountryByCode,
  getCountryByCurrency,
} from './src/domain/businessLogic';
import { DEFAULT_COUNTRY_LIMITS } from './src/data/seeder';
import { BetMode, type BetLeg, type BetRow, type Selection } from './src/domain/types';
import {
  computeAdminInsights,
  computeRealLeaderboard,
  createOtpForPhone,
  hashPinServer,
  issueSessionToken,
  loadServerState,
  maskIp,
  saveServerState,
  verifyOtpForPhone,
  verifyPinServer,
  verifySessionToken,
} from './server/store';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnvWithPlaceholderOverride() {
  try {
    const envPath = path.resolve(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      const current = process.env[k]?.trim() || '';
      if (!current || current.endsWith('_PLACEHOLDER')) {
        process.env[k] = v;
      }
    }
  } catch {
    // .env optional
  }
}

loadEnvWithPlaceholderOverride();

function cleanEnvKey(name: string): string {
  const val = process.env[name]?.trim() || '';
  return val.endsWith('_PLACEHOLDER') ? '' : val;
}

const PORT = Number(process.env.APP_PORT || 3000);
const HOST = '0.0.0.0';

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const cache = new Map<string, CacheEntry>();

function getCached(key: string): unknown | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key: string, data: unknown, ttlMs: number) {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 8500
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate, br',
        'User-Agent': 'WinPari/1.0',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const MAJOR_LEAGUE_HINTS = [
  'premier league',
  'champions league',
  'europa league',
  'conference league',
  'laliga',
  'la liga',
  'serie a',
  'bundesliga',
  'ligue 1',
  'eredivisie',
  'primeira liga',
  'championship',
  'nbc',
  'tanzania',
  'uganda',
  'kenya',
  'caf',
  'nba',
  'euroleague',
  'mls',
  'brasileirao',
  'saudi',
  'atp',
  'wta',
  'nhl',
];

function scoreMoviMatch(m: Record<string, unknown>): number {
  let score = 0;
  if (m.in_play) score += 1000;
  const lg = String(m.league || '').toLowerCase();
  if (MAJOR_LEAGUE_HINTS.some((h) => lg.includes(h))) score += 500;
  const quotes = Array.isArray(m.quotes) ? m.quotes.length : 0;
  score += Math.min(quotes, 30);
  const ko = Date.parse(String(m.kickoff_utc || ''));
  if (!Number.isNaN(ko)) {
    const diffHours = (ko - Date.now()) / 3_600_000;
    if (diffHours >= -3 && diffHours <= 24) score += 200;
    else if (diffHours > 24 && diffHours <= 72) score += 80;
  }
  return score;
}

function compactMoviPayload(payload: unknown, maxMatches = 260): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const obj = payload as Record<string, unknown>;
  const list = obj.matches as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(list)) return payload;

  const valid = list.filter((m) => Array.isArray(m.quotes) && m.quotes.length > 0);
  valid.sort((a, b) => scoreMoviMatch(b) - scoreMoviMatch(a));

  return {
    generated_at: obj.generated_at,
    match_count: valid.length,
    matches: valid.slice(0, maxMatches),
  };
}

async function fetchMoviOddsPayloads(): Promise<{ payloads: unknown[]; configured: boolean }> {
  const apiKey = cleanEnvKey('MOVIODDS_API_KEY');
  if (!apiKey) return { payloads: [], configured: false };

  const cached = getCached('moviodds_payloads') as { payloads: unknown[]; configured: boolean } | null;
  if (cached) return cached;

  const headers = { 'X-API-Key': apiKey };
  // Extended groups include 1X2 (40/1777), goals (421/981), DC (10115), BTTS (10561), Draw No Bet / Corners / Cards / Half-Time
  const urls = [
    'https://moviodds.com/odds?sport=all&in_play=1',
    'https://moviodds.com/odds?sport=soccer&groups=40,1777,421,981,10115,10561,10114,47,65',
    'https://moviodds.com/odds?sport=basketball',
    'https://moviodds.com/odds?sport=tennis',
  ];

  const settled = await Promise.allSettled(urls.map((u) => fetchJsonWithTimeout(u, headers, 10000)));
  const payloads = settled
    .filter((r): r is PromiseFulfilledResult<unknown> => r.status === 'fulfilled')
    .map((r, idx) => compactMoviPayload(r.value, idx === 0 ? 220 : 220));

  const out = { payloads, configured: true };
  if (payloads.length > 0) {
    setCached('moviodds_payloads', out, 20_000);
  }
  return out;
}

async function fetchFanlinePayloads(): Promise<{ payloads: unknown[]; configured: boolean }> {
  const apiKey = cleanEnvKey('FANLINEWIRE_API_KEY');
  const cached = getCached('fanline_payloads') as { payloads: unknown[]; configured: boolean } | null;
  if (cached) return cached;

  const requests: Array<Promise<unknown>> = [
    fetchJsonWithTimeout('https://fanlinewire.com/odds.json', {}, 8000),
  ];

  if (apiKey) {
    requests.push(
      fetchJsonWithTimeout(
        'https://api.fanlinewire.com/v1/nj/markets?category=moneyline,spread,total&period=game',
        { 'x-api-key': apiKey },
        8500
      ),
      fetchJsonWithTimeout('https://api.fanlinewire.com/v1/board.json', { 'x-api-key': apiKey }, 8500)
    );
  }

  const settled = await Promise.allSettled(requests);
  const payloads = settled
    .filter((r): r is PromiseFulfilledResult<unknown> => r.status === 'fulfilled' && r.value != null)
    .map((r) => r.value);

  const out = { payloads, configured: Boolean(apiKey) };
  if (payloads.length > 0) {
    setCached('fanline_payloads', out, 20_000);
  }
  return out;
}

const API_FOOTBALL_BASE = 'https://v3.football.api-sports.io';
const API_FOOTBALL_TARGET_MARKETS = [
  'match winner',
  'fulltime result',
  'goals over/under',
  'both teams score',
  'double chance',
  'draw no bet',
];

function compactApiFootballFixture(item: Record<string, unknown>) {
  const fixture = (item.fixture as Record<string, unknown>) || {};
  const league = (item.league as Record<string, unknown>) || {};
  const teams = (item.teams as Record<string, unknown>) || {};
  const goals = (item.goals as Record<string, unknown>) || {};
  const home = (teams.home as Record<string, unknown>) || {};
  const away = (teams.away as Record<string, unknown>) || {};
  const status = (fixture.status as Record<string, unknown>) || {};

  return {
    fixture: {
      id: fixture.id,
      date: fixture.date,
      timestamp: fixture.timestamp,
      status: {
        short: status.short,
        long: status.long,
        elapsed: status.elapsed,
      },
    },
    league: {
      id: league.id,
      name: league.name,
      country: league.country,
      logo: league.logo,
      flag: league.flag,
    },
    teams: {
      home: { id: home.id, name: home.name, logo: home.logo },
      away: { id: away.id, name: away.name, logo: away.logo },
    },
    goals: {
      home: goals.home,
      away: goals.away,
    },
  };
}

function scoreApiFootballFixture(item: ReturnType<typeof compactApiFootballFixture>): number {
  let score = 0;
  const st = String(item.fixture.status.short || '').toUpperCase();
  if (['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(st)) score += 1000;
  const lg = `${String(item.league.name || '')} ${String(item.league.country || '')}`.toLowerCase();
  if (MAJOR_LEAGUE_HINTS.some((h) => lg.includes(h))) score += 500;
  const ko = Date.parse(String(item.fixture.date || ''));
  if (!Number.isNaN(ko)) {
    const diffHours = (ko - Date.now()) / 3_600_000;
    if (diffHours >= -3 && diffHours <= 12) score += 200;
    else if (diffHours > 12 && diffHours <= 36) score += 80;
  }
  return score;
}

function compactApiFootballLiveOdds(item: Record<string, unknown>) {
  const fixture = (item.fixture as Record<string, unknown>) || {};
  const status = (item.status as Record<string, unknown>) || {};
  const rawOdds = Array.isArray(item.odds) ? (item.odds as Array<Record<string, unknown>>) : [];
  const filteredOdds = rawOdds
    .filter((m) => API_FOOTBALL_TARGET_MARKETS.some((t) => String(m.name || '').toLowerCase().includes(t)))
    .slice(0, 6)
    .map((m) => ({
      id: m.id,
      name: m.name,
      values: Array.isArray(m.values) ? (m.values as Array<Record<string, unknown>>).slice(0, 10) : [],
    }));
  return {
    fixtureId: Number(fixture.id || 0),
    stopped: Boolean(status.stopped),
    blocked: Boolean(status.blocked),
    odds: filteredOdds,
  };
}

function compactApiFootballPrematchOdds(item: Record<string, unknown>) {
  const fixture = (item.fixture as Record<string, unknown>) || {};
  const bookmakers = Array.isArray(item.bookmakers) ? (item.bookmakers as Array<Record<string, unknown>>) : [];
  const preferred =
    bookmakers.find((b) => String(b.name || '').toLowerCase().includes('bet365')) ||
    bookmakers.find((b) => Array.isArray(b.bets) && b.bets.length > 0) ||
    bookmakers[0];
  const rawBets = Array.isArray(preferred?.bets) ? (preferred.bets as Array<Record<string, unknown>>) : [];
  const bets = rawBets
    .filter((m) => API_FOOTBALL_TARGET_MARKETS.some((t) => String(m.name || '').toLowerCase().includes(t)))
    .slice(0, 6)
    .map((m) => ({
      id: m.id,
      name: m.name,
      values: Array.isArray(m.values) ? (m.values as Array<Record<string, unknown>>).slice(0, 10) : [],
    }));
  return {
    fixtureId: Number(fixture.id || 0),
    bookmaker: String(preferred?.name || ''),
    bets,
  };
}

async function fetchApiFootballBundle(): Promise<{
  configured: boolean;
  liveFixtures: unknown[];
  todayFixtures: unknown[];
  liveOdds: unknown[];
  todayOdds: unknown[];
}> {
  const apiKey = cleanEnvKey('API_FOOTBALL_KEY');
  if (!apiKey) {
    return { configured: false, liveFixtures: [], todayFixtures: [], liveOdds: [], todayOdds: [] };
  }

  const headers = { 'x-apisports-key': apiKey };
  const todayIso = new Date().toISOString().slice(0, 10);

  let liveSnap = getCached('apifootball_live') as { liveFixtures: unknown[]; liveOdds: unknown[] } | null;
  if (!liveSnap) {
    const [liveFixRes, liveOddsRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${API_FOOTBALL_BASE}/fixtures?live=all`, headers, 9000),
      fetchJsonWithTimeout(`${API_FOOTBALL_BASE}/odds/live`, headers, 9000),
    ]);

    const fixRaw =
      liveFixRes.status === 'fulfilled' && liveFixRes.value && typeof liveFixRes.value === 'object'
        ? ((liveFixRes.value as Record<string, unknown>).response as Array<Record<string, unknown>>) || []
        : [];
    const oddsRaw =
      liveOddsRes.status === 'fulfilled' && liveOddsRes.value && typeof liveOddsRes.value === 'object'
        ? ((liveOddsRes.value as Record<string, unknown>).response as Array<Record<string, unknown>>) || []
        : [];

    const compactedLiveFix = fixRaw
      .map(compactApiFootballFixture)
      .sort((a, b) => scoreApiFootballFixture(b) - scoreApiFootballFixture(a))
      .slice(0, 140);
    const compactedLiveOdds = oddsRaw.map(compactApiFootballLiveOdds).filter((x) => x.fixtureId > 0 && x.odds.length > 0);

    liveSnap = { liveFixtures: compactedLiveFix, liveOdds: compactedLiveOdds };
    if (compactedLiveFix.length > 0 || compactedLiveOdds.length > 0) {
      setCached('apifootball_live', liveSnap, 90_000);
    }
  }

  let dailySnap = getCached(`apifootball_daily_${todayIso}`) as {
    todayFixtures: unknown[];
    todayOdds: unknown[];
  } | null;
  if (!dailySnap) {
    const [todayFixRes, todayOddsRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${API_FOOTBALL_BASE}/fixtures?date=${todayIso}`, headers, 9500),
      fetchJsonWithTimeout(`${API_FOOTBALL_BASE}/odds?date=${todayIso}`, headers, 9500),
    ]);

    const fixRaw =
      todayFixRes.status === 'fulfilled' && todayFixRes.value && typeof todayFixRes.value === 'object'
        ? ((todayFixRes.value as Record<string, unknown>).response as Array<Record<string, unknown>>) || []
        : [];
    const oddsRaw =
      todayOddsRes.status === 'fulfilled' && todayOddsRes.value && typeof todayOddsRes.value === 'object'
        ? ((todayOddsRes.value as Record<string, unknown>).response as Array<Record<string, unknown>>) || []
        : [];

    const compactedTodayFix = fixRaw
      .map(compactApiFootballFixture)
      .sort((a, b) => scoreApiFootballFixture(b) - scoreApiFootballFixture(a))
      .slice(0, 160);
    const compactedTodayOdds = oddsRaw
      .map(compactApiFootballPrematchOdds)
      .filter((x) => x.fixtureId > 0 && x.bets.length > 0);

    dailySnap = { todayFixtures: compactedTodayFix, todayOdds: compactedTodayOdds };
    if (compactedTodayFix.length > 0 || compactedTodayOdds.length > 0) {
      setCached(`apifootball_daily_${todayIso}`, dailySnap, 1_800_000);
    }
  }

  return {
    configured: true,
    liveFixtures: liveSnap.liveFixtures,
    todayFixtures: dailySnap.todayFixtures,
    liveOdds: liveSnap.liveOdds,
    todayOdds: dailySnap.todayOdds,
  };
}

const SPORTSAPIPRO_BASE = 'https://api.sportsapipro.com';

function getSportsApiProKey(): string {
  return cleanEnvKey('SPORTSAPIPRO_API_KEY') || cleanEnvKey('SPORTSAPI_KEY');
}

function toSportsApiProSlug(sportSlug: string): string {
  const s = sportSlug.trim().toLowerCase();
  if (s === 'hockey') return 'ice-hockey';
  if (s === 'american_football') return 'american-football';
  if (s === 'efootball') return 'esports';
  return s || 'football';
}

async function fetchSportsApiProBundle(): Promise<{
  configured: boolean;
  leagues: unknown[];
  v4Matches: unknown[];
  v4OddsMax: Record<string, unknown>;
  v2Feeds: Record<string, unknown[]>;
}> {
  const apiKey = getSportsApiProKey();
  if (!apiKey) {
    return { configured: false, leagues: [], v4Matches: [], v4OddsMax: {}, v2Feeds: {} };
  }

  const cached = getCached('sportsapipro_bundle') as {
    configured: boolean;
    leagues: unknown[];
    v4Matches: unknown[];
    v4OddsMax: Record<string, unknown>;
    v2Feeds: Record<string, unknown[]>;
  } | null;
  if (cached) return cached;

  const headers = { 'x-api-key': apiKey };

  // Cache V4 leagues directory (10 min per docs)
  let leagues = getCached('sportsapipro_v4_leagues') as unknown[] | null;
  if (!leagues) {
    try {
      const lData = (await fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/leagues`, headers, 8500)) as {
        leagues?: unknown[];
      };
      leagues = Array.isArray(lData?.leagues) ? lData.leagues : [];
      if (leagues.length > 0) {
        setCached('sportsapipro_v4_leagues', leagues, 600_000);
      }
    } catch {
      leagues = [];
    }
  }

  // Fetch V4 discovery matches + best odds + V2 multi-sport live/today schedules
  const [
    v4MatchesP1,
    v4MatchesP2,
    v4OddsP1,
    v4OddsInplay,
    v2FootballLive,
    v2FootballToday,
    v2BasketballLive,
    v2BasketballToday,
    v2TennisLive,
    v2TennisToday,
    v2HockeyLive,
    v2CricketLive,
    v2VolleyballLive,
    v2AmericanFootballLive,
    v2BaseballLive,
  ] = await Promise.allSettled([
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/matches?status=all&page=1&perPage=150`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/matches?status=all&page=2&perPage=150`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/odds/max?status=all&page=1&perPage=150&geoCode=GB`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/odds/max?status=inplay&page=1&perPage=150&geoCode=GB`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/football/live/all`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/football/today`, headers, 8500),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/basketball/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/basketball/today`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/tennis/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/tennis/today`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/ice-hockey/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/cricket/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/volleyball/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/american-football/live`, headers, 8000),
    fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/baseball/live`, headers, 8000),
  ]);

  const extractV4Matches = (res: PromiseSettledResult<unknown>): unknown[] => {
    if (res.status !== 'fulfilled' || !res.value || typeof res.value !== 'object') return [];
    const m = (res.value as { matches?: unknown[] }).matches;
    return Array.isArray(m) ? m : [];
  };

  const extractV4Odds = (res: PromiseSettledResult<unknown>): Record<string, unknown> => {
    if (res.status !== 'fulfilled' || !res.value || typeof res.value !== 'object') return {};
    const o = (res.value as { odds?: Record<string, unknown> }).odds;
    return o && typeof o === 'object' ? o : {};
  };

  const extractV2Events = (res: PromiseSettledResult<unknown>, maxItems = 120): unknown[] => {
    if (res.status !== 'fulfilled' || !res.value || typeof res.value !== 'object') return [];
    const v = res.value as { events?: unknown[]; data?: { events?: unknown[] } };
    const list = Array.isArray(v.events) ? v.events : Array.isArray(v.data?.events) ? v.data.events : [];
    return list.slice(0, maxItems);
  };

  const v4Matches = [...extractV4Matches(v4MatchesP1), ...extractV4Matches(v4MatchesP2)];
  const v4OddsMax = {
    ...extractV4Odds(v4OddsP1),
    ...extractV4Odds(v4OddsInplay),
  };

  const v2Feeds: Record<string, unknown[]> = {
    footballLive: extractV2Events(v2FootballLive, 120),
    footballToday: extractV2Events(v2FootballToday, 120),
    basketballLive: extractV2Events(v2BasketballLive, 80),
    basketballToday: extractV2Events(v2BasketballToday, 80),
    tennisLive: extractV2Events(v2TennisLive, 80),
    tennisToday: extractV2Events(v2TennisToday, 80),
    hockeyLive: extractV2Events(v2HockeyLive, 60),
    cricketLive: extractV2Events(v2CricketLive, 40),
    volleyballLive: extractV2Events(v2VolleyballLive, 40),
    americanFootballLive: extractV2Events(v2AmericanFootballLive, 40),
    baseballLive: extractV2Events(v2BaseballLive, 40),
  };

  const bundle = {
    configured: true,
    leagues,
    v4Matches,
    v4OddsMax,
    v2Feeds,
  };
  setCached('sportsapipro_bundle', bundle, 25_000);
  return bundle;
}

const ESPN_LEAGUE_MAP: Record<string, { path: string; name: string; country: string; sport: string }> = {
  'premier-league': { path: 'soccer/eng.1', name: 'Premier League', country: 'England', sport: 'football' },
  championship: { path: 'soccer/eng.2', name: 'EFL Championship', country: 'England', sport: 'football' },
  laliga: { path: 'soccer/esp.1', name: 'LaLiga EA Sports', country: 'Spain', sport: 'football' },
  'serie-a': { path: 'soccer/ita.1', name: 'Serie A', country: 'Italy', sport: 'football' },
  bundesliga: { path: 'soccer/ger.1', name: 'Bundesliga', country: 'Germany', sport: 'football' },
  'ligue-1': { path: 'soccer/fra.1', name: 'Ligue 1', country: 'France', sport: 'football' },
  eredivisie: { path: 'soccer/ned.1', name: 'Eredivisie', country: 'Netherlands', sport: 'football' },
  'primeira-liga': { path: 'soccer/por.1', name: 'Primeira Liga', country: 'Portugal', sport: 'football' },
  'super-lig': { path: 'soccer/tur.1', name: 'Super Lig', country: 'Turkey', sport: 'football' },
  'pro-league': { path: 'soccer/bel.1', name: 'Belgian Pro League', country: 'Belgium', sport: 'football' },
  premiership: { path: 'soccer/sco.1', name: 'Scottish Premiership', country: 'Scotland', sport: 'football' },
  'champions-league': { path: 'soccer/uefa.champions', name: 'UEFA Champions League', country: 'Europe', sport: 'football' },
  'europa-league': { path: 'soccer/uefa.europa', name: 'UEFA Europa League', country: 'Europe', sport: 'football' },
  'conference-league': { path: 'soccer/uefa.europa.conf', name: 'UEFA Conference League', country: 'Europe', sport: 'football' },
  'kenya-pl': { path: 'soccer/ken.1', name: 'FKF Premier League', country: 'Kenya', sport: 'football' },
  'uganda-pl': { path: 'soccer/uga.1', name: 'Uganda Premier League', country: 'Uganda', sport: 'football' },
  'nigeria-npfl': { path: 'soccer/nga.1', name: 'Nigeria NPFL', country: 'Nigeria', sport: 'football' },
  'ghana-pl': { path: 'soccer/gha.1', name: 'Ghana Premier League', country: 'Ghana', sport: 'football' },
  'south-africa-psl': { path: 'soccer/rsa.1', name: 'South Africa PSL', country: 'South Africa', sport: 'football' },
  'caf-champions': { path: 'soccer/caf.champions', name: 'CAF Champions League', country: 'Africa', sport: 'football' },
  'brasileirao': { path: 'soccer/bra.1', name: 'Brasileirao Serie A', country: 'Brazil', sport: 'football' },
  'liga-profesional': { path: 'soccer/arg.1', name: 'Liga Profesional', country: 'Argentina', sport: 'football' },
  'liga-mx': { path: 'soccer/mex.1', name: 'Liga MX', country: 'Mexico', sport: 'football' },
  'saudi-pro': { path: 'soccer/ksa.1', name: 'Saudi Pro League', country: 'Saudi Arabia', sport: 'football' },
  'j1-league': { path: 'soccer/jpn.1', name: 'J1 League', country: 'Japan', sport: 'football' },
  'a-league': { path: 'soccer/aus.1', name: 'A-League Men', country: 'Australia', sport: 'football' },
};

function formatDateYmd(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

async function fetchSportsbookBundle() {
  const cached = getCached('sportsbook_bundle');
  if (cached) return cached;

  const d0 = formatDateYmd(0);
  const d1 = formatDateYmd(1);
  const d2 = formatDateYmd(2);

  const espnFeeds: Array<{
    leagueId: string;
    leagueName: string;
    country: string;
    sportSlug: string;
    sportName: string;
    url: string;
  }> = [];

  const soccerLeagues: Array<{
    id: string;
    name: string;
    country: string;
    multiDay?: boolean;
  }> = [
    // Flagship European & International
    { id: 'eng.1', name: 'Premier League', country: 'England', multiDay: true },
    { id: 'eng.2', name: 'EFL Championship', country: 'England' },
    { id: 'eng.fa', name: 'FA Cup', country: 'England' },
    { id: 'eng.league_cup', name: 'EFL Cup', country: 'England' },
    { id: 'esp.1', name: 'LaLiga EA Sports', country: 'Spain', multiDay: true },
    { id: 'esp.2', name: 'LaLiga 2', country: 'Spain' },
    { id: 'ita.1', name: 'Serie A', country: 'Italy', multiDay: true },
    { id: 'ita.2', name: 'Serie B', country: 'Italy' },
    { id: 'ger.1', name: 'Bundesliga', country: 'Germany', multiDay: true },
    { id: 'ger.2', name: '2. Bundesliga', country: 'Germany' },
    { id: 'fra.1', name: 'Ligue 1', country: 'France', multiDay: true },
    { id: 'fra.2', name: 'Ligue 2', country: 'France' },
    { id: 'ned.1', name: 'Eredivisie', country: 'Netherlands', multiDay: true },
    { id: 'por.1', name: 'Primeira Liga', country: 'Portugal', multiDay: true },
    { id: 'tur.1', name: 'Super Lig', country: 'Turkey', multiDay: true },
    { id: 'bel.1', name: 'Belgian Pro League', country: 'Belgium' },
    { id: 'sco.1', name: 'Scottish Premiership', country: 'Scotland' },
    { id: 'uefa.champions', name: 'UEFA Champions League', country: 'Europe', multiDay: true },
    { id: 'uefa.europa', name: 'UEFA Europa League', country: 'Europe', multiDay: true },
    { id: 'uefa.europa.conf', name: 'UEFA Conference League', country: 'Europe' },
    // African National & Continental Leagues
    { id: 'ken.1', name: 'FKF Premier League', country: 'Kenya', multiDay: true },
    { id: 'uga.1', name: 'Uganda Premier League', country: 'Uganda', multiDay: true },
    { id: 'nga.1', name: 'Nigeria NPFL', country: 'Nigeria', multiDay: true },
    { id: 'gha.1', name: 'Ghana Premier League', country: 'Ghana' },
    { id: 'rsa.1', name: 'South Africa PSL', country: 'South Africa', multiDay: true },
    { id: 'caf.champions', name: 'CAF Champions League', country: 'Africa' },
    { id: 'caf.nations', name: 'AFCON / CAF Nations', country: 'Africa' },
    { id: 'fifa.worldq.caf', name: 'CAF World Cup Qualifiers', country: 'Africa' },
    // Americas
    { id: 'usa.1', name: 'MLS', country: 'USA', multiDay: true },
    { id: 'bra.1', name: 'Brasileirao Serie A', country: 'Brazil', multiDay: true },
    { id: 'arg.1', name: 'Liga Profesional', country: 'Argentina' },
    { id: 'mex.1', name: 'Liga MX', country: 'Mexico' },
    { id: 'col.1', name: 'Liga Dimayor', country: 'Colombia' },
    { id: 'chi.1', name: 'Primera Division', country: 'Chile' },
    { id: 'conmebol.libertadores', name: 'Copa Libertadores', country: 'South America' },
    // Asia, Oceania & International
    { id: 'ksa.1', name: 'Saudi Pro League', country: 'Saudi Arabia', multiDay: true },
    { id: 'jpn.1', name: 'J1 League', country: 'Japan' },
    { id: 'chn.1', name: 'Chinese Super League', country: 'China' },
    { id: 'aus.1', name: 'A-League Men', country: 'Australia' },
    { id: 'fifa.friendly', name: 'International Friendlies', country: 'International' },
  ];

  for (const lg of soccerLeagues) {
    espnFeeds.push({
      leagueId: `espn-${lg.id}`,
      leagueName: lg.name,
      country: lg.country,
      sportSlug: 'football',
      sportName: 'Football',
      url: `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.id}/scoreboard`,
    });
    if (lg.multiDay) {
      for (const d of [d1, d2]) {
        espnFeeds.push({
          leagueId: `espn-${lg.id}`,
          leagueName: lg.name,
          country: lg.country,
          sportSlug: 'football',
          sportName: 'Football',
          url: `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.id}/scoreboard?dates=${d}`,
        });
      }
    }
  }

  for (const d of [d0, d1]) {
    espnFeeds.push(
      {
        leagueId: 'espn-nba',
        leagueName: 'NBA',
        country: 'USA',
        sportSlug: 'basketball',
        sportName: 'Basketball',
        url: `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`,
      },
      {
        leagueId: 'espn-ncaab',
        leagueName: 'NCAA Basketball',
        country: 'USA',
        sportSlug: 'basketball',
        sportName: 'Basketball',
        url: `https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${d}`,
      },
      {
        leagueId: 'espn-nhl',
        leagueName: 'NHL',
        country: 'USA',
        sportSlug: 'hockey',
        sportName: 'Ice Hockey',
        url: `https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${d}`,
      },
      {
        leagueId: 'espn-nfl',
        leagueName: 'NFL',
        country: 'USA',
        sportSlug: 'american_football',
        sportName: 'American Football',
        url: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${d}`,
      },
      {
        leagueId: 'espn-mlb',
        leagueName: 'MLB',
        country: 'USA',
        sportSlug: 'baseball',
        sportName: 'Baseball',
        url: `https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard?dates=${d}`,
      }
    );
  }

  espnFeeds.push(
    {
      leagueId: 'espn-atp',
      leagueName: 'ATP Tour',
      country: 'International',
      sportSlug: 'tennis',
      sportName: 'Tennis',
      url: 'https://site.api.espn.com/apis/site/v2/sports/tennis/atp/scoreboard',
    },
    {
      leagueId: 'espn-wta',
      leagueName: 'WTA Tour',
      country: 'International',
      sportSlug: 'tennis',
      sportName: 'Tennis',
      url: 'https://site.api.espn.com/apis/site/v2/sports/tennis/wta/scoreboard',
    }
  );

  const fetchEspnBatched = async () => {
    const settled: PromiseSettledResult<unknown>[] = [];
    const batchSize = 18;
    for (let i = 0; i < espnFeeds.length; i += batchSize) {
      const chunk = espnFeeds.slice(i, i + batchSize);
      const res = await Promise.allSettled(chunk.map((f) => fetchJsonWithTimeout(f.url, {}, 8500)));
      settled.push(...res);
    }
    return settled;
  };

  const [moviBundle, fanlineBundle, apiFootballBundle, sportsApiProBundle, espnSettled, ssFootball, ssBasketball, ssTennis, ssCricket] =
    await Promise.all([
      fetchMoviOddsPayloads().catch(() => ({ payloads: [], configured: false })),
      fetchFanlinePayloads().catch(() => ({ payloads: [], configured: false })),
      fetchApiFootballBundle().catch(() => ({
        configured: false,
        liveFixtures: [],
        todayFixtures: [],
        liveOdds: [],
        todayOdds: [],
      })),
      fetchSportsApiProBundle().catch(() => ({
        configured: false,
        leagues: [],
        v4Matches: [],
        v4OddsMax: {},
        v2Feeds: {},
      })),
      fetchEspnBatched(),
      fetchJsonWithTimeout('https://sportscore.com/api/widget/matches/?sport=football&limit=150&src=winpari', {}, 8500).catch(() => null),
      fetchJsonWithTimeout('https://sportscore.com/api/widget/matches/?sport=basketball&limit=60&src=winpari', {}, 7500).catch(() => null),
      fetchJsonWithTimeout('https://sportscore.com/api/widget/matches/?sport=tennis&limit=60&src=winpari', {}, 7500).catch(() => null),
      fetchJsonWithTimeout('https://sportscore.com/api/widget/matches/?sport=cricket&limit=40&src=winpari', {}, 7500).catch(() => null),
    ]);

  const espnPayloads = espnSettled
    .map((r, i) => (r.status === 'fulfilled' && r.value ? { meta: espnFeeds[i], payload: r.value } : null))
    .filter(Boolean);

  const st = loadServerState();

  const bundle = {
    fetchedAt: new Date().toISOString(),
    controls: st.controls,
    moviodds: moviBundle.payloads,
    fanline: fanlineBundle.payloads,
    apifootball: apiFootballBundle,
    sportsapipro: sportsApiProBundle,
    espn: espnPayloads,
    sportscore: {
      football: ssFootball,
      basketball: ssBasketball,
      tennis: ssTennis,
      cricket: ssCricket,
    },
  };

  setCached('sportsbook_bundle', bundle, 20_000);
  return bundle;
}

// Per-IP sliding-window rate limiter on /api/*
const rateMap = new Map<string, number[]>();
function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/stream/sportsbook' || req.path === '/health') {
    next();
    return;
  }
  const ip = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const maxReqs = 140;
  const hits = (rateMap.get(ip) || []).filter((t) => now - t < windowMs);
  if (hits.length >= maxReqs) {
    res.status(429).json({ error: 'Maombi mengi sana. Subiri sekunde chache.' });
    return;
  }
  hits.push(now);
  rateMap.set(ip, hits);
  next();
}

function getBearerAuth(req: Request) {
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : '';
  return verifySessionToken(token);
}

function isAdminAuth(auth: ReturnType<typeof getBearerAuth>): boolean {
  if (!auth) return false;
  return auth.roles.includes('admin') || auth.phone === '255626615508';
}

function runAutoSettlementScan(bundle: Record<string, unknown>) {
  const st = loadServerState();
  const espnArr = (bundle.espn as Array<{ payload?: { events?: Array<Record<string, unknown>> } }>) || [];
  let changed = false;

  for (const entry of espnArr) {
    const events = entry?.payload?.events || [];
    for (const ev of events) {
      const comps = (ev.competitions as Array<Record<string, unknown>>) || [];
      const comp = comps[0];
      if (!comp) continue;
      const state = String(((comp.status as Record<string, unknown>)?.type as Record<string, unknown>)?.state || '').toLowerCase();
      if (state !== 'post') continue;

      const matchId = `espn-${String(ev.id || '')}`;
      if (st.settlementAudit.some((a) => a.matchId === matchId)) continue;

      const competitors = (comp.competitors as Array<Record<string, unknown>>) || [];
      const h = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
      const a = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
      const hs = Number.parseInt(String(h?.score ?? '0'), 10) || 0;
      const as = Number.parseInt(String(a?.score ?? '0'), 10) || 0;
      const hName = String((h?.team as Record<string, unknown>)?.displayName || 'Home');
      const aName = String((a?.team as Record<string, unknown>)?.displayName || 'Away');

      let betsSettled = 0;
      for (const snap of Object.values(st.userSnapshots)) {
        const bets = Array.isArray(snap.bets) ? (snap.bets as Array<Record<string, unknown>>) : [];
        for (const bet of bets) {
          if (bet.status === 'pending') {
            const legs = Array.isArray(bet.legs) ? (bet.legs as Array<Record<string, unknown>>) : [];
            if (legs.some((l) => l.matchId === matchId)) betsSettled += 1;
          }
        }
      }

      st.settlementAudit.unshift({
        id: `set-${crypto.randomBytes(4).toString('hex')}`,
        matchId,
        matchLabel: `${hName} vs ${aName}`,
        score: `${hs}-${as}`,
        betsSettled,
        source: 'auto',
        settledAt: new Date().toISOString(),
      });
      if (st.settlementAudit.length > 60) st.settlementAudit.length = 60;
      changed = true;
    }
  }

  const apifObj = (bundle.apifootball as { todayFixtures?: Array<Record<string, unknown>> }) || {};
  for (const item of apifObj.todayFixtures || []) {
    const fixture = (item.fixture as Record<string, unknown>) || {};
    const status = (fixture.status as Record<string, unknown>) || {};
    const shortSt = String(status.short || '').toUpperCase();
    if (!['FT', 'AET', 'PEN'].includes(shortSt)) continue;

    const matchId = `apif-${String(fixture.id || '')}`;
    if (!fixture.id || st.settlementAudit.some((a) => a.matchId === matchId)) continue;

    const teams = (item.teams as Record<string, unknown>) || {};
    const goals = (item.goals as Record<string, unknown>) || {};
    const hName = String((teams.home as Record<string, unknown>)?.name || 'Home');
    const aName = String((teams.away as Record<string, unknown>)?.name || 'Away');
    const hs = Number(goals.home ?? 0) || 0;
    const as = Number(goals.away ?? 0) || 0;

    let betsSettled = 0;
    for (const snap of Object.values(st.userSnapshots)) {
      const bets = Array.isArray(snap.bets) ? (snap.bets as Array<Record<string, unknown>>) : [];
      for (const bet of bets) {
        if (bet.status === 'pending') {
          const legs = Array.isArray(bet.legs) ? (bet.legs as Array<Record<string, unknown>>) : [];
          if (legs.some((l) => l.matchId === matchId)) betsSettled += 1;
        }
      }
    }

    st.settlementAudit.unshift({
      id: `set-${crypto.randomBytes(4).toString('hex')}`,
      matchId,
      matchLabel: `${hName} vs ${aName}`,
      score: `${hs}-${as}`,
      betsSettled,
      source: 'auto',
      settledAt: new Date().toISOString(),
    });
    if (st.settlementAudit.length > 60) st.settlementAudit.length = 60;
    changed = true;
  }

  const sapObj = (bundle.sportsapipro as { v4Matches?: Array<Record<string, unknown>> }) || {};
  for (const m of sapObj.v4Matches || []) {
    const rawId = m?.id != null ? String(m.id) : '';
    const numSt = typeof m.status === 'number' ? m.status : Number.parseInt(String(m.status ?? ''), 10);
    const stLower = String(m.status ?? '').toLowerCase();
    const isFinished = (!Number.isNaN(numSt) && numSt >= 8) || stLower === 'finished' || stLower === 'ended';
    if (!rawId || !isFinished) continue;

    const matchId = `sap-${rawId}`;
    if (st.settlementAudit.some((a) => a.matchId === matchId)) continue;

    const hName = String(m.homeTeam || 'Home');
    const aName = String(m.awayTeam || 'Away');
    const hs = Number(m.homeScore ?? 0) || 0;
    const as = Number(m.awayScore ?? 0) || 0;

    let betsSettled = 0;
    for (const snap of Object.values(st.userSnapshots)) {
      const bets = Array.isArray(snap.bets) ? (snap.bets as Array<Record<string, unknown>>) : [];
      for (const bet of bets) {
        if (bet.status === 'pending') {
          const legs = Array.isArray(bet.legs) ? (bet.legs as Array<Record<string, unknown>>) : [];
          if (legs.some((l) => l.matchId === matchId)) betsSettled += 1;
        }
      }
    }

    st.settlementAudit.unshift({
      id: `set-${crypto.randomBytes(4).toString('hex')}`,
      matchId,
      matchLabel: `${hName} vs ${aName}`,
      score: `${hs}-${as}`,
      betsSettled,
      source: 'auto',
      settledAt: new Date().toISOString(),
    });
    if (st.settlementAudit.length > 60) st.settlementAudit.length = 60;
    changed = true;
  }

  if (changed) saveServerState();
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const crashRoom = new CrashRoomServer();

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws/crash') {
      crashRoom.handleUpgrade(req, socket, head);
    }
  });

  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Iframe-safe security headers (#44)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=()');
    res.setHeader('Content-Security-Policy', 'frame-ancestors *');
    next();
  });

  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    const st = loadServerState();
    res.json({
      ok: true,
      service: 'winpari-web',
      syncedUsers: Object.keys(st.userSnapshots).length,
      crashPlayers: crashRoom.getSnapshot().connectedPlayers,
      feeds: {
        moviodds: Boolean(cleanEnvKey('MOVIODDS_API_KEY')),
        fanline: Boolean(cleanEnvKey('FANLINEWIRE_API_KEY')),
        apifootball: Boolean(cleanEnvKey('API_FOOTBALL_KEY')),
        sportsapipro: Boolean(getSportsApiProKey()),
      },
      payments: {
        abliner: Boolean(cleanEnvKey('ABLINER_API_KEY')),
        ablinerWebhookConfigured: Boolean(cleanEnvKey('ABLINER_WEBHOOK_SECRET')),
      },
    });
  });

  // Aggregated real sports & odds endpoint (MoviOdds + FanLineWire + API-Football + SportsAPI Pro + ESPN + SportScore)
  app.get('/api/feeds/sportsbook', async (_req, res) => {
    try {
      const bundle = (await fetchSportsbookBundle()) as Record<string, unknown>;
      runAutoSettlementScan(bundle);
      res.json({ ok: true, ...bundle });
    } catch {
      res.status(503).json({
        ok: false,
        error: 'Live sports feed unavailable',
        moviodds: [],
        fanline: [],
        apifootball: { configured: false, liveFixtures: [], todayFixtures: [], liveOdds: [], todayOdds: [] },
        sportsapipro: { configured: false, leagues: [], v4Matches: [], v4OddsMax: {}, v2Feeds: {} },
        espn: [],
        sportscore: {},
        controls: loadServerState().controls,
      });
    }
  });

  // Real-time SSE sportsbook live score & odds delta push (#1)
  app.get('/api/stream/sportsbook', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const pushHeartbeat = async () => {
      try {
        const bundle = (await fetchSportsbookBundle()) as Record<string, unknown>;
        const payload = {
          ts: new Date().toISOString(),
          controls: loadServerState().controls,
          announcements: loadServerState().announcements.filter((a) => a.active),
          movioddsCount: Array.isArray(bundle.moviodds) ? bundle.moviodds.length : 0,
        };
        res.write(`event: sportsbook-sync\ndata: ${JSON.stringify(payload)}\n\n`);
      } catch {
        res.write(`event: ping\ndata: {"ok":true}\n\n`);
      }
    };

    pushHeartbeat();
    const timer = setInterval(pushHeartbeat, 10_000);
    req.on('close', () => {
      clearInterval(timer);
    });
  });

  // MoviOdds proxy
  app.get('/api/feeds/moviodds', async (_req, res) => {
    const out = await fetchMoviOddsPayloads();
    res.json({ payloads: out.payloads, source: 'moviodds', configured: out.configured });
  });

  // FanLine Wire proxy
  app.get('/api/feeds/fanline', async (_req, res) => {
    const out = await fetchFanlinePayloads();
    res.json({ payloads: out.payloads, data: out.payloads[0] ?? null, source: 'fanline', configured: out.configured });
  });

  // API-Football v3 proxy (dashboard.api-football.com)
  app.get('/api/feeds/apifootball', async (_req, res) => {
    try {
      const out = await fetchApiFootballBundle();
      res.json({ ...out, source: 'apifootball' });
    } catch {
      res.json({
        configured: Boolean(cleanEnvKey('API_FOOTBALL_KEY')),
        liveFixtures: [],
        todayFixtures: [],
        liveOdds: [],
        todayOdds: [],
        source: 'apifootball',
      });
    }
  });

  // SportsAPI Pro V2 + V4 proxy (https://api.sportsapipro.com)
  app.get('/api/feeds/sportsapipro', async (_req, res) => {
    try {
      const out = await fetchSportsApiProBundle();
      res.json({ ...out, source: 'sportsapipro' });
    } catch {
      res.json({
        configured: Boolean(getSportsApiProKey()),
        leagues: [],
        v4Matches: [],
        v4OddsMax: {},
        v2Feeds: {},
        source: 'sportsapipro',
      });
    }
  });

  app.get('/api/feeds/sportsapipro/status', async (_req, res) => {
    const apiKey = getSportsApiProKey();
    if (!apiKey) {
      res.json({ configured: false, ok: false });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/football/status`, { 'x-api-key': apiKey }, 6000);
      res.json({ configured: true, ok: true, data });
    } catch {
      res.json({ configured: true, ok: false });
    }
  });

  app.get('/api/feeds/sportsapipro/match/:id/odds', async (req, res) => {
    const apiKey = getSportsApiProKey();
    if (!apiKey) {
      res.json({ configured: false, ok: false, data: null });
      return;
    }
    const id = encodeURIComponent(req.params.id.replace(/^sap-(v[24]-)?/, ''));
    const sport = toSportsApiProSlug(String(req.query.sport || 'football'));
    const cacheKey = `sap_odds_${sport}_${id}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ configured: true, ok: true, data: cached });
      return;
    }
    try {
      const [v4Res, v2Res] = await Promise.allSettled([
        fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/${encodeURIComponent(sport)}/match/${id}/odds?geoCode=GB`, { 'x-api-key': apiKey }, 7000),
        fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/${encodeURIComponent(sport)}/match/${id}/odds/all`, { 'x-api-key': apiKey }, 7000),
      ]);
      const data = {
        v4: v4Res.status === 'fulfilled' ? v4Res.value : null,
        v2: v2Res.status === 'fulfilled' ? v2Res.value : null,
      };
      setCached(cacheKey, data, 45_000);
      res.json({ configured: true, ok: true, data });
    } catch {
      res.json({ configured: true, ok: false, data: null });
    }
  });

  app.get('/api/feeds/sportsapipro/match/:id/stats', async (req, res) => {
    const apiKey = getSportsApiProKey();
    if (!apiKey) {
      res.json({ configured: false, ok: false, data: null });
      return;
    }
    const id = encodeURIComponent(req.params.id.replace(/^sap-(v[24]-)?/, ''));
    const sport = toSportsApiProSlug(String(req.query.sport || 'football'));
    const cacheKey = `sap_stats_${sport}_${id}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ configured: true, ok: true, data: cached });
      return;
    }
    try {
      const [statsRes, incRes] = await Promise.allSettled([
        fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/${encodeURIComponent(sport)}/match/${id}/statistics`, { 'x-api-key': apiKey }, 7000),
        fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v2/${encodeURIComponent(sport)}/match/${id}/incidents`, { 'x-api-key': apiKey }, 7000),
      ]);
      const data = {
        statistics: statsRes.status === 'fulfilled' ? statsRes.value : null,
        incidents: incRes.status === 'fulfilled' ? incRes.value : null,
      };
      setCached(cacheKey, data, 25_000);
      res.json({ configured: true, ok: true, data });
    } catch {
      res.json({ configured: true, ok: false, data: null });
    }
  });

  app.get('/api/feeds/sportsapipro/league/:id/standings', async (req, res) => {
    const apiKey = getSportsApiProKey();
    if (!apiKey) {
      res.json({ configured: false, ok: false, data: null });
      return;
    }
    const id = encodeURIComponent(req.params.id);
    const cacheKey = `sap_standings_${id}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ configured: true, ok: true, data: cached });
      return;
    }
    try {
      const data = await fetchJsonWithTimeout(`${SPORTSAPIPRO_BASE}/v4/football/league/${id}/standings`, { 'x-api-key': apiKey }, 7500);
      setCached(cacheKey, data, 300_000);
      res.json({ configured: true, ok: true, data });
    } catch {
      res.json({ configured: true, ok: false, data: null });
    }
  });

  // SportScore matches proxy
  app.get('/api/feeds/sportscore/matches', async (req, res) => {
    const sport = String(req.query.sport || 'football');
    const limit = Math.min(50, Math.max(5, Number(req.query.limit || 40) || 40));
    const cacheKey = `ss_matches_${sport}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ data: cached, ok: true });
      return;
    }

    try {
      const data = await fetchJsonWithTimeout(
        `https://sportscore.com/api/widget/matches/?sport=${encodeURIComponent(sport)}&limit=${limit}&src=winpari`,
        {},
        8000
      );
      setCached(cacheKey, data, 30_000);
      res.json({ data, ok: true });
    } catch {
      res.json({ data: [], ok: false });
    }
  });

  // SportScore match detail proxy (includes lineups, stats & H2H #38, #39)
  app.get('/api/feeds/sportscore/match/:id', async (req, res) => {
    const id = encodeURIComponent(req.params.id);
    const sport = encodeURIComponent(String(req.query.sport || 'football'));
    const cacheKey = `ss_match_${sport}_${id}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ data: cached, ok: true });
      return;
    }

    try {
      const data = await fetchJsonWithTimeout(
        `https://sportscore.com/api/widget/match/?sport=${sport}&id=${id}&src=winpari`,
        {},
        8000
      );
      setCached(cacheKey, data, 25_000);
      res.json({ data, ok: true });
    } catch {
      res.json({ data: null, ok: false });
    }
  });

  // Standings & Top Scorers proxies
  app.get('/api/feeds/sportscore/standings', async (req, res) => {
    const league = String(req.query.league || 'premier-league').toLowerCase();
    const cacheKey = `standings_${league}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ data: cached, ok: true });
      return;
    }

    try {
      const ssData = (await fetchJsonWithTimeout(
        `https://sportscore.com/api/widget/standings/?sport=football&slug=${encodeURIComponent(league)}&src=winpari`,
        {},
        6500
      )) as Record<string, unknown>;
      const rows = (ssData?.standings as unknown[]) || (ssData?.table as unknown[]) || [];
      if (Array.isArray(rows) && rows.length > 0) {
        setCached(cacheKey, rows, 120_000);
        res.json({ data: rows, ok: true });
        return;
      }
    } catch {
      // fallback
    }

    const espnCfg = ESPN_LEAGUE_MAP[league] ?? ESPN_LEAGUE_MAP['premier-league'];
    try {
      const espnData = (await fetchJsonWithTimeout(
        `https://site.api.espn.com/apis/v2/sports/${espnCfg.path}/standings`,
        {},
        8000
      )) as Record<string, unknown>;
      const children = (espnData.children as Array<Record<string, unknown>>) || [];
      const standingsObj = (children[0]?.standings as Record<string, unknown>) || (espnData.standings as Record<string, unknown>);
      const entries = (standingsObj?.entries as Array<Record<string, unknown>>) || [];
      if (entries.length > 0) {
        const rows = entries.map((entry, idx) => {
          const team = (entry.team as Record<string, unknown>) || {};
          const stats = (entry.stats as Array<Record<string, unknown>>) || [];
          const statVal = (name: string) => {
            const found = stats.find((s) => s.name === name);
            return Number(found?.value ?? 0) || 0;
          };
          return {
            position: statVal('rank') || idx + 1,
            team_name: String(team.displayName || team.name || 'Team'),
            played: statVal('gamesPlayed'),
            won: statVal('wins'),
            drawn: statVal('ties'),
            lost: statVal('losses'),
            gd: statVal('pointDifferential'),
            points: statVal('points'),
          };
        });
        setCached(cacheKey, rows, 120_000);
        res.json({ data: rows, ok: true });
        return;
      }
    } catch {
      // ignore
    }
    res.json({ data: [], ok: false });
  });

  app.get('/api/feeds/sportscore/topscorers', async (req, res) => {
    const league = String(req.query.league || 'premier-league').toLowerCase();
    const cacheKey = `topscorers_${league}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ data: cached, ok: true });
      return;
    }

    try {
      const ssData = (await fetchJsonWithTimeout(
        `https://sportscore.com/api/widget/topscorers/?sport=football&slug=${encodeURIComponent(league)}&limit=20&stat=goals&src=winpari`,
        {},
        6500
      )) as Record<string, unknown>;
      const scorers = (ssData?.scorers as unknown[]) || (ssData?.topscorers as unknown[]) || [];
      if (Array.isArray(scorers) && scorers.length > 0) {
        setCached(cacheKey, scorers, 120_000);
        res.json({ data: scorers, ok: true });
        return;
      }
    } catch {
      // fallback
    }

    const espnCfg = ESPN_LEAGUE_MAP[league] ?? ESPN_LEAGUE_MAP['premier-league'];
    try {
      const espnData = (await fetchJsonWithTimeout(
        `https://site.api.espn.com/apis/v2/sports/${espnCfg.path}/statistics`,
        {},
        8500
      )) as Record<string, unknown>;
      const statsArr = (espnData.stats as Array<Record<string, unknown>>) || [];
      const goalCat = statsArr.find((s) => String(s.name || '').toLowerCase().includes('goal')) ?? statsArr[0];
      const leaders = (goalCat?.leaders as Array<Record<string, unknown>>) || [];
      if (leaders.length > 0) {
        const rows = leaders.slice(0, 20).map((l) => {
          const athlete = (l.athlete as Record<string, unknown>) || {};
          const team = (athlete.team as Record<string, unknown>) || (l.team as Record<string, unknown>) || {};
          return {
            player_name: String(athlete.displayName || athlete.shortName || 'Player'),
            team_name: String(team.displayName || team.name || ''),
            goals: Number(l.value ?? 0) || 0,
          };
        });
        setCached(cacheKey, rows, 120_000);
        res.json({ data: rows, ok: true });
        return;
      }
    } catch {
      // ignore
    }
    res.json({ data: [], ok: false });
  });

  // --- Server-Side Sync, Auth, OTP & Active Sessions (#12, #13, #20) ---
  app.post('/api/auth/session', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUserId = String(body.userId || '').trim();
    const phone = String(body.phone || '').replace(/\D/g, '');
    const pin = String(body.pin || '');
    const roles = Array.isArray(body.roles) ? body.roles.map(String) : ['user'];
    const mode = String(body.mode || 'login');
    const reqCountry = body.country ? getCountryByCode(String(body.country)).code : undefined;
    const reqCurrency = body.currency ? String(body.currency).trim().toUpperCase() : undefined;
    const deviceLabel = String(req.headers['user-agent'] || 'Web Browser').slice(0, 80);

    if (!phone || !/^\d{4}$/.test(pin)) {
      res.status(400).json({ error: 'Invalid credentials payload' });
      return;
    }

    const st = loadServerState();
    const resolvedUserId =
      rawUserId ||
      st.phoneToUserId[phone] ||
      Object.values(st.userSnapshots).find((s) => String(s.phone || '').endsWith(phone.slice(-9)))?.id?.toString() ||
      '';

    if (mode === 'login') {
      if (!resolvedUserId) {
        res.status(401).json({ error: 'Akaunti haijapatikana. Tafadhali jiunge (Join Now).' });
        return;
      }
      const existingPinHash = st.pinHashes[resolvedUserId];
      if (existingPinHash && !verifyPinServer(pin, resolvedUserId, existingPinHash)) {
        res.status(401).json({ error: 'PIN si sahihi' });
        return;
      }
      if (!existingPinHash && !rawUserId) {
        res.status(401).json({ error: 'Akaunti haijasawazishwa. Tafadhali jiunge au jaribu tena.' });
        return;
      }
    }

    const finalUserId = resolvedUserId || `usr-${crypto.randomBytes(6).toString('hex')}`;
    const existingPinHash = st.pinHashes[finalUserId];
    if (!existingPinHash || mode === 'register') {
      st.pinHashes[finalUserId] = hashPinServer(pin, finalUserId);
    }
    st.phoneToUserId[phone] = finalUserId;

    if (!st.userSnapshots[finalUserId] && reqCountry) {
      const savedCurr =
        reqCurrency && SUPPORTED_CURRENCIES.some((c) => c.code === reqCurrency)
          ? reqCurrency
          : getCountryByCode(reqCountry).currency;
      st.userSnapshots[finalUserId] = {
        id: finalUserId,
        phone,
        country: reqCountry,
        currency: savedCurr,
        roles: phone === '255626615508' ? ['user', 'admin'] : roles,
        wallet: {
          balance: 0,
          bonusBalance: 0,
          lockedBalance: 0,
          currency: savedCurr,
          country: reqCountry,
        },
        bets: [],
        statements: [],
        vouchers: [],
      };
    }

    const snapObj = st.userSnapshots[finalUserId] as Record<string, unknown> | undefined;
    const effectiveRoles = Array.isArray(snapObj?.roles) ? (snapObj.roles as string[]) : roles;

    const sessionId = `ses-${crypto.randomBytes(6).toString('hex')}`;
    st.sessions.unshift({
      sessionId,
      userId: finalUserId,
      deviceLabel,
      ipMask: maskIp(req.ip),
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      revoked: false,
    });
    if (st.sessions.length > 200) st.sessions.length = 200;
    saveServerState();

    const token = issueSessionToken(finalUserId, sessionId, phone, effectiveRoles);
    res.json({
      token,
      sessionId,
      userId: finalUserId,
      snapshot: snapObj ?? null,
    });
  });

  app.get('/api/auth/sessions', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const st = loadServerState();
    const list = st.sessions
      .filter((s) => s.userId === auth.uid)
      .slice(0, 12)
      .map((s) => ({ ...s, isCurrent: s.sessionId === auth.sid }));
    res.json({ sessions: list });
  });

  app.post('/api/auth/sessions/revoke', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const targetId = String((req.body || {}).sessionId || '');
    const st = loadServerState();
    const found = st.sessions.find((s) => s.sessionId === targetId && s.userId === auth.uid);
    if (found) {
      found.revoked = true;
      saveServerState();
    }
    res.json({ ok: true });
  });

  app.delete('/api/auth/account', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const st = loadServerState();
    delete st.userSnapshots[auth.uid];
    delete st.pinHashes[auth.uid];
    if (st.phoneToUserId[auth.phone] === auth.uid) {
      delete st.phoneToUserId[auth.phone];
    }
    st.sessions = st.sessions.filter((s) => s.userId !== auth.uid);
    saveServerState();
    res.json({ ok: true });
  });

  app.post('/api/auth/otp/send', (req, res) => {
    const phone = String((req.body || {}).phone || '').replace(/\D/g, '');
    if (phone.length < 9) {
      res.status(400).json({ error: 'Weka namba sahihi ya simu' });
      return;
    }
    const { otp, expiresInSec } = createOtpForPhone(phone);
    res.json({
      ok: true,
      provider: 'sandbox-otp',
      expiresInSec,
      sandboxOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
    });
  });

  app.post('/api/auth/otp/reset-pin', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const phone = String(body.phone || '').replace(/\D/g, '');
    const otp = String(body.otp || '');
    const newPin = String(body.newPin || '');
    if (!/^\d{4}$/.test(newPin)) {
      res.status(400).json({ error: 'PIN mpya lazima iwe tarakimu 4' });
      return;
    }
    if (!verifyOtpForPhone(phone, otp)) {
      res.status(400).json({ error: 'OTP si sahihi au imeisha muda' });
      return;
    }
    const st = loadServerState();
    const uid = st.phoneToUserId[phone];
    if (uid) {
      st.pinHashes[uid] = hashPinServer(newPin, uid);
      saveServerState();
    }
    res.json({ ok: true, updatedUserId: uid || null });
  });

  app.post('/api/sync/push', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const userRecord = (req.body || {}).user as Record<string, unknown> | undefined;
    if (!userRecord || userRecord.id !== auth.uid) {
      res.status(400).json({ error: 'Invalid sync user payload' });
      return;
    }
    const st = loadServerState();
    st.userSnapshots[auth.uid] = { ...userRecord, pinHash: undefined };
    st.phoneToUserId[String(userRecord.phone || auth.phone)] = auth.uid;
    saveServerState();
    res.json({ ok: true, syncedAt: new Date().toISOString() });
  });

  app.get('/api/sync/pull', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const st = loadServerState();
    res.json({ user: st.userSnapshots[auth.uid] ?? null });
  });

  // --- Authoritative Server-Side Bet Placement & Validation ---
  app.post('/api/bets/place', async (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Tafadhali ingia kwenye akaunti kwanza' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawSelections = Array.isArray(body.selections) ? body.selections : [];
    const betMode = String(body.betMode || BetMode.MULTIPLE) as BetMode;
    const stake = Number(body.stake || 0);
    const systemK = body.systemK != null ? Number(body.systemK) : null;
    const voucherId = body.voucherId ? String(body.voucherId) : null;
    const oddsChangePref = (['all', 'higher', 'ask'].includes(String(body.oddsChangePref))
      ? String(body.oddsChangePref)
      : 'higher') as 'all' | 'higher' | 'ask';

    if (rawSelections.length === 0 || rawSelections.length > 30) {
      res.status(400).json({ error: 'Chagua kati ya mechi 1 na 30' });
      return;
    }

    const cleanSelections: Selection[] = [];
    for (const item of rawSelections) {
      if (!item || typeof item !== 'object') {
        res.status(400).json({ error: 'Chaguo batili kwenye mkeka' });
        return;
      }
      const s = item as Record<string, unknown>;
      const price = Number(s.price);
      const matchId = String(s.matchId || '').trim();
      const oddId = String(s.oddId || '').trim();
      const matchLabel = String(s.matchLabel || '').trim();
      const marketName = String(s.marketName || '').trim();
      const label = String(s.label || '').trim();
      if (!matchId || !oddId || !matchLabel || !marketName || !label || !Number.isFinite(price) || price < 1.01 || price > 5000) {
        res.status(400).json({ error: 'Taarifa za chaguo au odds si sahihi' });
        return;
      }
      cleanSelections.push({
        oddId,
        matchId,
        matchLabel,
        marketName,
        label,
        price: Math.round(price * 100) / 100,
        kickoff: s.kickoff ? String(s.kickoff) : null,
      });
    }

    const st = loadServerState();
    const snap = st.userSnapshots[auth.uid] as Record<string, unknown> | undefined;
    if (!snap || typeof snap !== 'object') {
      res.status(409).json({ error: 'Akaunti haijasawazishwa na seva. Tafadhali jaribu tena.' });
      return;
    }

    // Server-side Responsible Gambling check (Self-Exclusion, Cool-Off, Daily Loss Limit)
    const snapLimits = (snap.limits as Record<string, unknown> | undefined) || {};
    const nowTs = Date.now();
    if (snapLimits.permanentSelfExcluded) {
      res.status(403).json({ error: 'Akaunti yako iko kwenye Permanent Self-Exclusion.' });
      return;
    }
    if (typeof snapLimits.selfExcludedUntil === 'string' && Date.parse(snapLimits.selfExcludedUntil) > nowTs) {
      res.status(403).json({ error: 'Akaunti ipo kwenye Self-Exclusion.' });
      return;
    }
    if (typeof snapLimits.coolOffUntil === 'string' && Date.parse(snapLimits.coolOffUntil) > nowTs) {
      res.status(403).json({ error: 'Upo kwenye muda wa kupumzika (Cool-Off).' });
      return;
    }
    const dailyLossLimit = Number(snapLimits.dailyLossLimit || 0);
    if (dailyLossLimit > 0) {
      const todayStr = new Date().toISOString().slice(0, 10);
      const stmts = Array.isArray(snap.statements) ? (snap.statements as Array<Record<string, unknown>>) : [];
      let stakedToday = 0;
      let returnedToday = 0;
      for (const sRow of stmts) {
        if (!String(sRow.createdAt || '').startsWith(todayStr)) continue;
        const tp = String(sRow.type || '');
        if (tp === 'bet_stake' || tp === 'aviator_stake' || tp === 'casino_stake') stakedToday += Math.abs(Number(sRow.amount || 0));
        else if (tp === 'bet_win' || tp === 'cashout' || tp === 'aviator_win' || tp === 'casino_win' || tp === 'casino_refund') returnedToday += Math.abs(Number(sRow.amount || 0));
      }
      if (Math.max(0, stakedToday - returnedToday) >= dailyLossLimit) {
        res.status(403).json({ error: 'Umevuka kikomo chako cha hasara kwa siku.' });
        return;
      }
    }

    // Check frozen matches/markets & finished fixtures from latest sportsbook bundle
    const frozenMatches = new Set(st.controls.frozenMatchIds || []);
    const frozenMarkets = new Set((st.controls.frozenMarkets || []).map((m) => m.toUpperCase()));

    const finishedMatchIds = new Set<string>();
    const suspendedMatchIds = new Set<string>();
    const bundle = (getCached('sportsbook_bundle') || (await fetchSportsbookBundle().catch(() => null))) as Record<string, unknown> | null;
    if (bundle) {
      const espnArr = (bundle.espn as Array<{ payload?: { events?: Array<Record<string, unknown>> } }>) || [];
      for (const entry of espnArr) {
        for (const ev of entry?.payload?.events || []) {
          const id = `espn-${String(ev.id || '')}`;
          const comps = (ev.competitions as Array<Record<string, unknown>>) || [];
          const stType = ((comps[0]?.status as Record<string, unknown>)?.type as Record<string, unknown>) || {};
          if (String(stType.state || '').toLowerCase() === 'post') {
            finishedMatchIds.add(id);
          }
        }
      }
      const apif = (bundle.apifootball as {
        liveFixtures?: Array<Record<string, unknown>>;
        todayFixtures?: Array<Record<string, unknown>>;
        liveOdds?: Array<Record<string, unknown>>;
      }) || {};
      for (const item of [...(apif.liveFixtures || []), ...(apif.todayFixtures || [])]) {
        const fx = (item.fixture as Record<string, unknown>) || {};
        const shortSt = String(((fx.status as Record<string, unknown>)?.short) || '').toUpperCase();
        if (['FT', 'AET', 'PEN', 'CANC', 'ABD'].includes(shortSt)) {
          finishedMatchIds.add(`apif-${String(fx.id || '')}`);
        }
      }
      for (const lo of apif.liveOdds || []) {
        if (lo.stopped || lo.blocked) {
          suspendedMatchIds.add(`apif-${String(lo.fixtureId || '')}`);
        }
      }
    }

    for (const sel of cleanSelections) {
      if (frozenMatches.has(sel.matchId) || suspendedMatchIds.has(sel.matchId) || frozenMarkets.has(sel.marketName.toUpperCase())) {
        res.status(409).json({ error: `Soko la "${sel.matchLabel}" limesimamishwa (suspended).` });
        return;
      }
      if (finishedMatchIds.has(sel.matchId)) {
        res.status(409).json({ error: `Mechi "${sel.matchLabel}" tayari imemalizika.` });
        return;
      }
      const clientExpectedPrice = body.clientExpectedPrices && typeof body.clientExpectedPrices === 'object'
        ? Number((body.clientExpectedPrices as Record<string, unknown>)[sel.oddId])
        : sel.price;
      if (Number.isFinite(clientExpectedPrice) && Math.abs(sel.price - clientExpectedPrice) >= 0.01) {
        if (oddsChangePref === 'ask') {
          res.status(409).json({
            error: 'Odds zimebadilika. Thibitisha odds mpya kabla ya kuweka dau.',
            code: 'ODDS_CHANGED',
            updatedSelections: cleanSelections,
          });
          return;
        }
        if (oddsChangePref === 'higher' && sel.price < clientExpectedPrice) {
          res.status(409).json({
            error: 'Odds zimeshuka chini ya chaguo lako.',
            code: 'ODDS_DROPPED',
            updatedSelections: cleanSelections,
          });
          return;
        }
      }
    }

    const country = String(snap.country || 'US').toUpperCase();
    const countrySpec = getCountryByCode(country);
    const userCurrency = String(snap.currency || countrySpec.currency || 'USD').toUpperCase();
    const presetLimits = DEFAULT_COUNTRY_LIMITS[countrySpec.code];
    const betLimits =
      presetLimits && userCurrency === countrySpec.currency
        ? presetLimits
        : CurrencyConverter.limitsForCurrency(userCurrency);
    const minBet = betLimits.minBet;
    const maxBet = betLimits.maxBet;
    const wallet = (snap.wallet as Record<string, unknown>) || { balance: 0 };
    const vouchers = Array.isArray(snap.vouchers) ? (snap.vouchers as Array<Record<string, unknown>>) : [];

    let freeBetAmount = 0;
    let effectiveStake = stake;
    let matchedVoucher: Record<string, unknown> | undefined;

    if (voucherId) {
      matchedVoucher = vouchers.find((v) => v.id === voucherId && !v.used);
      if (!matchedVoucher) {
        res.status(400).json({ error: 'Free Bet haipatikani tena' });
        return;
      }
      if (cleanSelections.length < Number(matchedVoucher.minLegs || 1)) {
        res.status(400).json({ error: `Free Bet inahitaji angalau mechi ${matchedVoucher.minLegs}` });
        return;
      }
      freeBetAmount = Number(matchedVoucher.amount || 0);
      effectiveStake = freeBetAmount;
    } else {
      if (!Number.isFinite(stake) || stake < minBet || stake > maxBet) {
        res.status(400).json({ error: `Dau lazima liwe kati ya ${minBet} na ${maxBet}` });
        return;
      }
      const curBalance = Number(wallet.balance || 0);
      if (stake > curBalance) {
        res.status(400).json({ error: 'Salio halitoshi' });
        return;
      }
    }

    // Recompute payout strictly on the server
    const payout =
      betMode === BetMode.SYSTEM && systemK != null
        ? SystemBetCalculator.calculateSystemPayout(effectiveStake, cleanSelections, systemK, DEFAULT_PAYOUT_CONFIG)
        : PayoutCalculator.calculatePayout(
            effectiveStake,
            cleanSelections,
            DEFAULT_PAYOUT_CONFIG,
            betMode === BetMode.BET_BUILDER,
            freeBetAmount
          );

    if (matchedVoucher) {
      matchedVoucher.used = true;
      matchedVoucher.usedAt = new Date().toISOString();
    } else {
      wallet.balance = Math.round((Number(wallet.balance || 0) - effectiveStake) * 100) / 100;
      snap.wallet = wallet;
    }

    const prefix = TicketCodeHelper.countryPrefix(country);
    const betCode = TicketCodeHelper.generateTicketId();
    const verificationCode = TicketCodeHelper.buildVerificationCode(prefix, betCode);
    const nowIso = new Date().toISOString();

    const legs: BetLeg[] = cleanSelections.map((s) => ({
      id: `leg-${crypto.randomBytes(5).toString('hex')}`,
      matchId: s.matchId,
      matchLabel: s.matchLabel,
      marketName: s.marketName,
      selectionLabel: s.label,
      price: s.price,
      result: 'pending',
      kickoff: s.kickoff ?? null,
    }));

    const bet: BetRow = {
      id: `bet-${crypto.randomBytes(6).toString('hex')}`,
      betCode,
      verificationCode,
      countryPrefix: prefix,
      currency: userCurrency,
      holderLabel: TicketCodeHelper.maskPhone(String(snap.phone || auth.phone)),
      status: 'pending',
      stake: effectiveStake,
      totalOdds: Math.round(payout.totalOdds * 100) / 100,
      potentialPayout: payout.rawPayout,
      bonusPct: payout.bonusPct,
      winBonus: payout.winBonus,
      taxRate: payout.taxRate,
      taxAmount: payout.tax,
      finalPayout: payout.payout,
      payout: 0,
      betMode,
      systemK,
      freeBetAmount,
      cashedOutAmount: null,
      placedAt: nowIso,
      settledAt: null,
      legs,
    };

    const betsArr = Array.isArray(snap.bets) ? (snap.bets as BetRow[]) : [];
    betsArr.unshift(bet);
    snap.bets = betsArr;
    saveServerState();

    res.json({
      ok: true,
      bet,
      newBalance: Number(wallet.balance || 0),
    });
  });

  app.get('/api/bets/verify/:code', (req, res) => {
    const clean = String(req.params.code || '').trim().toUpperCase();
    if (!clean || clean.length < 4) {
      res.status(400).json({ error: 'Weka namba sahihi ya tiketi' });
      return;
    }
    const st = loadServerState();
    for (const snap of Object.values(st.userSnapshots)) {
      const bets = Array.isArray(snap.bets) ? (snap.bets as BetRow[]) : [];
      const b = bets.find(
        (x) =>
          String(x.verificationCode || '').toUpperCase() === clean ||
          String(x.betCode || '').toUpperCase() === clean
      );
      if (b) {
        res.json({
          ok: true,
          slip: {
            ticketId: b.betCode || b.id.slice(0, 8),
            verificationCode: b.verificationCode,
            countryCode: b.countryPrefix,
            countryName: TicketCodeHelper.countryNameFromPrefix(b.countryPrefix),
            currency: b.currency || String(snap.currency || 'USD'),
            holderLabel: b.holderLabel,
            status: b.status,
            stake: b.stake,
            totalOdds: b.totalOdds,
            winBonus: b.winBonus,
            taxAmount: b.taxAmount,
            finalPayout: b.finalPayout,
            payout: b.payout,
            betMode: b.betMode,
            freeBetAmount: b.freeBetAmount,
            placedAt: b.placedAt,
            settledAt: b.settledAt,
            legs: b.legs,
          },
        });
        return;
      }
    }
    res.status(404).json({ error: 'Tiketi haijapatikana' });
  });

  app.get('/api/agent/stats', (req, res) => {
    const auth = getBearerAuth(req);
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const st = loadServerState();
    const me = st.userSnapshots[auth.uid] as Record<string, unknown> | undefined;
    const promoCode = String(me?.agentPromoCode || '').trim().toUpperCase();
    if (!promoCode) {
      res.json({ registrations: 0, depositingUsers: 0 });
      return;
    }
    const users = Object.values(st.userSnapshots);
    const regs = users.filter((u) => String(u.referredByPromo || '').toUpperCase() === promoCode);
    const depositors = regs.filter((u) =>
      Array.isArray(u.statements) && u.statements.some((s) => (s as Record<string, unknown>).type === 'deposit')
    );
    res.json({ registrations: regs.length, depositingUsers: depositors.length });
  });

  // --- Server-Side Booking Codes (Share & Load without login) ---
  app.post('/api/booking/create', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const selections = Array.isArray(body.selections) ? body.selections.slice(0, 30) : [];
    const stake = Math.max(0, Number(body.stake || 0));
    if (selections.length === 0) {
      res.status(400).json({ error: 'Mkeka hauna chaguo' });
      return;
    }
    const requested = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const code = requested || TicketCodeHelper.generateTicketId();
    const st = loadServerState();
    if (!st.bookingCodes) st.bookingCodes = {};
    st.bookingCodes[code] = {
      code,
      stake,
      selections,
      createdAt: new Date().toISOString(),
    };
    saveServerState();
    res.json({ ok: true, code });
  });

  app.get('/api/booking/:code', (req, res) => {
    const clean = String(req.params.code || '').trim().toUpperCase().replace('WINPARI:BOOK:', '');
    const st = loadServerState();
    const booking = st.bookingCodes?.[clean];
    if (!booking) {
      res.status(404).json({ error: 'Booking code haijapatikana' });
      return;
    }
    res.json({ ok: true, booking });
  });

  // --- Abliner Payment Gateway Integration (USSD Push for TZ/UG, Mastercard for all countries) ---
  const ABLINER_BASE_URL = 'https://abliner.net/api/v1';

  const buildAblinerHeaders = (rawBody: string, idempotencyKey?: string): Record<string, string> => {
    const apiKey = cleanEnvKey('ABLINER_API_KEY');
    const secret = cleanEnvKey('ABLINER_WEBHOOK_SECRET');
    const ts = String(Math.floor(Date.now() / 1000));
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-abliner-timestamp': ts,
    };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    if (secret) {
      headers['x-abliner-signature'] = crypto
        .createHmac('sha256', secret)
        .update(`${ts}.${rawBody}`)
        .digest('hex');
    }
    return headers;
  };

  const validateSafeHttpsUrl = (rawUrl: unknown): string | null => {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return null;
      return parsed.href.slice(0, 1024);
    } catch {
      return null;
    }
  };

  const verifyAblinerWebhookSignature = (req: Request): boolean => {
    const secret = cleanEnvKey('ABLINER_WEBHOOK_SECRET');
    if (!secret) return false;
    const tsHeader = String(req.headers['x-abliner-timestamp'] || '').trim();
    const sigHeader = String(req.headers['x-abliner-signature'] || '').trim().toLowerCase();
    if (!tsHeader || !sigHeader || !/^[a-f0-9]{64}$/.test(sigHeader)) return false;

    const tsSec = Number(tsHeader);
    if (!Number.isFinite(tsSec) || Math.abs(Math.floor(Date.now() / 1000) - tsSec) > 300) {
      return false;
    }
    const rawBody = (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body || {});
    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(`${tsHeader}.${rawBody}`)
      .digest('hex');

    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(sigHeader, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  const handleAblinerDeposit = async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawAmount = Number(body.amount || 0);
    const wholeAmount = Math.round(rawAmount);
    const countryInput = String(body.country || '').trim().toUpperCase();
    const currencyInput = String(body.currency || '').trim().toUpperCase();
    const countrySpec = countryInput
      ? getCountryByCode(countryInput)
      : getCountryByCurrency(currencyInput || 'USD');
    const effectiveCurrency =
      currencyInput && SUPPORTED_CURRENCIES.some((c) => c.code === currencyInput)
        ? currencyInput
        : countrySpec.currency;

    const requestedMethod: 'ussd' | 'card' =
      String(body.method || 'ussd').trim().toLowerCase() === 'card' ? 'card' : 'ussd';

    // Strict country enforcement: only Tanzania (TZ) & Uganda (UG) support USSD Push; all others Mastercard only
    if (requestedMethod === 'ussd' && !PaymentRouting.supportsUssdPush(countrySpec.code)) {
      res.status(400).json({
        error: `USSD Push inapatikana Tanzania na Uganda pekee. Kwa ${countrySpec.countryName}, tumia Mastercard.`,
      });
      return;
    }

    const presetLimits = DEFAULT_COUNTRY_LIMITS[countrySpec.code];
    const limits =
      presetLimits && effectiveCurrency === countrySpec.currency
        ? presetLimits
        : CurrencyConverter.limitsForCurrency(effectiveCurrency);
    if (!Number.isFinite(rawAmount) || wholeAmount < limits.minDeposit || wholeAmount > limits.maxDeposit) {
      res.status(400).json({
        error: `Kiasi kiwe kati ya ${effectiveCurrency} ${limits.minDeposit.toLocaleString()} na ${limits.maxDeposit.toLocaleString()}`,
      });
      return;
    }

    const rawPhone = String(body.phone || '');
    const normalizedPhone = CountryHelper.normalizePhoneForCountry(rawPhone, countrySpec) || rawPhone.replace(/\D/g, '');
    if (requestedMethod === 'ussd') {
      const validUssdPhone =
        countrySpec.code === 'TZ'
          ? /^255[67]\d{8}$/.test(normalizedPhone)
          : /^2567\d{8}$/.test(normalizedPhone);
      if (!validUssdPhone) {
        res.status(400).json({
          error: `Weka namba sahihi ya simu ya ${countrySpec.countryName} kwa USSD Push`,
        });
        return;
      }
    }

    const userId = String(body.userId || 'guest').slice(0, 64);
    const network =
      requestedMethod === 'card'
        ? 'Mastercard / Visa'
        : String(body.network || (countrySpec.code === 'UG' ? 'MTN / Airtel UG' : 'M-Pesa / Mixx / Airtel')).slice(0, 64);

    const txRef = `WP${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const ablinerApiKey = cleanEnvKey('ABLINER_API_KEY');
    const liveGateway = Boolean(ablinerApiKey);

    let paymentUrl: string | null = null;
    let providerRef: string | null = null;
    let providerStatus: string | null = liveGateway ? 'pending' : 'sandbox_pending';

    if (liveGateway) {
      try {
        const ablinerPayload: Record<string, unknown> = {
          amount: wholeAmount,
          method: requestedMethod === 'card' ? 'card' : 'mobile',
          currency: effectiveCurrency,
          reference: txRef,
        };
        if (requestedMethod === 'ussd') {
          ablinerPayload.phone = normalizedPhone;
        }
        const rawPayload = JSON.stringify(ablinerPayload);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        try {
          const ablinerRes = await fetch(`${ABLINER_BASE_URL}/deposits`, {
            method: 'POST',
            headers: buildAblinerHeaders(rawPayload, txRef),
            body: rawPayload,
            signal: controller.signal,
          });
          const ablinerJson = (await ablinerRes.json().catch(() => ({}))) as Record<string, unknown>;
          if (!ablinerRes.ok) {
            const msg = String(ablinerJson.message || ablinerJson.error || `Abliner HTTP ${ablinerRes.status}`);
            res.status(502).json({ error: msg });
            return;
          }
          const dataObj = ((ablinerJson.data as Record<string, unknown>) || ablinerJson) as Record<string, unknown>;
          providerRef = dataObj.id ? String(dataObj.id) : null;
          providerStatus = dataObj.status ? String(dataObj.status) : 'pending';
          paymentUrl = validateSafeHttpsUrl(dataObj.payment_url);
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? `Abliner gateway error: ${err.message}` : 'Abliner gateway unavailable',
        });
        return;
      }
    }

    const st = loadServerState();
    const intent: typeof st.paymentIntents[number] = {
      txRef,
      userId,
      phone: normalizedPhone,
      amount: wholeAmount,
      country: countrySpec.code,
      currency: effectiveCurrency,
      method: requestedMethod,
      gateway: 'ABLINER',
      network,
      status: 'pending',
      paymentUrl,
      providerRef,
      providerStatus,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    st.paymentIntents.unshift(intent);
    if (st.paymentIntents.length > 200) st.paymentIntents.length = 200;
    saveServerState();

    res.json({ ok: true, intent, liveGateway });
  };

  app.post('/api/payments/deposit', handleAblinerDeposit);
  app.post('/api/payments/stk-push', handleAblinerDeposit);

  app.post('/api/payments/webhook', (req, res) => {
    const hasSecret = Boolean(cleanEnvKey('ABLINER_WEBHOOK_SECRET'));
    const liveGateway = Boolean(cleanEnvKey('ABLINER_API_KEY'));
    const isProd = process.env.NODE_ENV === 'production';

    if (hasSecret) {
      if (!verifyAblinerWebhookSignature(req)) {
        res.status(401).json({ error: 'Invalid Abliner webhook signature' });
        return;
      }
    } else if (liveGateway || isProd) {
      res.status(401).json({ error: 'ABLINER_WEBHOOK_SECRET required for payment webhook confirmation' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const dataObj = (body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : {}) as Record<string, unknown>;
    const txRef = String(body.txRef || dataObj.reference || '').trim();
    const providerId = String(dataObj.id || body.id || '').trim();
    const eventName = String(body.event || '').toLowerCase();
    const rawStatus = String(body.status || dataObj.status || (eventName.includes('fail') ? 'failed' : 'completed')).toLowerCase();

    const st = loadServerState();
    const intent = st.paymentIntents.find(
      (p) => (txRef && p.txRef === txRef) || (providerId && p.providerRef === providerId)
    );
    if (!intent) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const nextStatus: 'completed' | 'failed' =
      rawStatus === 'failed' || rawStatus === 'cancelled' || eventName === 'transaction.failed'
        ? 'failed'
        : 'completed';

    intent.status = nextStatus;
    intent.providerStatus = rawStatus;
    intent.completedAt = new Date().toISOString();
    saveServerState();
    res.json({ ok: true, intent });
  });

  app.get('/api/payments/status/:txRef', async (req, res) => {
    const st = loadServerState();
    const intent = st.paymentIntents.find((p) => p.txRef === req.params.txRef);
    if (!intent) {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    const liveGateway = Boolean(cleanEnvKey('ABLINER_API_KEY'));
    if (intent.status === 'pending' && liveGateway && intent.providerRef) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const ablinerRes = await fetch(`${ABLINER_BASE_URL}/transactions?limit=25`, {
            headers: buildAblinerHeaders(''),
            signal: controller.signal,
          });
          if (ablinerRes.ok) {
            const payload = (await ablinerRes.json()) as { data?: Array<Record<string, unknown>> };
            const match = (payload.data || []).find(
              (tx) => String(tx.id || '') === intent.providerRef || String(tx.reference || '') === intent.txRef
            );
            if (match) {
              const stStr = String(match.status || '').toLowerCase();
              intent.providerStatus = stStr;
              if (stStr === 'completed' || stStr === 'success' || stStr === 'paid') {
                intent.status = 'completed';
                intent.completedAt = new Date().toISOString();
                saveServerState();
              } else if (stStr === 'failed' || stStr === 'cancelled') {
                intent.status = 'failed';
                intent.completedAt = new Date().toISOString();
                saveServerState();
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // ignore transient Abliner poll failure
      }
    }

    res.json({ intent, liveGateway });
  });

  // --- Jackpot Pool Submissions & Real Winner Leaderboard ---
  app.get('/api/jackpot/entries', (_req, res) => {
    const st = loadServerState();
    res.json({ entries: st.jackpotSubmissions.slice(0, 30) });
  });

  app.get('/api/jackpot/leaderboard', (_req, res) => {
    res.json({ leaderboard: computeRealLeaderboard() });
  });

  app.post('/api/jackpot/submit', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const userId = String(body.userId || 'guest');
    const phoneMask = String(body.phoneMask || 'WinPari Player');
    const poolId = String(body.poolId || 'jp-13');
    const stake = Number(body.stake || 1000);
    const picks = (body.picks || {}) as Record<string, string>;
    if (Object.keys(picks).length < 5) {
      res.status(400).json({ error: 'Chagua mechi zote za Jackpot kwanza' });
      return;
    }
    const st = loadServerState();
    const entry = {
      id: `jp-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId,
      phoneMask,
      poolId,
      picks,
      stake,
      createdAt: new Date().toISOString(),
    };
    st.jackpotSubmissions.unshift(entry);
    if (st.jackpotSubmissions.length > 200) st.jackpotSubmissions.length = 200;
    saveServerState();
    res.json({ ok: true, entry });
  });

  // --- Support Ticketing (#48) ---
  app.get('/api/support/tickets', (req, res) => {
    const auth = getBearerAuth(req);
    const st = loadServerState();
    if (auth && isAdminAuth(auth) && req.query.all === '1') {
      res.json({ tickets: st.supportTickets });
      return;
    }
    const uid = auth?.uid || String(req.query.userId || '');
    const tickets = st.supportTickets.filter((t) => !uid || t.userId === uid);
    res.json({ tickets: tickets.slice(0, 30) });
  });

  app.post('/api/support/tickets', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const subject = String(body.subject || '').trim().slice(0, 120);
    const category = String(body.category || 'general').slice(0, 40);
    const message = String(body.message || '').trim().slice(0, 600);
    const userId = String(body.userId || 'guest');
    const userPhone = String(body.userPhone || 'Guest');
    if (!subject || !message) {
      res.status(400).json({ error: 'Jaza kichwa cha habari na ujumbe' });
      return;
    }
    const now = new Date().toISOString();
    const st = loadServerState();
    const ticket = {
      id: `SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      userId,
      userPhone,
      subject,
      category,
      status: 'open' as const,
      messages: [{ sender: 'user' as const, text: message, createdAt: now }],
      createdAt: now,
      updatedAt: now,
    };
    st.supportTickets.unshift(ticket);
    if (st.supportTickets.length > 200) st.supportTickets.length = 200;
    saveServerState();
    res.json({ ok: true, ticket });
  });

  app.post('/api/support/tickets/:id/reply', (req, res) => {
    const auth = getBearerAuth(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const text = String(body.message || '').trim().slice(0, 600);
    const sender = auth && isAdminAuth(auth) && body.asAgent ? 'agent' : 'user';
    if (!text) {
      res.status(400).json({ error: 'Andika jibu' });
      return;
    }
    const st = loadServerState();
    const ticket = st.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const now = new Date().toISOString();
    ticket.messages.push({ sender, text, createdAt: now });
    if (sender === 'agent') ticket.status = body.close ? 'closed' : 'answered';
    ticket.updatedAt = now;
    saveServerState();
    res.json({ ok: true, ticket });
  });

  // --- Admin Controls, Announcements, Risk Insights & Audit (#41, #42, #43, #45, #46, #49) ---
  app.get('/api/sportsbook/announcements', (_req, res) => {
    const st = loadServerState();
    const now = Date.now();
    const active = st.announcements.filter((a) => {
      if (!a.active) return false;
      const s = Date.parse(a.startsAt);
      const e = Date.parse(a.endsAt);
      return (Number.isNaN(s) || s <= now) && (Number.isNaN(e) || e >= now);
    });
    res.json({ announcements: active, all: st.announcements });
  });

  app.get('/api/admin/insights', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const st = loadServerState();
    res.json({
      insights: computeAdminInsights(),
      controls: st.controls,
      announcements: st.announcements,
      supportTickets: st.supportTickets.slice(0, 40),
    });
  });

  app.get('/api/admin/users', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const st = loadServerState();
    const users = Object.values(st.userSnapshots).map((snap) => {
      const wallet = (snap.wallet as Record<string, unknown> | undefined) || {};
      const vouchers = Array.isArray(snap.vouchers) ? (snap.vouchers as Array<Record<string, unknown>>) : [];
      const bets = Array.isArray(snap.bets) ? snap.bets : [];
      return {
        userId: String(snap.id || ''),
        phone: String(snap.phone || ''),
        country: String(snap.country || 'US'),
        currency: String(snap.currency || wallet.currency || 'USD').toUpperCase(),
        balance: Number(wallet.balance || 0),
        bonusBalance: Number(wallet.bonusBalance || 0),
        activeVouchers: vouchers.filter((v) => !v.used).length,
        betsCount: bets.length,
        createdAt: String(snap.createdAt || ''),
      };
    });
    res.json({ users });
  });

  app.post('/api/admin/grant-bonus', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const targetUserId = String(body.userId || '').trim();
    const rawPhone = String(body.phone || '').replace(/\D/g, '');
    const grantType = String(body.grantType || 'freebet') === 'bonus_cash' ? 'bonus_cash' : 'freebet';
    const rawAmount = Number(body.amount || 0);
    const inputCurrency = String(body.currency || 'USD').trim().toUpperCase();
    const validDays = Math.max(1, Math.min(90, Math.round(Number(body.validDays || 7))));
    const minOdds = Math.max(1.01, Math.min(20, Number(body.minOdds || 1.4)));
    const minLegs = Math.max(1, Math.min(20, Math.round(Number(body.minLegs || 2))));
    const rolloverMultiple = Math.max(1, Math.min(20, Math.round(Number(body.rolloverMultiple || 5))));
    const title = String(body.title || (grantType === 'freebet' ? 'Official Free Bet Grant' : 'Official Bonus Cash')).trim().slice(0, 80);
    const reason = String(body.reason || 'Admin promotional reward').trim().slice(0, 140);

    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      res.status(400).json({ error: 'Weka kiasi sahihi cha zawadi (> 0)' });
      return;
    }

    const st = loadServerState();
    const target =
      (targetUserId ? st.userSnapshots[targetUserId] : undefined) ??
      Object.values(st.userSnapshots).find((s) => {
        const p = String(s.phone || '').replace(/\D/g, '');
        return rawPhone && (p === rawPhone || (rawPhone.length >= 8 && p.endsWith(rawPhone.slice(-8))));
      });

    if (!target || typeof target !== 'object') {
      res.status(404).json({ error: 'Mtumiaji hajapatikana kwenye seva. Hakikisha amesajiliwa.' });
      return;
    }

    const targetCurr = String(target.currency || (target.wallet as Record<string, unknown> | undefined)?.currency || 'USD').toUpperCase();
    const convertedAmount =
      inputCurrency === targetCurr
        ? Math.round(rawAmount * 100) / 100
        : CurrencyConverter.convert(rawAmount, inputCurrency, targetCurr);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + validDays * 86_400_000).toISOString();

    const notifs = Array.isArray(target.notifications) ? (target.notifications as Array<Record<string, unknown>>) : [];
    const stmts = Array.isArray(target.statements) ? (target.statements as Array<Record<string, unknown>>) : [];
    const wallet = (target.wallet as Record<string, unknown> | undefined) || { balance: 0, bonusBalance: 0, currency: targetCurr };

    if (grantType === 'freebet') {
      const vouchers = Array.isArray(target.vouchers) ? (target.vouchers as Array<Record<string, unknown>>) : [];
      vouchers.unshift({
        id: `fb-${crypto.randomBytes(5).toString('hex')}`,
        title,
        amount: convertedAmount,
        currency: targetCurr,
        minOdds,
        minLegs,
        expiresAt,
        used: false,
        usedAt: null,
        issuedBy: 'Admin',
        reason,
      });
      target.vouchers = vouchers;
      notifs.unshift({
        id: `ntf-${crypto.randomBytes(4).toString('hex')}`,
        title: `Free Bet: ${title}`,
        body: `Umepokea Free Bet ya ${targetCurr} ${convertedAmount.toLocaleString()} (Min ${minLegs} legs @ ${minOdds.toFixed(2)}). ${reason}`,
        type: 'bonus',
        read: false,
        createdAt: nowIso,
      });
    } else {
      const prevBonus = Number(wallet.bonusBalance || 0);
      wallet.bonusBalance = Math.round((prevBonus + convertedAmount) * 100) / 100;
      target.wallet = wallet;

      const bp = Array.isArray(target.bonusProgress) ? (target.bonusProgress as Array<Record<string, unknown>>) : [];
      bp.unshift({
        id: `bp-${crypto.randomBytes(5).toString('hex')}`,
        code: 'ADMIN-GRANT',
        title,
        bonusAmount: convertedAmount,
        currency: targetCurr,
        rolloverRequired: Math.round(convertedAmount * rolloverMultiple * 100) / 100,
        rolloverCompleted: 0,
        status: 'active',
        expiresAt,
        issuedBy: 'Admin',
        reason,
      });
      target.bonusProgress = bp;

      const bal = Number(wallet.balance || 0);
      stmts.unshift({
        id: `st-${crypto.randomBytes(5).toString('hex')}`,
        type: 'bonus_credit',
        amount: convertedAmount,
        balanceBefore: bal,
        balanceAfter: bal,
        reference: 'ADMIN-BONUS',
        description: `${title} (${rolloverMultiple}x rollover) · ${reason}`,
        createdAt: nowIso,
      });
      target.statements = stmts.slice(0, 150);

      notifs.unshift({
        id: `ntf-${crypto.randomBytes(4).toString('hex')}`,
        title: `Bonus Cash: ${title}`,
        body: `Umepokea ${targetCurr} ${convertedAmount.toLocaleString()} kwenye Bonus Balance (${rolloverMultiple}x rollover). ${reason}`,
        type: 'bonus',
        read: false,
        createdAt: nowIso,
      });
    }

    target.notifications = notifs.slice(0, 60);
    saveServerState();

    res.json({
      ok: true,
      grantType,
      grantedAmount: convertedAmount,
      targetCurrency: targetCurr,
      targetPhone: String(target.phone || ''),
      targetUserId: String(target.id || ''),
    });
  });

  app.post('/api/admin/controls', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const st = loadServerState();
    if (Array.isArray(body.frozenMatchIds)) st.controls.frozenMatchIds = body.frozenMatchIds.map(String);
    if (Array.isArray(body.frozenMarkets)) st.controls.frozenMarkets = body.frozenMarkets.map(String);
    if (body.leagueMarginsPct && typeof body.leagueMarginsPct === 'object') {
      st.controls.leagueMarginsPct = body.leagueMarginsPct as Record<string, number>;
    }
    if (body.instantWithdrawLimitTzs != null) {
      st.controls.instantWithdrawLimitTzs = Math.max(0, Number(body.instantWithdrawLimitTzs) || 50_000);
    }
    saveServerState();
    res.json({ ok: true, controls: st.controls });
  });

  app.post('/api/admin/announcements', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const st = loadServerState();
    const textSw = String(body.textSw || '').trim();
    const textEn = String(body.textEn || textSw).trim();
    if (!textSw) {
      res.status(400).json({ error: 'Tangazo haliwezi kuwa tupu' });
      return;
    }
    const ann = {
      id: `ann-${Date.now().toString(36)}`,
      textSw,
      textEn,
      startsAt: String(body.startsAt || new Date().toISOString()),
      endsAt: String(body.endsAt || new Date(Date.now() + 7 * 86_400_000).toISOString()),
      active: true,
    };
    st.announcements.unshift(ann);
    saveServerState();
    res.json({ ok: true, announcement: ann, announcements: st.announcements });
  });

  app.post('/api/admin/settlement-audit', (req, res) => {
    const auth = getBearerAuth(req);
    if (!isAdminAuth(auth)) {
      res.status(403).json({ error: 'Ruhusa ya Admin pekee' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const st = loadServerState();
    st.settlementAudit.unshift({
      id: `set-${crypto.randomBytes(4).toString('hex')}`,
      matchId: String(body.matchId || ''),
      matchLabel: String(body.matchLabel || 'Match'),
      score: String(body.score || '0-0'),
      betsSettled: Number(body.betsSettled || 0),
      source: 'manual',
      settledAt: new Date().toISOString(),
    });
    if (st.settlementAudit.length > 60) st.settlementAudit.length = 60;
    saveServerState();
    res.json({ ok: true, settlementAudit: st.settlementAudit });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`WinPari server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WinPari server:', err);
  process.exit(1);
});
