import { describe, expect, it } from 'vitest';
import {
  ACTIVE_COUNTRIES,
  AviatorLogic,
  CashoutHelper,
  CountryHelper,
  CurrencyConverter,
  Cut1Helper,
  DEFAULT_PAYOUT_CONFIG,
  MarketViewHelper,
  MatchFilterHelper,
  MatchTimeFormatter,
  OddsFormatter,
  PaymentRouting,
  PayoutCalculator,
  SystemBetCalculator,
  TimeFormatter,
  TwoUpHelper,
  getCountryByCode,
} from '../businessLogic';
import { localEngine } from '../../data/localEngine';
import { validateKycDocumentFormat } from '../jackpotAndPromos';
import { parseSportsApiProPayload } from '../../data/remoteClients';
import { Lang, type BetRow, type MatchRow, type Selection } from '../types';

const makeSel = (matchId: string, price: number, label = '1', marketName = '1X2'): Selection => ({
  oddId: `${matchId}-${label}`,
  matchId,
  matchLabel: `Team A vs Team B (${matchId})`,
  marketName,
  label,
  price,
  kickoff: null,
});

describe('PayoutCalculator & SystemBetCalculator', () => {
  it('computes 3-leg acca payout with win bonus and Tanzania 10% tax', () => {
    const sels = [makeSel('m1', 2.0), makeSel('m2', 2.0), makeSel('m3', 1.5)];
    const res = PayoutCalculator.calculatePayout(1000, sels, DEFAULT_PAYOUT_CONFIG);
    // totalOdds = 6.0, rawPayout = 6000, bonusPct = 3% => winBonus = 180, gross = 6180
    // tax base = 6000 - 1000 = 5000, tax = 500, final = 5680
    expect(res.totalOdds).toBe(6);
    expect(res.validLegs).toBe(3);
    expect(res.bonusPct).toBe(3);
    expect(res.winBonus).toBe(180);
    expect(res.tax).toBe(500);
    expect(res.payout).toBe(5680);
  });

  it('computes Free Bet payout excluding stake from return', () => {
    const sels = [makeSel('m1', 2.5), makeSel('m2', 2.0)];
    const res = PayoutCalculator.calculatePayout(1000, sels, DEFAULT_PAYOUT_CONFIG, false, 1000);
    // totalOdds = 5.0 => rawPayout = 1000 * (5 - 1) = 4000, tax = 10% of 4000 = 400 => 3600
    expect(res.rawPayout).toBe(4000);
    expect(res.winBonus).toBe(0);
    expect(res.tax).toBe(400);
    expect(res.payout).toBe(3600);
  });

  it('computes System 2/3 combinations and average payout', () => {
    const sels = [makeSel('m1', 2.0), makeSel('m2', 2.0), makeSel('m3', 2.0)];
    const opts = SystemBetCalculator.optionsFor(sels);
    expect(opts).toHaveLength(1);
    expect(opts[0]).toMatchObject({ k: 2, n: 3, combinations: 3 });

    const sys = SystemBetCalculator.calculateSystemPayout(3000, sels, 2, DEFAULT_PAYOUT_CONFIG);
    // 3 combos * (1000 stake * 4.0 odds) = 12000 raw, tax = (12000 - 3000)*0.1 = 900 => 11100
    expect(sys.rawPayout).toBe(12000);
    expect(sys.tax).toBe(900);
    expect(sys.payout).toBe(11100);
  });
});

