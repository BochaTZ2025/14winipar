import {
  type BoostedAcca,
  type JackpotPool,
  type MatchRow,
  type Selection,
} from './types';

export function buildBoostedAccas(matches: MatchRow[]): BoostedAcca[] {
  const scheduledFootball = matches
    .filter((m) => m.league.sport.slug === 'football' && m.status === 'scheduled')
    .slice(0, 12);

  if (scheduledFootball.length < 3) return [];

  const toSel = (m: MatchRow, label: '1' | 'X' | '2' | 'Over 2.5'): Selection | null => {
    const mkt =
      label === 'Over 2.5'
        ? m.markets.find((mk) => mk.code.startsWith('O/U'))
        : m.markets.find((mk) => mk.code === '1X2');
    const odd = mkt?.odds.find((o) => o.label === label) ?? mkt?.odds[0];
    if (!mkt || !odd) return null;
    return {
      oddId: odd.id,
      matchId: m.id,
      matchLabel: `${m.home.name} vs ${m.away.name}`,
      marketName: mkt.name,
      label: odd.label,
      price: Math.round(odd.price * 1.12 * 100) / 100,
      kickoff: m.kickoff,
    };
  };

  const accas: BoostedAcca[] = [];

  const homeTriple = scheduledFootball
    .slice(0, 3)
    .map((m) => toSel(m, '1'))
    .filter((x): x is Selection => x !== null);
  if (homeTriple.length === 3) {
    const base = homeTriple.reduce((a, b) => a * (b.price / 1.12), 1);
    const boosted = homeTriple.reduce((a, b) => a * b.price, 1);
    accas.push({
      id: 'boost-home-power',
      title: 'Home Power Boosted Treble (+15%)',
      subtitle: 'Top 3 home favorites boosted for higher returns',
      baseOdds: Math.round(base * 100) / 100,
      boostedOdds: Math.round(boosted * 100) / 100,
      selections: homeTriple,
    });
  }

  const goalsQuad = scheduledFootball
    .slice(3, 7)
    .map((m) => toSel(m, 'Over 2.5'))
    .filter((x): x is Selection => x !== null);
  if (goalsQuad.length >= 3) {
    const base = goalsQuad.reduce((a, b) => a * (b.price / 1.12), 1);
    const boosted = goalsQuad.reduce((a, b) => a * b.price, 1);
    accas.push({
      id: 'boost-goals-fiesta',
      title: 'Goals Fiesta Over 2.5 Boost (+18%)',
      subtitle: `${goalsQuad.length}-Fold high-scoring fixtures`,
      baseOdds: Math.round(base * 100) / 100,
      boostedOdds: Math.round(boosted * 100) / 100,
      selections: goalsQuad,
    });
  }

  return accas;
}

export function buildJackpotPools(matches: MatchRow[]): JackpotPool[] {
  const poolMatches = matches.filter((m) => m.league.sport.slug === 'football');
  const nextWeek = new Date(Date.now() + 3 * 86_400_000).toISOString();
  const list13 = poolMatches.slice(0, 13);
  const list17 = poolMatches.slice(0, 17);

  return [
    {
      id: 'jp-13-midweek',
      titleSw: 'WinPari Midweek Super Jackpot 13',
      titleEn: 'WinPari Midweek Super Jackpot 13',
      prizeTzs: 25_000_000,
      ticketPriceTzs: 1_000,
      matchCount: 13,
      closesAt: nextWeek,
      matches: list13,
    },
    {
      id: 'jp-17-mega',
      titleSw: 'WinPari Mega Weekend Jackpot 17',
      titleEn: 'WinPari Mega Weekend Jackpot 17',
      prizeTzs: 100_000_000,
      ticketPriceTzs: 2_000,
      matchCount: 17,
      closesAt: nextWeek,
      matches: list17,
    },
  ];
}

export const DAILY_SPIN_SEGMENTS = [
  { id: 'seg-1', label: 'Free Bet (Small)', type: 'freebet' as const, valueTzs: 500, color: '#16A34A' },
  { id: 'seg-2', label: 'Try Again', type: 'none' as const, valueTzs: 0, color: '#334155' },
  { id: 'seg-3', label: 'Bonus Boost', type: 'bonus' as const, valueTzs: 1000, color: '#EAB308' },
  { id: 'seg-4', label: 'Free Bet Boost', type: 'freebet' as const, valueTzs: 1200, color: '#38BDF8' },
  { id: 'seg-5', label: 'Super Free Bet', type: 'freebet' as const, valueTzs: 2000, color: '#22C55E' },
  { id: 'seg-6', label: 'Try Again', type: 'none' as const, valueTzs: 0, color: '#475569' },
  { id: 'seg-7', label: 'Mega Bonus', type: 'bonus' as const, valueTzs: 5000, color: '#F97316' },
  { id: 'seg-8', label: 'Cash Prize', type: 'cash' as const, valueTzs: 1500, color: '#C084FC' },
];

export function validateKycDocumentFormat(docType: string, docNumber: string): { valid: boolean; message: string } {
  const clean = docNumber.trim().replace(/\s+/g, '');
  if (docType === 'national_id') {
    // NIDA Tanzania (20 digits) or Uganda NIN (14 alphanumeric)
    const isTzNida = /^\d{20}$/.test(clean);
    const isUgNin = /^[A-Z]{2}[A-Z0-9]{12}$/i.test(clean);
    if (isTzNida || isUgNin || clean.length >= 8) {
      return {
        valid: true,
        message: isTzNida
          ? 'NIDA 20-digit format verified'
          : isUgNin
            ? 'Uganda NIN format verified'
            : 'National ID format accepted for manual check',
      };
    }
    return { valid: false, message: 'NIDA inapaswa kuwa na tarakimu 20 (au Uganda NIN herufi/namba 14)' };
  }
  if (docType === 'passport') {
    if (/^[A-Z0-9]{6,12}$/i.test(clean)) {
      return { valid: true, message: 'Passport number format valid' };
    }
    return { valid: false, message: 'Namba ya Pasipoti inapaswa kuwa herufi/namba 6–12' };
  }
  if (clean.length >= 6) {
    return { valid: true, message: 'Driving licence format accepted' };
  }
  return { valid: false, message: 'Weka namba sahihi ya leseni (angalau herufi 6)' };
}

export function formatUssdSmsBooking(selections: Selection[], stake: number, bookingCode: string): {
  ussdString: string;
  smsBody: string;
} {
  const pickSummary = selections
    .slice(0, 5)
    .map((s) => `${s.matchId.slice(-4)}:${s.label}`)
    .join(',');
  return {
    ussdString: `*150*88*${bookingCode}*${Math.round(stake)}#`,
    smsBody: `WINPARI BOOK ${bookingCode} STAKE ${Math.round(stake)} [${pickSummary}]`,
  };
}
