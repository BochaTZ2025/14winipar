import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CasinoSoundEngine } from '../audio/casinoSoundEngine';
import { localEngine } from '../data/localEngine';
import { RemoteFeedClient } from '../data/remoteClients';
import { readServerToken, readStoredPrefs, syncArcadeSoundPrefs, writeServerToken, writeStoredPrefs } from '../data/storage';
import { getCountryByCode, CountryHelper } from '../domain/businessLogic';
import {
  type AppNotification,
  type AuthSession,
  type AviatorStatus,
  BetMode,
  type BetRow,
  type BonusProgress,
  type CasinoGame,
  type CasinoPlayRecord,
  type FreeBetVoucher,
  type KycInfo,
  Lang,
  type League,
  type MatchRow,
  type OddsChangePreference,
  type OddsFormat,
  type PayoutConfig,
  type ResponsibleLimits,
  type SavedSlip,
  type SecuritySettings,
  type Selection,
  type SiteSettings,
  type StatementRow,
  type VerifiedBetSlip,
  type VirtualBetRecord,
  type WalletInfo,
} from '../domain/types';
import { type CountryCode, DEFAULT_PAYOUT_CONFIG } from '../domain/businessLogic';

export interface ToastMessage {
  id: number;
  text: string;
}

export interface LiveAnnouncement {
  id: string;
  textSw: string;
  textEn: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

interface AppContextValue {
  route: string;
  navigate: (r: string) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  darkTheme: boolean;
  toggleTheme: () => void;
  casinoSoundEnabled: boolean;
  toggleCasinoSound: () => void;
  oddsFormat: OddsFormat;
  setOddsFormat: (f: OddsFormat) => void;
  highContrastOdds: boolean;
  setHighContrastOdds: (v: boolean) => void;
  compactTableView: boolean;
  setCompactTableView: (v: boolean) => void;
  quickBetEnabled: boolean;
  setQuickBetEnabled: (v: boolean) => void;
  favoriteTeamNames: string[];
  toggleFavoriteTeam: (name: string) => void;
  favoriteLeagueIds: string[];
  toggleFavoriteLeague: (id: string) => void;
  pushAlertsEnabled: boolean;
  togglePushAlerts: () => Promise<void>;
  casinoFunMode: boolean;
  setCasinoFunMode: (v: boolean) => void;
  isLoadingFeed: boolean;
  feedError: string | null;
  retryFeed: () => Promise<void>;
  oddsChangePref: OddsChangePreference;
  setOddsChangePref: (p: OddsChangePreference) => void;
  sseConnected: boolean;
  oddsDirections: Record<string, 'up' | 'down'>;
  liveAnnouncements: LiveAnnouncement[];
  session: AuthSession | null;
  wallet: WalletInfo | null;
  siteSettings: SiteSettings;
  leagues: League[];
  matches: MatchRow[];
  casinoGames: CasinoGame[];
  payoutConfig: PayoutConfig;
  aviatorStatus: AviatorStatus;
  selections: Selection[];
  stake: number;
  betMode: BetMode;
  quickStakes: number[];
  savedSlips: SavedSlip[];
  bets: BetRow[];
  statements: StatementRow[];
  vouchers: FreeBetVoucher[];
  bonusProgress: BonusProgress[];
  notifications: AppNotification[];
  kycInfo: KycInfo;
  limits: ResponsibleLimits;
  securitySettings: SecuritySettings;
  casinoHistory: CasinoPlayRecord[];
  virtualBets: VirtualBetRecord[];
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  leagueBrowserOpen: boolean;
  setLeagueBrowserOpen: (v: boolean) => void;
  verifyModalOpen: boolean;
  setVerifyModalOpen: (v: boolean) => void;
  showOffBet: BetRow | null;
  setShowOffBet: (b: BetRow | null) => void;
  selectedLeagueFilter: League | null;
  setSelectedLeagueFilter: (l: League | null) => void;
  toasts: ToastMessage[];
  showToast: (text: string) => void;
  refreshAll: () => void;
  toggleSelection: (sel: Selection) => void;
  quickBetSingle: (sel: Selection) => BetRow | null;
  replaceSelections: (next: Selection[]) => void;
  removeSelection: (oddId: string) => void;
  clearSelections: () => void;
  setStake: (s: number) => void;
  setBetMode: (m: BetMode) => void;
  saveQuickStakes: (arr: number[]) => void;
  updateSecuritySettings: (s: SecuritySettings) => void;
  signIn: (phone: string, pin: string, country: CountryCode) => Promise<AuthSession>;
  signUp: (phone: string, pin: string, confirmPin: string, promo: string, ageConfirmed: boolean, country: CountryCode, currency?: string) => Promise<AuthSession>;
  signOut: () => void;
  deleteAccount: () => void;
  verifyBetCode: (code: string) => Promise<VerifiedBetSlip | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialPrefs = readStoredPrefs();

