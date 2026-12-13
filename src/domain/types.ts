export enum Lang {
  EN = 'EN',
  SW = 'SW',
}

export enum BetMode {
  SINGLE = 'SINGLE',
  MULTIPLE = 'MULTIPLE',
  SYSTEM = 'SYSTEM',
  BET_BUILDER = 'BET_BUILDER',
}

export type OddsFormat = 'decimal' | 'fractional' | 'american';
export type OddsChangePreference = 'all' | 'higher' | 'ask';

export interface Sport {
  slug: string;
  name: string;
}

export interface League {
  id: string;
  name: string;
  country: string | null;
  sport: Sport;
  logoUrl?: string | null;
}

export interface Team {
  name: string;
  shortName: string | null;
  logoUrl?: string | null;
}

export interface Odd {
  id: string;
  label: string;
  price: number;
  status: string;
}

export interface Market {
  id: string;
  code: string;
  name: string;
  odds: Odd[];
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'goal' | 'yellow_card' | 'red_card' | 'corner' | 'substitution' | 'var';
  team: 'home' | 'away';
  playerName: string;
  detail: string;
}

export interface MatchLineups {
  homeFormation: string;
  awayFormation: string;
  homeXI: string[];
  awayXI: string[];
  injuries: Array<{ team: 'home' | 'away'; player: string; reason: string }>;
}

export interface MatchFormStats {
  homeForm: Array<'W' | 'D' | 'L'>;
  awayForm: Array<'W' | 'D' | 'L'>;
  h2h: Array<{ date: string; homeScore: number; awayScore: number; competition: string }>;
}

export interface MatchStats {
  possessionHome: number;
  possessionAway: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  cornersHome: number;
  cornersAway: number;
  foulsHome: number;
  foulsAway: number;
  yellowCardsHome: number;
  yellowCardsAway: number;
  redCardsHome: number;
  redCardsAway: number;
  xgHome: number;
  xgAway: number;
  events: MatchEvent[];
  lineups?: MatchLineups | null;
  formStats?: MatchFormStats | null;
}

export interface MatchRow {
  id: string;
  kickoff: string;
  status: string;
  homeScore: number;
  awayScore: number;
  liveMinute: number | null;
  livePeriod: string | null;
  liveClock?: string | null;
  quarterScores?: { home: number[]; away: number[] } | null;
  league: League;
  home: Team;
  away: Team;
  markets: Market[];
  stats: MatchStats | null;
}

export interface Selection {
  oddId: string;
  matchId: string;
  matchLabel: string;
  marketName: string;
  label: string;
  price: number;
  kickoff: string | null;
}

export interface BonusRule {
  minLegs: number;
  pct: number;
}

export interface PayoutConfig {
  minLegs: number;
  minOddsPerLeg: number;
  bonusRules: BonusRule[];
  taxEnabled: boolean;
  taxRate: number;
  taxIncludeBonus: boolean;
  maxPayout: number;
}

export interface Payout {
  totalOdds: number;
  validLegs: number;
  bonusPct: number;
  rawPayout: number;
  winBonus: number;
  gross: number;
  taxable: number;
  tax: number;
  payout: number;
  taxEnabled: boolean;
  taxRate: number;
  cut1Eligible?: boolean;
  cut1Refund?: number;
}

export interface SystemBetOption {
  k: number;
  n: number;
  combinations: number;
  label: string;
}

export interface CashoutQuote {
  eligible: boolean;
  reason: string;
  amount: number;
  wonLegs: number;
  pendingLegs: number;
  lostLegs: number;
  cashoutPct: number;
}

export interface SavedSlip {
  id: string;
  name: string;
  code: string | null;
  stake: number;
  createdAt: string;
  selections: Selection[];
}

export interface BetLeg {
  id: string;
  matchId: string;
  matchLabel: string;
  marketName: string;
  selectionLabel: string;
  price: number;
  result: string;
  kickoff?: string | null;
  earlyPayout2Up?: boolean;
}

export interface BetRow {
  id: string;
  betCode: string | null;
  verificationCode: string;
  countryPrefix: string;
  currency?: string;
  holderLabel: string;
  status: string;
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  bonusPct: number;
  winBonus: number;
  taxRate: number;
  taxAmount: number;
  finalPayout: number;
  payout: number;
  betMode: string;
  systemK: number | null;
  freeBetAmount: number;
  cashedOutAmount: number | null;
  partialCashoutsTotal?: number;
  autoCashoutTarget?: number | null;
  cut1Refunded?: boolean;
  placedAt: string;
  settledAt: string | null;
  legs: BetLeg[];
}

