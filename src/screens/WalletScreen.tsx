import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Printer,
  Shield,
  Smartphone,
  Sparkles,
  Wallet as WalletIcon,
} from 'lucide-react';
import { localEngine } from '../data/localEngine';
import {
  CountryHelper,
  CurrencyConverter,
  type DepositMethodType,
  MoneyFormatter,
  PaymentRouting,
  SUPPORTED_CURRENCIES,
  StatementHelper,
  TimeFormatter,
  getCountryByCode,
} from '../domain/businessLogic';
import { Lang } from '../domain/types';
import { useApp } from '../state/AppContext';

export const WalletScreen: React.FC<{ initialTab?: string }> = ({ initialTab = 'deposit' }) => {
  const {
    session,
    wallet,
    kycInfo,
    statements,
    bonusProgress,
    limits,
    lang,
    navigate,
    refreshAll,
    showToast,
  } = useApp();
  const sw = lang === Lang.SW;

  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'history' | 'limits'>(
    initialTab === 'withdraw'
      ? 'withdraw'
      : initialTab === 'history'
        ? 'history'
        : initialTab === 'limits'
          ? 'limits'
          : 'deposit'
  );
  const [depAmount, setDepAmount] = useState('5000');
  const [depPromo, setDepPromo] = useState('');
  const [depBusy, setDepBusy] = useState(false);

  const country = getCountryByCode(session?.country);
  const activeCurrency = session?.currency || country.currency;
  const countryLimits = localEngine.getCountryLimits(session?.country, activeCurrency);
  const supportsUssd = PaymentRouting.supportsUssdPush(country.code);
  const [depositMethod, setDepositMethod] = useState<DepositMethodType>(supportsUssd ? 'ussd' : 'card');
  const [ussdPhone, setUssdPhone] = useState(session ? CountryHelper.formatDisplayPhone(session.phone) : '');

  useEffect(() => {
    setDepositMethod(supportsUssd ? 'ussd' : 'card');
  }, [supportsUssd, country.code]);

  useEffect(() => {
    if (session?.phone) {
      setUssdPhone(CountryHelper.formatDisplayPhone(session.phone));
    }
  }, [session?.phone]);

  // Abliner live payment tracking (USSD Push & Mastercard)
  const [stkIntent, setStkIntent] = useState<{
    txRef: string;
    amount: number;
    currency: string;
    network: string;
    method: DepositMethodType;
    paymentUrl?: string | null;
    status: 'pending' | 'completed' | 'failed';
    liveGateway: boolean;
  } | null>(null);
  const stkCreditedRef = useRef<Set<string>>(new Set());

  const [wdAmount, setWdAmount] = useState('5000');
  const [wdNetwork, setWdNetwork] = useState(supportsUssd ? 'M-Pesa' : 'Mastercard / Bank Card');
  const [wdAccount, setWdAccount] = useState(session ? CountryHelper.formatDisplayPhone(session.phone) : '');
  const [dailyLimit, setDailyLimit] = useState(limits.dailyDepositLimit ? String(limits.dailyDepositLimit) : '');
  const [weeklyLimit, setWeeklyLimit] = useState(limits.weeklyDepositLimit ? String(limits.weeklyDepositLimit) : '');
  const [dailyLossLimit, setDailyLossLimit] = useState(limits.dailyLossLimit ? String(limits.dailyLossLimit) : '');
  const [sessionReminder, setSessionReminder] = useState<string>(
    limits.sessionReminderMinutes ? String(limits.sessionReminderMinutes) : ''
  );
  const [confirmPermanentExclusion, setConfirmPermanentExclusion] = useState(false);

  useEffect(() => {
    if (session?.phone) {
      setWdAccount(CountryHelper.formatDisplayPhone(session.phone));
    }
  }, [session?.phone]);

  useEffect(() => {
    setWdNetwork(supportsUssd ? (country.code === 'UG' ? 'MTN MoMo' : 'M-Pesa') : 'Mastercard / Bank Card');
  }, [supportsUssd, country.code]);

  useEffect(() => {
    setDailyLimit(limits.dailyDepositLimit ? String(limits.dailyDepositLimit) : '');
    setWeeklyLimit(limits.weeklyDepositLimit ? String(limits.weeklyDepositLimit) : '');
    setDailyLossLimit(limits.dailyLossLimit ? String(limits.dailyLossLimit) : '');
    setSessionReminder(limits.sessionReminderMinutes ? String(limits.sessionReminderMinutes) : '');
  }, [
    limits.dailyDepositLimit,
    limits.weeklyDepositLimit,
    limits.dailyLossLimit,
    limits.sessionReminderMinutes,
  ]);

  // Poll Abliner status when pending
  useEffect(() => {
    if (!stkIntent || stkIntent.status !== 'pending') return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/payments/status/${encodeURIComponent(stkIntent.txRef)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { intent?: { status: 'pending' | 'completed' | 'failed' } };
        const nextStatus = data.intent?.status;
        if (!cancelled && nextStatus && nextStatus !== 'pending') {
          setStkIntent((prev) => (prev ? { ...prev, status: nextStatus } : null));
          if (nextStatus === 'completed' && !stkCreditedRef.current.has(stkIntent.txRef)) {
            stkCreditedRef.current.add(stkIntent.txRef);
            try {
              const depLabel =
                stkIntent.method === 'card'
                  ? 'Abliner Mastercard Deposit'
                  : `Abliner USSD Push (${stkIntent.network})`;
              const { bonusAwarded } = localEngine.deposit(stkIntent.amount, depPromo, depLabel);
              refreshAll();
              showToast(
                bonusAwarded > 0
                  ? `Amana ${session?.currency} ${stkIntent.amount.toLocaleString()} + Bonus ${bonusAwarded.toLocaleString()} imewekwa!`
                  : `Amana ${session?.currency} ${stkIntent.amount.toLocaleString()} imethibitishwa!`
              );
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Hitilafu ya kuongeza salio');
            }
          } else if (nextStatus === 'failed') {
            showToast(sw ? 'Muamala wa malipo umeshindwa au umeghairiwa.' : 'Payment transaction failed or cancelled.');
          }
        }
      } catch {
        // ignore transient polling errors
      }
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [stkIntent, depPromo, refreshAll, showToast, session?.currency, sw]);

  const effectivePhone = depositMethod === 'ussd' ? ussdPhone || session?.phone || '' : session?.phone || '';
  const routing = useMemo(
    () => PaymentRouting.resolveDepositRouting(effectivePhone, country, depositMethod),
    [effectivePhone, country, depositMethod]
  );

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-4">
        <WalletIcon className="mx-auto h-10 w-10 text-[var(--wp-gold)]" />
        <h1 className="text-xl font-black">Pochi ya WinPari</h1>
        <p className="text-sm text-[var(--wp-muted)]">Ingia kwenye akaunti kuweka na kutoa pesa papo hapo.</p>
        <button
          type="button"
          onClick={() => navigate('auth?mode=login')}
          className="rounded-xl bg-[var(--wp-primary)] px-6 py-3 text-sm font-extrabold text-white"
        >
          INGIA SASA
        </button>
      </div>
    );
  }

  const cashbackQuote = localEngine.getWeeklyCashbackQuote();
  const isKycVerified = kycInfo.kycStatus === 'verified';
  const instantLimitLocal = CurrencyConverter.convertFromTzs(
    isKycVerified ? 250_000 : 25_000,
    session.currency
  );

  const quickDepositAmounts = useMemo(() => {
    const rate = CurrencyConverter.rateFromTzs(activeCurrency);
    if (rate < 0.002) return [5, 25, 50, 200];
    if (rate < 0.015) return [10, 25, 50, 200];
    if (rate < 0.1) return [100, 500, 2000, 10000];
    return [1000, 5000, 10000, 50000];
  }, [activeCurrency]);

  useEffect(() => {
    setDepAmount(String(quickDepositAmounts[1] ?? countryLimits.minDeposit));
    setWdAmount(String(Math.max(countryLimits.minWithdrawal, quickDepositAmounts[1] ?? countryLimits.minWithdrawal)));
  }, [activeCurrency, country.code, countryLimits.minDeposit, countryLimits.minWithdrawal, quickDepositAmounts]);

  const nowMs = Date.now();
  const activeCoolOff = Boolean(limits.coolOffUntil && Date.parse(limits.coolOffUntil) > nowMs);
  const activeSelfExclusion = Boolean(
    limits.permanentSelfExcluded || (limits.selfExcludedUntil && Date.parse(limits.selfExcludedUntil) > nowMs)
  );

  const handleAblinerDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSelfExclusion || activeCoolOff) {
      showToast(sw ? 'Akaunti yako iko kwenye muda wa mapumziko / kujizuia.' : 'Account is currently in a cool-off or self-exclusion period.');
      return;
    }
    const amt = Math.round(Number(depAmount));
    if (!Number.isFinite(amt) || amt < countryLimits.minDeposit || amt > countryLimits.maxDeposit) {
      showToast(
        `Kiasi cha kuweka kiwe kati ya ${activeCurrency} ${countryLimits.minDeposit.toLocaleString()} na ${countryLimits.maxDeposit.toLocaleString()}`
      );
      return;
    }

    const chosenMethod: DepositMethodType = supportsUssd ? depositMethod : 'card';
    const normalizedUssdPhone =
      chosenMethod === 'ussd'
        ? CountryHelper.normalizePhoneForCountry(ussdPhone || session.phone, country)
        : session.phone;

    if (chosenMethod === 'ussd' && !normalizedUssdPhone) {
      showToast(`Weka namba sahihi ya simu ya ${country.countryName} (${country.placeholder})`);
      return;
    }

    setDepBusy(true);
    try {
      const res = await fetch('/api/payments/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: session.userId,
          phone: normalizedUssdPhone || session.phone,
          amount: amt,
          currency: activeCurrency,
          country: country.code,
          method: chosenMethod,
          network: routing.network.wallet,
        }),
      });
      const data = (await res.json()) as {
        intent?: {
          txRef: string;
          status: 'pending' | 'completed' | 'failed';
          paymentUrl?: string | null;
        };
        liveGateway?: boolean;
        error?: string;
      };
      if (!res.ok || !data.intent) {
        throw new Error(data.error || 'Imeshindikana kuanzisha malipo ya Abliner');
      }
      setStkIntent({
        txRef: data.intent.txRef,
        amount: amt,
        currency: activeCurrency,
        network: routing.network.wallet,
        method: chosenMethod,
        paymentUrl: data.intent.paymentUrl ?? null,
        status: data.intent.status,
        liveGateway: Boolean(data.liveGateway),
      });
      showToast(
        chosenMethod === 'card'
          ? `Mastercard checkout imeanzishwa (${data.intent.txRef}).`
          : `USSD Push imetumwa (${data.intent.txRef}). Thibitisha kwenye simu yako!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    } finally {
      setDepBusy(false);
    }
  };

  const handleSimulateWebhookConfirm = async () => {
    if (!stkIntent || stkIntent.liveGateway || !import.meta.env.DEV) return;
    try {
      const res = await fetch('/api/payments/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txRef: stkIntent.txRef, status: 'completed' }),
      });
      if (!res.ok) throw new Error('Webhook failed');
      setStkIntent((prev) => (prev ? { ...prev, status: 'completed' } : null));
      if (!stkCreditedRef.current.has(stkIntent.txRef)) {
        stkCreditedRef.current.add(stkIntent.txRef);
        const depLabel =
          stkIntent.method === 'card'
            ? 'Abliner Mastercard Deposit'
            : `Abliner USSD Push (${stkIntent.network})`;
        const { bonusAwarded } = localEngine.deposit(stkIntent.amount, depPromo, depLabel);
        refreshAll();
        showToast(
          bonusAwarded > 0
            ? `Amana ${session.currency} ${stkIntent.amount.toLocaleString()} + Bonus ${bonusAwarded.toLocaleString()} imewekwa!`
            : `Amana ${session.currency} ${stkIntent.amount.toLocaleString()} imethibitishwa!`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana kuthibitisha');
    }
  };

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const amt = Number(wdAmount);
      localEngine.withdraw(amt, wdNetwork, wdAccount);
      refreshAll();
      showToast(
        amt <= instantLimitLocal
          ? `Pesa ${session.currency} ${amt.toLocaleString()} imetumwa papo hapo (Instant Payout)!`
          : `Ombi la kutoa ${session.currency} ${amt.toLocaleString()} limepokelewa!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    }
  };

  const handleSwitchCurrency = (targetCurrency: string) => {
    try {
      localEngine.switchUserCurrency(targetCurrency, session.country);
      setStkIntent(null);
      refreshAll();
      showToast(sw ? `Sarafu imebadilishwa kuwa ${targetCurrency}` : `Account currency switched to ${targetCurrency}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana kubadili sarafu');
    }
  };

  const handleClaimCashback = () => {
    try {
      const amt = localEngine.claimWeeklyCashback();
      refreshAll();
      showToast(`Hongera! Cashback ${session.currency} ${amt.toLocaleString()} imewekwa!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cashback haipatikani bado');
    }
  };

  const handleApplyCoolOff = (days: number) => {
    try {
      const until = new Date(Date.now() + days * 86_400_000).toISOString();
      localEngine.saveResponsibleLimits({
        ...limits,
        coolOffUntil: until,
      });
      refreshAll();
      showToast(
        sw
          ? `Mapumziko ya siku ${days} yamewashwa hadi ${TimeFormatter.statementDate(until)}.`
          : `Cool-off activated for ${days} day(s) until ${TimeFormatter.statementDate(until)}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    }
  };

  const handleApplySelfExclusion = (days: number | 'permanent') => {
    try {
      if (days === 'permanent') {
        if (!confirmPermanentExclusion) {
          showToast(sw ? 'Thibitisha kwanza kisanduku cha uamuzi wa kudumu.' : 'Please confirm the permanent self-exclusion checkbox first.');
          return;
        }
        localEngine.saveResponsibleLimits({
          ...limits,
          permanentSelfExcluded: true,
          selfExcludedUntil: null,
        });
        setConfirmPermanentExclusion(false);
        refreshAll();
        showToast(sw ? 'Self-Exclusion ya kudumu imewashwa.' : 'Permanent self-exclusion has been activated.');
        return;
      }
      const until = new Date(Date.now() + days * 86_400_000).toISOString();
      localEngine.saveResponsibleLimits({
        ...limits,
        selfExcludedUntil: until,
      });
      refreshAll();
      showToast(
        sw
          ? `Kujizuia (Self-Exclusion) kumeamilishwa hadi ${TimeFormatter.statementDate(until)}.`
          : `Self-exclusion activated until ${TimeFormatter.statementDate(until)}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    }
  };

  const exportCsv = () => {
    const csv = StatementHelper.toCsv(statements);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `winpari_statement_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 pb-24">
      {/* Balance Hero + Multi-Currency Switcher */}
      <div className="rounded-2xl border border-[var(--wp-border)] bg-gradient-to-br from-[#16A34A]/20 via-[var(--wp-surface)] to-[var(--wp-surface)] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase text-[var(--wp-muted)]">Salio Halisi</div>
            <div className="mt-1 text-2xl font-black text-[var(--wp-success)]">
              {MoneyFormatter.money(wallet?.balance ?? 0, session.currency)}
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center justify-end gap-1.5">
            <span className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--wp-text)]">
              {country.flag} {country.countryName}
            </span>
            <select
              aria-label="Account Currency"
              value={session.currency}
              onChange={(e) => handleSwitchCurrency(e.target.value)}
              className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-1.5 text-xs font-black text-[var(--wp-text)]"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} · {cur.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-4 text-xs">
          <span>
            Bonus:{' '}
            <strong className="text-[var(--wp-gold)]">
              {MoneyFormatter.money(wallet?.bonusBalance ?? 0, session.currency)}
            </strong>
          </span>
          <span>
            Mtandao: <strong>{routing.network.wallet} ({routing.gatewayLabel})</strong>
          </span>
          <span>
            Instant Limit:{' '}
            <strong className="text-[var(--wp-success)]">
              {isKycVerified ? 'KYC Verified' : 'Standard'} · {MoneyFormatter.money(instantLimitLocal, session.currency)}
            </strong>
          </span>
        </div>

        {/* Weekly Cashback Claim Banner */}
        <div className="no-print mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#EAB308]/35 bg-[#EAB308]/10 px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#EAB308]" />
            <div>
              <div className="font-extrabold">Weekly Cashback ({cashbackQuote.pct}%)</div>
              <div className="text-[11px] text-[var(--wp-muted)]">
                {cashbackQuote.alreadyClaimed
                  ? sw ? 'Tayari umedai cashback ya wiki hii' : 'Already claimed this week'
                  : cashbackQuote.eligible
                    ? `${sw ? 'Inapatikana:' : 'Available:'} ${MoneyFormatter.money(cashbackQuote.cashbackAmount, session.currency)}`
                    : sw ? 'Cheza mechi zaidi upate marejesho kila wiki' : 'Place settled bets to unlock weekly net-loss cashback'}
              </div>
            </div>
          </div>
          {cashbackQuote.eligible && (
            <button
              type="button"
              onClick={handleClaimCashback}
              className="shrink-0 rounded-lg bg-[#EAB308] px-3 py-1.5 text-[11px] font-black text-[#2D1B06]"
            >
              DAI SASA
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print grid grid-cols-4 gap-1.5">
        {[
          { id: 'deposit' as const, label: 'Weka' },
          { id: 'withdraw' as const, label: 'Toa' },
          { id: 'history' as const, label: 'Taarifa' },
          { id: 'limits' as const, label: 'Vikomo' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg py-2 text-xs font-extrabold ${
              tab === t.id
                ? 'bg-[var(--wp-primary)] text-white'
                : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'deposit' && (
        <div className="space-y-4">
          <form onSubmit={handleAblinerDeposit} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
            {/* Country-specific deposit option selector (Abliner) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>{country.flag} {country.countryName} · Abliner Checkout</span>
                <span className="rounded-md bg-[var(--wp-surface-variant)] px-2 py-0.5 text-[10px] font-bold text-[var(--wp-gold)]">
                  {supportsUssd ? '2 Options: USSD / Mastercard' : 'Mastercard Only'}
                </span>
              </div>

              {supportsUssd ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDepositMethod('ussd')}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left transition ${
                      depositMethod === 'ussd'
                        ? 'border-[#16A34A] bg-[#16A34A]/15 text-[var(--wp-text)]'
                        : 'border-[var(--wp-border)] bg-[var(--wp-bg)] text-[var(--wp-muted)]'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-[#22C55E]" />
                    <div>
                      <div className="text-xs font-black">USSD Push</div>
                      <div className="text-[10px] opacity-80">Mobile Money (0% fee)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDepositMethod('card')}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left transition ${
                      depositMethod === 'card'
                        ? 'border-[#EAB308] bg-[#EAB308]/15 text-[var(--wp-text)]'
                        : 'border-[var(--wp-border)] bg-[var(--wp-bg)] text-[var(--wp-muted)]'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 shrink-0 text-[#EAB308]" />
                    <div>
                      <div className="text-xs font-black">Mastercard</div>
                      <div className="text-[10px] opacity-80">Visa / Card (4% fee)</div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-[#EAB308]" />
                    <div>
                      <div className="font-black">Mastercard / Card (Abliner)</div>
                      <div className="text-[11px] text-[var(--wp-muted)]">
                        {sw
                          ? `Kwa ${country.countryName}, malipo ni kwa Mastercard pekee (USSD Push ni Tanzania & Uganda).`
                          : `For ${country.countryName}, deposits use Mastercard / Card only (USSD Push is TZ & UG only).`}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg bg-[var(--wp-surface-variant)] p-3 text-xs">
              <span>
                Njia Iliyochaguliwa: <strong>{routing.network.name} · {routing.network.wallet}</strong> ({routing.gatewayLabel})
              </span>
              {routing.method === 'card' ? (
                <CreditCard className="h-4 w-4 text-[#EAB308]" />
              ) : (
                <Smartphone className="h-4 w-4 text-[var(--wp-success)]" />
              )}
            </div>

            {supportsUssd && depositMethod === 'ussd' && (
              <div>
                <label className="mb-1 block text-xs font-bold">
                  Namba ya Simu ya USSD Push ({country.countryName})
                </label>
                <input
                  type="tel"
                  value={ussdPhone}
                  onChange={(e) => setUssdPhone(e.target.value)}
                  placeholder={country.placeholder}
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm font-bold"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold">
                Kiasi ({session.currency} {MoneyFormatter.intComma(countryLimits.minDeposit)} –{' '}
                {MoneyFormatter.intComma(countryLimits.maxDeposit)})
              </label>
              <input
                type="number"
                value={depAmount}
                onChange={(e) => setDepAmount(e.target.value)}
                className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-base font-black"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              {quickDepositAmounts.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setDepAmount(String(v))}
                  className="rounded-lg bg-[var(--wp-surface-variant)] py-1.5 text-xs font-bold"
                >
                  {MoneyFormatter.intComma(v)}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">Bonus Code (optional, mf. KARIBU / WIN100)</label>
              <input
                type="text"
                value={depPromo}
                onChange={(e) => setDepPromo(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={depBusy || activeCoolOff || activeSelfExclusion}
              className="h-12 w-full rounded-xl bg-[var(--wp-primary)] text-sm font-black text-white shadow disabled:opacity-50"
            >
              {depBusy
                ? 'INATUMA OMBI LA ABLINER…'
                : routing.method === 'card'
                  ? 'LIPA KWA MASTERCARD (ABLINER)'
                  : 'TUMA USSD PUSH KWENYE SIMU'}
            </button>

            {stkIntent && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold flex items-center gap-1.5">
                    {stkIntent.status === 'pending' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#EAB308]" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                    )}
                    Abliner Ref: {stkIntent.txRef}
                  </span>
                  <span className="rounded bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase">
                    {stkIntent.status}
                  </span>
                </div>
                <p className="text-[var(--wp-muted)]">
                  {stkIntent.status === 'pending'
                    ? stkIntent.method === 'card'
                      ? `Kamilisha malipo ya Mastercard ya ${stkIntent.currency} ${stkIntent.amount.toLocaleString()} kupitia Abliner.`
                      : `Ingiza PIN ya ${stkIntent.network} kwenye simu yako kulipa ${stkIntent.currency} ${stkIntent.amount.toLocaleString()}.`
                    : `Malipo ya ${stkIntent.currency} ${stkIntent.amount.toLocaleString()} yamekamilika!`}
                </p>

                {stkIntent.status === 'pending' && stkIntent.method === 'card' && stkIntent.paymentUrl && (
                  <a
                    href={stkIntent.paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] py-2.5 text-xs font-black text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Fungua Abliner Mastercard Checkout
                  </a>
                )}

                {import.meta.env.DEV && stkIntent.status === 'pending' && !stkIntent.liveGateway && (
                  <button
                    type="button"
                    onClick={handleSimulateWebhookConfirm}
                    className="w-full rounded-lg bg-[#EAB308] py-2 text-xs font-black text-[#2D1B06]"
                  >
                    {stkIntent.method === 'card'
                      ? 'Sandbox Test: Complete Mastercard Payment'
                      : 'Sandbox Test: Simulate USSD PIN Confirm'}
                  </button>
                )}
              </div>
            )}

            {bonusProgress.length > 0 && (
              <div className="space-y-2 border-t border-[var(--wp-border)] pt-3">
                <div className="text-xs font-extrabold">Mzunguko wa Bonus (Rollover):</div>
                {bonusProgress.map((bp) => {
                  const pct = Math.min(100, Math.round((bp.rolloverCompleted / (bp.rolloverRequired || 1)) * 100));
                  return (
                    <div key={bp.id} className="rounded-lg bg-[var(--wp-bg)] p-2.5 text-xs space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{bp.title}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--wp-surface-variant)]">
                        <div className="h-full bg-[#EAB308]" style={{ width: `${pct}%` }} />
                      </div>
                      {bp.status === 'active' && bp.rolloverCompleted >= bp.rolloverRequired && (
                        <button
                          type="button"
                          onClick={() => {
                            localEngine.releaseBonusToReal(bp.id);
                            refreshAll();
                            showToast('Bonus imehamishiwa kwenye salio halisi!');
                          }}
                          className="mt-1 rounded bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Hamisha kwenda Salio Halisi
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </form>
        </div>
      )}

      {tab === 'withdraw' && (
        <form onSubmit={handleWithdraw} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-extrabold text-[var(--wp-success)]">
              <Coins className="h-4 w-4" />
              <span>Instant Payout ({isKycVerified ? 'KYC Verified' : 'Standard'})</span>
            </div>
            <div className="text-[11px] text-[var(--wp-muted)]">
              Maombi chini ya <strong>{MoneyFormatter.money(instantLimitLocal, session.currency)}</strong> yanatumwa papo hapo bila kusubiri!
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">Njia / Mtandao wa Kupokea</label>
            <select
              value={wdNetwork}
              onChange={(e) => setWdNetwork(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-sm font-bold"
            >
              {supportsUssd && (
                <>
                  <option value="M-Pesa">Vodacom M-Pesa</option>
                  <option value="Mixx by Yas">Tigo Mixx by Yas</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="HaloPesa">Halotel HaloPesa</option>
                  <option value="MTN MoMo">MTN Mobile Money (UG)</option>
                </>
              )}
              <option value="Mastercard / Bank Card">Mastercard / Bank Card</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              {wdNetwork === 'Mastercard / Bank Card' ? 'Namba ya Kadi / Akaunti' : 'Namba ya Simu'}
            </label>
            <input
              type="tel"
              value={wdAccount}
              onChange={(e) => setWdAccount(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Kiasi ({session.currency})</label>
            <input
              type="number"
              value={wdAmount}
              onChange={(e) => setWdAmount(e.target.value)}
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-base font-black"
            />
          </div>
          <button
            type="submit"
            className="h-12 w-full rounded-xl bg-[var(--wp-gold)] text-sm font-black text-[var(--wp-gold-fg)] shadow"
          >
            TOA PESA SASA
          </button>
        </form>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--wp-muted)]">Miamala & Kodi ({statements.length})</span>
            {statements.length > 0 && (
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface)] px-3 py-1.5 text-xs font-bold"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Chapisha (Print/PDF)
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface)] px-3 py-1.5 text-xs font-bold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Pakua CSV
                </button>
              </div>
            )}
          </div>

          {statements.length === 0 ? (
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-6 text-center text-sm text-[var(--wp-muted)]">
              Hakuna miamala bado.
            </div>
          ) : (
            <div className="divide-y divide-[var(--wp-border)] rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)]">
              {statements.map((st) => (
                <div key={st.id} className="flex items-center justify-between p-3 text-xs">
                  <div>
                    <div className="font-bold">{StatementHelper.typeLabel(st.type, lang)}</div>
                    <div className="text-[11px] text-[var(--wp-muted)]">
                      {st.description || st.reference || ''} · {TimeFormatter.statementDate(st.createdAt)}
                    </div>
                  </div>
                  <span className={`font-black ${st.amount >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                    {MoneyFormatter.signedAmount(st.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'limits' && (
        <div className="space-y-4">
          {(activeSelfExclusion || activeCoolOff) && (
            <div className="rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/10 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-black text-[#EF4444]">
                <Lock className="h-4 w-4" />
                {limits.permanentSelfExcluded
                  ? sw ? 'Akaunti Imejizuia Kudumu (Permanent Self-Exclusion)' : 'Permanent Self-Exclusion Active'
                  : activeSelfExclusion
                    ? sw ? 'Kipindi cha Self-Exclusion Kinaendelea' : 'Self-Exclusion Period Active'
                    : sw ? 'Kipindi cha Mapumziko (Cool-Off) Kinaendelea' : 'Cool-Off Period Active'}
              </div>
              <p className="text-[var(--wp-muted)]">
                {limits.permanentSelfExcluded
                  ? sw
                    ? 'Amana na michezo yote imezuiwa kabisa. Unaweza kutoa salio lililobaki pekee.'
                    : 'All deposits and wagering are permanently disabled. Withdrawals remain available.'
                  : sw
                    ? `Amana na kuweka dau vimezuiwa hadi ${TimeFormatter.statementDate(limits.selfExcludedUntil || limits.coolOffUntil || '')}.`
                    : `Deposits and wagering are locked until ${TimeFormatter.statementDate(limits.selfExcludedUntil || limits.coolOffUntil || '')}.`}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <Shield className="h-4 w-4 text-[var(--wp-success)]" />
              {sw ? 'Vikomo vya Amana, Hasara na Muda' : 'Responsible Gaming Limits & Reminders'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">
                  {sw ? `Kikomo cha Amana kwa Siku (${session.currency})` : `Daily Deposit Limit (${session.currency})`}
                </label>
                <input
                  type="number"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">
                  {sw ? `Kikomo cha Amana kwa Wiki (${session.currency})` : `Weekly Deposit Limit (${session.currency})`}
                </label>
                <input
                  type="number"
                  value={weeklyLimit}
                  onChange={(e) => setWeeklyLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">
                  {sw ? `Kikomo cha Hasara kwa Siku (${session.currency})` : `Daily Net Loss Limit (${session.currency})`}
                </label>
                <input
                  type="number"
                  value={dailyLossLimit}
                  onChange={(e) => setDailyLossLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  {sw ? 'Kikumbusho cha Muda wa Kikao' : 'Session Time Reminder'}
                </label>
                <select
                  value={sessionReminder}
                  onChange={(e) => setSessionReminder(e.target.value)}
                  className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm font-bold"
                >
                  <option value="">{sw ? 'Imezimwa (Off)' : 'Off'}</option>
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                  <option value="60">60 min (1 hour)</option>
                  <option value="120">120 min (2 hours)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                try {
                  localEngine.saveResponsibleLimits({
                    ...limits,
                    dailyDepositLimit: dailyLimit && Number(dailyLimit) > 0 ? Number(dailyLimit) : null,
                    weeklyDepositLimit: weeklyLimit && Number(weeklyLimit) > 0 ? Number(weeklyLimit) : null,
                    dailyLossLimit: dailyLossLimit && Number(dailyLossLimit) > 0 ? Number(dailyLossLimit) : null,
                    sessionReminderMinutes: sessionReminder ? Number(sessionReminder) : null,
                  });
                  refreshAll();
                  showToast(sw ? 'Vikomo na vikumbusho vimehifadhiwa!' : 'Limits & reminders saved!');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Imeshindikana');
                }
              }}
              className="w-full rounded-xl bg-[var(--wp-primary)] py-2.5 text-xs font-black text-white"
            >
              {sw ? 'HIFADHI VIKOMO' : 'SAVE LIMITS & REMINDERS'}
            </button>
          </div>

          {/* Cool-Off Periods */}
          <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
            <div className="text-sm font-extrabold">
              {sw ? 'Mapumziko ya Muda Mfupi (Cool-Off)' : 'Take a Break (Cool-Off)'}
            </div>
            <p className="text-xs text-[var(--wp-muted)]">
              {sw
                ? 'Simamisha kwa muda amana na michezo yote bila kufunga akaunti yako.'
                : 'Temporarily pause deposits and wagering while keeping withdrawal access open.'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { days: 1, label: '24 Hours' },
                { days: 7, label: '7 Days' },
                { days: 30, label: '30 Days' },
              ].map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  disabled={Boolean(limits.permanentSelfExcluded)}
                  onClick={() => handleApplyCoolOff(opt.days)}
                  className="rounded-lg border border-[#EAB308]/40 bg-[#EAB308]/10 py-2 text-xs font-black text-[#EAB308] hover:bg-[#EAB308]/20 disabled:opacity-50"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Temporary & Permanent Self-Exclusion */}
          <div className="rounded-xl border border-[#EF4444]/35 bg-[var(--wp-surface)] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#EF4444]">
              <AlertTriangle className="h-4 w-4" />
              {sw ? 'Kujizuia (Self-Exclusion)' : 'Self-Exclusion Controls'}
            </div>
            <p className="text-xs text-[var(--wp-muted)]">
              {sw
                ? 'Kipindi cha self-exclusion hakiwezi kufutwa au kupunguzwa kabla ya muda kuisha.'
                : 'Self-exclusion periods cannot be shortened or lifted early once activated.'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(limits.permanentSelfExcluded)}
                onClick={() => handleApplySelfExclusion(180)}
                className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 py-2.5 text-xs font-black text-[#EF4444] disabled:opacity-50"
              >
                {sw ? 'Miezi 6 (Self-Exclude)' : '6 Months Exclusion'}
              </button>
              <button
                type="button"
                disabled={Boolean(limits.permanentSelfExcluded)}
                onClick={() => handleApplySelfExclusion(365)}
                className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 py-2.5 text-xs font-black text-[#EF4444] disabled:opacity-50"
              >
                {sw ? 'Mwaka 1 (Self-Exclude)' : '1 Year Exclusion'}
              </button>
            </div>

            {!limits.permanentSelfExcluded && (
              <div className="space-y-2 border-t border-[var(--wp-border)] pt-3">
                <label className="flex cursor-pointer items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={confirmPermanentExclusion}
                    onChange={(e) => setConfirmPermanentExclusion(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#EF4444]"
                  />
                  <span>
                    {sw
                      ? 'Ninaelewa kuwa Permanent Self-Exclusion ni ya kudumu na haiwezi kubatilishwa.'
                      : 'I confirm Permanent Self-Exclusion is irreversible and blocks all future deposits and bets.'}
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!confirmPermanentExclusion}
                  onClick={() => handleApplySelfExclusion('permanent')}
                  className="w-full rounded-xl bg-[#EF4444] py-2.5 text-xs font-black text-white disabled:opacity-40"
                >
                  {sw ? 'WASHA PERMANENT SELF-EXCLUSION' : 'ACTIVATE PERMANENT SELF-EXCLUSION'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
