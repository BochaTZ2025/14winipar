import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Gift,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { BookingShareModal } from '../components/BetVerificationModals';
import { TeamBadge } from '../components/MatchComponents';
import { localEngine } from '../data/localEngine';
import { readServerToken } from '../data/storage';
import {
  BetBuilderHelper,
  Cut1Helper,
  MatchFilterHelper,
  MatchTimeFormatter,
  MoneyFormatter,
  OddsFormatter,
  PayoutCalculator,
  SystemBetCalculator,
  TimeFormatter,
} from '../domain/businessLogic';
import { formatUssdSmsBooking } from '../domain/jackpotAndPromos';
import { BetMode, Lang, type MatchRow, type OddsChangePreference, type Selection } from '../domain/types';
import { useApp } from '../state/AppContext';
import { decodeQrFromFile } from '../utils/qrAndReceipt';

function resolveLiveMatchForSelection(
  sel: Selection,
  byId: Map<string, MatchRow>,
  byTeams: Map<string, MatchRow>
): MatchRow | null {
  const direct = byId.get(sel.matchId);
  if (direct) return direct;
  const normalizedLabel = sel.matchLabel.toLowerCase().replace(/\s+/g, ' ').trim();
  return byTeams.get(normalizedLabel) ?? null;
}

export const BetSlipScreen: React.FC = () => {
  const {
    lang,
    session,
    wallet,
    matches,
    selections,
    stake,
    setStake,
    betMode,
    setBetMode,
    quickStakes,
    saveQuickStakes,
    savedSlips,
    vouchers,
    payoutConfig,
    oddsFormat,
    oddsDirections,
    oddsChangePref,
    setOddsChangePref,
    quickBetEnabled,
    setQuickBetEnabled,
    removeSelection,
    clearSelections,
    replaceSelections,
    refreshAll,
    navigate,
    showToast,
  } = useApp();
  const sw = lang === Lang.SW;
  const currency = session?.currency || 'USD';

  const [bookingCodeInput, setBookingCodeInput] = useState('');
  const [selectedSystemK, setSelectedSystemK] = useState<number | null>(null);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  const [taxExpanded, setTaxExpanded] = useState(false);
  const [showEditPresets, setShowEditPresets] = useState(false);
  const [presetInput, setPresetInput] = useState(quickStakes.join(', '));
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [ussdModalOpen, setUssdModalOpen] = useState(false);
  const [busyPlace, setBusyPlace] = useState(false);
  const [oddsAlerts, setOddsAlerts] = useState<string[]>([]);
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  const { matchesById, matchesByTeams } = useMemo(() => {
    const idMap = new Map<string, MatchRow>();
    const teamMap = new Map<string, MatchRow>();
    for (const m of matches) {
      idMap.set(m.id, m);
      const label = `${m.home.name} vs ${m.away.name}`.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!teamMap.has(label)) {
        teamMap.set(label, m);
      }
    }
    return { matchesById: idMap, matchesByTeams: teamMap };
  }, [matches]);

  const liveLegsCount = useMemo(() => {
    let count = 0;
    for (const sel of selections) {
      const m = resolveLiveMatchForSelection(sel, matchesById, matchesByTeams);
      if (m && MatchFilterHelper.isLive(m)) count += 1;
    }
    return count;
  }, [selections, matchesById, matchesByTeams]);

  const systemOptions = useMemo(() => SystemBetCalculator.optionsFor(selections), [selections]);
  const activeSystemOption =
    systemOptions.find((o) => o.k === selectedSystemK) ?? systemOptions[0] ?? null;

  const usableVouchers = useMemo(() => {
    const now = Date.now();
    return vouchers.filter(
      (v) =>
        !v.used &&
        Date.parse(v.expiresAt) > now &&
        selections.length >= v.minLegs
    );
  }, [vouchers, selections.length]);

  const selectedVoucher = usableVouchers.find((v) => v.id === selectedVoucherId) ?? null;
  const effectiveStake = selectedVoucher ? selectedVoucher.amount : stake;
  const cut1Eligible = useMemo(
    () => betMode === BetMode.MULTIPLE && Cut1Helper.isTicketEligible(selections),
    [betMode, selections]
  );
  const cut1QualifiedLegs = useMemo(
    () => selections.filter((s) => s.price >= 1.25).length,
    [selections]
  );

  const payout = useMemo(() => {
    if (betMode === BetMode.SYSTEM && activeSystemOption) {
      return SystemBetCalculator.calculateSystemPayout(
        effectiveStake,
        selections,
        activeSystemOption.k,
        payoutConfig
      );
    }
    return PayoutCalculator.calculatePayout(
      effectiveStake,
      selections,
      payoutConfig,
      betMode === BetMode.BET_BUILDER,
      selectedVoucher ? selectedVoucher.amount : 0
    );
  }, [betMode, activeSystemOption, effectiveStake, selections, payoutConfig, selectedVoucher]);

  const limits = localEngine.getCountryLimits(session?.country, session?.currency);
  const balance = wallet?.balance ?? 0;
  const stakeError =
    selectedVoucher != null
      ? null
      : effectiveStake < limits.minBet
        ? `Kiasi cha chini ni ${currency} ${MoneyFormatter.intComma(limits.minBet)}`
        : effectiveStake > limits.maxBet
          ? `Kiasi cha juu ni ${currency} ${MoneyFormatter.intComma(limits.maxBet)}`
          : null;

  const handleLoadCode = async (code: string) => {
    const clean = code.trim().toUpperCase().replace('WINPARI:BOOK:', '');
    if (!clean) return;
    let loaded = localEngine.loadBookingCode(clean);
    if (!loaded) {
      try {
        const res = await fetch(`/api/booking/${encodeURIComponent(clean)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            booking?: { stake?: number; selections?: Selection[] };
          };
          if (data.ok && data.booking && Array.isArray(data.booking.selections) && data.booking.selections.length > 0) {
            loaded = {
              stake: Number(data.booking.stake || 0),
              selections: data.booking.selections,
            };
          }
        }
      } catch {
        // network error handled below
      }
    }
    if (!loaded || loaded.selections.length === 0) {
      showToast('Booking code haijapatikana.');
      return;
    }
    replaceSelections(loaded.selections);
    if (loaded.stake > 0) setStake(loaded.stake);
    showToast(`Mkeka umepakiwa (${loaded.selections.length} mechi)`);
  };

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await decodeQrFromFile(file);
    if (!raw) {
      showToast('QR code haikusomeka kwenye picha hii');
      return;
    }
    const clean = raw.replace('WINPARI:BOOK:', '').trim();
    setBookingCodeInput(clean);
    void handleLoadCode(clean);
  };

  const handleRefreshOdds = () => {
    const updated = localEngine.refreshLiveOddsForSelections(selections);
    const diffs: string[] = [];
    updated.forEach((u, i) => {
      const prev = selections[i];
      if (prev && Math.abs(prev.price - u.price) > 0.005) {
        diffs.push(`${u.matchLabel}: ${prev.price.toFixed(2)} -> ${u.price.toFixed(2)}`);
      }
    });
    if (diffs.length > 0) {
      replaceSelections(updated);
      setOddsAlerts(diffs);
      showToast('Odds zimesasishwa!');
    } else {
      setOddsAlerts([]);
      showToast('Odds zote bado ziko sawa.');
    }
  };

  const handlePlaceBet = async () => {
    if (!session) {
      navigate('auth?mode=login');
      return;
    }
    const token = readServerToken();
    if (!token) {
      showToast(sw ? 'Tafadhali ingia tena kuthibitisha akaunti yako.' : 'Please sign in again to verify your session.');
      navigate('auth?mode=login');
      return;
    }

    setBusyPlace(true);
    try {
      const clientExpectedPrices: Record<string, number> = {};
      for (const s of selections) {
        clientExpectedPrices[s.oddId] = s.price;
      }
      const syncedSelections = localEngine.refreshLiveOddsForSelections(selections);
      await localEngine.flushServerSync();

      const res = await fetch('/api/bets/place', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          selections: syncedSelections,
          betMode,
          stake: effectiveStake,
          systemK: betMode === BetMode.SYSTEM ? activeSystemOption?.k ?? null : null,
          voucherId: selectedVoucher?.id ?? null,
          oddsChangePref,
          clientExpectedPrices,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string;
        updatedSelections?: Selection[];
        bet?: Parameters<typeof localEngine.applyServerBet>[0];
        newBalance?: number;
      };

      if (!res.ok || !data.ok || !data.bet) {
        if (data.updatedSelections && Array.isArray(data.updatedSelections)) {
          const diffs: string[] = [];
          data.updatedSelections.forEach((u, i) => {
            const prev = selections[i];
            if (prev && Math.abs(prev.price - u.price) > 0.005) {
              diffs.push(`${u.matchLabel}: ${prev.price.toFixed(2)} → ${u.price.toFixed(2)}`);
            }
          });
          replaceSelections(data.updatedSelections);
          setOddsAlerts(diffs);
        }
        throw new Error(data.error || 'Imeshindikana kuweka dau kwenye seva');
      }

      localEngine.applyServerBet(
        data.bet,
        typeof data.newBalance === 'number' ? data.newBalance : null,
        selectedVoucher?.id ?? null
      );
      setOddsAlerts([]);
      clearSelections();
      setSelectedVoucherId(null);
      refreshAll();
      showToast(`Tiketi #${data.bet.betCode} imethibitishwa!`);
      navigate('my-bets');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    } finally {
      setBusyPlace(false);
    }
  };

  const betBuilderGroups = useMemo(
    () => (betMode === BetMode.BET_BUILDER ? BetBuilderHelper.buildGroups(selections) : []),
    [betMode, selections]
  );

  const ussdPreview = useMemo(() => {
    const code = bookingCodeInput.trim() || 'W7K2A9';
    return formatUssdSmsBooking(selections, effectiveStake, code);
  }, [selections, effectiveStake, bookingCodeInput]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-3 py-4 pb-28 sm:px-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-xl font-black tracking-tight">Mkeka ({selections.length})</h1>
          {liveLegsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#22C55E] tabular-nums">
              <Radio className="h-3.5 w-3.5" />
              {liveLegsCount} LIVE
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickBetEnabled(!quickBetEnabled)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition ${
              quickBetEnabled
                ? 'bg-[#E60023] text-white'
                : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)] hover:text-[var(--wp-text)]'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            1-Click {quickBetEnabled ? 'ON' : 'OFF'}
          </button>
          {selections.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleRefreshOdds}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface)] px-3 text-xs font-bold hover:border-[var(--wp-gold)]/60"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                Sasisha Odds
              </button>
              <button
                type="button"
                onClick={clearSelections}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#EF4444]/15 px-3 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/25"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                {sw ? 'Futa Zote' : 'Clear All'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-1">
        {[
          { mode: BetMode.SINGLE, label: 'Single' },
          { mode: BetMode.MULTIPLE, label: 'Multiple' },
          { mode: BetMode.SYSTEM, label: 'System' },
          { mode: BetMode.BET_BUILDER, label: 'Builder' },
        ].map((m) => (
          <button
            key={m.mode}
            type="button"
            onClick={() => setBetMode(m.mode)}
            className={`min-h-[40px] rounded-lg py-2 text-xs font-extrabold transition ${
              betMode === m.mode
                ? 'bg-[var(--wp-primary)] text-white shadow-xs'
                : 'text-[var(--wp-muted)] hover:text-[var(--wp-text)]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {selections.length === 0 ? (
        <div className="space-y-4">
          {/* Booking Code Loader + QR Scan (when empty) */}
          <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-3">
            <div className="text-xs font-bold text-[var(--wp-muted)]">Pakia Mkeka kwa Booking Code au QR</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={bookingCodeInput}
                onChange={(e) => setBookingCodeInput(e.target.value.toUpperCase())}
                placeholder="Weka Booking Code (mf. W7K2A9)"
                className="min-h-[44px] flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm font-bold focus:border-[var(--wp-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleLoadCode(bookingCodeInput)}
                disabled={!bookingCodeInput.trim()}
                className="min-h-[44px] whitespace-nowrap rounded-lg bg-[var(--wp-primary)] px-4 text-xs font-extrabold text-white disabled:opacity-50"
              >
                Pakia
              </button>
              <button
                type="button"
                onClick={() => qrInputRef.current?.click()}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)]"
                title="Scan QR Image"
                aria-label="Scan QR Image"
              >
                <QrCode className="h-4 w-4 text-[var(--wp-gold)]" />
              </button>
              <input
                ref={qrInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrFile}
                className="hidden"
              />
            </div>

            {savedSlips.length > 0 && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto pt-0.5">
                {savedSlips.map((slip) => (
                  <button
                    key={slip.id}
                    type="button"
                    onClick={() => {
                      replaceSelections(slip.selections);
                      setStake(slip.stake);
                      showToast(`${slip.name} imepakiwa`);
                    }}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-3 text-xs font-bold"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5 text-[var(--wp-success)]" />
                    {slip.code || slip.name} ({slip.selections.length})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-10 text-center space-y-3">
            <Bookmark className="mx-auto h-10 w-10 text-[var(--wp-muted)]" />
            <div className="text-base font-black">Mkeka wako hauna mechi</div>
            <p className="mx-auto max-w-sm text-xs text-[var(--wp-muted)]">
              Chagua odds kutoka ukurasa wa Sports au Live ili kuanza kuweka dau na kuona muda wa mechi au matokeo ya moja kwa moja.
            </p>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="min-h-[44px] rounded-xl bg-[var(--wp-primary)] px-6 py-2.5 text-xs font-extrabold text-white"
            >
              Chagua Mechi
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-5">
          {/* LEFT COLUMN: Ticket Legs & Booking Code */}
          <div className="space-y-3.5">
            {/* Cut-1 Insurance Indicator */}
            {betMode === BetMode.MULTIPLE && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  cut1Eligible
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : 'border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    {cut1Eligible
                      ? 'Cut-1 Insurance ACTIVE: Ikikata mechi 1, dau linarejeshwa kama Free Bet'
                      : `Cut-1 Insurance: Ongeza mechi ${Math.max(0, 5 - cut1QualifiedLegs)} (@1.25+)`}
                  </span>
                  <span className="tabular-nums font-black">{Math.min(cut1QualifiedLegs, 5)}/5</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--wp-surface-variant)]">
                  <div
                    className={`h-full transition-all ${cut1Eligible ? 'bg-emerald-500' : 'bg-[var(--wp-gold)]'}`}
                    style={{ width: `${Math.min(100, (cut1QualifiedLegs / 5) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {betMode === BetMode.BET_BUILDER && betBuilderGroups.length > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-[#EAB308]/35 bg-[#EAB308]/10 px-3.5 py-2.5 text-xs font-bold text-[#EAB308]">
                <Sparkles className="h-4 w-4 shrink-0" />
                Bet Builder Active ({betBuilderGroups.length} mechi)
              </div>
            )}

            {oddsAlerts.length > 0 && (
              <div className="rounded-xl border border-[#EAB308]/50 bg-[#EAB308]/10 p-3 text-xs text-[#EAB308]">
                <div className="flex items-center gap-1.5 font-extrabold">
                  <AlertTriangle className="h-4 w-4" />
                  Mabadiliko ya Odds:
                </div>
                {oddsAlerts.map((a, i) => (
                  <div key={i} className="mt-1 tabular-nums">
                    • {a}
                  </div>
                ))}
              </div>
            )}

            {/* Ticket Selections List */}
            <div className="overflow-hidden rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] divide-y divide-[var(--wp-border)]">
              {selections.map((sel, index) => {
                const liveMatch = resolveLiveMatchForSelection(sel, matchesById, matchesByTeams);
                const isLive = Boolean(liveMatch && MatchFilterHelper.isLive(liveMatch));
                const isFinished = liveMatch?.status === 'finished';
                const kickoffIso = sel.kickoff || liveMatch?.kickoff || null;
                const { date: koDate, time: koTime } = TimeFormatter.kickoffDateAndTime(kickoffIso);

                const [parsedHome, parsedAway] = sel.matchLabel.split(/\s+vs\s+/i);
                const homeName = liveMatch?.home.name || parsedHome || sel.matchLabel;
                const awayName = liveMatch?.away.name || parsedAway || '';
                const sportSlug = liveMatch?.league.sport.slug || 'football';

                return (
                  <div key={sel.oddId} className="p-3.5 transition hover:bg-[var(--wp-surface-variant)]/35">
                    {/* Row 1: Leg number & League + Match Clock / Kickoff Time */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex min-w-0 items-center gap-1.5 text-[var(--wp-muted)]">
                        <span className="font-black text-[var(--wp-text)] tabular-nums">#{index + 1}</span>
                        {liveMatch ? (
                          <span className="truncate font-semibold">
                            · {liveMatch.league.country ? `${liveMatch.league.country} · ` : ''}
                            {liveMatch.league.name}
                          </span>
                        ) : (
                          <span className="truncate font-semibold">· Sportsbook</span>
                        )}
                      </div>

                      {isLive && liveMatch ? (
                        <div className="flex items-center gap-2 font-extrabold tabular-nums">
                          <span className="inline-flex items-center gap-1 text-[#22C55E]">
                            <Radio className="h-3 w-3" />
                            LIVE
                          </span>
                          <span className="text-[var(--wp-muted)]">·</span>
                          <span className="text-[#22C55E]">
                            {liveMatch.livePeriod === 'HT'
                              ? 'HT (Mapumziko)'
                              : MatchTimeFormatter.formatLiveClockBadge(liveMatch)}
                          </span>
                        </div>
                      ) : isFinished && liveMatch ? (
                        <div className="flex items-center gap-1.5 font-bold text-[var(--wp-muted)] tabular-nums">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            FT · {liveMatch.homeScore}-{liveMatch.awayScore}
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 font-semibold text-[var(--wp-muted)] tabular-nums">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                          <span>{koDate && koTime ? `${koDate} · ${koTime} EAT` : 'Ratiba hivi karibuni'}</span>
                        </div>
                      )}
                    </div>

                    {/* Row 2: Teams + Live Result Scoreline */}
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        {awayName ? (
                          <div className="flex flex-wrap items-center gap-2 text-sm font-black leading-snug">
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              <TeamBadge
                                name={homeName}
                                shortName={liveMatch?.home.shortName}
                                logoUrl={liveMatch?.home.logoUrl}
                                sportSlug={sportSlug}
                                size="sm"
                              />
                              <span className="truncate">{homeName}</span>
                            </span>
                            <span className="text-xs font-bold text-[var(--wp-muted)]">vs</span>
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              <TeamBadge
                                name={awayName}
                                shortName={liveMatch?.away.shortName}
                                logoUrl={liveMatch?.away.logoUrl}
                                sportSlug={sportSlug}
                                size="sm"
                              />
                              <span className="truncate">{awayName}</span>
                            </span>
                          </div>
                        ) : (
                          <div className="truncate text-sm font-black">{sel.matchLabel}</div>
                        )}
                      </div>

                      {isLive && liveMatch && (
                        <div className="shrink-0 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/10 px-2.5 py-1 text-center tabular-nums">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-[#22C55E]">
                            {sportSlug === 'basketball' ? 'Pointi' : 'Matokeo'}
                          </div>
                          <div className="text-sm font-black text-white">
                            {liveMatch.homeScore} - {liveMatch.awayScore}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Row 3: Selected Market / Pick + Odds + Remove */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--wp-border)]/60 pt-2">
                      <div className="min-w-0 flex-1 text-xs">
                        <span className="text-[var(--wp-muted)]">{sel.marketName}</span>
                        <span className="mx-1.5 text-[var(--wp-muted)]">·</span>
                        <span className="font-extrabold text-[var(--wp-text)]">{sel.label}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {(() => {
                          const dir = oddsDirections[sel.oddId];
                          return (
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-black tabular-nums ${
                                dir === 'up'
                                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                                  : dir === 'down'
                                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                                    : 'border-[var(--wp-border)] bg-[var(--wp-surface-variant)] text-[var(--wp-gold)]'
                              }`}
                            >
                              {OddsFormatter.format(sel.price, oddsFormat)}
                              {dir === 'up' && <span className="text-[10px]">▲</span>}
                              {dir === 'down' && <span className="text-[10px]">▼</span>}
                            </span>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => removeSelection(sel.oddId)}
                          aria-label={`Ondoa ${sel.matchLabel}`}
                          title={sw ? 'Ondoa chaguo' : 'Remove selection'}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--wp-muted)] transition hover:bg-[#EF4444]/10 hover:text-[#EF4444]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* System Options */}
            {betMode === BetMode.SYSTEM && (
              <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[var(--wp-muted)]">Chagua Mfumo (System):</div>
                {systemOptions.length === 0 ? (
                  <p className="text-xs text-[#EAB308]">
                    Inahitaji angalau mechi 3 tofauti kutumia System Bet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {systemOptions.map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => setSelectedSystemK(opt.k)}
                        className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold transition ${
                          activeSystemOption?.k === opt.k
                            ? 'bg-[var(--wp-primary)] text-white'
                            : 'border border-[var(--wp-border)] bg-[var(--wp-surface-variant)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Booking Code Loader + QR Scan */}
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={bookingCodeInput}
                  onChange={(e) => setBookingCodeInput(e.target.value.toUpperCase())}
                  placeholder="Pakia Booking Code (mf. W7K2A9)"
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs font-bold focus:border-[var(--wp-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleLoadCode(bookingCodeInput)}
                  disabled={!bookingCodeInput.trim()}
                  className="min-h-[44px] whitespace-nowrap rounded-lg bg-[var(--wp-primary)] px-3.5 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  Pakia
                </button>
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)]"
                  title="Scan QR Image"
                  aria-label="Scan QR Image"
                >
                  <QrCode className="h-4 w-4 text-[var(--wp-gold)]" />
                </button>
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQrFile}
                  className="hidden"
                />
              </div>

              {savedSlips.length > 0 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto pt-0.5">
                  {savedSlips.map((slip) => (
                    <button
                      key={slip.id}
                      type="button"
                      onClick={() => {
                        replaceSelections(slip.selections);
                        setStake(slip.stake);
                        showToast(`${slip.name} imepakiwa`);
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-2.5 text-[11px] font-bold"
                    >
                      <BookmarkCheck className="h-3 w-3 text-[var(--wp-success)]" />
                      {slip.code || slip.name} ({slip.selections.length})
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Stake, Payout & Actions */}
          <div className="space-y-3.5 lg:sticky lg:top-20">
            {/* Free Bet Vouchers */}
            {usableVouchers.length > 0 && (
              <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#22C55E]">
                  <Gift className="h-4 w-4" />
                  Free Bet Inapatikana ({usableVouchers.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {usableVouchers.map((v) => {
                    const active = selectedVoucherId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVoucherId(active ? null : v.id)}
                        className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold ${
                          active ? 'bg-[#16A34A] text-white' : 'bg-[var(--wp-surface)] text-[var(--wp-text)]'
                        }`}
                      >
                        {v.title} ({currency} {MoneyFormatter.intComma(v.amount)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ticket Summary & Stake Card */}
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3.5">
              {/* Ticket Top Metrics */}
              <div className="grid grid-cols-3 divide-x divide-[var(--wp-border)] rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] py-2 text-center">
                <div className="px-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wp-muted)]">Mechi</div>
                  <div className="text-sm font-black tabular-nums">{selections.length}</div>
                </div>
                <div className="px-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wp-muted)]">Total Odds</div>
                  <div className="text-sm font-black text-[var(--wp-gold)] tabular-nums">
                    {payout.totalOdds.toFixed(2)}
                  </div>
                </div>
                <div className="px-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wp-muted)]">Aina</div>
                  <div className="truncate text-xs font-black pt-0.5">
                    {betMode === BetMode.SINGLE
                      ? 'Single'
                      : betMode === BetMode.MULTIPLE
                        ? 'Multi'
                        : betMode === BetMode.SYSTEM
                          ? activeSystemOption?.label || 'System'
                          : 'Builder'}
                  </div>
                </div>
              </div>

              {/* Stake Input & Quick Increment + Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="wp-stake-input" className="text-xs font-bold">
                    {sw ? `Kiasi cha Dau (${currency})` : `Stake (${currency})`}
                  </label>
                  <div className="flex items-center gap-2">
                    {session && (
                      <span className="text-[11px] font-bold text-[var(--wp-muted)] tabular-nums">
                        {sw ? 'Salio:' : 'Bal:'} <strong className="text-[var(--wp-text)]">{MoneyFormatter.tsh(balance)}</strong>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPresetInput(quickStakes.join(', '));
                        setShowEditPresets(true);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1 text-xs font-bold text-[var(--wp-success)]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Presets
                    </button>
                  </div>
                </div>

                <input
                  id="wp-stake-input"
                  type="number"
                  disabled={selectedVoucher != null}
                  value={selectedVoucher ? selectedVoucher.amount : stake}
                  onChange={(e) => setStake(Number(e.target.value) || 0)}
                  className="min-h-[48px] w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3.5 py-2.5 text-lg font-black tabular-nums focus:border-[var(--wp-primary)] focus:outline-none disabled:opacity-60"
                />

                {/* Quick Increments: +100, +500, Max */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={selectedVoucher != null}
                    onClick={() => setStake(Math.min(limits.maxBet, Math.max(0, stake) + 100))}
                    className="min-h-[36px] rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] text-xs font-extrabold tabular-nums hover:border-[var(--wp-gold)] disabled:opacity-50"
                  >
                    +100
                  </button>
                  <button
                    type="button"
                    disabled={selectedVoucher != null}
                    onClick={() => setStake(Math.min(limits.maxBet, Math.max(0, stake) + 500))}
                    className="min-h-[36px] rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] text-xs font-extrabold tabular-nums hover:border-[var(--wp-gold)] disabled:opacity-50"
                  >
                    +500
                  </button>
                  <button
                    type="button"
                    disabled={selectedVoucher != null}
                    onClick={() => {
                      const maxStake = session
                        ? Math.min(limits.maxBet, Math.floor(balance))
                        : limits.maxBet;
                      setStake(Math.max(limits.minBet, maxStake));
                    }}
                    className="min-h-[36px] rounded-lg border border-[#EAB308]/50 bg-[#EAB308]/15 text-xs font-black text-[#EAB308] hover:bg-[#EAB308]/25 disabled:opacity-50"
                  >
                    Max
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {quickStakes.map((qs) => (
                    <button
                      key={qs}
                      type="button"
                      disabled={selectedVoucher != null}
                      onClick={() => setStake(qs)}
                      className={`min-h-[40px] rounded-lg py-1.5 text-xs font-bold tabular-nums transition ${
                        stake === qs
                          ? 'bg-[var(--wp-primary)] text-white'
                          : 'bg-[var(--wp-surface-variant)] text-[var(--wp-text)] hover:bg-[var(--wp-border)]/40'
                      }`}
                    >
                      {MoneyFormatter.intComma(qs)}
                    </button>
                  ))}
                </div>

                {stakeError && <p className="text-xs font-semibold text-[var(--wp-error)]">{stakeError}</p>}
              </div>

              {/* Odds Change Preferences */}
              <div className="space-y-1.5 border-t border-[var(--wp-border)] pt-3">
                <label htmlFor="wp-odds-pref" className="block text-[11px] font-bold text-[var(--wp-muted)]">
                  {sw ? 'Mapendeleo ya Mabadiliko ya Odds' : 'Odds Change Preferences'}
                </label>
                <select
                  id="wp-odds-pref"
                  value={oddsChangePref}
                  onChange={(e) => setOddsChangePref(e.target.value as OddsChangePreference)}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-1.5 text-xs font-bold text-[var(--wp-text)] focus:border-[var(--wp-primary)] focus:outline-none"
                >
                  <option value="all">
                    {sw ? 'Kubali mabadiliko yote ya odds (Accept all)' : 'Accept all odds changes'}
                  </option>
                  <option value="higher">
                    {sw ? 'Kubali odds za juu pekee (Higher only)' : 'Accept higher odds only'}
                  </option>
                  <option value="ask">
                    {sw ? 'Niulize kabla ya kuweka dau (Ask me)' : 'Ask me before placing'}
                  </option>
                </select>
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-2 border-t border-[var(--wp-border)] pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--wp-muted)]">Ushindi wa Awali</span>
                  <span className="font-bold tabular-nums">
                    {currency} {MoneyFormatter.tsh(payout.rawPayout)}
                  </span>
                </div>
                {payout.bonusPct > 0 && (
                  <div className="flex justify-between text-[#EAB308]">
                    <span>Win Bonus ({payout.bonusPct}%)</span>
                    <span className="font-bold tabular-nums">
                      +{currency} {MoneyFormatter.tsh(payout.winBonus)}
                    </span>
                  </div>
                )}
                {payout.taxEnabled && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setTaxExpanded(!taxExpanded)}
                      className="flex w-full justify-between text-[var(--wp-muted)]"
                    >
                      <span>Kodi ({payout.taxRate}%) ▾</span>
                      <span className="tabular-nums">
                        -{currency} {MoneyFormatter.tsh(payout.tax)}
                      </span>
                    </button>
                    {taxExpanded && (
                      <p className="mt-1 text-[11px] text-[var(--wp-muted)] tabular-nums">
                        Kodi ni {payout.taxRate}% ya {currency} {MoneyFormatter.tsh(payout.taxable)} (faida pekee).
                      </p>
                    )}
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-[var(--wp-border)]/60 pt-2">
                  <span className="text-sm font-black">Malipo ya Ushindi</span>
                  <span className="text-xl font-black text-[var(--wp-success)] tabular-nums">
                    {currency} {MoneyFormatter.tsh(payout.payout)}
                  </span>
                </div>
              </div>

              {/* Submit / Login CTA */}
              {session ? (
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    disabled={busyPlace || stakeError != null || (!selectedVoucher && effectiveStake > balance)}
                    onClick={() => void handlePlaceBet()}
                    className="h-12 w-full rounded-xl bg-[var(--wp-primary)] text-sm font-black tracking-wide text-white shadow transition hover:brightness-110 disabled:opacity-50"
                  >
                    {busyPlace
                      ? 'INAWEKWA…'
                      : !selectedVoucher && effectiveStake > balance
                        ? 'SALIO HALITOSHI'
                        : selectedVoucher
                          ? `TUMIA FREE BET ${currency} ${MoneyFormatter.tsh(effectiveStake)}`
                          : `WEKA DAU · ${currency} ${MoneyFormatter.tsh(effectiveStake)}`}
                  </button>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--wp-muted)]">Salio la Akaunti</span>
                    <span className="font-extrabold tabular-nums">
                      {currency} {MoneyFormatter.tsh(balance)}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 border-t border-[var(--wp-border)] pt-2.5">
                    <button
                      type="button"
                      onClick={() => setUssdModalOpen(true)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[var(--wp-surface-variant)] px-2 text-[11px] font-bold text-[#38BDF8]"
                    >
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      USSD
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[var(--wp-surface-variant)] px-2 text-[11px] font-bold text-[var(--wp-muted)] hover:text-white"
                    >
                      <Printer className="h-3.5 w-3.5 shrink-0" />
                      Print
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const code = localEngine.createBookingCode(selections, effectiveStake, false);
                        setShareCode(code);
                        fetch('/api/booking/create', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ code, selections, stake: effectiveStake }),
                        }).catch(() => {});
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[var(--wp-surface-variant)] px-2 text-[11px] font-bold text-[var(--wp-gold)]"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const code = localEngine.createBookingCode(selections, effectiveStake, true);
                        refreshAll();
                        setShareCode(code);
                        fetch('/api/booking/create', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ code, selections, stake: effectiveStake }),
                        }).catch(() => {});
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[var(--wp-surface-variant)] px-2 text-[11px] font-bold text-[var(--wp-success)]"
                    >
                      <Save className="h-3.5 w-3.5 shrink-0" />
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => navigate('auth?mode=login')}
                    className="h-12 w-full rounded-xl bg-[var(--wp-primary)] text-sm font-black text-white"
                  >
                    INGIA ILI KUWEKA DAU
                  </button>
                  <p className="text-xs text-[var(--wp-muted)]">
                    Huna akaunti?{' '}
                    <button
                      type="button"
                      onClick={() => navigate('auth?mode=register')}
                      className="font-bold text-[var(--wp-success)] underline"
                    >
                      Jisajili Sasa
                    </button>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Offline USSD / SMS Booking Helper Modal */}
      {ussdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-black">
                <Smartphone className="h-4 w-4 text-[#38BDF8]" />
                Offline USSD & SMS Booking
              </h3>
              <button
                type="button"
                onClick={() => setUssdModalOpen(false)}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg"
                aria-label="Funga"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--wp-muted)]">
              Piga namba hii ya USSD au tuma SMS ukiwa nje ya mtandao kuweka mkeka wako:
            </p>
            <div className="space-y-2 rounded-xl bg-[var(--wp-bg)] p-3 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--wp-muted)]">USSD Quick Dial</div>
                <div className="font-mono text-sm font-black text-[var(--wp-gold)]">{ussdPreview.ussdString}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--wp-muted)]">SMS Command (Kwenda 15088)</div>
                <div className="break-all font-mono text-[11px] text-[var(--wp-text)]">{ussdPreview.smsBody}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(ussdPreview.smsBody);
                showToast('SMS command imenakiliwa!');
                setUssdModalOpen(false);
              }}
              className="min-h-[42px] w-full rounded-lg bg-[var(--wp-primary)] py-2 text-xs font-extrabold text-white"
            >
              Nakili SMS Command
            </button>
          </div>
        </div>
      )}

      {/* Edit Quick Stakes Modal */}
      {showEditPresets && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 shadow-2xl">
            <h3 className="text-base font-bold">Badili Quick Stakes ({currency})</h3>
            <p className="text-xs text-[var(--wp-muted)]">
              Weka viasi vya haraka vikitenganishwa kwa koma (mf. 500, 1000, 5000, 10000).
            </p>
            <input
              type="text"
              value={presetInput}
              onChange={(e) => setPresetInput(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm tabular-nums"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEditPresets(false)}
                className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--wp-muted)]"
              >
                Ghairi
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsed = presetInput
                    .split(',')
                    .map((s) => Number.parseInt(s.replace(/\D/g, ''), 10))
                    .filter((n) => Number.isFinite(n));
                  saveQuickStakes(parsed);
                  setShowEditPresets(false);
                }}
                className="min-h-[40px] rounded-lg bg-[var(--wp-primary)] px-4 py-1.5 text-xs font-extrabold text-white"
              >
                Hifadhi
              </button>
            </div>
          </div>
        </div>
      )}

      <BookingShareModal
        code={shareCode}
        selections={selections}
        stake={effectiveStake}
        payout={payout}
        currency={currency}
        onCopy={() => {
          if (shareCode) {
            navigator.clipboard?.writeText(shareCode);
            showToast(`Code imenakiliwa: ${shareCode}`);
          }
        }}
        onShare={async () => {
          const msg = `WinPari Mkeka · Booking Code: ${shareCode}\nTotal Odds: ${payout.totalOdds.toFixed(2)}\nPayout: ${currency} ${MoneyFormatter.tsh(payout.payout)}`;
          if (navigator.share) {
            await navigator.share({ title: 'WinPari Booking Code', text: msg }).catch(() => {});
          } else {
            await navigator.clipboard?.writeText(msg);
            showToast('Mkeka umenakiliwa!');
          }
        }}
        onDismiss={() => setShareCode(null)}
      />
    </div>
  );
};