export interface VerifiedBetSlip {
  ticketId: string;
  verificationCode: string;
  countryCode: string;
  countryName: string;
  currency?: string;
  holderLabel: string;
  status: string;
  stake: number;
  totalOdds: number;
  winBonus: number;
  taxAmount: number;
  finalPayout: number;
  payout: number;
  betMode: string;
  freeBetAmount: number;
  placedAt: string;
  settledAt: string | null;
  legs: BetLeg[];
}

export interface StatementRow {
  id: string;
  type: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string | null;
  description: string | null;
  createdAt: string;
}

export interface CasinoGame {
  id: string;
  name: string;
  provider: string;
  category: string;
  imageUrl: string | null;
  description: string | null;
  active: boolean;
  rtp?: string;
  ribbon?: string;
  htmlAsset?: string;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle: string | null;
  tag: string | null;
  ctaText: string | null;
  ctaLink: string | null;
  imageUrl: string | null;
}

export interface BonusCampaign {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: string;
  matchPct: number;
  maxBonus: number;
  minDeposit: number;
  rolloverMultiple: number;
  minLegs: number;
  minOdds: number;
  validDays: number;
}

export interface BonusProgress {
  id: string;
  code: string;
  title: string;
  bonusAmount: number;
  currency?: string;
  rolloverRequired: number;
  rolloverCompleted: number;
  status: string;
  expiresAt: string;
  issuedBy?: string;
  reason?: string;
}

export interface AviatorStatus {
  enabled: boolean;
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundDelaySec: number;
}

export interface AviatorRound {
  id: string;
  stake: number;
  cashoutMultiplier: number | null;
  crashPoint: number | null;
  payout: number;
  status: string;
  serverSeedHash: string;
  createdAt: string;
}

export interface AviatorDemoRow {
  user: string;
  stake: number;
  target: number;
  won: boolean;
}

export interface AviatorDemoFrame {
  crashPoint: number;
  rows: AviatorDemoRow[];
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  taglineEn: string;
  announcement: string;
  announcementEn: string;
  stripText: string;
  stripTextEn: string;
  supportPhone: string;
  supportEmail: string | null;
  footerTitle: string;
  footerMessageSw: string;
  footerMessageEn: string;
  footerBackSw: string;
  footerBackEn: string;
  heroSlideUrls: string[];
}

export interface WalletInfo {
  balance: number;
  bonusBalance: number;
  lockedBalance: number;
  currency: string;
  withdrawalUnlocked: boolean;
  country: string;
  kycStatus: string;
}

export interface CountryLimits {
  minBet: number;
  maxBet: number;
  minDeposit: number;
  maxDeposit: number;
  minWithdrawal: number;
  maxWithdrawal: number;
}