describe('CashoutHelper, Cut1Helper & TwoUpHelper', () => {
  const baseBet: BetRow = {
    id: 'bet-1',
    betCode: 'WP1234',
    verificationCode: 'TZ12345678901',
    countryPrefix: 'TZ',
    holderLabel: '+255 71***001',
    status: 'pending',
    stake: 2000,
    totalOdds: 6.0,
    potentialPayout: 12000,
    bonusPct: 0,
    winBonus: 0,
    taxRate: 10,
    taxAmount: 1000,
    finalPayout: 11000,
    payout: 0,
    betMode: 'MULTIPLE',
    systemK: null,
    freeBetAmount: 0,
    cashedOutAmount: null,
    placedAt: new Date().toISOString(),
    settledAt: null,
    legs: [
      { id: 'l1', matchId: 'm1', matchLabel: 'Simba vs Yanga', marketName: '1X2', selectionLabel: '1', price: 2.0, result: 'won' },
      { id: 'l2', matchId: 'm2', matchLabel: 'Arsenal vs Chelsea', marketName: '1X2', selectionLabel: '1', price: 3.0, result: 'pending' },
    ],
  };

  it('produces eligible cashout quote higher when pending live leg is leading', () => {
    const liveMap = new Map<string, MatchRow>([
      [
        'm2',
        {
          id: 'm2',
          kickoff: new Date().toISOString(),
          status: 'live',
          homeScore: 2,
          awayScore: 0,
          liveMinute: 68,
          livePeriod: '2H',
          league: { id: 'epl', name: 'Premier League', country: 'England', sport: { slug: 'football', name: 'Football' } },
          home: { name: 'Arsenal', shortName: 'ARS' },
          away: { name: 'Chelsea', shortName: 'CHE' },
          markets: [],
          stats: null,
        },
      ],
    ]);
    const quote = CashoutHelper.quoteForBet(baseBet, liveMap);
    expect(quote.eligible).toBe(true);
    expect(quote.wonLegs).toBe(1);
    expect(quote.amount).toBeGreaterThan(2000);
    expect(quote.amount).toBeLessThan(baseBet.finalPayout);
  });

  it('validates Cut-1 5+ legs eligibility and triggers refund on single lost leg', () => {
    const five = [1, 2, 3, 4, 5].map((i) => makeSel(`m${i}`, 1.4));
    expect(Cut1Helper.isTicketEligible(five)).toBe(true);
    expect(Cut1Helper.isTicketEligible(five.slice(0, 4))).toBe(false);

    const settledLegs = [
      { result: 'won', price: 1.5 },
      { result: 'won', price: 1.4 },
      { result: 'won', price: 1.8 },
      { result: 'won', price: 1.6 },
      { result: 'lost', price: 2.1 },
    ];
    expect(Cut1Helper.shouldTriggerRefund(settledLegs)).toBe(true);
    expect(Cut1Helper.shouldTriggerRefund([...settledLegs.slice(0, 3), { result: 'lost', price: 1.5 }, { result: 'lost', price: 2.1 }])).toBe(false);
  });

  it('triggers 2-Up Early Payout when selected 1X2 team leads by 2+ goals', () => {
    expect(TwoUpHelper.triggersEarlyPayout('1X2', '1', 2, 0)).toBe(true);
    expect(TwoUpHelper.triggersEarlyPayout('1X2', '1', 2, 1)).toBe(false);
    expect(TwoUpHelper.triggersEarlyPayout('1X2', '2', 1, 3)).toBe(true);
    expect(TwoUpHelper.triggersEarlyPayout('Over/Under 2.5', 'Over 2.5', 3, 0)).toBe(false);
  });
});

describe('OddsFormatter, Country Trust, CurrencyConverter & KYC Validator', () => {
  it('formats odds across decimal, fractional, and american formats', () => {
    expect(OddsFormatter.format(2.5, 'decimal')).toBe('2.50');
    expect(OddsFormatter.format(2.5, 'fractional')).toBe('3/2');
    expect(OddsFormatter.format(2.5, 'american')).toBe('+150');
    expect(OddsFormatter.format(1.5, 'american')).toBe('-200');
  });

  it('produces country-specific trust badges and payout statements', () => {
    expect(CountryHelper.trustedBadge('TZ', Lang.EN)).toContain('Tanzania');
    expect(CountryHelper.trustedBadge('GB', Lang.EN)).toContain('United Kingdom');
    expect(CountryHelper.trustedStatement('TZ', 'TZS', Lang.EN)).toContain('Mobile Money');
    expect(CountryHelper.trustedStatement('US', 'USD', Lang.EN)).toContain('Mastercard & Visa');
    expect(CountryHelper.trustedStatement('US', 'USD', Lang.EN)).toContain('USD');
  });

  it('converts TZS, UGX, and USD cleanly for multi-currency reporting', () => {
    expect(CurrencyConverter.convertFromTzs(1000, 'TZS')).toBe(1000);
    expect(CurrencyConverter.convertFromTzs(1000, 'UGX')).toBe(1420);
    expect(CurrencyConverter.convert(2700, 'TZS', 'USD')).toBeCloseTo(1, 1);
  });

  it('validates TZ NIDA, UG NIN, and Passport formats', () => {
    expect(validateKycDocumentFormat('national_id', '19900101123450000123').valid).toBe(true);
    expect(validateKycDocumentFormat('national_id', 'CM90012345ABCD').valid).toBe(true);
    expect(validateKycDocumentFormat('national_id', '123').valid).toBe(false);
    expect(validateKycDocumentFormat('passport', 'AB123456').valid).toBe(true);
    expect(validateKycDocumentFormat('passport', '12').valid).toBe(false);
  });
});

