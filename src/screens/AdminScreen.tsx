import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Coins,
  Gift,
  Megaphone,
  MessageSquare,
  Send,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { readServerToken, StoredUserRecord } from '../data/storage';
import {
  CurrencyConverter,
  MoneyFormatter,
  SUPPORTED_CURRENCIES,
  TimeFormatter,
  getCountryByCode,
} from '../domain/businessLogic';
import { isSessionAdmin } from '../domain/types';
import { useApp } from '../state/AppContext';

interface CurrencyBreakdownRow {
  currency: string;
  users: number;
  depositsNative: number;
  stakedNative: number;
  pendingLiabilityNative: number;
}

interface AdminInsights {
  reportingCurrency: string;
  totalLiabilityUsd: number;
  maxExposureMatchLabel: string;
  maxExposureUsd: number;
  topExposureNative: Record<string, number>;
  totalDepositsUsd: number;
  totalWithdrawalsUsd: number;
  totalStakedUsd: number;
  totalPaidOutUsd: number;
  currencyBreakdown: CurrencyBreakdownRow[];
  fraudAlerts: Array<{ userId: string; reason: string; severity: 'high' | 'medium' }>;
  promoRoi: Array<{ code: string; redemptions: number; stakeVolumeUsd: number; depositsUsd: number }>;
  recentAudit: Array<{
    id: string;
    matchId: string;
    matchLabel: string;
    score: string;
    betsSettled: number;
    source: 'auto' | 'manual';
    settledAt: string;
  }>;
}

interface AdminServerUser {
  userId: string;
  phone: string;
  country: string;
  currency: string;
  balance: number;
  bonusBalance: number;
  activeVouchers: number;
  betsCount: number;
  createdAt: string;
}

interface AdminControls {
  frozenMatchIds: string[];
  frozenMarkets: string[];
  leagueMarginsPct: Record<string, number>;
  instantWithdrawLimitTzs: number;
}

interface SupportTicketAdminRow {
  id: string;
  userPhone: string;
  subject: string;
  category: string;
  status: 'open' | 'answered' | 'closed';
  messages: Array<{ sender: 'user' | 'agent'; text: string; createdAt: string }>;
  createdAt: string;
}

function normalizeAdminInsights(raw: unknown): AdminInsights | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const exposureArr = Array.isArray(obj.exposure) ? (obj.exposure as Array<Record<string, unknown>>) : [];
  const topExp = exposureArr[0];

  const totalLiabilityUsd = Number.isFinite(Number(obj.totalLiabilityUsd))
    ? Number(obj.totalLiabilityUsd)
    : Math.round(exposureArr.reduce((sum, e) => sum + (Number(e?.potentialLiabilityUsd ?? e?.potentialLiability) || 0), 0));

  const maxExposureMatchLabel =
    typeof obj.maxExposureMatchLabel === 'string' && obj.maxExposureMatchLabel
      ? obj.maxExposureMatchLabel
      : String(topExp?.matchLabel || 'No open match exposure');

  const maxExposureUsd = Number.isFinite(Number(obj.maxExposureUsd))
    ? Number(obj.maxExposureUsd)
    : Math.round(Number(topExp?.potentialLiabilityUsd ?? topExp?.potentialLiability) || 0);

  const topExposureNative =
    topExp?.nativeBreakdown && typeof topExp.nativeBreakdown === 'object'
      ? (topExp.nativeBreakdown as Record<string, number>)
      : {};

  const rawBreakdown = Array.isArray(obj.currencyBreakdown)
    ? (obj.currencyBreakdown as Array<Record<string, unknown>>)
    : [];
  const currencyBreakdown: CurrencyBreakdownRow[] = rawBreakdown.map((r) => ({
    currency: String(r?.currency || 'USD'),
    users: Number(r?.users || 0) || 0,
    depositsNative: Number(r?.depositsNative || 0) || 0,
    stakedNative: Number(r?.stakedNative || 0) || 0,
    pendingLiabilityNative: Number(r?.pendingLiabilityNative || 0) || 0,
  }));

  const rawFraud = Array.isArray(obj.fraudAlerts) ? (obj.fraudAlerts as Array<Record<string, unknown>>) : [];
  const fraudAlerts = rawFraud.map((fa) => ({
    userId: String(fa?.userId || fa?.userPhone || 'Unknown'),
    reason: String(fa?.reason || ''),
    severity: (fa?.severity === 'high' ? 'high' : 'medium') as 'high' | 'medium',
  }));

  const rawPromo = Array.isArray(obj.promoRoi)
    ? (obj.promoRoi as Array<Record<string, unknown>>)
    : Array.isArray(obj.promoAnalytics)
      ? (obj.promoAnalytics as Array<Record<string, unknown>>)
      : [];
  const promoRoi = rawPromo.map((p) => ({
    code: String(p?.code || ''),
    redemptions: Number(p?.redemptions ?? p?.users ?? 0) || 0,
    stakeVolumeUsd: Number(p?.stakeVolumeUsd ?? p?.stakeVolume ?? 0) || 0,
    depositsUsd: Number(p?.depositsUsd ?? 0) || 0,
  }));

  const rawAudit = Array.isArray(obj.recentAudit)
    ? (obj.recentAudit as Array<Record<string, unknown>>)
    : Array.isArray(obj.settlementAudit)
      ? (obj.settlementAudit as Array<Record<string, unknown>>)
      : [];
  const recentAudit = rawAudit.map((a) => ({
    id: String(a?.id || ''),
    matchId: String(a?.matchId || ''),
    matchLabel: String(a?.matchLabel || ''),
    score: String(a?.score || '0-0'),
    betsSettled: Number(a?.betsSettled || 0) || 0,
    source: (a?.source === 'manual' ? 'manual' : 'auto') as 'auto' | 'manual',
    settledAt: String(a?.settledAt || ''),
  }));

  return {
    reportingCurrency: String(obj.reportingCurrency || 'USD'),
    totalLiabilityUsd,
    maxExposureMatchLabel,
    maxExposureUsd,
    topExposureNative,
    totalDepositsUsd: Number(obj.totalDepositsUsd || 0) || 0,
    totalWithdrawalsUsd: Number(obj.totalWithdrawalsUsd || 0) || 0,
    totalStakedUsd: Number(obj.totalStakedUsd || 0) || 0,
    totalPaidOutUsd: Number(obj.totalPaidOutUsd || 0) || 0,
    currencyBreakdown,
    fraudAlerts,
    promoRoi,
    recentAudit,
  };
}