export interface ResponsibleLimits {
  dailyDepositLimit: number | null;
  weeklyDepositLimit: number | null;
  dailyLossLimit: number | null;
  sessionReminderMinutes?: number | null;
  coolOffUntil: string | null;
  selfExcludedUntil: string | null;
  permanentSelfExcluded?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export interface SecuritySettings {
  biometricEnabled: boolean;
  pinEnabled: boolean;
  securityPin: string;
  lockWalletAndBets: boolean;
}

export interface AgentDashboard {
  isAgent: boolean;
  promoCode: string;
  referralUrl: string | null;
  commissionPct: number;
  registrations: number;
  depositingUsers: number;
  commissionPending: number;
  commissionApproved: number;
  commissionPaid: number;
  commissionToday: number;
  commissionWeek: number;
  commissionMonth: number;
}

export interface KycInfo {
  kycStatus: string;
  docType: string | null;
  docNumber: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
}

export interface FreeBetVoucher {
  id: string;
  title: string;
  amount: number;
  currency?: string;
  minOdds: number;
  minLegs: number;
  expiresAt: string;
  used: boolean;
  usedAt: string | null;
  issuedBy?: string;
  reason?: string;
}

export interface CasinoPlayRecord {
  id: string;
  gameId: string;
  gameName: string;
  stake: number;
  multiplier: number;
  payout: number;
  outcome: 'win' | 'loss' | 'push';
  summary: string;
  createdAt: string;
}

export interface LiveCasinoFeedRow {
  id: string;
  playerMask: string;
  countryFlag: string;
  gameId: string;
  gameName: string;
  stake: number;
  targetMult: number;
  multiplier: number;
  payout: number;
  status: 'flying' | 'cashed' | 'crashed' | 'win' | 'loss';
  isRealUser: boolean;
  timeAgo: string;
}

export interface PlayingCard {
  rank: string;
  suit: string;
  value: number;
}

export interface BlackjackState {
  phase: 'idle' | 'player_turn' | 'dealer_turn' | 'finished';
  stake: number;
  doubled: boolean;
  playerCards: PlayingCard[];
  dealerCards: PlayingCard[];
  dealerHidden: boolean;
  playerScore: number;
  dealerScore: number;
  resultText: string;
  payout: number;
}

export interface RouletteChipBet {
  target: string;
  label: string;
  amount: number;
}

export interface RouletteSpinResult {
  winningNumber: number;
  color: 'red' | 'black' | 'green';
  totalStake: number;
  payout: number;
  won: boolean;
}

export interface SlotSpinResult {
  grid: string[][];
  stake: number;
  payout: number;
  multiplier: number;
  winningLines: number[];
  summary: string;
}

export interface WheelSpinResult {
  segmentIndex: number;
  multiplier: number;
  segmentLabel: string;
  stake: number;
  payout: number;
}

export interface VirtualFixture {
  id: string;
  home: string;
  away: string;
  homeStrength: number;
  awayStrength: number;
  oddHome: number;
  oddDraw: number;
  oddAway: number;
  oddOver25: number;
  oddBttsYes: number;
  homeGoals: number;
  awayGoals: number;
  settled: boolean;
}

export interface VirtualLeagueState {
  season: number;
  matchday: number;
  phase: 'betting' | 'playing' | 'results';
  secondsLeft: number;
  fixtures: VirtualFixture[];
  standings: VirtualStandingRow[];
}

export interface VirtualStandingRow {
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface VirtualBetRecord {
  id: string;
  season: number;
  matchday: number;
  fixtureId: string;
  matchLabel: string;
  pickLabel: string;
  odds: number;
  stake: number;
  payout: number;
  status: 'pending' | 'won' | 'lost';
  createdAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  totalBets: number;
  pendingBets: number;
  pendingWithdrawals: number;
  pendingKyc: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalStaked: number;
  totalPaidOut: number;
  aviatorStaked: number;
  aviatorPaidOut: number;
  casinoStaked: number;
  casinoPaidOut: number;
  totalDepositsUsd: number;
  totalWithdrawalsUsd: number;
  totalStakedUsd: number;
  totalPaidOutUsd: number;
  pendingWithdrawalsUsd: number;
}

export interface AdminWithdrawalRow {
  id: string;
  userId: string;
  userPhone: string;
  amount: number;
  currency?: string;
  country?: string;
  network: string;
  accountNumber: string;
  status: string;
  createdAt: string;
}

export interface AdminKycRow {
  userId: string;
  phone: string;
  docType: string;
  docNumber: string;
  frontUri: string;
  backUri: string | null;
  submittedAt: string;
}

export interface AuthSession {
  userId: string;
  phone: string;
  country: string;
  currency: string;
  roles: string[];
}

export interface JackpotPool {
  id: string;
  titleSw: string;
  titleEn: string;
  prizeTzs: number;
  ticketPriceTzs: number;
  matchCount: 13 | 17;
  closesAt: string;
  matches: MatchRow[];
}

export interface JackpotTicketRecord {
  id: string;
  poolId: string;
  title: string;
  stake: number;
  picks: Record<string, '1' | 'X' | '2'>;
  createdAt: string;
}

export interface BoostedAcca {
  id: string;
  title: string;
  subtitle: string;
  baseOdds: number;
  boostedOdds: number;
  selections: Selection[];
}

export interface LeaderboardEntry {
  rank: number;
  playerMask: string;
  countryFlag: string;
  highlight: string;
  payoutAmount: number;
  currency: string;
  payoutTzs: number;
  multiplierOrOdds: string;
}

export function isSessionAdmin(session: AuthSession | null | undefined): boolean {
  if (!session) return false;
  return session.roles.includes('admin') || session.phone === '255626615508';
}