describe('Sportsbook Hierarchy, Time Windows & Exact Receipt Timestamp', () => {
  it('filters upcoming matches within 1h and 3h windows accurately', () => {
    const now = Date.parse('2026-12-12T12:00:00.000Z');
    const makeMatch = (id: string, offsetMin: number, status = 'scheduled'): MatchRow => ({
      id,
      kickoff: new Date(now + offsetMin * 60_000).toISOString(),
      status,
      homeScore: 0,
      awayScore: 0,
      liveMinute: null,
      livePeriod: null,
      league: { id: 'epl', name: 'Premier League', country: 'England', sport: { slug: 'football', name: 'Football' } },
      home: { name: 'Arsenal', shortName: 'ARS' },
      away: { name: 'Chelsea', shortName: 'CHE' },
      markets: [],
      stats: null,
    });
    const list = [
      makeMatch('m30', 30),
      makeMatch('m120', 120),
      makeMatch('m300', 300),
      makeMatch('mft', -90, 'finished'),
    ];
    expect(MatchFilterHelper.upcomingWindow(list, '1h', now).map((m) => m.id)).toEqual(['m30']);
    expect(MatchFilterHelper.upcomingWindow(list, '3h', now).map((m) => m.id)).toEqual(['m30', 'm120']);
    expect(MatchFilterHelper.isFinished(list[3])).toBe(true);
    expect(MatchFilterHelper.isFinished(list[0])).toBe(false);
  });

  it('matches GG/NG and BTTS market codes and formats exact receipt timestamp with seconds and EAT', () => {
    expect(MarketViewHelper.matchesCode('GG/NG', 'BTTS')).toBe(true);
    expect(MarketViewHelper.matchesCode('BTTS', 'GG/NG')).toBe(true);
    const formatted = TimeFormatter.exactReceiptTime('2026-12-12T15:05:09.000Z');
    expect(formatted).toContain(':09 EAT (UTC+3)');
    expect(formatted).toContain('18:05:09');
  });
});