  const [route, setRoute] = useState<string>('home');
  const [lang, setLangState] = useState<Lang>(initialPrefs.lang ?? Lang.SW);
  const [darkTheme, setDarkTheme] = useState<boolean>(initialPrefs.darkTheme ?? true);
  const [casinoSoundEnabled, setCasinoSoundEnabled] = useState<boolean>(initialPrefs.casinoSoundEnabled ?? true);
  const [oddsFormat, setOddsFormat] = useState<OddsFormat>(initialPrefs.oddsFormat ?? 'decimal');
  const [highContrastOdds, setHighContrastOdds] = useState<boolean>(initialPrefs.highContrastOdds ?? false);
  const [compactTableView, setCompactTableView] = useState<boolean>(initialPrefs.compactTableView ?? false);
  const [quickBetEnabled, setQuickBetEnabled] = useState<boolean>(initialPrefs.quickBetEnabled ?? false);
  const [favoriteTeamNames, setFavoriteTeamNames] = useState<string[]>(initialPrefs.favoriteTeamNames ?? []);
  const [favoriteLeagueIds, setFavoriteLeagueIds] = useState<string[]>(initialPrefs.favoriteLeagueIds ?? []);
  const [pushAlertsEnabled, setPushAlertsEnabled] = useState<boolean>(initialPrefs.pushAlertsEnabled ?? false);
  const casinoFunMode = false;
  const setCasinoFunMode = useCallback((_v: boolean) => {}, []);

  const [quickStakes, setQuickStakes] = useState<number[]>(initialPrefs.quickStakes ?? [500, 1000, 5000, 10000]);
  const [selections, setSelections] = useState<Selection[]>(initialPrefs.selections ?? []);
  const [stake, setStakeState] = useState<number>(initialPrefs.stake ?? 1000);
  const [betMode, setBetModeState] = useState<BetMode>(initialPrefs.betMode ?? BetMode.MULTIPLE);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(
    initialPrefs.securitySettings ?? {
      biometricEnabled: false,
      pinEnabled: false,
      securityPin: '',
      lockWalletAndBets: false,
    }
  );

  const [oddsChangePref, setOddsChangePref] = useState<OddsChangePreference>(initialPrefs.oddsChangePref ?? 'higher');

  const [session, setSession] = useState<AuthSession | null>(() => localEngine.getSession());
  const [wallet, setWallet] = useState<WalletInfo | null>(() => localEngine.getWallet());
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => localEngine.getSiteSettings());
  const [leagues, setLeagues] = useState<League[]>([]);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [casinoGames] = useState<CasinoGame[]>(() => localEngine.getCasinoGames());

  const [savedSlips, setSavedSlips] = useState<SavedSlip[]>(() => localEngine.getSavedSlips());
  const [bets, setBets] = useState<BetRow[]>(() => localEngine.getBets());
  const [statements, setStatements] = useState<StatementRow[]>(() => localEngine.getStatements());
  const [vouchers, setVouchers] = useState<FreeBetVoucher[]>(() => localEngine.getVouchers());
  const [bonusProgress, setBonusProgress] = useState<BonusProgress[]>(() => localEngine.getBonusProgress());
  const [notifications, setNotifications] = useState<AppNotification[]>(() => localEngine.getNotifications());
  const [kycInfo, setKycInfo] = useState<KycInfo>(() => localEngine.getKyc());
  const [limits, setLimits] = useState<ResponsibleLimits>(() => localEngine.getResponsibleLimits());
  const [casinoHistory, setCasinoHistory] = useState<CasinoPlayRecord[]>(() => localEngine.getCasinoHistory());
  const [virtualBets, setVirtualBets] = useState<VirtualBetRecord[]>(() => localEngine.getVirtualBets());

