import { resolveFootballLogoUrl } from './footballLogos';
import { MatchTimeFormatter } from '../domain/businessLogic';
import { type League, type Market, type MatchEvent, type MatchRow, type MatchStats, type Odd } from '../domain/types';

function formatClockSeconds(rawSec: number): string | null {
  if (!Number.isFinite(rawSec) || rawSec < 0) return null;
  const s = Math.floor(rawSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clampOdds(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 1.0) return 1.85;
  return round2(Math.min(Math.max(raw, 1.01), 120));
}

function americanToDecimal(american: number): number {
  if (!Number.isFinite(american) || american === 0) return 1.91;
  if (american > 0) return clampOdds(1 + american / 100);
  return clampOdds(1 + 100 / Math.abs(american));
}

function normalizeOdd(val: unknown): number {
  if (typeof val === 'number') {
    if (val >= 100 || val <= -100) return americanToDecimal(val);
    return clampOdds(val);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim().toUpperCase();
    if (!trimmed) return 1.9;
    if (trimmed === 'EVEN' || trimmed === 'EV' || trimmed === 'PK') return 2.0;
    const n = Number.parseFloat(trimmed.replace('+', ''));
    if (Number.isFinite(n)) return normalizeOdd(n);
  }
  return 1.9;
}

function normalizeSportSlug(raw: unknown): { slug: string; name: string } {
  const s = String(raw || 'football').toLowerCase();
  if (s.includes('basket') || s === 'nba' || s === 'ncaab') return { slug: 'basketball', name: 'Basketball' };
  if (s.includes('table_tennis') || s.includes('table tennis')) return { slug: 'tennis', name: 'Table Tennis' };
  if (s.includes('tennis') || s === 'atp' || s === 'wta') return { slug: 'tennis', name: 'Tennis' };
  if (s.includes('hockey') || s === 'nhl') return { slug: 'hockey', name: 'Ice Hockey' };
  if (s.includes('cricket')) return { slug: 'cricket', name: 'Cricket' };
  if (s.includes('volley')) return { slug: 'volleyball', name: 'Volleyball' };
  if (s.includes('handball')) return { slug: 'handball', name: 'Handball' };
  if (s.includes('rugby')) return { slug: 'rugby', name: 'Rugby' };
  if (s.includes('baseball') || s === 'mlb') return { slug: 'baseball', name: 'Baseball' };
  if (s.includes('american') || s === 'nfl') return { slug: 'american_football', name: 'American Football' };
  if (s.includes('badminton')) return { slug: 'tennis', name: 'Badminton' };
  if (s.includes('efoot') || s.includes('esoccer') || s.includes('e-soccer') || s.includes('esport')) {
    return { slug: 'efootball', name: 'eFootball' };
  }
  return { slug: 'football', name: 'Football' };
}

function normalizeTeamKey(home: string, away: string): string {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
  return `${clean(home)}__${clean(away)}`;
}

function parseScorePair(scoreRaw: unknown): { homeScore: number; awayScore: number } {
  if (typeof scoreRaw !== 'string' || !scoreRaw.trim()) return { homeScore: 0, awayScore: 0 };
  // Standard "2-1" score format (home-away)
  const m = scoreRaw.match(/(\d+)\s*[-:]\s*(\d+)/);
  if (m) {
    return {
      homeScore: Number.parseInt(m[1], 10) || 0,
      awayScore: Number.parseInt(m[2], 10) || 0,
    };
  }
  return { homeScore: 0, awayScore: 0 };
}

const COUNTRY_ALIAS_MAP: Record<string, string> = {
  uk: 'England',
  'united kingdom': 'England',
  gb: 'Great Britain',
  'great britain': 'Great Britain',
  'united states': 'USA',
  us: 'USA',
  usa: 'USA',
  'turkiye': 'Turkey',
  'türkiye': 'Turkey',
  'korea republic': 'South Korea',
  'china pr': 'China',
  'chinese taipei': 'Taiwan',
  'ivory coast': "Cote d'Ivoire",
  "cote d'ivoire": "Cote d'Ivoire",
  'united arab emirates': 'UAE',
  uae: 'UAE',
  czechia: 'Czechia',
  'czech republic': 'Czechia',
  bih: 'Bosnia & Herzegovina',
  'bosnia and herzegovina': 'Bosnia & Herzegovina',
  'the americas': 'Americas',
  'the asian tournament': 'Asia',
};

const KNOWN_NATIONS = new Set<string>([
  'africa', 'algeria', 'americas', 'argentina', 'asia', 'australia', 'austria',
  'belgium', 'bolivia', 'bosnia & herzegovina', 'brazil', 'cambodia', 'chile',
  'china', 'colombia', "cote d'ivoire", 'croatia', 'cyprus', 'czechia',
  'denmark', 'dominican republic', 'ecuador', 'egypt', 'el salvador',
  'england', 'esports', 'europe', 'finland', 'france', 'germany', 'ghana',
  'great britain', 'greece', 'hong kong', 'hungary', 'india', 'indonesia',
  'international', 'ireland', 'israel', 'italy', 'japan', 'kenya', 'lebanon',
  'lithuania', 'malaysia', 'malta', 'mexico', 'morocco', 'myanmar',
  'netherlands', 'new zealand', 'nigeria', 'north macedonia', 'norway',
  'pakistan', 'paraguay', 'peru', 'philippines', 'poland', 'portugal',
  'romania', 'saudi arabia', 'scotland', 'serbia', 'singapore', 'slovakia',
  'south africa', 'south america', 'south korea', 'spain', 'sweden',
  'switzerland', 'taiwan', 'tanzania', 'thailand', 'tunisia', 'turkey', 'uae',
  'uganda', 'ukraine', 'uruguay', 'usa', 'vietnam',
]);

const LEAGUE_TO_COUNTRY_HINTS: Array<[RegExp, string]> = [
  [/\besoccer\b|\bebasketball\b|\be-?sport|\bh2h gg league\b/i, 'eSports'],
  [/\btanzania\b|\bligi kuu\b|\bnbc premier\b/i, 'Tanzania'],
  [/\bkenya\b|\bfkf\b/i, 'Kenya'],
  [/\buganda\b/i, 'Uganda'],
  [/\bnigeria\b|\bnpfl\b/i, 'Nigeria'],
  [/\bghana\b/i, 'Ghana'],
  [/\bsouth africa\b|\bbetway premiership\b|\bpsl\b/i, 'South Africa'],
  [/\begypt\b/i, 'Egypt'],
  [/\bmorocco\b|\bbotola\b/i, 'Morocco'],
  [/\balgeria\b/i, 'Algeria'],
  [/\btunisia\b|\bmonastir\b/i, 'Tunisia'],
  [/\bivory coast\b|\bcote d'ivoire\b/i, "Cote d'Ivoire"],
  [/\bcaf\b|\bafcon\b|\bafrica\b/i, 'Africa'],
  [/\bengland\b|\bepl\b|\benglish premier\b|\befl\b|\bfa cup\b|\bleague one\b|\bleague two\b/i, 'England'],
  [/\bgreat britain\b|\bslb\b/i, 'Great Britain'],
  [/\bspain\b|\blaliga\b|\bla liga\b|\bcopa del rey\b|\bsegunda\b|\bbarcelona\b|\bmadrid\b/i, 'Spain'],
  [/\bitaly\b|\bserie a\b|\bserie b\b|\bcoppa italia\b|\bguanzate\b/i, 'Italy'],
  [/\bgermany\b|\bbundesliga\b|\bdfb\b/i, 'Germany'],
  [/\bfrance\b|\bligue 1\b|\bligue 2\b|\bcoupe de france\b|\blimoges\b/i, 'France'],
  [/\bnetherlands\b|\beredivisie\b|\beerste divisie\b/i, 'Netherlands'],
  [/\bportugal\b|\bprimeira liga\b/i, 'Portugal'],
  [/\bturkey\b|\bturkiye\b|\btürkiye\b|\bsuper lig\b|\bsüper lig\b|\bantalya\b/i, 'Turkey'],
  [/\bbelgium\b|\bjupiler\b|\bbelgian pro\b/i, 'Belgium'],
  [/\bscotland\b|\bscottish\b/i, 'Scotland'],
  [/\bpoland\b|\bekstraklasa\b/i, 'Poland'],
  [/\bgreece\b/i, 'Greece'],
  [/\bswitzerland\b/i, 'Switzerland'],
  [/\baustria\b/i, 'Austria'],
  [/\bdenmark\b|\bsuperliga\b|\bcopenhagen\b/i, 'Denmark'],
  [/\bsweden\b|\ballsvenskan\b/i, 'Sweden'],
  [/\bnorway\b|\beliteserien\b/i, 'Norway'],
  [/\bfinland\b|\bkorisliiga/i, 'Finland'],
  [/\bczechia\b|\bczech\b|\bzbl\b/i, 'Czechia'],
  [/\bcroatia\b/i, 'Croatia'],
  [/\bserbia\b|\b1zls\b/i, 'Serbia'],
  [/\bromania\b|\bliga ii\b/i, 'Romania'],
  [/\blithuania\b|\blkl\b/i, 'Lithuania'],
  [/\bukraine\b|\bfbu superleague\b/i, 'Ukraine'],
  [/\bcyprus\b/i, 'Cyprus'],
  [/\bhungary\b/i, 'Hungary'],
  [/\bslovakia\b|\btrnava\b/i, 'Slovakia'],
  [/\bbih league\b|\bbosnia\b/i, 'Bosnia & Herzegovina'],
  [/\bnorth macedonia\b/i, 'North Macedonia'],
  [/\bmalta\b/i, 'Malta'],
  [/\badriatic league\b|\bbnxt\b|\blatvia-estonia\b|\bbaltic wbbl\b|\buefa\b|\bchampions league\b|\beuropa league\b|\bconference league\b|\beuroleague\b/i, 'Europe'],
  [/\bbrazil\b|\bbrasileirao\b|\bpaulista\b|\bcarioca\b|\bblumenau\b|\brio de janeiro\b|\bmogi das cruzes\b/i, 'Brazil'],
  [/\bargentina\b|\bliga profesional\b/i, 'Argentina'],
  [/\bmexico\b|\bliga mx\b/i, 'Mexico'],
  [/\bcolombia\b|\bdimayor\b/i, 'Colombia'],
  [/\bchile\b|\bsantiago\b/i, 'Chile'],
  [/\bperu\b|\blima\b/i, 'Peru'],
  [/\bbolivia\b|\bla paz\b/i, 'Bolivia'],
  [/\bpunta cana\b|\bdominican/i, 'Dominican Republic'],
  [/\bel salvador\b|\bfesabal\b/i, 'El Salvador'],
  [/\blibertadores\b|\bsudamericana\b|\bconmebol\b|\bthe americas\b/i, 'South America'],
  [/\bmls\b|\bnba\b|\bwnba\b|\bnhl\b|\bnfl\b|\bmlb\b|\bncaa\b|\busa\b|\bnewport beach\b|\bnashville\b|\bfort worth\b|\bsan diego\b|\bweston\b/i, 'USA'],
  [/\bsaudi\b|\broshn\b/i, 'Saudi Arabia'],
  [/\bjapan\b|\bj1 league\b|\bj-league\b/i, 'Japan'],
  [/\bchina\b|\bcba\b|\bcsl\b/i, 'China'],
  [/\bhong kong\b/i, 'Hong Kong'],
  [/\bchinese taipei\b|\btaiwan\b|\btpvl\b|\btpbl\b|\buba\b/i, 'Taiwan'],
  [/\bindonesia\b|\bnusantara\b/i, 'Indonesia'],
  [/\bthailand\b|\bnonthaburi\b/i, 'Thailand'],
  [/\bcambodia\b/i, 'Cambodia'],
  [/\bsingapore\b/i, 'Singapore'],
  [/\bmyanmar\b/i, 'Myanmar'],
  [/\bvietnam\b|\bv-league\b/i, 'Vietnam'],
  [/\bmalaysia\b|\bmaba\b/i, 'Malaysia'],
  [/\bphilippines\b|\buaap\b/i, 'Philippines'],
  [/\bpakistan\b/i, 'Pakistan'],
  [/\bunited arab emirates\b|\buae\b/i, 'UAE'],
  [/\blebanon\b/i, 'Lebanon'],
  [/\bisrael\b/i, 'Israel'],
  [/\baustralia\b|\ba-league\b|\bmelbourne\b/i, 'Australia'],
  [/\bnew zealand\b|\btauranga\b/i, 'New Zealand'],
  [/\bindia\b|\bipl\b|\bindian super league\b/i, 'India'],
  [/\basian tournament\b/i, 'Asia'],
  [/\batp\b|\bwta\b|\bgrand slam\b|\bfriendly\b|\bfifa\b|\bicc\b/i, 'International'],
];

const TOURNAMENT_TOKEN_RE =
  /\b(league|liga|division|div\.?|cup|challenger|utr pro|wta|atp|m15|m25|w15|w35|w50|padel|4x5|qual|women|u21|u20|u19|bsl|tbl|tb2l|nbl|zbl|lkl|uba|cba|tpbl|slb|flb|fbu|t20|md|world|international|friendly)\b/i;

function inferCountryFromLeague(leagueName: string, rawCountry?: string | null): string {
  const cleaned = String(rawCountry || '').trim();
  const lower = cleaned.toLowerCase();
  const mappedAlias = COUNTRY_ALIAS_MAP[lower];
  if (mappedAlias) return mappedAlias;
  if (KNOWN_NATIONS.has(lower)) {
    return cleaned;
  }

  const combined = `${leagueName} ${cleaned}`;
  for (const [re, nation] of LEAGUE_TO_COUNTRY_HINTS) {
    if (re.test(combined)) return nation;
  }

  if (
    cleaned &&
    lower !== 'rest of world' &&
    lower !== 'live feed' &&
    lower !== leagueName.toLowerCase() &&
    !TOURNAMENT_TOKEN_RE.test(cleaned)
  ) {
    return cleaned;
  }
  return 'International';
}

function derivedFootballExtras(
  matchId: string,
  h: number,
  d: number,
  a: number,
  ouOver?: number,
  ouUnder?: number,
  ouLine = 2.5
): Market[] {
  const dc1x = clampOdds((1 / (1 / h + 1 / d)) * 0.94);
  const dc12 = clampOdds((1 / (1 / h + 1 / a)) * 0.94);
  const dcx2 = clampOdds((1 / (1 / d + 1 / a)) * 0.94);

  const overPrice = ouOver ?? 1.86;
  const underPrice = ouUnder ?? 1.92;
  const over15 = clampOdds(Math.max(1.12, overPrice * 0.68));
  const under15 = clampOdds((1 / Math.max(0.18, 1 - 1 / over15)) * 0.92);
  const ggYes = clampOdds(overPrice * 0.96);
  const ggNo = clampOdds((1 / Math.max(0.18, 1 - 1 / ggYes)) * 0.93);
  const dnb1 = clampOdds((h / (h + a)) * (h + a) * 0.48 + 1.02);
  const dnb2 = clampOdds((a / (h + a)) * (h + a) * 0.48 + 1.02);
  const ht1 = clampOdds(h * 1.28);
  const htX = clampOdds(Math.max(1.75, d * 0.66));
  const ht2 = clampOdds(a * 1.28);
  const combo1Gg = clampOdds(h * ggYes * 0.72);
  const combo2Gg = clampOdds(a * ggYes * 0.72);
  const combo1Ng = clampOdds(h * ggNo * 0.72);

  return [
    {
      id: `${matchId}-1x2`,
      code: '1X2',
      name: '1X2',
      odds: [
        { id: `${matchId}-1`, label: '1', price: h, status: 'open' },
        { id: `${matchId}-x`, label: 'X', price: d, status: 'open' },
        { id: `${matchId}-2`, label: '2', price: a, status: 'open' },
      ],
    },
    {
      id: `${matchId}-dc`,
      code: 'DC',
      name: 'Double Chance',
      odds: [
        { id: `${matchId}-1x`, label: '1X', price: dc1x, status: 'open' },
        { id: `${matchId}-12`, label: '12', price: dc12, status: 'open' },
        { id: `${matchId}-x2`, label: 'X2', price: dcx2, status: 'open' },
      ],
    },
    {
      id: `${matchId}-ou`,
      code: `O/U ${ouLine}`,
      name: `Total Goals O/U ${ouLine}`,
      odds: [
        { id: `${matchId}-o`, label: `Over ${ouLine}`, price: overPrice, status: 'open' },
        { id: `${matchId}-u`, label: `Under ${ouLine}`, price: underPrice, status: 'open' },
      ],
    },
    {
      id: `${matchId}-ou15`,
      code: 'O/U 1.5',
      name: 'Total Goals O/U 1.5',
      odds: [
        { id: `${matchId}-o15`, label: 'Over 1.5', price: over15, status: 'open' },
        { id: `${matchId}-u15`, label: 'Under 1.5', price: under15, status: 'open' },
      ],
    },
    {
      id: `${matchId}-btts`,
      code: 'GG/NG',
      name: 'Both Teams to Score (GG/NG)',
      odds: [
        { id: `${matchId}-gg`, label: 'GG (Yes)', price: ggYes, status: 'open' },
        { id: `${matchId}-ng`, label: 'NG (No)', price: ggNo, status: 'open' },
      ],
    },
    {
      id: `${matchId}-dnb`,
      code: 'DNB',
      name: 'Draw No Bet',
      odds: [
        { id: `${matchId}-dnb1`, label: 'DNB 1', price: dnb1, status: 'open' },
        { id: `${matchId}-dnb2`, label: 'DNB 2', price: dnb2, status: 'open' },
      ],
    },
    {
      id: `${matchId}-1h`,
      code: '1H',
      name: '1st Half 1X2',
      odds: [
        { id: `${matchId}-1h-1`, label: '1H 1', price: ht1, status: 'open' },
        { id: `${matchId}-1h-x`, label: '1H X', price: htX, status: 'open' },
        { id: `${matchId}-1h-2`, label: '1H 2', price: ht2, status: 'open' },
      ],
    },
    {
      id: `${matchId}-mrbtts`,
      code: 'MR_BTTS',
      name: 'Result & Both Teams Score',
      odds: [
        { id: `${matchId}-1gg`, label: '1 & GG', price: combo1Gg, status: 'open' },
        { id: `${matchId}-2gg`, label: '2 & GG', price: combo2Gg, status: 'open' },
        { id: `${matchId}-1ng`, label: '1 & NG', price: combo1Ng, status: 'open' },
      ],
    },
  ];
}

// Parse MoviOdds payload per https://moviodds.com/doc
function parseMoviOddsPayload(payload: unknown): MatchRow[] {
  const rows: MatchRow[] = [];
  if (!payload || typeof payload !== 'object') return rows;
  const root = payload as Record<string, unknown>;
  const list = (root.matches as Array<Record<string, unknown>>) || (root.events as Array<Record<string, unknown>>) || [];
  if (!Array.isArray(list)) return rows;

  for (const obj of list) {
    if (!obj || typeof obj !== 'object') continue;
    const id = String(obj.id || obj.event_id || '');
    const homeName = String(obj.home || obj.home_team || '').trim();
    const awayName = String(obj.away || obj.away_team || '').trim();
    if (!id || !homeName || !awayName) continue;

    const sport = normalizeSportSlug(obj.sport || obj.sport_key);
    const leagueName = String(obj.league || 'International');
    const region = String(obj.region || '');
    const country = inferCountryFromLeague(leagueName, region);
    const league: League = {
      id: `movi-${leagueName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: leagueName,
      country,
      sport,
    };

    const kickoff = String(obj.kickoff_utc || obj.commence_time || new Date(Date.now() + 3_600_000).toISOString());
    const inPlay = Boolean(obj.in_play || obj.is_live);
    const { homeScore, awayScore } = parseScorePair(obj.score);
    const clockObj = (obj.clock as Record<string, unknown>) || {};
    const clockMin = typeof clockObj.min === 'number' ? clockObj.min : null;
    const clockSec = typeof clockObj.sec === 'number' ? clockObj.sec : null;
    const rawClockStr =
      typeof clockObj.clock === 'string' && clockObj.clock.trim()
        ? clockObj.clock.trim()
        : typeof clockObj.time === 'string' && clockObj.time.trim()
          ? clockObj.time.trim()
          : clockMin != null && clockSec != null
            ? `${clockMin}:${String(Math.max(0, Math.min(59, clockSec))).padStart(2, '0')}`
            : null;
    const rawPeriod = clockObj.period ?? obj.period ?? obj.quarter ?? null;

    const rawQuotes = (obj.quotes as Array<Record<string, unknown>>) || [];
    if (!Array.isArray(rawQuotes) || rawQuotes.length === 0) continue;

    // Per MoviOdds docs: once soccer/esoccer is in-play, pre-match group 40 freezes suspended; prefer in-play group 1777
    const hasInPlay1777 = inPlay && rawQuotes.some((q) => String(q.group_id) === '1777' || q.phase === 'inplay');

    const marketBuckets = new Map<string, { code: string; name: string; odds: Odd[] }>();
    const seenQuoteIds = new Set<string>();
    let hasPrimaryHandicap = false;

    for (let i = 0; i < rawQuotes.length; i++) {
      const q = rawQuotes[i];
      if (!q || typeof q !== 'object') continue;
      const gid = String(q.group_id || '');
      const gname = String(q.group_name || 'Market');

      if (hasInPlay1777 && gid === '40' && q.phase !== 'inplay') {
        continue;
      }

      const rawPrice = Number(q.odds_dec ?? q.price ?? q.odds);
      const suspended = Boolean(q.suspended);
      const rawLabelStr = String(q.label || '').trim().toLowerCase();
      // Skip placeholder/header rows with missing/zero odds (e.g., suspended "Winner" / "Total" row)
      if (
        (!Number.isFinite(rawPrice) || rawPrice <= 1.0) &&
        (suspended || rawLabelStr === 'winner' || rawLabelStr === 'total' || rawLabelStr === 'handicap (points)')
      ) {
        continue;
      }

      const selId = String(q.sel_id || i);
      const dedupKey = `${gid}|${String(q.market_id || '')}|${selId}`;
      if (seenQuoteIds.has(dedupKey)) continue;
      seenQuoteIds.add(dedupKey);

      const price = normalizeOdd(q.odds_dec ?? q.price ?? q.odds);
      const lineStr = String(q.handicap ?? '').trim();
      const lineType = String(q.line || '').trim().toLowerCase();
      const sideRaw = String(q.side || q.label || '').trim();
      const sideLower = sideRaw.toLowerCase();
      const lowerG = gname.toLowerCase();
      const isSoccerSport = sport.slug === 'football' || sport.slug === 'efootball';

      let code = 'OTHER';
      let name = gname;
      let label = String(q.n2 || q.label || q.side || `${i + 1}`);
      let customBucketKey = '';

      const isSoccer1x2Group =
        gid === '1777' ||
        lowerG.includes('full time result') ||
        lowerG.includes('fulltime result') ||
        (gid === '40' && isSoccerSport && lowerG !== 'game' && lineType !== 'handicap' && lineType !== 'total');

      if (isSoccer1x2Group) {
        code = '1X2';
        name = '1X2';
        if (q.n2 === '1' || q.n2 === 'X' || q.n2 === '2') {
          label = String(q.n2);
        } else if (label.toLowerCase().includes('draw')) {
          label = 'X';
        } else if (label === homeName) {
          label = '1';
        } else if (label === awayName) {
          label = '2';
        }
        customBucketKey = '1X2';
      } else if (
        gid === '421' ||
        gid === '981' ||
        gid === '15' ||
        lowerG.includes('match goals') ||
        lowerG.includes('goal line') ||
        lowerG.includes('over/under') ||
        sideLower === 'over' ||
        sideLower === 'under' ||
        lineType.includes('total')
      ) {
        const line = lineStr || String(q.line || '').replace(/[^0-9.]/g, '') || String(q.label || '').replace(/[^0-9.]/g, '') || 'O/U';
        code = line === 'O/U' ? 'TOTAL' : `O/U ${line}`;
        name = isSoccerSport && line !== 'O/U' ? `Total Goals O/U ${line}` : line === 'O/U' ? 'Total O/U' : `Total O/U ${line}`;
        label = sideLower.includes('over')
          ? line === 'O/U'
            ? 'Over'
            : `Over ${line}`
          : sideLower.includes('under')
            ? line === 'O/U'
              ? 'Under'
              : `Under ${line}`
            : `${sideRaw} ${line}`.trim();
        customBucketKey = code;
      } else if (gid === '10115' || gid === '30121' || lowerG.includes('double chance')) {
        code = 'DC';
        name = 'Double Chance';
        const lLower = String(q.label || '').toLowerCase();
        if (q.n2 === '1' || q.n2 === '1X' || (lLower.includes(homeName.toLowerCase()) && lLower.includes('draw'))) label = '1X';
        else if (q.n2 === '2' || q.n2 === 'X2' || (lLower.includes(awayName.toLowerCase()) && lLower.includes('draw'))) label = 'X2';
        else if (q.n2 === 'X' || q.n2 === '12' || (lLower.includes(homeName.toLowerCase()) && lLower.includes(awayName.toLowerCase()))) label = '12';
        customBucketKey = 'DC';
      } else if (lowerG.includes('match result/both teams')) {
        code = 'MR_BTTS';
        name = 'Result & Both Teams Score';
        label = `${String(q.line || '').trim()} & ${sideRaw || label}`.trim();
        customBucketKey = 'MR_BTTS';
      } else if (gid === '10561' || gid === '10565' || lowerG === 'both teams to score' || lowerG === 'both teams score') {
        code = 'GG/NG';
        name = 'Both Teams to Score (GG/NG)';
        const lLower = String(q.label || '').toLowerCase();
        label = lLower.includes('yes') ? 'GG (Yes)' : lLower.includes('no') ? 'NG (No)' : label;
        customBucketKey = 'GG/NG';
      } else if (
        (gid === '112' || gid === '1453' || gid === '96' || gid === '67' || gid === '83' || gid === '40' || gid === '186' || gid === '232' || lowerG === 'game' || lowerG.includes('to win') || lowerG.includes('moneyline')) &&
        (lineType === 'line' || lineType === 'handicap' || lineType.includes('3-way') || (lineStr && (lineStr.startsWith('+') || lineStr.startsWith('-'))))
      ) {
        const lineAbs = lineStr.replace(/^[+-]/, '') || '0';
        const flippedLine = lineStr.startsWith('+') ? `-${lineAbs}` : lineStr.startsWith('-') ? `+${lineAbs}` : lineAbs;
        const homePerspectiveLine = sideLower === awayName.toLowerCase() ? flippedLine : lineStr || '0';
        const bucketId = `HC|${gid}|${String(q.market_id || '')}|${homePerspectiveLine}`;
        const existingHc = marketBuckets.get(bucketId);
        if (existingHc) {
          code = existingHc.code;
          name = existingHc.name;
        } else {
          code = !hasPrimaryHandicap ? 'HANDICAP' : `HC ${homePerspectiveLine}`;
          hasPrimaryHandicap = true;
          name = lineStr ? `Handicap (${homePerspectiveLine})` : 'Handicap / Spread';
        }
        const teamTag =
          sideLower === homeName.toLowerCase()
            ? '1'
            : sideLower === awayName.toLowerCase()
              ? '2'
              : sideLower === 'tie' || sideLower === 'draw'
                ? 'X'
                : sideRaw || String(q.n2 || '');
        label = `${teamTag} (${lineStr || q.label || ''})`.trim();
        customBucketKey = bucketId;
      } else if (
        gid === '112' ||
        gid === '1453' ||
        gid === '96' ||
        gid === '67' ||
        gid === '83' ||
        gid === '40' ||
        gid === '186' ||
        gid === '232' ||
        lowerG === 'game' ||
        lowerG.includes('to win') ||
        lowerG.includes('moneyline')
      ) {
        const mktIdStr = String(q.market_id || '');
        const hasTie = rawQuotes.some(
          (rq) =>
            String(rq.group_id || '') === gid &&
            (!mktIdStr || !rq.market_id || String(rq.market_id) === mktIdStr) &&
            !rq.handicap &&
            !String(rq.line || '').toLowerCase().includes('3-way') &&
            !String(rq.line || '').toLowerCase().includes('handicap') &&
            ['tie', 'draw', 'x'].includes(String(rq.side || rq.label || rq.n2 || '').trim().toLowerCase())
        );
        code = hasTie ? '1X2' : 'ML';
        name = hasTie ? '1X2' : 'Winner';
        if (q.n2 === '1' || sideLower === homeName.toLowerCase()) label = '1';
        else if (q.n2 === '2' || sideLower === awayName.toLowerCase()) label = '2';
        else if (q.n2 === 'X' || sideLower === 'tie' || sideLower === 'draw') label = 'X';
        else if (sideRaw) label = sideRaw;
        customBucketKey = code;
      } else if (gid === '10114' || lowerG.includes('draw no bet')) {
        code = 'DNB';
        name = 'Draw No Bet';
        if (q.n2 === '1' || sideLower === homeName.toLowerCase()) label = 'DNB 1';
        else if (q.n2 === '2' || sideLower === awayName.toLowerCase()) label = 'DNB 2';
        customBucketKey = 'DNB';
      } else if (gid === '47' || lowerG.includes('corner')) {
        code = 'CORNERS';
        name = 'Total Corners';
        label = lineStr ? `${String(q.side || q.label || '')} ${lineStr}`.trim() : label;
        customBucketKey = `CORNERS|${lineStr || 'main'}`;
      } else if (gid === '65' || lowerG.includes('card') || lowerG.includes('booking')) {
        code = 'CARDS';
        name = 'Total Cards';
        label = lineStr ? `${String(q.side || q.label || '')} ${lineStr}`.trim() : label;
        customBucketKey = `CARDS|${lineStr || 'main'}`;
      } else if (lowerG.includes('half') || lowerG.includes('1st half')) {
        code = '1H';
        name = gname;
        customBucketKey = `1H|${gname}`;
      } else if (lowerG.includes('handicap') || lowerG.includes('spread')) {
        const lineAbs = lineStr.replace(/^[+-]/, '') || '0';
        const flippedLine = lineStr.startsWith('+') ? `-${lineAbs}` : lineStr.startsWith('-') ? `+${lineAbs}` : lineAbs;
        const homePerspectiveLine = sideLower === awayName.toLowerCase() ? flippedLine : lineStr || '0';
        const bucketId = `HC|${gid}|${String(q.market_id || '')}|${homePerspectiveLine}`;
        const existingHc = marketBuckets.get(bucketId);
        if (existingHc) {
          code = existingHc.code;
          name = existingHc.name;
        } else {
          code = !hasPrimaryHandicap ? 'HANDICAP' : `HC ${homePerspectiveLine}`;
          hasPrimaryHandicap = true;
          name = lineStr ? `${gname} (${homePerspectiveLine})` : gname;
        }
        const teamTag = sideLower === homeName.toLowerCase() ? '1' : sideLower === awayName.toLowerCase() ? '2' : String(q.n2 || sideRaw || '');
        label = lineStr ? `${teamTag} (${lineStr})`.trim() : label;
        customBucketKey = bucketId;
      } else if (lowerG.includes('total')) {
        code = lineStr ? `O/U ${lineStr}` : 'TOTAL';
        name = lineStr ? `Total O/U ${lineStr}` : gname;
        label = lineStr ? `${String(q.side || q.label || '')} ${lineStr}`.trim() : label;
        customBucketKey = code;
      }

      const bucketKey = customBucketKey || `${code}|${name}`;
      const oddObj: Odd = {
        id: `movi-${id}-${gid}-${selId}`,
        label,
        price,
        status: suspended ? 'suspended' : 'open',
      };
      const existingBucket = marketBuckets.get(bucketKey);
      if (existingBucket) {
        if (!existingBucket.odds.some((o) => o.label === oddObj.label)) {
          existingBucket.odds.push(oddObj);
        }
      } else {
        marketBuckets.set(bucketKey, { code, name, odds: [oddObj] });
      }
    }

    const matchId = `movi-${id}`;
    const markets: Market[] = [];
    const seenFinalCodes = new Set<string>();
    const seenFinalFamilies = new Set<string>();
    for (const [bKey, bucket] of marketBuckets.entries()) {
      if (bucket.odds.length < 2) continue;

      let finalCode = bucket.code;
      let finalName = bucket.name;
      if (finalCode === '1X2' && bucket.odds.length === 2 && !bucket.odds.some((o) => o.label === 'X')) {
        finalCode = 'ML';
        finalName = 'Winner';
      }

      const codeUpper = finalCode.trim().toUpperCase();
      const fam = canonicalMarketFamily(codeUpper);
      if (seenFinalCodes.has(codeUpper)) continue;
      if (fam === 'WIN_ML' && seenFinalFamilies.has('WIN_ML')) continue;
      seenFinalCodes.add(codeUpper);
      seenFinalFamilies.add(fam);

      if (finalCode === '1X2') {
        const order = { '1': 0, X: 1, '2': 2 } as Record<string, number>;
        bucket.odds.sort((a, b) => (order[a.label] ?? 9) - (order[b.label] ?? 9));
      } else if (finalCode === 'ML') {
        const order = { '1': 0, '2': 1 } as Record<string, number>;
        bucket.odds.sort((a, b) => (order[a.label] ?? 9) - (order[b.label] ?? 9));
      } else if (finalCode === 'DC') {
        const order = { '1X': 0, '12': 1, X2: 2 } as Record<string, number>;
        bucket.odds.sort((a, b) => (order[a.label] ?? 9) - (order[b.label] ?? 9));
      }
      markets.push({
        id: `${matchId}-${bKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        code: finalCode,
        name: finalName,
        odds: bucket.odds,
      });
    }

    // Supplement football matches that only came back with 1X2 (e.g., ?groups=40) with Double Chance & GG/NG derived from real prices
    if (sport.slug === 'football') {
      const m1x2 = markets.find((m) => m.code === '1X2');
      if (m1x2 && m1x2.odds.length === 3) {
        const h = m1x2.odds.find((o) => o.label === '1')?.price ?? 2.2;
        const d = m1x2.odds.find((o) => o.label === 'X')?.price ?? 3.25;
        const a = m1x2.odds.find((o) => o.label === '2')?.price ?? 3.1;
        const extras = derivedFootballExtras(matchId, h, d, a);
        for (const ex of extras) {
          if (ex.code === '1X2') continue;
          if (ex.code.startsWith('O/U') && markets.some((m) => m.code.startsWith('O/U'))) continue;
          if (!markets.some((m) => m.code === ex.code)) {
            markets.push(ex);
          }
        }
      }
    }

    if (markets.length === 0) continue;

    const moviLivePeriod = inPlay
      ? sport.slug === 'football' || sport.slug === 'efootball'
        ? (clockMin ?? 1) > 45
          ? '2H'
          : '1H'
        : sport.slug === 'basketball'
          ? MatchTimeFormatter.normalizeBasketballPeriod(String(rawPeriod ?? '')) || 'LIVE'
          : rawPeriod
            ? String(rawPeriod)
            : 'LIVE'
      : null;

    rows.push({
      id: matchId,
      kickoff,
      status: inPlay ? 'live' : 'scheduled',
      homeScore,
      awayScore,
      liveMinute: inPlay ? (sport.slug === 'football' || sport.slug === 'efootball' ? clockMin ?? 1 : clockMin) : null,
      livePeriod: moviLivePeriod,
      liveClock: inPlay ? rawClockStr : null,
      league,
      home: {
        name: homeName,
        shortName: homeName.slice(0, 3).toUpperCase(),
        logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(homeName) : null,
      },
      away: {
        name: awayName,
        shortName: awayName.slice(0, 3).toUpperCase(),
        logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(awayName) : null,
      },
      markets,
      stats: null,
    });
  }
  return rows;
}

function parseEspnEvent(
  event: Record<string, unknown>,
  meta: { leagueId: string; leagueName: string; country: string; sportSlug: string; sportName: string }
): MatchRow | null {
  const id = String(event.id || '');
  const comps = (event.competitions as Array<Record<string, unknown>>) || [];
  const comp = comps[0];
  if (!id || !comp) return null;

  const competitors = (comp.competitors as Array<Record<string, unknown>>) || [];
  const homeComp = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
  const awayComp = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
  if (!homeComp || !awayComp) return null;

  const homeTeam = (homeComp.team as Record<string, unknown>) || {};
  const awayTeam = (awayComp.team as Record<string, unknown>) || {};
  const homeName = String(homeTeam.displayName || homeTeam.name || homeTeam.shortDisplayName || '');
  const awayName = String(awayTeam.displayName || awayTeam.name || awayTeam.shortDisplayName || '');
  if (!homeName || !awayName) return null;

  const statusObj = (comp.status as Record<string, unknown>) || (event.status as Record<string, unknown>) || {};
  const statusType = (statusObj.type as Record<string, unknown>) || {};
  const state = String(statusType.state || 'pre').toLowerCase();
  const status: 'scheduled' | 'live' | 'finished' =
    state === 'in' ? 'live' : state === 'post' ? 'finished' : 'scheduled';

  const clockStr = String(statusObj.displayClock || '').replace("'", '').trim();
  const shortDetail = String(statusType.shortDetail || statusType.detail || '').trim();
  const statusTypeName = String(statusType.name || '').toUpperCase();
  const periodNum = Number(statusObj.period ?? 1) || 1;
  const isFootball = meta.sportSlug === 'football' || meta.sportSlug === 'efootball';
  const isBasketball = meta.sportSlug === 'basketball';

  let liveMinute: number | null = null;
  let livePeriod: string | null = null;
  let liveClock: string | null = null;

  if (status === 'live') {
    if (isFootball) {
      liveMinute = Number.parseInt(clockStr, 10) || periodNum * 15;
      livePeriod =
        statusTypeName === 'STATUS_HALFTIME' || shortDetail.toLowerCase().includes('halftime')
          ? 'HT'
          : (liveMinute ?? 0) > 45
            ? '2H'
            : '1H';
    } else if (isBasketball) {
      const sdLower = shortDetail.toLowerCase();
      if (statusTypeName === 'STATUS_HALFTIME' || sdLower.includes('halftime')) {
        livePeriod = 'HT';
        liveClock = null;
      } else {
        livePeriod = periodNum > 4 ? (periodNum === 5 ? 'OT' : `OT${periodNum - 4}`) : `Q${periodNum}`;
        if (statusTypeName === 'STATUS_END_PERIOD' || sdLower.startsWith('end')) {
          liveClock = 'End';
        } else if (clockStr && clockStr !== '0:00') {
          liveClock = clockStr;
        }
      }
      liveMinute = null;
    } else {
      liveMinute = Number.parseInt(clockStr, 10) || null;
      livePeriod = shortDetail || `P${periodNum}`;
      liveClock = clockStr || null;
    }
  }

  const kickoff = String(event.date || comp.date || new Date().toISOString());
  const homeScore = Number.parseInt(String(homeComp.score ?? '0'), 10) || 0;
  const awayScore = Number.parseInt(String(awayComp.score ?? '0'), 10) || 0;

  let quarterScores: { home: number[]; away: number[] } | null = null;
  if (isBasketball && Array.isArray(homeComp.linescores) && Array.isArray(awayComp.linescores)) {
    const hLines = (homeComp.linescores as Array<Record<string, unknown>>)
      .map((ls) => Number(ls.value ?? ls.displayValue ?? 0))
      .filter((n) => Number.isFinite(n));
    const aLines = (awayComp.linescores as Array<Record<string, unknown>>)
      .map((ls) => Number(ls.value ?? ls.displayValue ?? 0))
      .filter((n) => Number.isFinite(n));
    if (hLines.length > 0 && aLines.length > 0) {
      quarterScores = { home: hLines, away: aLines };
    }
  }

  const matchId = `espn-${id}`;
  const rawOddsList = (comp.odds as Array<Record<string, unknown>>) || [];
  const dkOdds = rawOddsList.find((o) => o && typeof o === 'object') ?? null;

  const markets: Market[] = [];
  if (dkOdds) {
    const ml = (dkOdds.moneyline as Record<string, unknown>) || {};
    const homeMlRaw =
      ((ml.home as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined)?.odds ??
      ((ml.home as Record<string, unknown> | undefined)?.open as Record<string, unknown> | undefined)?.odds;
    const awayMlRaw =
      ((ml.away as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined)?.odds ??
      ((ml.away as Record<string, unknown> | undefined)?.open as Record<string, unknown> | undefined)?.odds;
    const drawMlRaw =
      ((ml.draw as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined)?.odds ??
      ((ml.draw as Record<string, unknown> | undefined)?.open as Record<string, unknown> | undefined)?.odds ??
      (dkOdds.drawOdds as Record<string, unknown> | undefined)?.moneyLine;

    const total = (dkOdds.total as Record<string, unknown>) || {};
    const overRaw =
      ((total.over as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined)?.odds ??
      ((total.over as Record<string, unknown> | undefined)?.open as Record<string, unknown> | undefined)?.odds;
    const underRaw =
      ((total.under as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined)?.odds ??
      ((total.under as Record<string, unknown> | undefined)?.open as Record<string, unknown> | undefined)?.odds;
    const overUnderLine =
      Number(dkOdds.overUnder ?? (meta.sportSlug === 'football' ? 2.5 : 220.5)) ||
      (meta.sportSlug === 'football' ? 2.5 : 220.5);

    if (meta.sportSlug === 'football') {
      const h = homeMlRaw != null ? normalizeOdd(homeMlRaw) : 2.15;
      const d = drawMlRaw != null ? normalizeOdd(drawMlRaw) : 3.3;
      const a = awayMlRaw != null ? normalizeOdd(awayMlRaw) : 3.1;
      const ov = overRaw != null ? normalizeOdd(overRaw) : 1.85;
      const un = underRaw != null ? normalizeOdd(underRaw) : 1.95;
      markets.push(...derivedFootballExtras(matchId, h, d, a, ov, un, overUnderLine));
    } else {
      const h = homeMlRaw != null ? normalizeOdd(homeMlRaw) : 1.85;
      const a = awayMlRaw != null ? normalizeOdd(awayMlRaw) : 1.95;
      markets.push({
        id: `${matchId}-ml`,
        code: 'ML',
        name: 'Winner',
        odds: [
          { id: `${matchId}-1`, label: '1', price: h, status: 'open' },
          { id: `${matchId}-2`, label: '2', price: a, status: 'open' },
        ],
      });
      if (overRaw != null || underRaw != null) {
        markets.push({
          id: `${matchId}-tot`,
          code: 'TOTAL',
          name: `Total Points O/U ${overUnderLine}`,
          odds: [
            { id: `${matchId}-over`, label: `Over ${overUnderLine}`, price: overRaw != null ? normalizeOdd(overRaw) : 1.91, status: 'open' },
            { id: `${matchId}-under`, label: `Under ${overUnderLine}`, price: underRaw != null ? normalizeOdd(underRaw) : 1.91, status: 'open' },
          ],
        });
      }
    }

    const spread = (dkOdds.pointSpread as Record<string, unknown>) || {};
    const hSpread = (spread.home as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined;
    const aSpread = (spread.away as Record<string, unknown> | undefined)?.close as Record<string, unknown> | undefined;
    if (hSpread?.odds != null && aSpread?.odds != null) {
      markets.push({
        id: `${matchId}-hc`,
        code: 'HANDICAP',
        name: 'Handicap / Spread',
        odds: [
          { id: `${matchId}-hc1`, label: `1 (${String(hSpread.line || '0')})`, price: normalizeOdd(hSpread.odds), status: 'open' },
          { id: `${matchId}-hc2`, label: `2 (${String(aSpread.line || '0')})`, price: normalizeOdd(aSpread.odds), status: 'open' },
        ],
      });
    }
  } else {
    if (meta.sportSlug === 'football') {
      markets.push(...derivedFootballExtras(matchId, 2.2, 3.25, 3.1));
    } else {
      markets.push({
        id: `${matchId}-ml`,
        code: 'ML',
        name: 'Winner',
        odds: [
          { id: `${matchId}-1`, label: '1', price: 1.88, status: 'open' },
          { id: `${matchId}-2`, label: '2', price: 1.94, status: 'open' },
        ],
      });
    }
  }

  const homeLogoRaw = typeof homeTeam.logo === 'string' && homeTeam.logo ? homeTeam.logo : null;
  const awayLogoRaw = typeof awayTeam.logo === 'string' && awayTeam.logo ? awayTeam.logo : null;
  const homeLogo =
    homeLogoRaw || (meta.sportSlug === 'football' ? resolveFootballLogoUrl(homeName) : null);
  const awayLogo =
    awayLogoRaw || (meta.sportSlug === 'football' ? resolveFootballLogoUrl(awayName) : null);

  return {
    id: matchId,
    kickoff,
    status,
    homeScore,
    awayScore,
    liveMinute,
    livePeriod,
    liveClock,
    quarterScores,
    league: {
      id: meta.leagueId,
      name: meta.leagueName,
      country: meta.country,
      sport: { slug: meta.sportSlug, name: meta.sportName },
    },
    home: {
      name: homeName,
      shortName: String(homeTeam.abbreviation || homeName.slice(0, 3)).toUpperCase(),
      logoUrl: homeLogo,
    },
    away: {
      name: awayName,
      shortName: String(awayTeam.abbreviation || awayName.slice(0, 3)).toUpperCase(),
      logoUrl: awayLogo,
    },
    markets,
    stats: null,
  };
}

// Parse FanLineWire payloads per https://fanlinewire.com/docs (/v1/nj/markets, /v1/board.json, and /odds.json)
function parseFanlinePayload(payload: unknown): MatchRow[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const rows: MatchRow[] = [];

  // Format A: /v1/{state}/markets -> { markets: [{ event_id, league, event, away_team, home_team, start_time, market_name, category, status, inplay, selections }] }
  const marketsArr = obj.markets as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(marketsArr) && marketsArr.length > 0) {
    const byEvent = new Map<
      string,
      {
        eventId: string;
        league: string;
        home: string;
        away: string;
        startTime: string;
        inplay: boolean;
        markets: Market[];
      }
    >();

    for (const m of marketsArr) {
      const eventId = String(m.event_id || m.market_id || '');
      const home = String(m.home_team || '').trim();
      const away = String(m.away_team || '').trim();
      if (!eventId || !home || !away) continue;

      const isOpen = String(m.status || 'OPEN').toUpperCase() === 'OPEN';
      const marketName = String(m.market_name || m.category || 'Moneyline');
      const cat = String(m.category || '').toUpperCase();
      const code = cat === 'MONEYLINE' ? 'ML' : cat === 'SPREAD' ? 'HANDICAP' : cat === 'TOTAL' ? 'TOTAL' : cat || 'ML';
      const sels = (m.selections as Array<Record<string, unknown>>) || [];
      const odds: Odd[] = sels.slice(0, 3).map((s, idx) => ({
        id: `fl-${eventId}-${String(m.market_id || idx)}-${String(s.selection_id || idx)}`,
        label: s.handicap != null ? `${String(s.name || idx + 1)} (${String(s.handicap)})` : String(s.name || idx + 1),
        price: normalizeOdd(s.decimal ?? s.american),
        status: isOpen && String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'open' : 'suspended',
      }));
      if (odds.length === 0) continue;

      const existing = byEvent.get(eventId);
      const mk: Market = { id: `fl-${eventId}-${String(m.market_id || marketName)}`, code, name: marketName, odds };
      if (existing) {
        existing.markets.push(mk);
      } else {
        byEvent.set(eventId, {
          eventId,
          league: String(m.league || 'US Sports').toUpperCase(),
          home,
          away,
          startTime: String(m.start_time || new Date().toISOString()),
          inplay: Boolean(m.inplay),
          markets: [mk],
        });
      }
    }

    for (const item of byEvent.values()) {
      const sport = normalizeSportSlug(item.league);
      rows.push({
        id: `fanline-${item.eventId}`,
        kickoff: item.startTime,
        status: item.inplay ? 'live' : 'scheduled',
        homeScore: 0,
        awayScore: 0,
        liveMinute: item.inplay && sport.slug === 'football' ? 1 : null,
        livePeriod: item.inplay ? 'LIVE' : null,
        league: {
          id: `fl-${item.league.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: item.league,
          country: inferCountryFromLeague(item.league, 'USA'),
          sport,
        },
        home: {
          name: item.home,
          shortName: item.home.slice(0, 3).toUpperCase(),
          logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(item.home) : null,
        },
        away: {
          name: item.away,
          shortName: item.away.slice(0, 3).toUpperCase(),
          logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(item.away) : null,
        },
        markets: item.markets,
        stats: null,
      });
    }
    return rows;
  }

  // Format B: /odds.json or /v1/board.json -> { fixtures: [{ sport, fixture, market, status, inplay, prices }] }
  const fixtures = obj.fixtures as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(fixtures)) return rows;

  const grouped = new Map<
    string,
    {
      sport: { slug: string; name: string };
      home: string;
      away: string;
      inplay: boolean;
      updatedAt: string;
      markets: Market[];
    }
  >();

  for (const fx of fixtures) {
    const title = String(fx.fixture || '').trim();
    if (!title) continue;
    let home = '';
    let away = '';
    if (title.includes(' @ ')) {
      const parts = title.split(' @ ');
      away = parts[0].trim();
      home = parts[1].trim();
    } else if (/\s+vs?\.?\s+/i.test(title)) {
      const parts = title.split(/\s+vs?\.?\s+/i);
      home = parts[0].trim();
      away = (parts.slice(1).join(' v ') || '').trim();
    }
    if (!home || !away) continue;

    const sport = normalizeSportSlug(fx.sport);
    const key = `${sport.slug}__${home}__${away}`;
    const inplay = Boolean(fx.inplay);
    const isOpen = String(fx.status || 'OPEN').toUpperCase() === 'OPEN';
    const marketName = String(fx.market || 'Moneyline');
    const prices = (fx.prices as Array<Record<string, unknown>>) || [];
    if (prices.length === 0) continue;

    const slugId = `fl-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`;
    const mLower = marketName.toLowerCase();
    const marketCode = mLower.includes('moneyline')
      ? sport.slug === 'football' && prices.length === 3
        ? '1X2'
        : 'ML'
      : mLower.includes('spread') || mLower.includes('puck') || mLower.includes('handicap')
        ? 'HANDICAP'
        : mLower.includes('total')
          ? 'TOTAL'
          : marketName.toUpperCase().slice(0, 10);

    const parsedOdds: Odd[] = prices.slice(0, 3).map((p, idx) => {
      const rawPrice = p.decimal ?? p.american ?? p.odds ?? p.price;
      const defaultLabels =
        marketCode === '1X2'
          ? ['1', 'X', '2']
          : marketCode === 'TOTAL'
            ? ['Over', 'Under']
            : ['1', '2'];
      const label = String(p.label || p.name || defaultLabels[idx] || `${idx + 1}`);
      return {
        id: `${slugId}-${marketCode.toLowerCase()}-${idx}-${String(p.selection_id || idx)}`,
        label,
        price: normalizeOdd(rawPrice),
        status: isOpen ? 'open' : 'suspended',
      };
    });

    const existing = grouped.get(key);
    const mk: Market = {
      id: `${slugId}-${marketName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      code: marketCode,
      name: marketName,
      odds: parsedOdds,
    };

    if (existing) {
      if (!existing.markets.some((m) => m.name === mk.name)) {
        existing.markets.push(mk);
      }
      existing.inplay = existing.inplay || inplay;
    } else {
      grouped.set(key, {
        sport,
        home,
        away,
        inplay,
        updatedAt: String(fx.updated_at || new Date().toISOString()),
        markets: [mk],
      });
    }
  }

  for (const [key, item] of grouped.entries()) {
    const id = `fanline-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`;
    const leagueName =
      item.sport.slug === 'basketball'
        ? 'Live Basketball'
        : item.sport.slug === 'hockey'
          ? 'NHL & Pro Hockey'
          : item.sport.slug === 'tennis'
            ? 'Pro Tennis Tour'
            : 'Live Football';
    rows.push({
      id,
      kickoff: item.updatedAt,
      status: item.inplay ? 'live' : 'scheduled',
      homeScore: 0,
      awayScore: 0,
      liveMinute: item.inplay && item.sport.slug === 'football' ? 1 : null,
      livePeriod: item.inplay ? 'LIVE' : null,
      league: {
        id: `fl-${item.sport.slug}`,
        name: leagueName,
        country: inferCountryFromLeague(leagueName, null),
        sport: item.sport,
      },
      home: {
        name: item.home,
        shortName: item.home.slice(0, 3).toUpperCase(),
        logoUrl: item.sport.slug === 'football' ? resolveFootballLogoUrl(item.home) : null,
      },
      away: {
        name: item.away,
        shortName: item.away.slice(0, 3).toUpperCase(),
        logoUrl: item.sport.slug === 'football' ? resolveFootballLogoUrl(item.away) : null,
      },
      markets: item.markets,
      stats: null,
    });
  }
  return rows;
}

// Parse SportScore widget matches per https://sportscore.com/developers/
function parseSportScoreMatches(payload: unknown, defaultSport: string): MatchRow[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const list = (obj.matches as Array<Record<string, unknown>>) || [];
  if (!Array.isArray(list)) return [];

  const sport = normalizeSportSlug(obj.sport || defaultSport);
  const rows: MatchRow[] = [];

  for (const item of list) {
    const homeName = String(item.home || '').trim();
    const awayName = String(item.away || '').trim();
    if (!homeName || !awayName) continue;

    const rawStatus = String(item.status || '').toLowerCase();
    if (rawStatus === 'finished' || rawStatus === 'ended') continue;
    const isLive = rawStatus === 'live' || rawStatus === 'in_play';
    const homeScore = Number.parseInt(String(item.home_score ?? '0'), 10) || 0;
    const awayScore = Number.parseInt(String(item.away_score ?? '0'), 10) || 0;
    const rawLiveMin = item.live_minute != null ? Number(item.live_minute) : null;
    const isFoot = sport.slug === 'football' || sport.slug === 'efootball';
    const liveMin = isFoot ? (rawLiveMin || (isLive ? 1 : null)) : rawLiveMin && rawLiveMin > 0 ? rawLiveMin : null;

    const leagueName = String(item.competition || 'International League');
    const country = inferCountryFromLeague(leagueName, String(item.country || 'International'));
    const urlParts = String(item.url || '').split('/').filter(Boolean);
    const widgetMatchId = urlParts[urlParts.length - 1] || '';
    const slug = (widgetMatchId || `${item.home_slug || homeName}-${item.away_slug || awayName}`)
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const matchId = `ss-${slug}`;

    const diff = homeScore - awayScore;
    const hOdd = clampOdds(diff > 0 ? 1.45 : diff < 0 ? 4.2 : 2.35);
    const dOdd = clampOdds(diff === 0 ? 2.95 : 3.6);
    const aOdd = clampOdds(diff < 0 ? 1.55 : diff > 0 ? 4.4 : 2.85);

    const markets =
      sport.slug === 'football'
        ? derivedFootballExtras(matchId, hOdd, dOdd, aOdd)
        : [
            {
              id: `${matchId}-ml`,
              code: 'ML',
              name: 'Winner',
              odds: [
                { id: `${matchId}-1`, label: '1', price: clampOdds(diff > 0 ? 1.42 : 2.05), status: 'open' as const },
                { id: `${matchId}-2`, label: '2', price: clampOdds(diff < 0 ? 1.45 : 1.95), status: 'open' as const },
              ],
            },
          ];

    const statusText = String(item.status_text || '').trim();
    const rawSsClock = String(item.clock || item.time_remaining || '').trim();
    const extractedClockMatch = rawSsClock || (statusText.match(/\b(\d{1,2}:\d{2})\b/)?.[1] ?? '');
    const cleanStatusText = extractedClockMatch
      ? statusText.replace(extractedClockMatch, '').replace(/[·|-]+/g, ' ').trim()
      : statusText;
    const ssLivePeriod = isLive
      ? isFoot
        ? (liveMin && liveMin > 45 ? '2H' : '1H')
        : sport.slug === 'basketball'
          ? MatchTimeFormatter.normalizeBasketballPeriod(cleanStatusText) || 'LIVE'
          : statusText || 'LIVE'
      : null;

    const ssHomeLogo = typeof item.home_logo === 'string' && item.home_logo ? item.home_logo : null;
    const ssAwayLogo = typeof item.away_logo === 'string' && item.away_logo ? item.away_logo : null;
    const ssCompLogo = typeof item.competition_logo === 'string' && item.competition_logo ? item.competition_logo : null;
    rows.push({
      id: matchId,
      kickoff: String(item.time || new Date().toISOString()),
      status: isLive ? 'live' : 'scheduled',
      homeScore,
      awayScore,
      liveMinute: liveMin,
      livePeriod: ssLivePeriod,
      liveClock: isLive && extractedClockMatch ? extractedClockMatch : null,
      league: {
        id: `ss-${String(item.competition_slug || leagueName).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: leagueName,
        country,
        sport,
        logoUrl: ssCompLogo,
      },
      home: {
        name: homeName,
        shortName: homeName.slice(0, 3).toUpperCase(),
        logoUrl: ssHomeLogo || (sport.slug === 'football' ? resolveFootballLogoUrl(homeName) : null),
      },
      away: {
        name: awayName,
        shortName: awayName.slice(0, 3).toUpperCase(),
        logoUrl: ssAwayLogo || (sport.slug === 'football' ? resolveFootballLogoUrl(awayName) : null),
      },
      markets,
      stats: null,
    });
  }
  return rows;
}

interface ApiFootballRawFixture {
  fixture?: {
    id?: number | string;
    date?: string;
    status?: { short?: string; long?: string; elapsed?: number | null };
  };
  league?: {
    id?: number | string;
    name?: string;
    country?: string;
    logo?: string | null;
  };
  teams?: {
    home?: { id?: number | string; name?: string; logo?: string | null };
    away?: { id?: number | string; name?: string; logo?: string | null };
  };
  goals?: { home?: number | null; away?: number | null };
}

interface ApiFootballRawOddMarket {
  id?: number | string;
  name?: string;
  values?: Array<{ value?: string | number; odd?: string | number; handicap?: string | number | null; suspended?: boolean }>;
}

interface ApiFootballBundlePayload {
  configured?: boolean;
  liveFixtures?: ApiFootballRawFixture[];
  todayFixtures?: ApiFootballRawFixture[];
  liveOdds?: Array<{ fixtureId?: number; stopped?: boolean; blocked?: boolean; odds?: ApiFootballRawOddMarket[] }>;
  todayOdds?: Array<{ fixtureId?: number; bookmaker?: string; bets?: ApiFootballRawOddMarket[] }>;
}

const API_FOOTBALL_LIVE_STATUSES = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE']);
const API_FOOTBALL_FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);

function parseApiFootballMarkets(
  matchId: string,
  rawMarkets: ApiFootballRawOddMarket[],
  blocked = false
): Market[] {
  const markets: Market[] = [];
  const usedKeys = new Set<string>();

  for (const mk of rawMarkets) {
    const mkNameRaw = String(mk.name || '').trim();
    const mkLower = mkNameRaw.toLowerCase();
    const values = Array.isArray(mk.values) ? mk.values : [];
    if (values.length === 0) continue;

    let code = '';
    let name = mkNameRaw;
    const odds: Odd[] = [];

    if (mkLower.includes('match winner') || mkLower.includes('fulltime result')) {
      code = '1X2';
      name = '1X2';
      for (const v of values) {
        const rawLabel = String(v.value || '').trim().toLowerCase();
        const label =
          rawLabel === 'home' || rawLabel === '1'
            ? '1'
            : rawLabel === 'draw' || rawLabel === 'x'
              ? 'X'
              : rawLabel === 'away' || rawLabel === '2'
                ? '2'
                : String(v.value || '').trim();
        if (!label) continue;
        odds.push({
          id: `${matchId}-1x2-${label.toLowerCase()}`,
          label,
          price: normalizeOdd(v.odd),
          status: blocked || v.suspended ? 'suspended' : 'open',
        });
      }
    } else if (mkLower.includes('goals over/under')) {
      const targetVals = values.filter((v) => {
        const s = String(v.value || '').toLowerCase();
        const h = String(v.handicap || '').trim();
        return s.includes('2.5') || h === '2.5';
      });
      const sourceVals = targetVals.length >= 2 ? targetVals : values.slice(0, 2);
      const lineMatch =
        String(sourceVals[0]?.handicap || sourceVals[0]?.value || '').match(/(\d+(?:\.\d+)?)/)?.[1] || '2.5';
      code = `O/U ${lineMatch}`;
      name = `Total Goals O/U ${lineMatch}`;
      for (const v of sourceVals) {
        const s = String(v.value || '').toLowerCase();
        const label = s.includes('over') ? `Over ${lineMatch}` : s.includes('under') ? `Under ${lineMatch}` : String(v.value || '');
        if (!label) continue;
        odds.push({
          id: `${matchId}-ou-${lineMatch}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
          label,
          price: normalizeOdd(v.odd),
          status: blocked || v.suspended ? 'suspended' : 'open',
        });
      }
    } else if (mkLower.includes('both teams score')) {
      code = 'GG/NG';
      name = 'Both Teams to Score (GG/NG)';
      for (const v of values) {
        const s = String(v.value || '').toLowerCase();
        const label = s.includes('yes') ? 'GG (Yes)' : s.includes('no') ? 'NG (No)' : String(v.value || '');
        if (!label) continue;
        odds.push({
          id: `${matchId}-btts-${s.includes('yes') ? 'gg' : 'ng'}`,
          label,
          price: normalizeOdd(v.odd),
          status: blocked || v.suspended ? 'suspended' : 'open',
        });
      }
    } else if (mkLower.includes('double chance')) {
      code = 'DC';
      name = 'Double Chance';
      for (const v of values) {
        const s = String(v.value || '').toLowerCase();
        const label =
          s.includes('home/draw') || s === '1x'
            ? '1X'
            : s.includes('home/away') || s === '12'
              ? '12'
              : s.includes('draw/away') || s === 'x2'
                ? 'X2'
                : String(v.value || '');
        if (!label) continue;
        odds.push({
          id: `${matchId}-dc-${label.toLowerCase()}`,
          label,
          price: normalizeOdd(v.odd),
          status: blocked || v.suspended ? 'suspended' : 'open',
        });
      }
    } else if (mkLower.includes('draw no bet')) {
      code = 'DNB';
      name = 'Draw No Bet';
      for (const v of values) {
        const s = String(v.value || '').toLowerCase();
        const label = s === 'home' || s === '1' ? '1' : s === 'away' || s === '2' ? '2' : String(v.value || '');
        if (!label) continue;
        odds.push({
          id: `${matchId}-dnb-${label.toLowerCase()}`,
          label,
          price: normalizeOdd(v.odd),
          status: blocked || v.suspended ? 'suspended' : 'open',
        });
      }
    }

    if (!code || odds.length < 2 || usedKeys.has(code)) continue;
    usedKeys.add(code);
    markets.push({ id: `${matchId}-${code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, code, name, odds });
  }

  return markets;
}

function parseApiFootballPayload(bundle: ApiFootballBundlePayload | null | undefined): MatchRow[] {
  if (!bundle || typeof bundle !== 'object') return [];
  const rows: MatchRow[] = [];
  const seenFixtures = new Set<string>();

  const liveOddsMap = new Map<number, { stopped: boolean; blocked: boolean; odds: ApiFootballRawOddMarket[] }>();
  for (const lo of bundle.liveOdds || []) {
    if (lo.fixtureId && Array.isArray(lo.odds)) {
      liveOddsMap.set(lo.fixtureId, {
        stopped: Boolean(lo.stopped),
        blocked: Boolean(lo.blocked),
        odds: lo.odds,
      });
    }
  }

  const prematchOddsMap = new Map<number, ApiFootballRawOddMarket[]>();
  for (const po of bundle.todayOdds || []) {
    if (po.fixtureId && Array.isArray(po.bets)) {
      prematchOddsMap.set(po.fixtureId, po.bets);
    }
  }

  const combinedFixtures = [...(bundle.liveFixtures || []), ...(bundle.todayFixtures || [])];
  for (const item of combinedFixtures) {
    const fixture = item.fixture;
    const rawId = fixture?.id != null ? String(fixture.id) : '';
    const homeName = String(item.teams?.home?.name || '').trim();
    const awayName = String(item.teams?.away?.name || '').trim();
    if (!rawId || !homeName || !awayName || seenFixtures.has(rawId)) continue;
    seenFixtures.add(rawId);

    const statusShort = String(fixture?.status?.short || '').toUpperCase();
    const isLive = API_FOOTBALL_LIVE_STATUSES.has(statusShort);
    const isFinished = API_FOOTBALL_FINISHED_STATUSES.has(statusShort);
    const matchStatus: MatchRow['status'] = isLive ? 'live' : isFinished ? 'finished' : 'scheduled';

    const elapsed =
      typeof fixture?.status?.elapsed === 'number' && Number.isFinite(fixture.status.elapsed)
        ? fixture.status.elapsed
        : isLive
          ? 1
          : null;

    const homeScore = Number(item.goals?.home ?? 0) || 0;
    const awayScore = Number(item.goals?.away ?? 0) || 0;

    const matchId = `apif-${rawId}`;
    const numId = Number(rawId);
    const liveOddEntry = Number.isFinite(numId) ? liveOddsMap.get(numId) : undefined;
    const prematchOddEntry = Number.isFinite(numId) ? prematchOddsMap.get(numId) : undefined;

    let markets = liveOddEntry
      ? parseApiFootballMarkets(matchId, liveOddEntry.odds, liveOddEntry.stopped || liveOddEntry.blocked)
      : prematchOddEntry
        ? parseApiFootballMarkets(matchId, prematchOddEntry)
        : [];

    if (markets.length === 0) {
      // Deterministic, score-aware football pricing when bookmaker odds are not returned for a fixture
      let hash = 0;
      for (let i = 0; i < matchId.length; i++) hash = (hash * 31 + matchId.charCodeAt(i)) | 0;
      const bias = ((Math.abs(hash) % 140) - 70) / 100 + (homeScore - awayScore) * 0.45;
      const h = clampOdds(2.15 - bias * 0.55);
      const a = clampOdds(3.05 + bias * 0.65);
      const d = clampOdds(3.25 + Math.abs(homeScore - awayScore) * 0.35);
      markets = derivedFootballExtras(matchId, h, d, a);
    }

    const leagueName = String(item.league?.name || 'International Football');
    const country = inferCountryFromLeague(leagueName, String(item.league?.country || 'World'));
    const apiHomeLogo = typeof item.teams?.home?.logo === 'string' && item.teams.home.logo ? item.teams.home.logo : null;
    const apiAwayLogo = typeof item.teams?.away?.logo === 'string' && item.teams.away.logo ? item.teams.away.logo : null;
    const apiLeagueLogo = typeof item.league?.logo === 'string' && item.league.logo ? item.league.logo : null;

    rows.push({
      id: matchId,
      kickoff: String(fixture?.date || new Date().toISOString()),
      status: matchStatus,
      homeScore,
      awayScore,
      liveMinute: elapsed,
      livePeriod: isLive ? (statusShort || (elapsed && elapsed > 45 ? '2H' : '1H')) : isFinished ? statusShort || 'FT' : null,
      league: {
        id: `apif-lg-${String(item.league?.id || leagueName).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: leagueName,
        country,
        sport: { slug: 'football', name: 'Football' },
        logoUrl: apiLeagueLogo,
      },
      home: {
        name: homeName,
        shortName: homeName.slice(0, 3).toUpperCase(),
        logoUrl: apiHomeLogo || resolveFootballLogoUrl(homeName),
      },
      away: {
        name: awayName,
        shortName: awayName.slice(0, 3).toUpperCase(),
        logoUrl: apiAwayLogo || resolveFootballLogoUrl(awayName),
      },
      markets,
      stats: null,
    });
  }

  return rows;
}

interface SportsApiProBundlePayload {
  configured?: boolean;
  leagues?: Array<{
    id?: number;
    name?: string;
    slug?: string;
    sportId?: number;
    categoryId?: number;
    categoryName?: string;
  }>;
  v4Matches?: Array<{
    id?: number | string;
    homeTeam?: string;
    homeTeamId?: number;
    homeTeamAbbr?: string;
    awayTeam?: string;
    awayTeamId?: number;
    awayTeamAbbr?: string;
    matchDate?: string;
    status?: number | string | null;
    inplay?: boolean;
    homeScore?: number | null;
    awayScore?: number | null;
    sportId?: number;
    sportSlug?: string;
    leagueId?: number;
    leagueRound?: string;
  }>;
  v4OddsMax?: Record<
    string,
    Record<
      string,
      {
        odds?: Array<{
          o1?: number;
          o2?: number;
          oX?: number;
          bid?: number;
          bookie_name?: string;
        }>;
      }
    >
  >;
  v2Feeds?: Record<string, Array<Record<string, unknown>>>;
}

function deterministicScoreOdds(matchId: string, sportSlug: string, homeScore: number, awayScore: number): Market[] {
  let hash = 0;
  for (let i = 0; i < matchId.length; i++) hash = (hash * 31 + matchId.charCodeAt(i)) | 0;
  const bias = ((Math.abs(hash) % 140) - 70) / 100 + (homeScore - awayScore) * 0.45;
  if (sportSlug === 'football') {
    const h = clampOdds(2.15 - bias * 0.55);
    const a = clampOdds(3.05 + bias * 0.65);
    const d = clampOdds(3.25 + Math.abs(homeScore - awayScore) * 0.35);
    return derivedFootballExtras(matchId, h, d, a);
  }
  if (sportSlug === 'hockey' || sportSlug === 'handball' || sportSlug === 'rugby') {
    const h = clampOdds(2.05 - bias * 0.45);
    const d = clampOdds(3.85);
    const a = clampOdds(2.45 + bias * 0.5);
    return [
      {
        id: `${matchId}-1x2`,
        code: '1X2',
        name: '1X2',
        odds: [
          { id: `${matchId}-1`, label: '1', price: h, status: 'open' },
          { id: `${matchId}-x`, label: 'X', price: d, status: 'open' },
          { id: `${matchId}-2`, label: '2', price: a, status: 'open' },
        ],
      },
    ];
  }
  return [
    {
      id: `${matchId}-ml`,
      code: 'ML',
      name: 'Winner',
      odds: [
        { id: `${matchId}-1`, label: '1', price: clampOdds(1.85 - bias * 0.35), status: 'open' },
        { id: `${matchId}-2`, label: '2', price: clampOdds(1.95 + bias * 0.35), status: 'open' },
      ],
    },
  ];
}

function parseSapIsoDate(raw?: string | null): string {
  if (!raw || !String(raw).trim()) return new Date(Date.now() + 3_600_000).toISOString();
  const normalized = String(raw).trim().replace(' ', 'T');
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? new Date(Date.now() + 3_600_000).toISOString() : new Date(ms).toISOString();
}

export function parseSportsApiProPayload(bundle: SportsApiProBundlePayload | null | undefined): MatchRow[] {
  if (!bundle || typeof bundle !== 'object' || bundle.configured === false) return [];
  const rows: MatchRow[] = [];
  const seenIds = new Set<string>();

  const leagueById = new Map<number, { name: string; country: string }>();
  for (const lg of bundle.leagues || []) {
    if (lg && lg.id != null && lg.name) {
      const leagueName = String(lg.name).trim();
      const country = inferCountryFromLeague(leagueName, lg.categoryName || '');
      leagueById.set(Number(lg.id), { name: leagueName, country });
    }
  }

  const oddsMaxMap = bundle.v4OddsMax || {};

  // 1. Parse V4 discovery matches + best bookmaker odds (all 17 sports)
  for (const m of bundle.v4Matches || []) {
    const rawId = m?.id != null ? String(m.id) : '';
    const homeName = String(m?.homeTeam || '').trim();
    const awayName = String(m?.awayTeam || '').trim();
    if (!rawId || !homeName || !awayName) continue;

    const matchId = `sap-${rawId}`;
    if (seenIds.has(matchId)) continue;
    seenIds.add(matchId);

    const sport = normalizeSportSlug(m.sportSlug || 'football');
    const lgMeta = m.leagueId != null ? leagueById.get(Number(m.leagueId)) : undefined;
    const leagueName = lgMeta?.name || (m.leagueRound ? `League ${String(m.leagueId || '')}` : 'International League');
    const country = lgMeta?.country || inferCountryFromLeague(leagueName, '');

    const numericStatus = typeof m.status === 'number' ? m.status : Number.parseInt(String(m.status ?? ''), 10);
    const statusStr = String(m.status ?? '').toLowerCase();
    const isFinished =
      (!Number.isNaN(numericStatus) && numericStatus >= 8) ||
      statusStr === 'finished' ||
      statusStr === 'ended';
    const isLive = Boolean(m.inplay) && !isFinished;
    const status: MatchRow['status'] = isLive ? 'live' : isFinished ? 'finished' : 'scheduled';

    const homeScore = Number(m.homeScore ?? 0) || 0;
    const awayScore = Number(m.awayScore ?? 0) || 0;

    // Resolve V4 /odds/max quotes (market 100 = 1X2 / Winner)
    let markets: Market[] = [];
    const matchOddsObj = oddsMaxMap[rawId];
    if (matchOddsObj && typeof matchOddsObj === 'object') {
      const m100 = matchOddsObj['100'] || Object.values(matchOddsObj)[0];
      const topQuote = Array.isArray(m100?.odds) ? m100.odds[0] : undefined;
      if (topQuote && Number(topQuote.o1) > 1 && Number(topQuote.o2) > 1) {
        const o1 = clampOdds(Number(topQuote.o1));
        const o2 = clampOdds(Number(topQuote.o2));
        const oX = topQuote.oX != null && Number(topQuote.oX) > 1 ? clampOdds(Number(topQuote.oX)) : null;
        if (sport.slug === 'football') {
          markets = derivedFootballExtras(matchId, o1, oX ?? 3.3, o2);
        } else if (oX != null) {
          markets = [
            {
              id: `${matchId}-1x2`,
              code: '1X2',
              name: '1X2',
              odds: [
                { id: `${matchId}-1`, label: '1', price: o1, status: 'open' },
                { id: `${matchId}-x`, label: 'X', price: oX, status: 'open' },
                { id: `${matchId}-2`, label: '2', price: o2, status: 'open' },
              ],
            },
          ];
        } else {
          markets = [
            {
              id: `${matchId}-ml`,
              code: 'ML',
              name: 'Winner',
              odds: [
                { id: `${matchId}-1`, label: '1', price: o1, status: 'open' },
                { id: `${matchId}-2`, label: '2', price: o2, status: 'open' },
              ],
            },
          ];
        }
      }
    }

    if (markets.length === 0) {
      markets = deterministicScoreOdds(matchId, sport.slug, homeScore, awayScore);
    }

    rows.push({
      id: matchId,
      kickoff: parseSapIsoDate(m.matchDate),
      status,
      homeScore,
      awayScore,
      liveMinute: isLive && (sport.slug === 'football' || sport.slug === 'efootball') ? 1 : null,
      livePeriod: isLive ? 'LIVE' : isFinished ? 'FT' : null,
      league: {
        id: `sap-lg-${String(m.leagueId || leagueName.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}`,
        name: leagueName,
        country,
        sport,
      },
      home: {
        name: homeName,
        shortName: String(m.homeTeamAbbr || homeName.slice(0, 3)).toUpperCase(),
        logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(homeName) : null,
      },
      away: {
        name: awayName,
        shortName: String(m.awayTeamAbbr || awayName.slice(0, 3)).toUpperCase(),
        logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(awayName) : null,
      },
      markets,
      stats: null,
    });
  }

  // 2. Parse V2 multi-sport live & today feeds (richer country/tournament & live score breakdowns)
  const v2Groups: Array<[string, string]> = [
    ['footballLive', 'football'],
    ['footballToday', 'football'],
    ['basketballLive', 'basketball'],
    ['basketballToday', 'basketball'],
    ['tennisLive', 'tennis'],
    ['tennisToday', 'tennis'],
    ['hockeyLive', 'hockey'],
    ['cricketLive', 'cricket'],
    ['volleyballLive', 'volleyball'],
    ['americanFootballLive', 'american_football'],
    ['baseballLive', 'baseball'],
  ];

  const v2Feeds = bundle.v2Feeds || {};
  for (const [feedKey, defaultSport] of v2Groups) {
    const events = v2Feeds[feedKey];
    if (!Array.isArray(events)) continue;
    const sport = normalizeSportSlug(defaultSport);

    for (const ev of events) {
      if (!ev || typeof ev !== 'object') continue;
      const rawId = ev.id != null ? String(ev.id) : '';
      const homeObj = typeof ev.homeTeam === 'object' && ev.homeTeam ? (ev.homeTeam as Record<string, unknown>) : null;
      const awayObj = typeof ev.awayTeam === 'object' && ev.awayTeam ? (ev.awayTeam as Record<string, unknown>) : null;
      const homeName = String(homeObj ? homeObj.name || '' : ev.homeTeam || '').trim();
      const awayName = String(awayObj ? awayObj.name || '' : ev.awayTeam || '').trim();
      if (!rawId || !homeName || !awayName) continue;

      const matchId = `sap-${rawId}`;
      if (seenIds.has(matchId)) continue;
      seenIds.add(matchId);

      const hScoreRaw = ev.homeScore;
      const aScoreRaw = ev.awayScore;
      const hScoreObj = typeof hScoreRaw === 'object' && hScoreRaw ? (hScoreRaw as Record<string, unknown>) : null;
      const aScoreObj = typeof aScoreRaw === 'object' && aScoreRaw ? (aScoreRaw as Record<string, unknown>) : null;
      const homeScore = Number(hScoreObj ? hScoreObj.current ?? hScoreObj.display ?? 0 : hScoreRaw ?? 0) || 0;
      const awayScore = Number(aScoreObj ? aScoreObj.current ?? aScoreObj.display ?? 0 : aScoreRaw ?? 0) || 0;

      const stRaw = ev.status;
      const stObj = typeof stRaw === 'object' && stRaw ? (stRaw as Record<string, unknown>) : null;
      const stType = String(stObj?.type || '').toLowerCase();
      const stDesc = String(stObj ? stObj.description || '' : stRaw || '').trim();
      const stDescLower = stDesc.toLowerCase();
      const stCode = Number(ev.statusCode ?? stObj?.code ?? -1);

      const isFinished =
        stType === 'finished' ||
        stCode === 100 ||
        stDescLower.includes('ended') ||
        stDescLower.includes('finished') ||
        stDescLower === 'ft';
      const isLive =
        !isFinished &&
        (stType === 'inprogress' ||
          feedKey.endsWith('Live') ||
          stDescLower.includes('half') ||
          stDescLower.includes('quarter') ||
          stDescLower.includes('set') ||
          stDescLower.includes('inning') ||
          stDescLower.includes('period'));
      const status: MatchRow['status'] = isLive ? 'live' : isFinished ? 'finished' : 'scheduled';

      const tourRaw = ev.tournament;
      const tourObj = typeof tourRaw === 'object' && tourRaw ? (tourRaw as Record<string, unknown>) : null;
      const uniqueTour = (tourObj?.uniqueTournament as Record<string, unknown>) || null;
      const catObj =
        (tourObj?.category as Record<string, unknown>) ||
        (uniqueTour?.category as Record<string, unknown>) ||
        null;
      const catCountry = (catObj?.country as Record<string, unknown>) || null;

      const leagueName = String(
        uniqueTour?.name || tourObj?.name || (typeof tourRaw === 'string' ? tourRaw : '') || 'International League'
      ).trim();
      const rawCountry = String(catCountry?.name || catObj?.name || '').trim();
      const country = inferCountryFromLeague(leagueName, rawCountry);
      const tourId = String(uniqueTour?.id || tourObj?.id || ev.tournamentId || leagueName.toLowerCase().replace(/[^a-z0-9]+/g, '-'));

      const kickoff =
        typeof ev.startTimestamp === 'number' && ev.startTimestamp > 0
          ? new Date(ev.startTimestamp * 1000).toISOString()
          : new Date(Date.now() + 3_600_000).toISOString();

      let livePeriod: string | null = isLive ? stDesc || 'LIVE' : isFinished ? 'FT' : null;
      let liveClock: string | null = null;
      let liveMinute: number | null =
        isLive && (sport.slug === 'football' || sport.slug === 'efootball') ? 1 : null;
      let quarterScores: { home: number[]; away: number[] } | null = null;

      const timeObj = typeof ev.time === 'object' && ev.time ? (ev.time as Record<string, unknown>) : null;
      if (isLive && sport.slug === 'basketball') {
        livePeriod = MatchTimeFormatter.normalizeBasketballPeriod(stDesc) || 'LIVE';
        if (typeof ev.clock === 'string' && ev.clock.trim()) {
          liveClock = ev.clock.trim();
        } else if (timeObj) {
          if (typeof timeObj.remaining === 'number') {
            liveClock = formatClockSeconds(timeObj.remaining);
          } else if (typeof timeObj.played === 'number' && typeof timeObj.max === 'number' && timeObj.max > 0) {
            liveClock = formatClockSeconds(Math.max(0, timeObj.max - timeObj.played));
          } else if (typeof timeObj.played === 'number') {
            liveClock = formatClockSeconds(timeObj.played);
          } else if (
            typeof timeObj.currentPeriodStartTimestamp === 'number' &&
            typeof timeObj.max === 'number' &&
            timeObj.max > 0 &&
            livePeriod !== 'HT'
          ) {
            const elapsed = Math.floor(Date.now() / 1000) - timeObj.currentPeriodStartTimestamp;
            if (elapsed >= 0 && elapsed <= timeObj.max) {
              liveClock = formatClockSeconds(timeObj.max - elapsed);
            }
          }
        }
        if (hScoreObj && aScoreObj) {
          const periodKeys = ['period1', 'period2', 'period3', 'period4', 'overtime'] as const;
          const hQuarters: number[] = [];
          const aQuarters: number[] = [];
          for (const pk of periodKeys) {
            if (hScoreObj[pk] != null && aScoreObj[pk] != null) {
              hQuarters.push(Number(hScoreObj[pk]) || 0);
              aQuarters.push(Number(aScoreObj[pk]) || 0);
            }
          }
          if (hQuarters.length > 0) {
            quarterScores = { home: hQuarters, away: aQuarters };
          }
        }
      } else if (isLive && (sport.slug === 'football' || sport.slug === 'efootball') && timeObj) {
        if (typeof timeObj.currentPeriodStartTimestamp === 'number') {
          const initialSec = typeof timeObj.initial === 'number' ? timeObj.initial : 0;
          const elapsedMin = Math.floor((Date.now() / 1000 - timeObj.currentPeriodStartTimestamp + initialSec) / 60);
          if (elapsedMin >= 1 && elapsedMin <= 130) {
            liveMinute = elapsedMin;
          }
        }
      } else if (isLive && sport.slug === 'tennis' && hScoreObj?.point != null && aScoreObj?.point != null) {
        livePeriod = `${stDesc || 'Set'} (${String(hScoreObj.point)}-${String(aScoreObj.point)})`;
      }

      rows.push({
        id: matchId,
        kickoff,
        status,
        homeScore,
        awayScore,
        liveMinute,
        livePeriod,
        liveClock,
        quarterScores,
        league: {
          id: `sap-lg-${tourId}`,
          name: leagueName,
          country,
          sport,
        },
        home: {
          name: homeName,
          shortName: String(homeObj?.shortName || homeName.slice(0, 3)).toUpperCase(),
          logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(homeName) : null,
        },
        away: {
          name: awayName,
          shortName: String(awayObj?.shortName || awayName.slice(0, 3)).toUpperCase(),
          logoUrl: sport.slug === 'football' ? resolveFootballLogoUrl(awayName) : null,
        },
        markets: deterministicScoreOdds(matchId, sport.slug, homeScore, awayScore),
        stats: null,
      });
    }
  }

  return rows;
}

function canonicalMarketFamily(codeRaw: string): string {
  const c = codeRaw.trim().toUpperCase();
  if (c === '1X2' || c === 'ML') return 'WIN_ML';
  if (c === 'HANDICAP') return 'HANDICAP';
  if (c === 'TOTAL' || c.startsWith('O/U')) return 'TOTAL';
  return c;
}

function mergeMatchMarkets(target: MatchRow, extra: MatchRow) {
  const existingCodes = new Set(target.markets.map((m) => m.code.trim().toUpperCase()));
  const existingFamilies = new Set(target.markets.map((m) => canonicalMarketFamily(m.code)));
  for (const mk of extra.markets) {
    const codeUpper = mk.code.trim().toUpperCase();
    const fam = canonicalMarketFamily(codeUpper);
    // Prevent duplicate primary Winner/1X2/Handicap/Total markets with conflicting odds from secondary feeds
    if (existingCodes.has(codeUpper)) continue;
    if ((fam === 'WIN_ML' || fam === 'HANDICAP' || fam === 'TOTAL') && existingFamilies.has(fam)) continue;
    target.markets.push(mk);
    existingCodes.add(codeUpper);
    existingFamilies.add(fam);
  }
  if (!target.home.logoUrl && extra.home.logoUrl) target.home.logoUrl = extra.home.logoUrl;
  if (!target.away.logoUrl && extra.away.logoUrl) target.away.logoUrl = extra.away.logoUrl;
  if (!target.league.logoUrl && extra.league.logoUrl) target.league.logoUrl = extra.league.logoUrl;
  if (extra.status === 'live') {
    const extraHasBetterPeriod =
      Boolean(extra.livePeriod && extra.livePeriod !== 'LIVE') &&
      (!target.livePeriod || target.livePeriod === 'LIVE');
    const extraHasBetterClock = Boolean(extra.liveClock && !target.liveClock);
    const shouldUpgrade =
      target.status !== 'live' ||
      (extra.liveMinute != null && (target.liveMinute == null || extra.liveMinute >= target.liveMinute)) ||
      extra.homeScore + extra.awayScore > target.homeScore + target.awayScore ||
      extraHasBetterPeriod ||
      extraHasBetterClock;
    if (shouldUpgrade) {
      target.status = 'live';
      if (extra.homeScore + extra.awayScore >= target.homeScore + target.awayScore) {
        target.homeScore = extra.homeScore;
        target.awayScore = extra.awayScore;
      }
      target.liveMinute = extra.liveMinute ?? target.liveMinute;
      if (extra.livePeriod && (extra.livePeriod !== 'LIVE' || !target.livePeriod)) {
        target.livePeriod = extra.livePeriod;
      }
      target.liveClock = extra.liveClock || target.liveClock;
      if (extra.quarterScores && !target.quarterScores) {
        target.quarterScores = extra.quarterScores;
      }
    } else if (!target.quarterScores && extra.quarterScores) {
      target.quarterScores = extra.quarterScores;
    }
  }
}

export const RemoteFeedClient = {
  async fetchSportsbookMatches(): Promise<MatchRow[]> {
    const byId = new Map<string, MatchRow>();
    const byTeams = new Map<string, MatchRow>();

    const upsertRow = (row: MatchRow) => {
      const teamKey = normalizeTeamKey(row.home.name, row.away.name);
      const existingTeam = byTeams.get(teamKey);
      if (existingTeam) {
        mergeMatchMarkets(existingTeam, row);
        return;
      }
      const existingId = byId.get(row.id);
      if (existingId) {
        mergeMatchMarkets(existingId, row);
        return;
      }
      byId.set(row.id, row);
      byTeams.set(teamKey, row);
    };

    const res = await fetch('/api/feeds/sportsbook');
    if (!res.ok) {
      throw new Error(`Sportsbook feed HTTP ${res.status}`);
    }
    const b = (await res.json()) as {
      ok?: boolean;
      error?: string;
      moviodds?: unknown[];
      fanline?: unknown[];
      apifootball?: ApiFootballBundlePayload;
      sportsapipro?: SportsApiProBundlePayload;
      espn?: Array<{
        meta: { leagueId: string; leagueName: string; country: string; sportSlug: string; sportName: string };
        payload: Record<string, unknown>;
      }>;
      sportscore?: {
        football?: unknown;
        basketball?: unknown;
        tennis?: unknown;
        cricket?: unknown;
      };
    };

    if (b.ok === false) {
      throw new Error(b.error || 'Live sports feed unavailable');
    }

    // 1. MoviOdds real live & prematch bookmaker quotes (highest market depth)
    if (Array.isArray(b.moviodds)) {
      for (const payload of b.moviodds) {
        for (const row of parseMoviOddsPayload(payload)) {
          upsertRow(row);
        }
      }
    }

    // 2. API-Football v3 live & scheduled fixtures, scores, logos & bookmaker odds
    if (b.apifootball) {
      for (const row of parseApiFootballPayload(b.apifootball)) {
        if (row.status === 'finished') {
          byId.set(row.id, row);
        } else {
          upsertRow(row);
        }
      }
    }

    // 2b. SportsAPI Pro V4 best odds + V2 multi-sport live & scheduled feeds
    if (b.sportsapipro) {
      for (const row of parseSportsApiProPayload(b.sportsapipro)) {
        if (row.status === 'finished') {
          byId.set(row.id, row);
        } else {
          upsertRow(row);
        }
      }
    }

    // 3. ESPN real major leagues & DraftKings odds
    if (Array.isArray(b.espn)) {
      for (const entry of b.espn) {
        const events = (entry?.payload?.events as Array<Record<string, unknown>>) || [];
        for (const ev of events) {
          const row = parseEspnEvent(ev, entry.meta);
          if (!row) continue;
          if (row.status === 'finished') {
            byId.set(row.id, row);
          } else {
            upsertRow(row);
          }
        }
      }
    }

    // 4. FanLineWire real live & prematch odds (/odds.json + /v1/nj/markets)
    if (Array.isArray(b.fanline)) {
      for (const payload of b.fanline) {
        for (const row of parseFanlinePayload(payload)) {
          upsertRow(row);
        }
      }
    }

    // 5. SportScore live & upcoming matches across Football, Basketball, Tennis, Cricket
    if (b.sportscore) {
      for (const row of parseSportScoreMatches(b.sportscore.football, 'football')) upsertRow(row);
      for (const row of parseSportScoreMatches(b.sportscore.basketball, 'basketball')) upsertRow(row);
      for (const row of parseSportScoreMatches(b.sportscore.tennis, 'tennis')) upsertRow(row);
      for (const row of parseSportScoreMatches(b.sportscore.cricket, 'cricket')) upsertRow(row);
    }

    const freezeControls = (b as { controls?: { frozenMatchIds?: string[]; frozenMarkets?: string[]; leagueMarginsPct?: Record<string, number> } }).controls;
    const rows = Array.from(byId.values());
    if (freezeControls) {
      const frozenMatches = new Set(freezeControls.frozenMatchIds || []);
      const frozenMkts = new Set((freezeControls.frozenMarkets || []).map((x) => x.toUpperCase()));
      const margins = freezeControls.leagueMarginsPct || {};
      for (const r of rows) {
        const marginAdj = Number(margins[r.league.id] || 0);
        const isMatchFrozen = frozenMatches.has(r.id);
        for (const mk of r.markets) {
          const isMktFrozen = isMatchFrozen || frozenMkts.has(mk.code.toUpperCase());
          for (const o of mk.odds) {
            if (isMktFrozen) o.status = 'suspended';
            if (marginAdj !== 0 && o.price > 1.05) {
              o.price = clampOdds(o.price * (1 - marginAdj / 100));
            }
          }
        }
      }
    }
    return rows;
  },

  async fetchMoviOdds(): Promise<MatchRow[]> {
    try {
      const res = await fetch('/api/feeds/moviodds');
      if (!res.ok) return [];
      const json = (await res.json()) as { payloads?: unknown[] };
      if (!Array.isArray(json.payloads)) return [];
      const all: MatchRow[] = [];
      const seen = new Set<string>();
      for (const payload of json.payloads) {
        for (const row of parseMoviOddsPayload(payload)) {
          if (!seen.has(row.id)) {
            seen.add(row.id);
            all.push(row);
          }
        }
      }
      return all;
    } catch {
      return [];
    }
  },

  async fetchFanLineWire(): Promise<MatchRow[]> {
    try {
      const res = await fetch('/api/feeds/fanline');
      if (!res.ok) return [];
      const json = (await res.json()) as { payloads?: unknown[]; data?: unknown };
      const list = Array.isArray(json.payloads) ? json.payloads : json.data ? [json.data] : [];
      return list.flatMap((p) => parseFanlinePayload(p));
    } catch {
      return [];
    }
  },

  async fetchApiFootball(): Promise<MatchRow[]> {
    try {
      const res = await fetch('/api/feeds/apifootball');
      if (!res.ok) return [];
      const json = (await res.json()) as ApiFootballBundlePayload;
      return parseApiFootballPayload(json);
    } catch {
      return [];
    }
  },

  async fetchSportsApiPro(): Promise<MatchRow[]> {
    try {
      const res = await fetch('/api/feeds/sportsapipro');
      if (!res.ok) return [];
      const json = (await res.json()) as SportsApiProBundlePayload;
      return parseSportsApiProPayload(json);
    } catch {
      return [];
    }
  },

  async fetchSportsApiProMatchDetail(matchId: string, sport: string): Promise<MatchStats | null> {
    if (!matchId.startsWith('sap-')) return null;
    const rawId = matchId.replace(/^sap-(v[24]-)?/, '');
    try {
      const res = await fetch(
        `/api/feeds/sportsapipro/match/${encodeURIComponent(rawId)}/stats?sport=${encodeURIComponent(sport)}`
      );
      if (!res.ok) return null;
      const json = (await res.json()) as {
        ok?: boolean;
        data?: {
          statistics?: { statistics?: Array<{ period?: string; groups?: Array<{ statisticsItems?: Array<Record<string, unknown>> }> }> };
          incidents?: { incidents?: Array<Record<string, unknown>> };
        };
      };
      if (!json.ok || !json.data) return null;

      const rawGroups = json.data.statistics?.statistics?.[0]?.groups || [];
      const items = rawGroups.flatMap((g) => g.statisticsItems || []);
      const findStat = (hint: string, defH: number, defA: number) => {
        const s = items.find((r) => String(r.name || r.key || '').toLowerCase().includes(hint));
        if (!s) return [defH, defA];
        const parseVal = (v: unknown) => Number.parseFloat(String(v ?? '0').replace('%', '')) || 0;
        return [parseVal(s.homeValue ?? s.home), parseVal(s.awayValue ?? s.away)];
      };

      const [possH, possA] = findStat('possession', 50, 50);
      const [shotsH, shotsA] = findStat('total shots', 0, 0);
      const [sotH, sotA] = findStat('shots on target', 0, 0);
      const [corH, corA] = findStat('corner', 0, 0);
      const [foulH, foulA] = findStat('foul', 0, 0);
      const [ycH, ycA] = findStat('yellow card', 0, 0);
      const [rcH, rcA] = findStat('red card', 0, 0);

      const rawInc = json.data.incidents?.incidents || [];
      const events: MatchEvent[] = rawInc.slice(0, 20).map((inc, idx) => {
        const t = String(inc.incidentType || '').toLowerCase();
        const type: MatchEvent['type'] =
          t.includes('goal') ? 'goal' : t.includes('card') && String(inc.incidentClass || '').toLowerCase() === 'red' ? 'red_card' : t.includes('card') ? 'yellow_card' : t.includes('var') ? 'var' : 'substitution';
        const player = (inc.player as Record<string, unknown> | undefined)?.name || inc.playerName || 'Player';
        return {
          id: `${matchId}-sap-inc-${idx}`,
          minute: Number(inc.time ?? 1) || 1,
          type,
          team: inc.isHome === false ? 'away' : 'home',
          playerName: String(player),
          detail: inc.incidentClass ? String(inc.incidentClass) : '',
        };
      });

      if (items.length === 0 && events.length === 0) return null;
      return {
        possessionHome: possH,
        possessionAway: possA,
        shotsHome: shotsH,
        shotsAway: shotsA,
        shotsOnTargetHome: sotH,
        shotsOnTargetAway: sotA,
        cornersHome: corH,
        cornersAway: corA,
        foulsHome: foulH,
        foulsAway: foulA,
        yellowCardsHome: ycH,
        yellowCardsAway: ycA,
        redCardsHome: rcH,
        redCardsAway: rcA,
        xgHome: round2(shotsH * 0.12),
        xgAway: round2(shotsA * 0.12),
        events,
      };
    } catch {
      return null;
    }
  },

  async fetchSportScoreMatches(sport: string, limit = 40): Promise<unknown[]> {
    try {
      const res = await fetch(
        `/api/feeds/sportscore/matches?sport=${encodeURIComponent(sport)}&limit=${encodeURIComponent(String(limit))}`
      );
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: unknown };
      if (Array.isArray(json.data)) return json.data;
      if (json.data && typeof json.data === 'object') {
        const d = json.data as Record<string, unknown>;
        return (d.matches as unknown[]) || (d.results as unknown[]) || (d.data as unknown[]) || [];
      }
      return [];
    } catch {
      return [];
    }
  },

  async fetchSportScoreMatchDetail(matchId: string, sport: string): Promise<MatchStats | null> {
    if (matchId.startsWith('sap-')) {
      return this.fetchSportsApiProMatchDetail(matchId, sport);
    }
    if (!matchId.startsWith('ss-')) return null;
    const rawId = matchId.slice(3);
    try {
      const res = await fetch(
        `/api/feeds/sportscore/match/${encodeURIComponent(rawId)}?sport=${encodeURIComponent(sport)}`
      );
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: { match?: Record<string, unknown> } };
      const m = json.data?.match;
      if (!m) return null;

      const normalizeEventType = (rawType: string): MatchEvent['type'] => {
        const t = rawType.toLowerCase();
        if (t.includes('goal') || t.includes('pen')) return 'goal';
        if (t.includes('yellow')) return 'yellow_card';
        if (t.includes('red')) return 'red_card';
        if (t.includes('corner')) return 'corner';
        if (t.includes('var')) return 'var';
        return 'substitution';
      };

      const incidents = (m.incidents as Array<Record<string, unknown>>) || [];
      const events: MatchEvent[] = incidents.slice(0, 20).map((inc, idx) => ({
        id: `${matchId}-inc-${idx}`,
        minute: Number(inc.time ?? inc.minute ?? 1) || 1,
        type: normalizeEventType(String(inc.type || inc.incident_type || 'goal')),
        team: Number(inc.position ?? 1) === 2 ? 'away' : 'home',
        playerName: String(inc.player_name || inc.player || 'Player'),
        detail: inc.detail ? String(inc.detail) : '',
      }));

      const rawStats = (m.stats as Array<Record<string, unknown>>) || [];
      const findStat = (hint: string, defH: number, defA: number) => {
        const s = rawStats.find((r) => String(r.type || r.name || '').toLowerCase().includes(hint));
        return s ? [Number(s.home ?? defH) || 0, Number(s.away ?? defA) || 0] : [defH, defA];
      };

      const [possH, possA] = findStat('possess', 50, 50);
      const [shotsH, shotsA] = findStat('shots', 0, 0);
      const [sotH, sotA] = findStat('target', 0, 0);
      const [corH, corA] = findStat('corner', 0, 0);
      const [foulH, foulA] = findStat('foul', 0, 0);
      const [ycH, ycA] = findStat('yellow', 0, 0);
      const [rcH, rcA] = findStat('red', 0, 0);

      if (events.length === 0 && rawStats.length === 0) return null;

      return {
        possessionHome: possH,
        possessionAway: possA,
        shotsHome: shotsH,
        shotsAway: shotsA,
        shotsOnTargetHome: sotH,
        shotsOnTargetAway: sotA,
        cornersHome: corH,
        cornersAway: corA,
        foulsHome: foulH,
        foulsAway: foulA,
        yellowCardsHome: ycH,
        yellowCardsAway: ycA,
        redCardsHome: rcH,
        redCardsAway: rcA,
        xgHome: round2(shotsH * 0.12),
        xgAway: round2(shotsA * 0.12),
        events,
      };
    } catch {
      return null;
    }
  },

  async fetchSportScoreStandings(leagueSlug: string): Promise<unknown[]> {
    try {
      const res = await fetch(`/api/feeds/sportscore/standings?league=${encodeURIComponent(leagueSlug)}`);
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: unknown };
      if (Array.isArray(json.data)) return json.data;
      if (json.data && typeof json.data === 'object') {
        const d = json.data as Record<string, unknown>;
        return (d.standings as unknown[]) || (d.table as unknown[]) || (d.data as unknown[]) || [];
      }
      return [];
    } catch {
      return [];
    }
  },

  async fetchSportScoreTopScorers(leagueSlug: string): Promise<unknown[]> {
    try {
      const res = await fetch(`/api/feeds/sportscore/topscorers?league=${encodeURIComponent(leagueSlug)}`);
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: unknown };
      if (Array.isArray(json.data)) return json.data;
      if (json.data && typeof json.data === 'object') {
        const d = json.data as Record<string, unknown>;
        return (d.scorers as unknown[]) || (d.topscorers as unknown[]) || (d.data as unknown[]) || [];
      }
      return [];
    } catch {
      return [];
    }
  },
};