describe('Country Expansion & Abliner Deposit Method Rules', () => {
  it('allows USSD Push and Mastercard for Tanzania and Uganda only', () => {
    expect(ACTIVE_COUNTRIES.length).toBeGreaterThanOrEqual(8);
    expect(PaymentRouting.supportsUssdPush('TZ')).toBe(true);
    expect(PaymentRouting.supportsUssdPush('UG')).toBe(true);
    expect(PaymentRouting.availableDepositMethods('TZ')).toEqual(['ussd', 'card']);
    expect(PaymentRouting.availableDepositMethods('UG')).toEqual(['ussd', 'card']);
  });

  it('restricts Kenya, Rwanda, Nigeria, Ghana, South Africa, and International to Mastercard only', () => {
    for (const code of ['KE', 'RW', 'NG', 'GH', 'ZA', 'US'] as const) {
      expect(PaymentRouting.supportsUssdPush(code)).toBe(false);
      expect(PaymentRouting.availableDepositMethods(code)).toEqual(['card']);
      const resolved = PaymentRouting.resolveDepositRouting('0712345678', getCountryByCode(code), 'ussd');
      expect(resolved.method).toBe('card');
      expect(resolved.gateway).toBe('ABLINER');
    }
  });

  it('normalizes phone numbers for newly added and worldwide countries', () => {
    expect(CountryHelper.normalizePhoneForCountry('0712 345 678', getCountryByCode('KE'))).toBe('254712345678');
    expect(CountryHelper.normalizePhoneForCountry('0803 123 4567', getCountryByCode('NG'))).toBe('2348031234567');
    expect(CountryHelper.normalizePhoneForCountry('0782 123 456', getCountryByCode('RW'))).toBe('250782123456');
    expect(CountryHelper.normalizePhoneForCountry('07700 900123', getCountryByCode('GB'))).toBe('447700900123');
    expect(CountryHelper.normalizePhoneForCountry('0151 23456789', getCountryByCode('DE'))).toBe('4915123456789');
    expect(CountryHelper.normalizePhoneForCountry('98765 43210', getCountryByCode('IN'))).toBe('919876543210');
    expect(CountryHelper.normalizePhoneForCountry('11 98765 4321', getCountryByCode('BR'))).toBe('5511987654321');
  });

  it('saves chosen worldwide country and custom currency on signup and computes matching limits', () => {
    expect(ACTIVE_COUNTRIES.length).toBeGreaterThanOrEqual(45);
    const deUsd = localEngine.signUp('01512345678', '4321', '4321', '', true, 'DE', 'USD');
    expect(deUsd.country).toBe('DE');
    expect(deUsd.currency).toBe('USD');
    expect(localEngine.getWallet()?.country).toBe('DE');
    expect(localEngine.getWallet()?.currency).toBe('USD');
    expect(localEngine.getCountryLimits('DE', 'USD').minBet).toBe(1);

    const gbGbp = localEngine.signUp('07700900456', '4321', '4321', '', true, 'GB', 'GBP');
    expect(gbGbp.country).toBe('GB');
    expect(gbGbp.currency).toBe('GBP');
    expect(localEngine.getVouchers()[0]?.amount).toBe(1);
    expect(localEngine.getCountryLimits('GB', 'GBP').minDeposit).toBe(2);
  });
});

describe('SportsAPI Pro V2 + V4 Parser', () => {
  it('parses V4 leagues, matches, and best bookmaker odds (odds/max) with proper nations and expanded markets', () => {
    const rows = parseSportsApiProPayload({
      configured: true,
      leagues: [
        { id: 3, name: 'NBC Premier League', categoryName: 'Tanzania', sportId: 1 },
        { id: 42, name: 'NBA', categoryName: 'USA', sportId: 2 },
      ],
      v4Matches: [
        {
          id: 9798283,
          homeTeam: 'Young Africans',
          homeTeamAbbr: 'YAN',
          awayTeam: 'Simba SC',
          awayTeamAbbr: 'SIM',
          matchDate: '2026-12-13 16:00:00+00',
          status: null,
          inplay: false,
          sportSlug: 'football',
          leagueId: 3,
        },
        {
          id: 9798284,
          homeTeam: 'LA Lakers',
          awayTeam: 'Boston Celtics',
          matchDate: '2026-12-13 21:00:00+00',
          inplay: true,
          homeScore: 54,
          awayScore: 51,
          sportSlug: 'basketball',
          leagueId: 42,
        },
      ],
      v4OddsMax: {
        '9798283': {
          '100': { odds: [{ o1: 2.15, oX: 3.2, o2: 3.45, bid: 170, bookie_name: 'Stake.com' }] },
        },
        '9798284': {
          '100': { odds: [{ o1: 1.82, o2: 2.02 }] },
        },
      },
      v2Feeds: {
        tennisLive: [
          {
            id: 15988472,
            homeTeam: { id: 1, name: 'Jack Clements' },
            awayTeam: { id: 2, name: 'Robin Eldin' },
            homeScore: { current: 1, period1: 7, point: '40' },
            awayScore: { current: 0, period1: 5, point: '15' },
            status: { type: 'inprogress', description: '2nd set', code: 9 },
            tournament: {
              name: 'ATP Challenger Melbourne',
              category: { name: 'Australia', country: { name: 'Australia' } },
            },
            startTimestamp: 1775952000,
          },
        ],
      },
    });

    expect(rows).toHaveLength(3);
    const tzMatch = rows.find((r) => r.id === 'sap-9798283');
    expect(tzMatch?.league.country).toBe('Tanzania');
    expect(tzMatch?.league.name).toBe('NBC Premier League');
    expect(tzMatch?.markets.some((m) => m.code === '1X2')).toBe(true);
    expect(tzMatch?.markets.some((m) => m.code === 'GG/NG')).toBe(true);
    expect(tzMatch?.markets[0].odds[0].price).toBe(2.15);

    const nbaMatch = rows.find((r) => r.id === 'sap-9798284');
    expect(nbaMatch?.status).toBe('live');
    expect(nbaMatch?.league.sport.slug).toBe('basketball');
    expect(nbaMatch?.league.country).toBe('USA');
    expect(nbaMatch?.markets[0].code).toBe('ML');

    const tennisMatch = rows.find((r) => r.id === 'sap-15988472');
    expect(tennisMatch?.status).toBe('live');
    expect(tennisMatch?.league.sport.slug).toBe('tennis');
    expect(tennisMatch?.league.country).toBe('Australia');
    expect(tennisMatch?.livePeriod).toContain('40-15');
  });
});

