import {
  type AppNotification,
  type AuthSession,
  type AviatorRound,
  type BetMode,
  type BetRow,
  type BonusProgress,
  type CasinoGame,
  type CasinoPlayRecord,
  type FreeBetVoucher,
  type JackpotTicketRecord,
  type KycInfo,
  type Lang,
  type League,
  type MatchRow,
  type OddsChangePreference,
  type OddsFormat,
  type ResponsibleLimits,
  type SavedSlip,
  type SecuritySettings,
  type Selection,
  type SiteSettings,
  type StatementRow,
  type VirtualBetRecord,
  type WalletInfo,
} from '../domain/types';

export interface StoredUserRecord {
  id: string;
  phone: string;
  country: string;
  currency: string;
  pinHash: string;
  roles: string[];
  agentPromoCode: string | null;
  referredByPromo: string | null;
  createdAt: string;
  wallet: WalletInfo;
  limits: ResponsibleLimits;
  kyc: KycInfo & { frontUri?: string | null; backUri?: string | null };
  vouchers: FreeBetVoucher[];
  bonusProgress: BonusProgress[];
  notifications: AppNotification[];
  savedSlips: SavedSlip[];
  bets: BetRow[];
  statements: StatementRow[];
  aviatorRounds: AviatorRound[];
  casinoPlays: CasinoPlayRecord[];
  virtualBets: VirtualBetRecord[];
  jackpotTickets?: JackpotTicketRecord[];
  lastSpinDate?: string | null;
  lastCashbackClaimWeek?: string | null;
}

export interface StoredWithdrawalRequest {
  id: string;
  userId: string;
  userPhone: string;
  amount: number;
  currency?: string;
  country?: string;
  network: string;
  accountNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface StoredDatabase {
  activeUser: StoredUserRecord | null;
  activeSession: AuthSession | null;
  settings: SiteSettings;
  leagues: League[];
  matches: MatchRow[];
  casinoGames: CasinoGame[];
  withdrawals: StoredWithdrawalRequest[];
  bookingRegistry: Record<string, { stake: number; selections: Selection[] }>;
}

export interface AppPreferences {
  lang: Lang;
  darkTheme: boolean;
  casinoSoundEnabled: boolean;
  quickStakes: number[];
  selections: Selection[];
  stake: number;
  betMode: BetMode;
  securitySettings: SecuritySettings;
  oddsFormat?: OddsFormat;
  highContrastOdds?: boolean;
  compactTableView?: boolean;
  quickBetEnabled?: boolean;
  favoriteTeamNames?: string[];
  favoriteLeagueIds?: string[];
  pushAlertsEnabled?: boolean;
  casinoFunMode?: boolean;
  oddsChangePref?: OddsChangePreference;
}

const DB_KEY = 'winpari_web_db_v1';
const PREF_KEY = 'winpari_web_prefs_v1';
const TOKEN_KEY = 'winpari_server_token_v1';
const VERIFIED_API_CACHE_KEY = 'winpari_verified_api_matches_v1';

export function readServerToken(): string {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function writeServerToken(token: string): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function readStoredDb(): StoredDatabase | null {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredDatabase;
  } catch {
    return null;
  }
}

export function writeStoredDb(db: StoredDatabase): void {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function isLegacyMockMatchId(id: string): boolean {
  return id.startsWith('m-live-') || id.startsWith('m-up-');
}

export function readVerifiedApiCache(): { fetchedAt: string; matches: MatchRow[] } | null {
  try {
    const raw = window.localStorage.getItem(VERIFIED_API_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: string; matches?: MatchRow[] };
    if (!parsed || !Array.isArray(parsed.matches) || parsed.matches.length === 0) return null;
    const verified = parsed.matches.filter((m) => m && m.id && !isLegacyMockMatchId(m.id));
    if (verified.length === 0) return null;
    return { fetchedAt: String(parsed.fetchedAt || ''), matches: verified };
  } catch {
    return null;
  }
}

export function writeVerifiedApiCache(matches: MatchRow[]): void {
  try {
    const verified = matches.filter((m) => m && m.id && !isLegacyMockMatchId(m.id));
    if (verified.length === 0) {
      window.localStorage.removeItem(VERIFIED_API_CACHE_KEY);
      return;
    }
    window.localStorage.setItem(
      VERIFIED_API_CACHE_KEY,
      JSON.stringify({ fetchedAt: new Date().toISOString(), matches: verified })
    );
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function clearVerifiedApiCache(): void {
  try {
    window.localStorage.removeItem(VERIFIED_API_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function readStoredPrefs(): Partial<AppPreferences> {
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<AppPreferences>;
  } catch {
    return {};
  }
}

export function writeStoredPrefs(prefs: AppPreferences): void {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function syncArcadeSoundPrefs(enabled: boolean): void {
  try {
    window.localStorage.setItem('aviator_sound_enabled_v1', String(enabled));
    window.localStorage.setItem('jetx_sound_v1', String(enabled));
    window.localStorage.setItem('winpari_casino_sound_v1', String(enabled));
  } catch {
    // ignore
  }
}

export function hashPin(pin: string, salt: string): string {
  const input = `${salt}:winpari-pin-v1:${pin}`;
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