  const [isLoadingFeed, setIsLoadingFeed] = useState<boolean>(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [oddsDirections, setOddsDirections] = useState<Record<string, 'up' | 'down'>>({});
  const [liveAnnouncements, setLiveAnnouncements] = useState<LiveAnnouncement[]>([]);
  const prevOddsRef = useRef<Map<string, number>>(new Map());
  const prevNotifCountRef = useRef<number>(notifications.length);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [leagueBrowserOpen, setLeagueBrowserOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [showOffBet, setShowOffBet] = useState<BetRow | null>(null);
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<League | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const countryLimits = localEngine.getCountryLimits(session?.country, session?.currency);
  const aviatorStatus: AviatorStatus = {
    enabled: true,
    minStake: Math.min(100, countryLimits.minBet),
    maxStake: countryLimits.maxBet,
    maxPayout: Math.max(50_000, countryLimits.maxBet * 10),
    roundDelaySec: 5,
  };

  useEffect(() => {
    document.documentElement.classList.toggle('light', !darkTheme);
    document.documentElement.classList.toggle('dark', darkTheme);
    document.documentElement.classList.toggle('wp-high-contrast', highContrastOdds);
  }, [darkTheme, highContrastOdds]);

  useEffect(() => {
    CasinoSoundEngine.enabled = casinoSoundEnabled;
    syncArcadeSoundPrefs(casinoSoundEnabled);
  }, [casinoSoundEnabled]);

  useEffect(() => {
    writeStoredPrefs({
      lang,
      darkTheme,
      casinoSoundEnabled,
      quickStakes,
      selections,
      stake,
      betMode,
      securitySettings,
      oddsFormat,
      highContrastOdds,
      compactTableView,
      quickBetEnabled,
      favoriteTeamNames,
      favoriteLeagueIds,
      pushAlertsEnabled,
      casinoFunMode: false,
      oddsChangePref,
    });
  }, [
    lang,
    darkTheme,
    casinoSoundEnabled,
    quickStakes,
    selections,
    stake,
    betMode,
    securitySettings,
    oddsFormat,
    highContrastOdds,
    compactTableView,
    quickBetEnabled,
    favoriteTeamNames,
    favoriteLeagueIds,
    pushAlertsEnabled,
    oddsChangePref,
  ]);

  const showToast = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refreshAll = useCallback(() => {
    setSession(localEngine.getSession());
    setWallet(localEngine.getWallet());
    setSiteSettings(localEngine.getSiteSettings());
    setLeagues([...localEngine.getLeagues()]);
    setMatches([...localEngine.getMatches()]);
    setSavedSlips([...localEngine.getSavedSlips()]);
    setBets([...localEngine.getBets()]);
    setStatements([...localEngine.getStatements()]);
    setVouchers([...localEngine.getVouchers()]);
    setBonusProgress([...localEngine.getBonusProgress()]);
    setNotifications([...localEngine.getNotifications()]);
    setKycInfo(localEngine.getKyc());
    setLimits(localEngine.getResponsibleLimits());
    setCasinoHistory([...localEngine.getCasinoHistory()]);
    setVirtualBets([...localEngine.getVirtualBets()]);
  }, []);

  // Track odds deltas for live flash arrows (#1)
  const updateOddsDeltas = useCallback((rows: MatchRow[]) => {
    const nextDirs: Record<string, 'up' | 'down'> = {};
    const prevMap = prevOddsRef.current;
    for (const m of rows) {
      for (const mk of m.markets) {
        for (const o of mk.odds) {
          const old = prevMap.get(o.id);
          if (old != null && Math.abs(old - o.price) >= 0.01) {
            nextDirs[o.id] = o.price > old ? 'up' : 'down';
          }
          prevMap.set(o.id, o.price);
        }
      }
    }
    if (Object.keys(nextDirs).length > 0) {
      setOddsDirections(nextDirs);
      setTimeout(() => setOddsDirections({}), 3800);
    }
  }, []);

  // Fetch real matches & odds from unified sportsbook endpoint on boot and via SSE heartbeat
  const syncRemote = useCallback(async () => {
    try {
      const realMatches = await RemoteFeedClient.fetchSportsbookMatches();
      setFeedError(null);
      if (realMatches.length > 0) {
        updateOddsDeltas(realMatches);
        localEngine.mergeRemoteMatches(realMatches);
      } else {
        localEngine.clearRemoteMatches();
      }
      refreshAll();
    } catch (err) {
      localEngine.clearRemoteMatches();
      setFeedError(err instanceof Error ? err.message : 'Unable to load live matches');
      refreshAll();
    } finally {
      setIsLoadingFeed(false);
    }
  }, [refreshAll, updateOddsDeltas]);

  const retryFeed = useCallback(async () => {
    setIsLoadingFeed(true);
    setFeedError(null);
    await syncRemote();
  }, [syncRemote]);

  useEffect(() => {
    void syncRemote();
    const timer = setInterval(syncRemote, 30_000);

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      try {
        es = new EventSource('/api/stream/sportsbook');
        es.onopen = () => setSseConnected(true);
        es.onerror = () => setSseConnected(false);
        es.addEventListener('sportsbook-sync', (ev) => {
          setSseConnected(true);
          try {
            const payload = JSON.parse((ev as MessageEvent).data) as { announcements?: LiveAnnouncement[] };
            if (Array.isArray(payload.announcements)) {
              setLiveAnnouncements(payload.announcements);
            }
          } catch {
            // ignore
          }
          syncRemote();
        });
      } catch {
        setSseConnected(false);
      }
    }

    return () => {
      clearInterval(timer);
      if (es) es.close();
    };
  }, [syncRemote]);

  // Server pull sync so admin-granted Free Bets / Bonus Cash appear immediately
  const pullServerSnapshot = useCallback(async () => {
    const token = readServerToken();
    if (!token) return;
    try {
      const res = await fetch('/api/sync/pull', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as { user?: Record<string, unknown> | null };
      if (json.user && typeof json.user === 'object' && json.user.id && json.user.phone) {
        const current = localEngine.getSession();
        if (!current || current.userId === String(json.user.id)) {
          localEngine.hydrateServerUser(json.user as Parameters<typeof localEngine.hydrateServerUser>[0]);
          refreshAll();
        }
      }
    } catch {
      // ignore offline sync errors
    }
  }, [refreshAll]);

  useEffect(() => {
    void pullServerSnapshot();
    const timer = setInterval(pullServerSnapshot, 25_000);
    const onFocus = () => void pullServerSnapshot();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [pullServerSnapshot]);

  // Responsible Gambling Session Time Reminder (#1)
  useEffect(() => {
    const mins = limits.sessionReminderMinutes;
    if (!session || !mins || mins <= 0) return;
    const id = setInterval(() => {
      showToast(
        lang === Lang.SW
          ? `⏰ Ukumbusho wa Muda: Umecheza kwa dakika ${mins}. Cheza kwa uwajibikaji (18+).`
          : `⏰ Session Reminder: You have been playing for ${mins} min. Play responsibly (18+).`
      );
    }, mins * 60_000);
    return () => clearInterval(id);
  }, [session, limits.sessionReminderMinutes, lang, showToast]);

  // Browser push alert when new win/bet notification arrives (#32)
  useEffect(() => {
    if (notifications.length > prevNotifCountRef.current) {
      const latest = notifications[0];
      if (
        pushAlertsEnabled &&
        latest &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(latest.title, {
            body: latest.body,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // ignore
        }
      }
    }
    prevNotifCountRef.current = notifications.length;
  }, [notifications, pushAlertsEnabled]);

  // Live ticker every 4.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const { goalScored, changed } = localEngine.tickLiveMatchesAndSettle();
      if (goalScored) CasinoSoundEngine.playGoalHorn();
      if (changed) {
        const nextMatches = [...localEngine.getMatches()];
        updateOddsDeltas(nextMatches);
        setMatches(nextMatches);
        setWallet(localEngine.getWallet());
        setBets([...localEngine.getBets()]);
        setNotifications([...localEngine.getNotifications()]);
      }
    }, 4_500);
    return () => clearInterval(timer);
  }, [updateOddsDeltas]);