describe('Real-Money Casino Logos, HTML5 Frame Ledger & Aviator Stakes', () => {
  it('assigns real /assets/img_casino_*.jpg artwork to all active casino games', () => {
    const games = localEngine.getCasinoGames();
    expect(games.length).toBeGreaterThanOrEqual(8);
    for (const game of games) {
      expect(game.imageUrl).toMatch(/^\/assets\/img_casino_[a-z0-9]+\.jpg$/);
    }
  });

  it('debits, refunds, and settles real account balance cleanly across HTML5 casino games and Aviator', () => {
    const session = localEngine.signUp('0712889900', '4321', '4321', '', true, 'TZ');
    expect(session.currency).toBe('TZS');

    // Logged in user with 0 balance cannot place stakes
    expect(() => localEngine.debitCasinoFrameStake('cg-golden7', 'Golden 777', 500)).toThrow();
    expect(() => localEngine.aviatorStart(500)).toThrow();

    // Fund account with 5,000 TZS real deposit
    const dep = localEngine.deposit(5000, 'M-Pesa', '0712889900');
    expect(dep.wallet.balance).toBe(5000);

    // Atomic frame debit + refund
    const afterDebit = localEngine.debitCasinoFrameStake('cg-roulette', 'Royal Roulette', 1000);
    expect(afterDebit).toBe(4000);
    const afterRefund = localEngine.refundCasinoStake('cg-roulette', 'Royal Roulette', 1000);
    expect(afterRefund).toBe(5000);

    // Debit + settle win
    localEngine.debitCasinoFrameStake('cg-golden7', 'Golden 777', 500);
    const afterWin = localEngine.settleCasinoFrameRound('cg-golden7', 'Golden 777', 500, 2000, 'win', 'Triple Cherry');
    expect(afterWin).toBe(6500);
    expect(localEngine.getCasinoHistory()[0]).toMatchObject({ gameId: 'cg-golden7', stake: 500, payout: 2000, outcome: 'win' });

    // Real-money Aviator start & cashout
    const started = localEngine.aviatorStart(1000);
    expect(localEngine.getWallet()?.balance).toBe(5500);
    const cashed = localEngine.aviatorCashout(started.round.id, 2.0);
    expect(cashed.payout).toBe(2000);
    expect(localEngine.getWallet()?.balance).toBe(7500);

    // Supports low-denomination currencies such as USD minBet=1 without 100-unit floor bug
    localEngine.switchUserCurrency('USD');
    const usdBal = localEngine.getWallet()!.balance;
    expect(AviatorLogic.validStake(1, 1, 5000, usdBal)).toBe(true);
    const usdRound = localEngine.aviatorStart(1);
    expect(usdRound.round.stake).toBe(1);
  });
});