function normalizeAdminControls(raw: unknown): AdminControls {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    frozenMatchIds: Array.isArray(obj.frozenMatchIds) ? obj.frozenMatchIds.map(String) : [],
    frozenMarkets: Array.isArray(obj.frozenMarkets) ? obj.frozenMarkets.map(String) : [],
    leagueMarginsPct:
      obj.leagueMarginsPct && typeof obj.leagueMarginsPct === 'object'
        ? (obj.leagueMarginsPct as Record<string, number>)
        : {},
    instantWithdrawLimitTzs: Number(obj.instantWithdrawLimitTzs) || 50_000,
  };
}

export const AdminScreen: React.FC = () => {
  const { session, leagues, matches, siteSettings, refreshAll, showToast } = useApp();
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [leagueId, setLeagueId] = useState(leagues[0]?.id || 'lg-tz-nbc');
  const [announcementDraft, setAnnouncementDraft] = useState(siteSettings.announcement);

  // Server Insights, Users & Controls state
  const [insights, setInsights] = useState<AdminInsights | null>(null);
  const [serverUsers, setServerUsers] = useState<AdminServerUser[]>([]);
  const [controls, setControls] = useState<AdminControls>({
    frozenMatchIds: [],
    frozenMarkets: [],
    leagueMarginsPct: {},
    instantWithdrawLimitTzs: 50_000,
  });
  const [tickets, setTickets] = useState<SupportTicketAdminRow[]>([]);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Professional Bonus & Free Bet Studio state
  const [grantUserId, setGrantUserId] = useState('');
  const [grantPhone, setGrantPhone] = useState('');
  const [grantType, setGrantType] = useState<'freebet' | 'bonus_cash'>('freebet');
  const [grantAmt, setGrantAmt] = useState('5');
  const [grantCurrency, setGrantCurrency] = useState('USD');
  const [grantTitle, setGrantTitle] = useState('Official Welcome Free Bet');
  const [grantReason, setGrantReason] = useState('Admin promotional reward');
  const [grantMinOdds, setGrantMinOdds] = useState('1.40');
  const [grantMinLegs, setGrantMinLegs] = useState('2');
  const [grantRollover, setGrantRollover] = useState('5');
  const [grantValidDays, setGrantValidDays] = useState('7');
  const [grantBusy, setGrantBusy] = useState(false);

  // Scheduled bilingual announcement inputs
  const [schedSw, setSchedSw] = useState('');
  const [schedEn, setSchedEn] = useState('');

  // Margin override inputs
  const [marginLeagueId, setMarginLeagueId] = useState(leagues[0]?.id || 'lg-tz-nbc');
  const [marginValue, setMarginValue] = useState('5');

  const loadAdminServerData = useCallback(async () => {
    try {
      const token = readServerToken();
      const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [insRes, usrRes, tktRes] = await Promise.all([
        fetch('/api/admin/insights', { headers: authHeaders }),
        fetch('/api/admin/users', { headers: authHeaders }),
        fetch('/api/support/tickets?all=1', { headers: authHeaders }),
      ]);
      if (insRes.ok) {
        const data = (await insRes.json()) as {
          insights?: unknown;
          controls?: unknown;
          supportTickets?: SupportTicketAdminRow[];
        };
        if (data.insights) setInsights(normalizeAdminInsights(data.insights));
        if (data.controls) setControls(normalizeAdminControls(data.controls));
        if (Array.isArray(data.supportTickets) && !tktRes.ok) setTickets(data.supportTickets);
      }
      if (usrRes.ok) {
        const uData = (await usrRes.json()) as { users?: AdminServerUser[] };
        if (Array.isArray(uData.users)) {
          setServerUsers(uData.users);
          setGrantUserId((prev) => prev || uData.users![0]?.userId || '');
        }
      }
      if (tktRes.ok) {
        const tData = (await tktRes.json()) as { tickets?: SupportTicketAdminRow[] };
        if (Array.isArray(tData.tickets)) setTickets(tData.tickets);
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    if (isSessionAdmin(session)) {
      void loadAdminServerData();
    }
  }, [session, loadAdminServerData]);

  const selectedServerUser = useMemo(
    () => serverUsers.find((u) => u.userId === grantUserId) ?? null,
    [serverUsers, grantUserId]
  );

  const previewTargetCurrency = selectedServerUser?.currency || 'USD';
  const previewConvertedAmount = useMemo(() => {
    const raw = Number(grantAmt || 0);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return CurrencyConverter.convert(raw, grantCurrency, previewTargetCurrency);
  }, [grantAmt, grantCurrency, previewTargetCurrency]);

  if (!isSessionAdmin(session)) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-3">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#EF4444]" />
        <h1 className="text-lg font-black">Ruhusa ya Admin Pekee</h1>
        <p className="text-xs text-[var(--wp-muted)]">
          Ingia kwa akaunti yenye jukumu la Admin (mf. 0626615508) kuona dashibodi hii.
        </p>
      </div>
    );
  }

  const overview = localEngine.adminOverview();
  const withdrawals = localEngine.adminPendingWithdrawals();
  const kycQueue = localEngine.adminKycQueue();

  const saveControls = async (next: AdminControls, toastMsg: string) => {
    setControls(next);
    const token = readServerToken();
    try {
      const res = await fetch('/api/admin/controls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(next),
      });
      if (res.ok) {
        showToast(toastMsg);
      } else {
        showToast('Imeshindikana kuhifadhi mipangilio (Ruhusa ya Admin inahitajika)');
      }
    } catch {
      showToast('Imeshindikana kuhifadhi mipangilio ya server');
    }
  };

  const toggleMatchFreeze = (matchId: string) => {
    const exists = controls.frozenMatchIds.includes(matchId);
    const nextIds = exists
      ? controls.frozenMatchIds.filter((id) => id !== matchId)
      : [...controls.frozenMatchIds, matchId];
    void saveControls(
      { ...controls, frozenMatchIds: nextIds },
      exists ? 'Mechi imefunguliwa (Unfrozen)' : 'Mechi imezuiwa (Frozen)'
    );
  };

  const handleGrantBonusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = readServerToken();
    const amt = Number(grantAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Weka kiasi sahihi cha zawadi (> 0)');
      return;
    }
    if (!grantUserId && !grantPhone.trim()) {
      showToast('Chagua mchezaji au weka namba ya simu.');
      return;
    }

    setGrantBusy(true);
    try {
      const res = await fetch('/api/admin/grant-bonus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: grantUserId || undefined,
          phone: grantPhone.trim() || undefined,
          grantType,
          amount: amt,
          currency: grantCurrency,
          title: grantTitle.trim() || (grantType === 'freebet' ? 'Official Free Bet' : 'Official Bonus Cash'),
          reason: grantReason.trim() || 'Admin promotional reward',
          minOdds: Number(grantMinOdds) || 1.4,
          minLegs: Number(grantMinLegs) || 2,
          rolloverMultiple: Number(grantRollover) || 5,
          validDays: Number(grantValidDays) || 7,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        grantedAmount?: number;
        targetCurrency?: string;
        targetPhone?: string;
        targetUserId?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Imeshindikana kutuma zawadi');
      }

      // If admin sent bonus to themselves in current browser session, pull snapshot immediately
      if (session && (data.targetUserId === session.userId || data.targetPhone === session.phone)) {
        const pullRes = await fetch('/api/sync/pull', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (pullRes.ok) {
          const pullData = (await pullRes.json()) as {
            snapshot?: (Partial<StoredUserRecord> & { id: string; phone: string }) | null;
          };
          if (pullData.snapshot?.id && pullData.snapshot?.phone) {
            localEngine.hydrateServerUser(pullData.snapshot);
          }
        }
      }

      refreshAll();
      await loadAdminServerData();
      showToast(
        `${grantType === 'freebet' ? 'Free Bet' : 'Bonus Cash'} ${MoneyFormatter.money(
          data.grantedAmount ?? amt,
          data.targetCurrency || grantCurrency
        )} imetumwa kwa ${data.targetPhone || 'mchezaji'}!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana kutuma zawadi');
    } finally {
      setGrantBusy(false);
    }
  };

  const handlePublishScheduledAnnouncement = async () => {
    if (!schedSw.trim()) return;
    const token = readServerToken();
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ textSw: schedSw.trim(), textEn: schedEn.trim() || schedSw.trim() }),
      });
      if (res.ok) {
        setSchedSw('');
        setSchedEn('');
        showToast('Tangazo la moja kwa moja limechapishwa!');
      }
    } catch {
      showToast('Imeshindikana kuchapisha tangazo');
    }
  };

  const handleReplySupportTicket = async (id: string, close = false) => {
    const text = (ticketReplies[id] || '').trim();
    if (!text) return;
    const token = readServerToken();
    try {
      const res = await fetch(`/api/support/tickets/${encodeURIComponent(id)}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: text, asAgent: true, close }),
      });
      const data = (await res.json()) as { ticket?: SupportTicketAdminRow };
      if (res.ok && data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === id ? data.ticket! : t)));
        setTicketReplies((prev) => ({ ...prev, [id]: '' }));
        showToast('Jibu limetumwa kwa mchezaji!');
      }
    } catch {
      showToast('Imeshindikana kutuma jibu');
    }
  };

  const handleManualSettle = async (m: (typeof matches)[number]) => {
    const hs = Math.max(1, m.homeScore);
    const as = m.awayScore;
    localEngine.adminForceSettleMatch(m.id, hs, as);
    const token = readServerToken();
    try {
      await fetch('/api/admin/settlement-audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          matchId: m.id,
          matchLabel: `${m.home.name} vs ${m.away.name}`,
          score: `${hs}-${as}`,
          betsSettled: 1,
        }),
      });
      await loadAdminServerData();
    } catch {
      // ignore offline
    }
    refreshAll();
    showToast(`Settled ${m.home.name} vs ${m.away.name}`);
  };

  const baseDepositsUsd = insights ? insights.totalDepositsUsd : overview.totalDepositsUsd;
  const baseWithdrawalsUsd = insights ? insights.totalWithdrawalsUsd : overview.totalWithdrawalsUsd;
  const baseStakedUsd = insights ? insights.totalStakedUsd : overview.totalStakedUsd;
  const basePaidOutUsd = insights ? insights.totalPaidOutUsd : overview.totalPaidOutUsd;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 py-4 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black">WinPari Admin Console</h1>
          <p className="text-[11px] text-[var(--wp-muted)]">
            Base Reporting Currency: <strong>USD</strong> · Multi-Currency Risk & Treasury
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminServerData()}
          className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface)] px-3 py-1.5 text-xs font-bold"
        >
          Sync Live Telemetry
        </button>
      </div>

      {/* Overview + USD Risk Liability Exposure */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { k: 'Registered Users', v: String(Math.max(overview.totalUsers, serverUsers.length)) },
          { k: 'Local Active Bets', v: `${overview.totalBets} (${overview.pendingBets} pending)` },
          { k: 'Pending WD / KYC', v: `${overview.pendingWithdrawals} / ${overview.pendingKyc}` },
          {
            k: 'Open Liability (USD)',
            v: MoneyFormatter.money(insights ? insights.totalLiabilityUsd : baseStakedUsd, 'USD'),
          },
        ].map((card) => (
          <div key={card.k} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3">
            <div className="text-[11px] text-[var(--wp-muted)]">{card.k}</div>
            <div className="mt-1 text-sm font-black">{card.v}</div>
          </div>
        ))}
      </div>

      {/* Unified USD Base Treasury Summary */}
      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#22C55E]">
          <Coins className="h-4 w-4" />
          Global Treasury Summary (Unified USD Base)
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
          <div className="rounded-lg bg-[var(--wp-surface)] p-2.5">
            <div className="text-[10px] text-[var(--wp-muted)]">Total Deposits</div>
            <div className="font-black text-[#22C55E]">{MoneyFormatter.money(baseDepositsUsd, 'USD')}</div>
          </div>
          <div className="rounded-lg bg-[var(--wp-surface)] p-2.5">
            <div className="text-[10px] text-[var(--wp-muted)]">Total Withdrawals</div>
            <div className="font-black">{MoneyFormatter.money(baseWithdrawalsUsd, 'USD')}</div>
          </div>
          <div className="rounded-lg bg-[var(--wp-surface)] p-2.5">
            <div className="text-[10px] text-[var(--wp-muted)]">Pending WD</div>
            <div className="font-black text-[#EAB308]">{MoneyFormatter.money(overview.pendingWithdrawalsUsd, 'USD')}</div>
          </div>
          <div className="rounded-lg bg-[var(--wp-surface)] p-2.5">
            <div className="text-[10px] text-[var(--wp-muted)]">Sports Staked</div>
            <div className="font-black">{MoneyFormatter.money(baseStakedUsd, 'USD')}</div>
          </div>
          <div className="rounded-lg bg-[var(--wp-surface)] p-2.5">
            <div className="text-[10px] text-[var(--wp-muted)]">Sports Paid Out</div>
            <div className="font-black text-[#38BDF8]">{MoneyFormatter.money(basePaidOutUsd, 'USD')}</div>
          </div>
        </div>
      </div>

      {insights && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#EAB308]/35 bg-[#EAB308]/10 p-3.5 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-black text-[#EAB308]">
              <BarChart3 className="h-4 w-4" />
              Top Single-Match Risk Liability
            </div>
            <div className="font-bold">{insights.maxExposureMatchLabel}</div>
            <div className="text-base font-black">{MoneyFormatter.money(insights.maxExposureUsd, 'USD')}</div>
            {Object.keys(insights.topExposureNative).length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-[var(--wp-muted)]">
                {Object.entries(insights.topExposureNative).map(([cur, amt]) => (
                  <span key={cur} className="rounded bg-black/25 px-1.5 py-0.5 font-bold">
                    {MoneyFormatter.money(amt, cur)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-black">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
              Fraud & Multi-Account Alerts ({(insights.fraudAlerts ?? []).length})
            </div>
            {(insights.fraudAlerts ?? []).length === 0 ? (
              <div className="text-[var(--wp-muted)]">Hakuna viashiria vya udanganyifu vilivyopatikana.</div>
            ) : (
              (insights.fraudAlerts ?? []).slice(0, 3).map((fa, idx) => (
                <div key={`${fa.userId}-${idx}`} className="flex items-center justify-between rounded bg-[var(--wp-bg)] px-2 py-1">
                  <span className="truncate font-bold">{fa.userId}: {fa.reason}</span>
                  <span className={`text-[10px] font-black uppercase ${fa.severity === 'high' ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
                    {fa.severity}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Multi-Currency Breakdown Table */}
      {insights && insights.currencyBreakdown.length > 0 && (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
          <h2 className="text-sm font-black">Multi-Currency Exposure & Volume Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--wp-border)] text-[10px] uppercase text-[var(--wp-muted)]">
                  <th className="py-1.5 pr-3">Currency</th>
                  <th className="py-1.5 pr-3">Users</th>
                  <th className="py-1.5 pr-3">Deposits (Native)</th>
                  <th className="py-1.5 pr-3">Staked (Native)</th>
                  <th className="py-1.5 pr-3">Open Liability (Native)</th>
                  <th className="py-1.5">Liability (USD Base)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wp-border)]">
                {insights.currencyBreakdown.map((row) => {
                  const liabUsd =
                    row.pendingLiabilityNative > 0
                      ? CurrencyConverter.convert(row.pendingLiabilityNative, row.currency, 'USD')
                      : 0;
                  return (
                    <tr key={row.currency}>
                      <td className="py-2 pr-3 font-black text-[var(--wp-gold)]">{row.currency}</td>
                      <td className="py-2 pr-3 font-bold">{row.users}</td>
                      <td className="py-2 pr-3 tabular-nums">{MoneyFormatter.money(row.depositsNative, row.currency)}</td>
                      <td className="py-2 pr-3 tabular-nums">{MoneyFormatter.money(row.stakedNative, row.currency)}</td>
                      <td className="py-2 pr-3 tabular-nums font-bold">{MoneyFormatter.money(row.pendingLiabilityNative, row.currency)}</td>
                      <td className="py-2 tabular-nums font-black text-[#22C55E]">{MoneyFormatter.money(liabUsd, 'USD')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Professional Bonus & Free Bet Studio (Server-Backed) */}
      <form
        onSubmit={handleGrantBonusSubmit}
        className="rounded-xl border border-[#EAB308]/40 bg-[var(--wp-surface)] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-black">
            <Gift className="h-4 w-4 text-[#EAB308]" />
            Admin Bonus & Free Bet Studio
          </h2>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGrantType('freebet');
                setGrantTitle('Official Free Bet Voucher');
              }}
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                grantType === 'freebet'
                  ? 'bg-[#EAB308] text-[#2D1B06]'
                  : 'border border-[var(--wp-border)] bg-[var(--wp-bg)] text-[var(--wp-muted)]'
              }`}
            >
              Free Bet Voucher
            </button>
            <button
              type="button"
              onClick={() => {
                setGrantType('bonus_cash');
                setGrantTitle('Official Bonus Cash Credit');
              }}
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                grantType === 'bonus_cash'
                  ? 'bg-[#16A34A] text-white'
                  : 'border border-[var(--wp-border)] bg-[var(--wp-bg)] text-[var(--wp-muted)]'
              }`}
            >
              Bonus Cash
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">
              Select Registered Player ({serverUsers.length})
            </label>
            <select
              value={grantUserId}
              onChange={(e) => {
                const uid = e.target.value;
                setGrantUserId(uid);
                const found = serverUsers.find((u) => u.userId === uid);
                if (found) setGrantCurrency(found.currency);
              }}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs font-bold"
            >
              <option value="">-- Use phone lookup below --</option>
              {serverUsers.map((u) => (
                <option key={u.userId} value={u.userId}>
                  {getCountryByCode(u.country).flag} {u.phone} ({u.currency} {MoneyFormatter.intComma(u.balance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">
              Or Target Phone Number
            </label>
            <input
              type="tel"
              value={grantPhone}
              onChange={(e) => setGrantPhone(e.target.value)}
              placeholder="e.g. 255712345678 or 4477..."
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Amount</label>
            <input
              type="number"
              step="0.01"
              value={grantAmt}
              onChange={(e) => setGrantAmt(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs font-black"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Grant Currency</label>
            <select
              value={grantCurrency}
              onChange={(e) => setGrantCurrency(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-2 text-xs font-bold"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code}
                </option>
              ))}
            </select>
          </div>
          {grantType === 'freebet' ? (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Min Odds</label>
                <input
                  type="number"
                  step="0.05"
                  value={grantMinOdds}
                  onChange={(e) => setGrantMinOdds(e.target.value)}
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Min Legs</label>
                <input
                  type="number"
                  value={grantMinLegs}
                  onChange={(e) => setGrantMinLegs(e.target.value)}
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Rollover (x)</label>
              <input
                type="number"
                value={grantRollover}
                onChange={(e) => setGrantRollover(e.target.value)}
                className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[var(--wp-muted)]">Valid Days</label>
            <input
              type="number"
              value={grantValidDays}
              onChange={(e) => setGrantValidDays(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={grantTitle}
            onChange={(e) => setGrantTitle(e.target.value)}
            placeholder="Campaign / Reward Title"
            className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={grantReason}
            onChange={(e) => setGrantReason(e.target.value)}
            placeholder="Reason / Audit note"
            className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--wp-bg)] px-3 py-2 text-xs">
          <span className="text-[var(--wp-muted)]">
            {selectedServerUser
              ? `Player will receive ${MoneyFormatter.money(previewConvertedAmount, previewTargetCurrency)} in ${previewTargetCurrency}`
              : `Converted credit will match player's registered currency automatically`}
          </span>
          <button
            type="submit"
            disabled={grantBusy}
            className="rounded-lg bg-[#EAB308] px-4 py-2 text-xs font-black text-[#2D1B06] disabled:opacity-50"
          >
            {grantBusy
              ? 'INATUMA…'
              : grantType === 'freebet'
                ? 'SEND FREE BET VOUCHER'
                : 'CREDIT BONUS CASH'}
          </button>
        </div>
      </form>

      {/* Pending Withdrawals */}
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <h2 className="text-sm font-black">Pending Withdrawals ({withdrawals.length})</h2>
        {withdrawals.length === 0 ? (
          <p className="text-xs text-[var(--wp-muted)]">Hakuna maombi yanayosubiri.</p>
        ) : (
          withdrawals.map((w) => {
            const wCur = (w.currency || session?.currency || 'USD').toUpperCase();
            const usdEq = CurrencyConverter.convert(w.amount, wCur, 'USD');
            return (
              <div key={w.id} className="flex items-center justify-between rounded-lg bg-[var(--wp-bg)] p-3 text-xs">
                <div>
                  <div className="font-bold">
                    {w.country ? `${getCountryByCode(w.country).flag} ` : ''}{w.userPhone} · {w.network} ({w.accountNumber})
                  </div>
                  <div className="font-black text-[var(--wp-gold)]">
                    {MoneyFormatter.money(w.amount, wCur)}{' '}
                    <span className="font-semibold text-[var(--wp-muted)]">
                      (≈ {MoneyFormatter.money(usdEq, 'USD')})
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      localEngine.adminResolveWithdrawal(w.id, true);
                      refreshAll();
                      showToast('Withdrawal approved');
                    }}
                    className="rounded bg-[#16A34A] px-2.5 py-1 font-bold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localEngine.adminResolveWithdrawal(w.id, false);
                      refreshAll();
                      showToast('Withdrawal rejected & refunded');
                    }}
                    className="rounded bg-[#EF4444] px-2.5 py-1 font-bold text-white"
                  >
                    Reject
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* KYC Queue */}
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <h2 className="text-sm font-black">KYC Review Queue ({kycQueue.length})</h2>
        {kycQueue.length === 0 ? (
          <p className="text-xs text-[var(--wp-muted)]">Hakuna KYC zinazosubiri.</p>
        ) : (
          kycQueue.map((k) => (
            <div key={k.userId} className="flex items-center justify-between rounded-lg bg-[var(--wp-bg)] p-3 text-xs">
              <div>
                <div className="font-bold">{k.phone}</div>
                <div className="text-[var(--wp-muted)]">
                  {k.docType} · #{k.docNumber}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    localEngine.adminReviewKyc(k.userId, true);
                    refreshAll();
                    showToast('KYC Approved');
                  }}
                  className="rounded bg-[#16A34A] px-2.5 py-1 font-bold text-white"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localEngine.adminReviewKyc(k.userId, false, 'Picha haiko wazi');
                    refreshAll();
                    showToast('KYC Rejected');
                  }}
                  className="rounded bg-[#EF4444] px-2.5 py-1 font-bold text-white"
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Sportsbook Risk Controls: Freeze Markets & League Margin */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-sm font-black">
            <Sliders className="h-4 w-4 text-[#EAB308]" />
            League Margin & Risk Controls
          </h3>
          <div className="flex gap-2">
            <select
              value={marginLeagueId}
              onChange={(e) => setMarginLeagueId(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-2 text-xs"
            >
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <input
              type="number"
              value={marginValue}
              onChange={(e) => setMarginValue(e.target.value)}
              className="w-20 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2 py-2 text-xs font-bold"
              title="Margin %"
            />
            <button
              type="button"
              onClick={() =>
                void saveControls(
                  {
                    ...controls,
                    leagueMarginsPct: {
                      ...controls.leagueMarginsPct,
                      [marginLeagueId]: Math.max(0, Math.min(20, Number(marginValue) || 5)),
                    },
                  },
                  'League margin imewekwa'
                )
              }
              className="rounded-lg bg-[#16A34A] px-3 py-2 text-xs font-bold text-white"
            >
              Set %
            </button>
          </div>
          <div className="text-[11px] text-[var(--wp-muted)]">
            Frozen Matches: {(controls.frozenMatchIds ?? []).length} · Base Instant Payout: USD{' '}
            {MoneyFormatter.intComma(CurrencyConverter.convert(controls.instantWithdrawLimitTzs, 'TZS', 'USD'))}
          </div>
        </div>

        {/* Promo ROI (USD Reporting Base) */}
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2">
          <h3 className="text-sm font-black">Promo Code ROI Analytics (USD)</h3>
          {!insights || (insights.promoRoi ?? []).length === 0 ? (
            <p className="text-xs text-[var(--wp-muted)]">Hakuna promo zilizotumika bado.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {(insights.promoRoi ?? []).slice(0, 4).map((p) => (
                <div key={p.code} className="flex items-center justify-between rounded bg-[var(--wp-bg)] px-2.5 py-1.5">
                  <span className="font-black text-[#EAB308]">{p.code}</span>
                  <span>
                    {p.redemptions} users · {MoneyFormatter.money(p.stakeVolumeUsd, 'USD')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Fixture & Local Announcement */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
          <h3 className="text-sm font-black">Ongeza Mechi Mpya</h3>
          <select
            value={leagueId}
            onChange={(e) => setLeagueId(e.target.value)}
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          >
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={homeTeam}
            onChange={(e) => setHomeTeam(e.target.value)}
            placeholder="Timu ya Nyumbani"
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={awayTeam}
            onChange={(e) => setAwayTeam(e.target.value)}
            placeholder="Timu ya Ugenini"
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!homeTeam.trim() || !awayTeam.trim()) return;
              localEngine.adminAddFixture(homeTeam.trim(), awayTeam.trim(), leagueId, 1.95, 3.25, 3.6);
              setHomeTeam('');
              setAwayTeam('');
              refreshAll();
              showToast('Mechi imeongezwa!');
            }}
            className="w-full rounded-lg bg-[#16A34A] py-2 text-xs font-black text-white"
          >
            Add Fixture
          </button>
        </div>

        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
          <h3 className="text-sm font-black">Site Announcement Banner</h3>
          <input
            type="text"
            value={announcementDraft}
            onChange={(e) => setAnnouncementDraft(e.target.value)}
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              localEngine.adminUpdateSiteSettings({ announcement: announcementDraft });
              refreshAll();
              showToast('Announcement updated');
            }}
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] py-2 text-xs font-bold"
          >
            Update Local Banner
          </button>
        </div>
      </div>

      {/* Bilingual Announcement Scheduler */}
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-sm font-black">
          <Megaphone className="h-4 w-4 text-[#EAB308]" />
          Chapisha Tangazo la Moja kwa Moja (Live SSE Banner)
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={schedSw}
            onChange={(e) => setSchedSw(e.target.value)}
            placeholder="Swahili announcement…"
            className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={schedEn}
            onChange={(e) => setSchedEn(e.target.value)}
            placeholder="English announcement…"
            className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => void handlePublishScheduledAnnouncement()}
          className="rounded-lg bg-[#EAB308] px-4 py-2 text-xs font-black text-[#2D1B06]"
        >
          Broadcast Announcement
        </button>
      </div>

      {/* Live Support Ticket Reply Queue */}
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-sm font-black">
          <MessageSquare className="h-4 w-4 text-[#22C55E]" />
          Customer Support Queue ({tickets.length})
        </h3>
        {tickets.length === 0 ? (
          <p className="text-xs text-[var(--wp-muted)]">Hakuna tiketi za msaada kwa sasa.</p>
        ) : (
          <div className="space-y-2">
            {tickets.slice(0, 6).map((t) => (
              <div key={t.id} className="rounded-lg bg-[var(--wp-bg)] p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-black">#{t.id} · {t.subject} ({t.userPhone})</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase">{t.status}</span>
                </div>
                <div className="text-[11px] text-[var(--wp-muted)]">
                  {(t.messages ?? [])[(t.messages ?? []).length - 1]?.text}
                </div>
                {t.status !== 'closed' && (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={ticketReplies[t.id] || ''}
                      onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Jibu mteja…"
                      className="flex-1 rounded border border-[var(--wp-border)] bg-[var(--wp-surface)] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReplySupportTicket(t.id, false)}
                      className="inline-flex items-center gap-1 rounded bg-[#16A34A] px-3 py-1.5 font-bold text-white"
                    >
                      <Send className="h-3 w-3" />
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Force Settle & Freeze Controls */}
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2">
        <h3 className="text-sm font-black">Match Controls (Freeze Odds / Force Settle)</h3>
        <div className="space-y-2">
          {(matches ?? [])
            .filter((m) => m.status !== 'finished')
            .slice(0, 6)
            .map((m) => {
              const frozen = (controls.frozenMatchIds ?? []).includes(m.id);
              return (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--wp-bg)] p-2.5 text-xs">
                  <span className="font-bold">
                    {m.home.name} {m.homeScore}-{m.awayScore} {m.away.name}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => toggleMatchFreeze(m.id)}
                      className={`rounded px-2.5 py-1 font-bold ${
                        frozen ? 'bg-[#F59E0B] text-black' : 'border border-[var(--wp-border)] bg-[var(--wp-surface)]'
                      }`}
                    >
                      {frozen ? 'Unfreeze' : 'Freeze Odds'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleManualSettle(m)}
                      className="rounded bg-[#16A34A] px-2.5 py-1 font-bold text-white"
                    >
                      Settle Home Win
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Official Settlement Audit Log */}
      {insights && (insights.recentAudit ?? []).length > 0 && (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-black">
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
            Official Settlement Audit Log
          </h3>
          <div className="divide-y divide-[var(--wp-border)] text-xs">
            {(insights.recentAudit ?? []).slice(0, 8).map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-bold">{a.matchLabel}</span>{' '}
                  <span className="text-[var(--wp-gold)] font-black">({a.score})</span>
                </div>
                <span className="text-[11px] text-[var(--wp-muted)]">
                  {a.source.toUpperCase()} · {a.betsSettled} bets · {TimeFormatter.statementDate(a.settledAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