  const navigate = useCallback((r: string) => {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleFavoriteTeam = useCallback((name: string) => {
    setFavoriteTeamNames((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  }, []);

  const toggleFavoriteLeague = useCallback((id: string) => {
    setFavoriteLeagueIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const togglePushAlerts = useCallback(async () => {
    if (pushAlertsEnabled) {
      setPushAlertsEnabled(false);
      showToast(lang === Lang.SW ? 'Arifa za browser zimezimwa' : 'Browser alerts disabled');
      return;
    }
    if (typeof Notification === 'undefined') {
      showToast('Browser yako haiungi mkono arifa');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setPushAlertsEnabled(true);
      showToast(lang === Lang.SW ? 'Arifa za ushindi na magoli zimewashwa!' : 'Goal & win alerts enabled!');
    } else {
      showToast(lang === Lang.SW ? 'Ruhusa ya arifa imekataliwa' : 'Notification permission denied');
    }
  }, [pushAlertsEnabled, lang, showToast]);

  const toggleSelection = useCallback(
    (sel: Selection) => {
      setSelections((prev) => {
        const exists = prev.some((s) => s.oddId === sel.oddId);
        if (exists) {
          return prev.filter((s) => s.oddId !== sel.oddId);
        }
        if (betMode === BetMode.SINGLE) {
          return [sel];
        }
        if (betMode === BetMode.BET_BUILDER) {
          if (prev.length >= 20) {
            showToast('Upeo wa machaguo 20 kwenye Bet Builder');
            return prev;
          }
          return [...prev.filter((s) => !(s.matchId === sel.matchId && s.marketName === sel.marketName)), sel];
        }
        if (prev.length >= 30) {
          showToast('Upeo wa machaguo 30');
          return prev;
        }
        const filtered = prev.filter((s) => s.matchId !== sel.matchId);
        return [...filtered, sel];
      });
    },
    [betMode, showToast]
  );

  // 1-Click Quick Bet (#5)
  const quickBetSingle = useCallback(
    (sel: Selection): BetRow | null => {
      if (!session) {
        showToast(lang === Lang.SW ? 'Ingia kwanza kutumia Quick Bet' : 'Sign in first to use Quick Bet');
        navigate('auth');
        return null;
      }
      try {
        const placed = localEngine.placeBet(stake, [sel], BetMode.SINGLE, null, null);
        refreshAll();
        showToast(`⚡ Quick Bet #${placed.betCode}: ${sel.label} @${sel.price.toFixed(2)}`);
        return placed;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Quick Bet imeshindwa');
        return null;
      }
    },
    [session, stake, lang, navigate, refreshAll, showToast]
  );

  const replaceSelections = useCallback((next: Selection[]) => {
    setSelections(next);
  }, []);

  const removeSelection = useCallback((oddId: string) => {
    setSelections((prev) => prev.filter((s) => s.oddId !== oddId));
  }, []);

  const clearSelections = useCallback(() => {
    setSelections([]);
  }, []);

  const applyCurrencyStakes = useCallback((country: string, currency: string) => {
    const lim = localEngine.getCountryLimits(country, currency);
    if (lim.minBet <= 5) {
      setStakeState(5);
      setQuickStakes([1, 5, 10, 25]);
    } else if (lim.minBet <= 50) {
      setStakeState(50);
      setQuickStakes([20, 50, 100, 500]);
    } else {
      setStakeState(lim.minBet * 10);
      setQuickStakes([lim.minBet * 5, lim.minBet * 10, lim.minBet * 50, lim.minBet * 100]);
    }
  }, []);

  const signIn = useCallback(
    async (phone: string, pin: string, country: CountryCode) => {
      try {
        const res = localEngine.signIn(phone, pin, country);
        await localEngine.syncSessionWithServer(pin, 'login', res);
        applyCurrencyStakes(res.country, res.currency);
        refreshAll();
        return res;
      } catch (localErr) {
        // Fallback to server-side login when switching accounts or logging in on a fresh browser
        const spec = getCountryByCode(country);
        const normalized = CountryHelper.normalizePhoneForCountry(phone, spec) || phone.replace(/\D/g, '');
        const resp = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: normalized,
            country: spec.code,
            pin,
            mode: 'login',
          }),
        });
        const payload = (await resp.json().catch(() => ({}))) as {
          error?: string;
          token?: string;
          snapshot?: Parameters<typeof localEngine.hydrateServerUser>[0] | null;
        };
        if (!resp.ok || !payload.token || !payload.snapshot) {
          throw new Error(payload.error || (localErr instanceof Error ? localErr.message : 'Akaunti haijapatikana'));
        }
        writeServerToken(payload.token);
        const hydratedSession = localEngine.hydrateServerUser(payload.snapshot, pin);
        applyCurrencyStakes(hydratedSession.country, hydratedSession.currency);
        refreshAll();
        return hydratedSession;
      }
    },
    [refreshAll, applyCurrencyStakes]
  );

  const signUp = useCallback(
    async (
      phone: string,
      pin: string,
      confirmPin: string,
      promo: string,
      ageConfirmed: boolean,
      country: CountryCode,
      currency?: string
    ) => {
      const res = localEngine.signUp(phone, pin, confirmPin, promo, ageConfirmed, country, currency);
      await localEngine.syncSessionWithServer(pin, 'register', res);
      applyCurrencyStakes(res.country, res.currency);
      refreshAll();
      return res;
    },
    [refreshAll, applyCurrencyStakes]
  );

  const signOut = useCallback(() => {
    localEngine.signOut();
    refreshAll();
    navigate('home');
  }, [refreshAll, navigate]);

  const deleteAccount = useCallback(() => {
    const token = readServerToken();
    if (token) {
      fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    localEngine.deleteAccount();
    refreshAll();
    navigate('home');
  }, [refreshAll, navigate]);

  const verifyBetCode = useCallback(async (code: string) => {
    const local = localEngine.verifyBetByCode(code);
    if (local) return local;
    try {
      const res = await fetch(`/api/bets/verify/${encodeURIComponent(code.trim())}`);
      if (!res.ok) return null;
      const json = (await res.json()) as { slip?: VerifiedBetSlip };
      return json.slip ?? null;
    } catch {
      return null;
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        lang,
        setLang: setLangState,
        darkTheme,
        toggleTheme: () => setDarkTheme((d) => !d),
        casinoSoundEnabled,
        toggleCasinoSound: () => setCasinoSoundEnabled((s) => !s),
        oddsFormat,
        setOddsFormat,
        highContrastOdds,
        setHighContrastOdds,
        compactTableView,
        setCompactTableView,
        quickBetEnabled,
        setQuickBetEnabled,
        favoriteTeamNames,
        toggleFavoriteTeam,
        favoriteLeagueIds,
        toggleFavoriteLeague,
        pushAlertsEnabled,
        togglePushAlerts,
        casinoFunMode,
        setCasinoFunMode,
        isLoadingFeed,
        feedError,
        retryFeed,
        oddsChangePref,
        setOddsChangePref,
        sseConnected,
        oddsDirections,
        liveAnnouncements,
        session,
        wallet,
        siteSettings,
        leagues,
        matches,
        casinoGames,
        payoutConfig: DEFAULT_PAYOUT_CONFIG,
        aviatorStatus,
        selections,
        stake,
        betMode,
        quickStakes,
        savedSlips,
        bets,
        statements,
        vouchers,
        bonusProgress,
        notifications,
        kycInfo,
        limits,
        securitySettings,
        casinoHistory,
        virtualBets,
        searchOpen,
        setSearchOpen,
        searchQuery,
        setSearchQuery,
        leagueBrowserOpen,
        setLeagueBrowserOpen,
        verifyModalOpen,
        setVerifyModalOpen,
        showOffBet,
        setShowOffBet,
        selectedLeagueFilter,
        setSelectedLeagueFilter,
        toasts,
        showToast,
        refreshAll,
        toggleSelection,
        quickBetSingle,
        replaceSelections,
        removeSelection,
        clearSelections,
        setStake: setStakeState,
        setBetMode: setBetModeState,
        saveQuickStakes: (arr) => {
          const clean = arr.filter((x) => x >= 1).slice(0, 6);
          if (clean.length > 0) setQuickStakes(clean);
        },
        updateSecuritySettings: setSecuritySettings,
        signIn,
        signUp,
        signOut,
        deleteAccount,
        verifyBetCode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