describe('Basketball Live Points & Clock Formatting', () => {
  it('formats basketball quarter and countdown clock cleanly without football minute suffixes', () => {
    expect(
      MatchTimeFormatter.formatLiveClockBadge({
        liveMinute: null,
        livePeriod: '3rd quarter',
        liveClock: '04:32',
        league: { id: 'nba', name: 'NBA', country: 'USA', sport: { slug: 'basketball', name: 'Basketball' } },
      })
    ).toBe('Q3 · 04:32');

    expect(
      MatchTimeFormatter.formatCompactLiveTime({
        liveMinute: null,
        livePeriod: '2nd quarter',
        liveClock: '0:45',
        league: { id: 'nba', name: 'NBA', country: 'USA', sport: { slug: 'basketball', name: 'Basketball' } },
      })
    ).toBe('Q2 0:45');

    expect(
      MatchTimeFormatter.formatLiveClockBadge({
        liveMinute: null,
        livePeriod: 'Halftime',
        liveClock: null,
        league: { id: 'nba', name: 'NBA', country: 'USA', sport: { slug: 'basketball', name: 'Basketball' } },
      })
    ).toBe('HT');
  });

  it('extracts live basketball points, quarter breakdown, period, and remaining clock from SportsAPIPro V2', () => {
    const rows = parseSportsApiProPayload({
      configured: true,
      leagues: [],
      v4Matches: [],
      v4OddsMax: {},
      v2Feeds: {
        basketballLive: [
          {
            id: 22334455,
            homeTeam: { id: 10, name: 'Milwaukee Bucks' },
            awayTeam: { id: 11, name: 'Miami Heat' },
            homeScore: { current: 86, period1: 29, period2: 27, period3: 30 },
            awayScore: { current: 81, period1: 24, period2: 31, period3: 26 },
            status: { type: 'inprogress', description: '3rd quarter', code: 15 },
            time: { played: 448, max: 720 },
            tournament: {
              name: 'NBA',
              category: { name: 'USA', country: { name: 'USA' } },
            },
            startTimestamp: 1775952000,
          },
        ],
      },
    });

    expect(rows).toHaveLength(1);
    const bball = rows[0];
    expect(bball.status).toBe('live');
    expect(bball.homeScore).toBe(86);
    expect(bball.awayScore).toBe(81);
    expect(bball.liveMinute).toBeNull();
    expect(bball.livePeriod).toBe('Q3');
    expect(bball.liveClock).toBe('4:32');
    expect(bball.quarterScores).toEqual({
      home: [29, 27, 30],
      away: [24, 31, 26],
    });
    expect(MatchTimeFormatter.formatLiveClockBadge(bball)).toBe('Q3 · 4:32');
  });
});

describe('Responsible Gaming Limits, Cool-Off & Permanent Self-Exclusion', () => {
  it('enforces daily loss limit, cool-off, and irreversible permanent self-exclusion', () => {
    localEngine.signUp('0712998877', '4321', '4321', '', true, 'US', 'USD');
    localEngine.deposit(100, '', 'Card Deposit');

    // Enforce daily loss limit of $10
    localEngine.saveResponsibleLimits({
      dailyDepositLimit: 500,
      weeklyDepositLimit: 1000,
      dailyLossLimit: 10,
      sessionReminderMinutes: 30,
      coolOffUntil: null,
      selfExcludedUntil: null,
      permanentSelfExcluded: false,
    });
    // Simulate casino wager exceeding daily loss limit
    localEngine.debitCasinoFrameStake('cg-golden7', 'Golden 7s Deluxe', 12);
    expect(() => localEngine.debitCasinoFrameStake('cg-golden7', 'Golden 7s Deluxe', 5)).toThrow();

    // Activate cool-off -> blocks deposits
    localEngine.saveResponsibleLimits({
      ...localEngine.getResponsibleLimits(),
      coolOffUntil: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(() => localEngine.deposit(20, '', 'Card Deposit')).toThrow();

    // Activate permanent self-exclusion -> cannot be lifted
    localEngine.saveResponsibleLimits({
      ...localEngine.getResponsibleLimits(),
      permanentSelfExcluded: true,
    });
    expect(() =>
      localEngine.saveResponsibleLimits({
        ...localEngine.getResponsibleLimits(),
        permanentSelfExcluded: false,
      })
    ).toThrow();
  });
});


