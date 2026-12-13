import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  Gift,
  HelpCircle,
  Laptop,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Receipt,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { readServerToken } from '../data/storage';
import { CountryHelper, CurrencyConverter, MoneyFormatter, TimeFormatter, getCountryByCode } from '../domain/businessLogic';
import { validateKycDocumentFormat } from '../domain/jackpotAndPromos';
import { Lang, type OddsFormat, isSessionAdmin } from '../domain/types';
import { useApp } from '../state/AppContext';

interface ServerSessionRow {
  sessionId: string;
  deviceLabel: string;
  ipMask: string;
  createdAt: string;
  lastActiveAt: string;
  revoked: boolean;
  isCurrent?: boolean;
}

interface SupportTicketRow {
  id: string;
  userPhone: string;
  subject: string;
  category: string;
  status: 'open' | 'answered' | 'closed';
  messages: Array<{ sender: 'user' | 'agent'; text: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export const AccountScreen: React.FC = () => {
  const {
    session,
    wallet,
    bets,
    vouchers,
    kycInfo,
    securitySettings,
    updateSecuritySettings,
    oddsFormat,
    setOddsFormat,
    highContrastOdds,
    setHighContrastOdds,
    pushAlertsEnabled,
    togglePushAlerts,
    lang,
    signOut,
    deleteAccount,
    navigate,
    showToast,
  } = useApp();

  const [pinDraft, setPinDraft] = useState(securitySettings.securityPin);
  const [sessions, setSessions] = useState<ServerSessionRow[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const loadSessions = useCallback(async () => {
    const token = readServerToken();
    if (!token) {
      setSessionsLoaded(true);
      return;
    }
    try {
      const res = await fetch('/api/auth/sessions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { sessions?: ServerSessionRow[] };
        setSessions(data.sessions ?? []);
      }
    } catch {
      // ignore offline
    } finally {
      setSessionsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (session) loadSessions();
  }, [session, loadSessions]);

  const handleRevokeSession = async (sessionId: string) => {
    const token = readServerToken();
    if (!token) return;
    try {
      const res = await fetch('/api/auth/sessions/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      if (res.ok) {
        setSessions((prev) => prev.map((s) => (s.sessionId === sessionId ? { ...s, revoked: true } : s)));
        showToast('Kifaa kimeondolewa (Session revoked)');
      }
    } catch {
      showToast('Imeshindikana kuondoa kifaa');
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 space-y-5 text-center">
        <div className="rounded-2xl border border-[var(--wp-border)] bg-[#151A22] p-6 text-white space-y-4">
          <h1 className="text-xl font-black">Akaunti ya WinPari</h1>
          <p className="text-xs text-[#94A3B8]">
            Ingia au jiunge katika nchi na sarafu yako upate Welcome Free Bet + Bonasi 100%!
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate('auth?mode=login')}
              className="rounded-xl bg-[#16A34A] py-3 text-xs font-black text-white"
            >
              INGIA (LOGIN)
            </button>
            <button
              type="button"
              onClick={() => navigate('auth?mode=register')}
              className="rounded-xl bg-[#EAB308] py-3 text-xs font-black text-[#2D1B06]"
            >
              JIUNGE SASA
            </button>
          </div>
        </div>
      </div>
    );
  }

  const admin = isSessionAdmin(session);
  const country = getCountryByCode(session.country);
  const instantLimitLocal = CurrencyConverter.convertFromTzs(
    kycInfo.kycStatus === 'verified' ? 250_000 : 25_000,
    session.currency
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 pb-24">
      {/* Account Hero */}
      <div className="rounded-2xl bg-[#151A22] p-4 text-white border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-[#94A3B8]">
              {country.flag} {country.countryName} · {session.currency}
            </div>
            <div className="text-lg font-black">{CountryHelper.formatDisplayPhone(session.phone)}</div>
          </div>
          <span className="rounded-full bg-[#202733] px-3 py-1 text-xs font-extrabold text-[#B8F227]">
            KYC: {kycInfo.kycStatus.toUpperCase()}
          </span>
        </div>

        {/* Country-Specific Trust & Protection Statement */}
        <div className="rounded-xl border border-emerald-500/30 bg-[#202733] p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#22C55E]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{CountryHelper.trustedBadge(session.country, lang)}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#CBD5E1]">
            {CountryHelper.trustedStatement(session.country, session.currency, lang)}
          </p>
          <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-[#94A3B8]">
            <span>Weekly Cashback: <strong className="text-white">5%</strong></span>
            <span>Instant Payout: <strong className="text-[#22C55E]">{MoneyFormatter.money(instantLimitLocal, session.currency)}</strong></span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#202733] p-3">
            <div className="text-[11px] text-[#94A3B8]">Salio</div>
            <div className="text-base font-black text-[#22C55E]">
              {MoneyFormatter.money(wallet?.balance ?? 0, session.currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[#202733] p-3">
            <div className="text-[11px] text-[#94A3B8]">Tiketi / Free Bets</div>
            <div className="text-base font-black text-[#EAB308]">
              {bets.length} · {vouchers.filter((v) => !v.used).length} FB
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => navigate('wallet?tab=deposit')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] py-2.5 text-xs font-extrabold text-white"
          >
            <Wallet className="h-4 w-4" />
            Weka Pesa
          </button>
          <button
            type="button"
            onClick={() => navigate('wallet?tab=withdraw')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#202733] py-2.5 text-xs font-extrabold text-white"
          >
            Toa Pesa
          </button>
        </div>
      </div>

      {/* Menu Links */}
      <div className="divide-y divide-[var(--wp-border)] rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)]">
        {[
          { label: 'Bets Zangu & Cash Out', icon: Receipt, onClick: () => navigate('my-bets') },
          { label: 'Jackpot 13/17 & Spin-to-Win', icon: Crown, onClick: () => navigate('jackpot') },
          { label: `Uthibitisho wa KYC (${kycInfo.kycStatus})`, icon: ShieldCheck, onClick: () => navigate('kyc') },
          { label: 'Wakala & Kamisheni (Agent)', icon: Users, onClick: () => navigate('agent') },
          { label: 'Ofa na Zawadi', icon: Gift, onClick: () => navigate('promotions') },
          { label: 'Msaada na Live Support Tickets', icon: HelpCircle, onClick: () => navigate('help') },
          ...(admin
            ? [{ label: 'Admin Console (Staff Only)', icon: ShieldCheck, onClick: () => navigate('admin') }]
            : []),
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold hover:bg-[var(--wp-surface-variant)]"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-[var(--wp-success)]" />
                {item.label}
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--wp-muted)]" />
            </button>
          );
        })}
      </div>

      {/* Betting Display & Alerts Preferences (#32, #34, #40) */}
      <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
        <div className="text-sm font-black">Mpangilio wa Muonekano na Taarifa</div>

        <div>
          <div className="mb-1.5 text-xs font-bold text-[var(--wp-muted)]">Aina ya Odds (Odds Format)</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'decimal' as OddsFormat, label: 'Decimal (2.10)' },
              { id: 'fractional' as OddsFormat, label: 'Fractional (11/10)' },
              { id: 'american' as OddsFormat, label: 'American (+110)' },
            ]).map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => {
                  setOddsFormat(fmt.id);
                  showToast(`Odds format: ${fmt.id}`);
                }}
                className={`rounded-lg border py-2 text-[11px] font-extrabold ${
                  oddsFormat === fmt.id
                    ? 'border-[var(--wp-primary)] bg-[var(--wp-primary)]/15 text-[var(--wp-success)]'
                    : 'border-[var(--wp-border)] bg-[var(--wp-bg)] text-[var(--wp-muted)]'
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--wp-bg)] px-3 py-2.5 text-xs font-bold">
          <span className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#EAB308]" />
            High Contrast Odds (Mwonekano Mkali)
          </span>
          <input
            type="checkbox"
            checked={highContrastOdds}
            onChange={(e) => setHighContrastOdds(e.target.checked)}
            className="h-4 w-4 accent-[#16A34A]"
          />
        </label>

        <div className="flex items-center justify-between rounded-xl bg-[var(--wp-bg)] px-3 py-2.5 text-xs font-bold">
          <span className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#22C55E]" />
            Arifa za Magoli & Ushindi (Push Alerts)
          </span>
          <button
            type="button"
            onClick={() => void togglePushAlerts()}
            className={`rounded-lg px-3 py-1 text-[11px] font-black ${
              pushAlertsEnabled
                ? 'bg-[#16A34A] text-white'
                : 'border border-[var(--wp-border)] bg-[var(--wp-surface)] text-[var(--wp-muted)]'
            }`}
          >
            {pushAlertsEnabled ? 'IMEWASHWA' : 'WASHA'}
          </button>
        </div>
      </div>

      {/* Security PIN Lock */}
      <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Lock className="h-4 w-4 text-[var(--wp-gold)]" />
            Usalama wa Pochi (4-Digit Lock PIN)
          </div>
          <input
            type="checkbox"
            checked={securitySettings.lockWalletAndBets}
            onChange={(e) =>
              updateSecuritySettings({
                ...securitySettings,
                lockWalletAndBets: e.target.checked,
              })
            }
            className="h-4 w-4 accent-[#16A34A]"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="password"
            maxLength={4}
            value={pinDraft}
            onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="PIN ya tarakimu 4"
            className="flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={pinDraft.length !== 4}
            onClick={() => {
              updateSecuritySettings({
                ...securitySettings,
                pinEnabled: true,
                securityPin: pinDraft,
              });
              showToast('Security PIN imehifadhiwa');
            }}
            className="rounded-lg bg-[var(--wp-primary)] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
          >
            Hifadhi
          </button>
        </div>
      </div>

      {/* Active Device Sessions (#20) */}
      <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Laptop className="h-4 w-4 text-[#38BDF8]" />
            Vifaa Vilivyoingia (Active Sessions)
          </span>
          <button
            type="button"
            onClick={() => void loadSessions()}
            className="text-[11px] font-bold text-[var(--wp-success)] hover:underline"
          >
            Refresh
          </button>
        </div>
        {!sessionsLoaded ? (
          <p className="text-xs text-[var(--wp-muted)]">Inapakia vifaa…</p>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-[var(--wp-muted)]">Hakuna rekodi ya vifaa vya server bado.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.sessionId} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--wp-bg)] p-2.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-bold">
                    {s.deviceLabel} {s.isCurrent ? '· (Kifaa Hiki)' : ''}
                  </div>
                  <div className="text-[11px] text-[var(--wp-muted)]">
                    IP: {s.ipMask} · {TimeFormatter.statementDate(s.lastActiveAt)}
                  </div>
                </div>
                {s.revoked ? (
                  <span className="shrink-0 rounded bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-bold text-[#EF4444]">
                    Revoked
                  </span>
                ) : !s.isCurrent ? (
                  <button
                    type="button"
                    onClick={() => void handleRevokeSession(s.sessionId)}
                    className="shrink-0 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1 text-[11px] font-bold text-[#EF4444]"
                  >
                    Revoke
                  </button>
                ) : (
                  <span className="shrink-0 rounded bg-[#16A34A]/20 px-2 py-0.5 text-[10px] font-bold text-[#22C55E]">
                    Active
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={signOut}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] py-3 text-xs font-extrabold"
        >
          <LogOut className="h-4 w-4" />
          Toka (Logout)
        </button>
        <button
          type="button"
          onClick={() => {
            deleteAccount();
            showToast('Akaunti imefutwa');
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 py-3 text-xs font-extrabold text-[#EF4444]"
        >
          <Trash2 className="h-4 w-4" />
          Futa Akaunti
        </button>
      </div>
    </div>
  );
};

export const HelpScreen: React.FC = () => {
  const { session, siteSettings, lang, setVerifyModalOpen, showToast } = useApp();
  const sw = lang === Lang.SW;
  const phone = (siteSettings.supportPhone || '').trim();
  const email = (siteSettings.supportEmail || 'support@winpari.com').trim();
  const digits = phone.replace(/\D/g, '');
  const wa = digits.startsWith('0') ? `255${digits.slice(1)}` : digits;

  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('payments');
  const [message, setMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const uid = session?.userId || 'guest';
      const token = readServerToken();
      const res = await fetch(`/api/support/tickets?userId=${encodeURIComponent(uid)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as { tickets?: SupportTicketRow[] };
        setTickets(data.tickets ?? []);
      }
    } catch {
      // ignore offline
    }
  }, [session?.userId]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: session?.userId || 'guest',
          userPhone: session?.phone || 'Guest',
          subject: subject.trim(),
          category,
          message: message.trim(),
        }),
      });
      const data = (await res.json()) as { ticket?: SupportTicketRow; error?: string };
      if (!res.ok || !data.ticket) throw new Error(data.error || 'Imeshindikana');
      setTickets((prev) => [data.ticket!, ...prev]);
      setSubject('');
      setMessage('');
      showToast(`Tiketi #${data.ticket.id} imefunguliwa!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Imeshindikana');
    } finally {
      setSending(false);
    }
  };

  const replyTicket = async (id: string) => {
    const text = (replyDrafts[id] || '').trim();
    if (!text) return;
    const token = readServerToken();
    try {
      const res = await fetch(`/api/support/tickets/${encodeURIComponent(id)}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: text }),
      });
      const data = (await res.json()) as { ticket?: SupportTicketRow };
      if (res.ok && data.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === id ? data.ticket! : t)));
        setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      }
    } catch {
      showToast('Imeshindikana kutuma jibu');
    }
  };

  const faqs = [
    {
      q: sw ? 'Ninawekaje pesa kwenye WinPari?' : 'How do I deposit money?',
      a: sw
        ? 'Nenda Pochi -> Weka Pesa, chagua sarafu yako na uthibitishe kupitia Mastercard / Visa au Mobile Money (Tanzania & Uganda).'
        : 'Go to Wallet -> Deposit, choose your amount and confirm via Mastercard / Visa or Mobile Money (Tanzania & Uganda).',
    },
    {
      q: sw ? 'Cash Out inafanyaje kazi?' : 'How does Cash Out work?',
      a: sw
        ? 'Kwenye tiketi zinazoendelea (Pending), bonyeza kitufe cha njano cha Cash Out kufunga faida yako kabla mechi hazijaisha.'
        : 'On pending tickets without lost legs, click the yellow Cash Out button to lock profit early.',
    },
    {
      q: sw ? 'Nahakikije tiketi ya mtu mwingine?' : 'How can I verify a bet ticket?',
      a: sw
        ? 'Tumia Verify Bet kuweka Verification Code ya herufi 13 kuona uhalali wa tiketi.'
        : 'Open Verify Bet and enter the 13-character Verification Code to check ticket authenticity.',
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 pb-24">
      <h1 className="text-lg font-black">{sw ? 'Msaada na Huduma kwa Wateja' : 'Help & Support Center'}</h1>

      <div className={`grid gap-2.5 ${phone ? 'grid-cols-3' : 'grid-cols-1'}`}>
        {phone && wa && (
          <a
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 text-xs font-bold hover:border-[#16A34A]"
          >
            <MessageCircle className="h-5 w-5 text-[#22C55E]" />
            WhatsApp
          </a>
        )}
        {phone && (
          <a
            href={`tel:${phone}`}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 text-xs font-bold hover:border-[#16A34A]"
          >
            <Phone className="h-5 w-5 text-[#EAB308]" />
            {phone}
          </a>
        )}
        <a
          href={`mailto:${email}`}
          className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 text-xs font-bold hover:border-[#16A34A]"
        >
          <Mail className="h-5 w-5 text-[#38BDF8]" />
          {email}
        </a>
      </div>

      <button
        type="button"
        onClick={() => setVerifyModalOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EAB308] py-3 text-xs font-black text-[#2D1B06]"
      >
        <ShieldCheck className="h-4 w-4" />
        Hakiki Tiketi (Verify Bet Slip)
      </button>

      {/* Live Support Ticketing (#48) */}
      <form onSubmit={submitTicket} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-black">
          <MessageSquarePlus className="h-4 w-4 text-[var(--wp-success)]" />
          <span>{sw ? 'Fungua Tiketi ya Msaada (Live Ticket)' : 'Open Support Ticket'}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={sw ? 'Kichwa cha tatizo…' : 'Subject…'}
            className="sm:col-span-2 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs font-bold"
          >
            <option value="payments">Payments / Deposits</option>
            <option value="bets">Tiketi / Cash Out</option>
            <option value="kyc">KYC / Akaunti</option>
            <option value="general">Mengineyo</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={sw ? 'Elezea tatizo lako hapa…' : 'Describe your issue here…'}
          className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={sending || !subject.trim() || !message.trim()}
          className="w-full rounded-lg bg-[var(--wp-primary)] py-2.5 text-xs font-black text-white disabled:opacity-50"
        >
          {sending ? 'INATUMA…' : sw ? 'TUMA TIKETI YA MSAADA' : 'SUBMIT SUPPORT TICKET'}
        </button>
      </form>

      {tickets.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold text-[var(--wp-muted)]">
            {sw ? `Tiketi Zako za Msaada (${tickets.length})` : `Your Support Tickets (${tickets.length})`}
          </div>
          {tickets.map((t) => (
            <div key={t.id} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black">#{t.id} · {t.subject}</span>
                <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  t.status === 'answered'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : t.status === 'closed'
                      ? 'bg-slate-500/20 text-slate-400'
                      : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {t.status}
                </span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {t.messages.map((m, idx) => (
                  <div
                    key={`${t.id}-${idx}`}
                    className={`rounded-lg px-2.5 py-1.5 ${
                      m.sender === 'agent' ? 'bg-emerald-500/15 border border-emerald-500/30' : 'bg-[var(--wp-bg)]'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-[var(--wp-muted)]">
                      {m.sender === 'agent' ? 'WinPari Agent' : 'Wewe'} · {TimeFormatter.statementDate(m.createdAt)}
                    </div>
                    <div>{m.text}</div>
                  </div>
                ))}
              </div>
              {t.status !== 'closed' && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={replyDrafts[t.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder={sw ? 'Andika ujumbe zaidi…' : 'Reply…'}
                    className="flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void replyTicket(t.id)}
                    className="rounded-lg bg-[var(--wp-primary)] px-3 py-1.5 text-white"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2.5">
        {faqs.map((f) => (
          <div
            key={f.q}
            className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-1.5"
          >
            <div className="text-sm font-bold">{f.q}</div>
            <p className="text-xs text-[var(--wp-muted)]">{f.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AgentScreen: React.FC = () => {
  const { session, navigate, refreshAll, showToast } = useApp();
  const agent = localEngine.getAgentDashboard();
  const [customCode, setCustomCode] = useState('');
  const [serverStats, setServerStats] = useState<{ registrations: number; depositingUsers: number } | null>(null);

  useEffect(() => {
    const token = readServerToken();
    if (!session || !agent.isAgent || !token) return;
    fetch('/api/agent/stats', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; registrations?: number; depositingUsers?: number } | null) => {
        if (d?.ok) {
          setServerStats({
            registrations: Number(d.registrations || 0),
            depositingUsers: Number(d.depositingUsers || 0),
          });
        }
      })
      .catch(() => {});
  }, [session, agent.isAgent]);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-4">
        <h1 className="text-xl font-black">Mpango wa Wakala (Agent)</h1>
        <button
          type="button"
          onClick={() => navigate('auth?mode=login')}
          className="rounded-xl bg-[var(--wp-primary)] px-6 py-3 text-sm font-extrabold text-white"
        >
          INGIA KWANZA
        </button>
      </div>
    );
  }

  const shareReferral = async () => {
    const shareText = `Join WinPari with my promo code ${agent.promoCode} and get a Welcome Free Bet + 100% Bonus in your currency! ${agent.referralUrl || ''}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'WinPari Referral Invite',
          text: shareText,
          url: agent.referralUrl || undefined,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(shareText);
    showToast('Kiungo cha mwaliko kimenakiliwa!');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 pb-24">
      <button
        type="button"
        onClick={() => navigate('account')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--wp-muted)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Akaunti
      </button>

      <h1 className="text-lg font-black">Dashibodi ya Wakala</h1>

      {!agent.isAgent ? (
        <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-5 space-y-3">
          <p className="text-sm font-bold">
            Pata kamisheni ya hadi 25% kwa kila rafiki anayejisajili na kuweka amana kwa promo code yako!
          </p>
          <input
            type="text"
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
            placeholder="Promo code yako (mf. DARWIN)"
            className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              const code = localEngine.activateAgentPromo(customCode);
              refreshAll();
              showToast(`Promo Code imeamilishwa: ${code}`);
            }}
            className="w-full rounded-xl bg-[var(--wp-primary)] py-3 text-xs font-black text-white"
          >
            WASHA AKAUNTI YA WAKALA
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2.5">
            <div className="text-xs text-[var(--wp-muted)]">
              Promo Code · Commission {agent.commissionPct}%
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-[var(--wp-success)]">{agent.promoCode}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void shareReferral()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#EAB308] px-3 py-2 text-xs font-black text-[#2D1B06]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Shiriki
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(agent.promoCode);
                    showToast(`Imenakiliwa: ${agent.promoCode}`);
                  }}
                  className="rounded-lg bg-[var(--wp-surface-variant)] p-2"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            {agent.referralUrl && (
              <div className="flex items-center justify-between rounded-lg bg-[var(--wp-bg)] px-3 py-2 text-xs">
                <span className="truncate">{agent.referralUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(agent.referralUrl!);
                    showToast('Referral link imenakiliwa');
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { k: 'Waliosajiliwa', v: String(Math.max(agent.registrations, serverStats?.registrations ?? 0)) },
              { k: 'Waliodeposit', v: String(Math.max(agent.depositingUsers, serverStats?.depositingUsers ?? 0)) },
              { k: 'Inayosubiri', v: MoneyFormatter.money(agent.commissionPending, session.currency) },
              { k: 'Iliyoidhinishwa', v: MoneyFormatter.money(agent.commissionApproved, session.currency) },
            ].map((s) => (
              <div
                key={s.k}
                className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3"
              >
                <div className="text-[11px] text-[var(--wp-muted)]">{s.k}</div>
                <div className="mt-0.5 text-base font-black">{s.v}</div>
              </div>
            ))}
          </div>

          {/* Referral Reward Tiers */}
          <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-2 text-xs">
            <div className="font-black">Viwango vya Kamisheni ya Wakala (Reward Tiers)</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-[var(--wp-bg)] p-2.5">
                <div className="font-black text-[#EAB308]">15%</div>
                <div className="text-[10px] text-[var(--wp-muted)]">1–10 Players</div>
              </div>
              <div className="rounded-lg bg-[var(--wp-bg)] p-2.5">
                <div className="font-black text-[#22C55E]">20%</div>
                <div className="text-[10px] text-[var(--wp-muted)]">11–50 Players</div>
              </div>
              <div className="rounded-lg bg-[var(--wp-bg)] p-2.5">
                <div className="font-black text-[#38BDF8]">25%</div>
                <div className="text-[10px] text-[var(--wp-muted)]">50+ Active Players</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const KycScreen: React.FC = () => {
  const { kycInfo, navigate, refreshAll, showToast } = useApp();
  const [docType, setDocType] = useState<'national_id' | 'passport' | 'driving_licence'>('national_id');
  const [docNumber, setDocNumber] = useState('');
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);

  const canSubmit = kycInfo.kycStatus === 'not_verified' || kycInfo.kycStatus === 'rejected';
  const formatCheck = docNumber.trim() ? validateKycDocumentFormat(docType, docNumber) : null;

  const readFileAsDataUrl = (file: File, cb: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 bg-[#131822] px-4 py-4 pb-24 text-white min-h-[82vh]">
      <button
        type="button"
        onClick={() => navigate('account')}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#94A3B8]"
      >
        <ArrowLeft className="h-4 w-4" />
        Akaunti
      </button>

      <div className="flex items-center justify-between">
        <div>
          <ShieldCheck className="h-8 w-8 text-[#B8F227]" />
          <h1 className="mt-1 text-xl font-black">KYC Verification</h1>
          <p className="text-xs text-[#94A3B8]">Uthibitisho wa kitambulisho chako.</p>
        </div>
        <span className="rounded-lg border border-[#334155] bg-[#1C2331] px-3 py-1.5 text-xs font-extrabold text-[#B8F227]">
          {kycInfo.kycStatus.toUpperCase()}
        </span>
      </div>

      {kycInfo.kycStatus === 'pending' && (
        <div className="rounded-xl border border-[#334155] bg-[#1C2331] p-4 space-y-1">
          <div className="font-bold">Nyaraka zimepokelewa</div>
          <p className="text-xs text-[#94A3B8]">Nyaraka zako zinakaguliwa. Tafadhali subiri uamuzi wa admin.</p>
          {kycInfo.submittedAt && (
            <div className="text-[11px] text-[#94A3B8]">Zimetumwa: {TimeFormatter.statementDate(kycInfo.submittedAt)}</div>
          )}
        </div>
      )}

      {kycInfo.kycStatus === 'verified' && (
        <div className="rounded-xl border border-[#B8F227] bg-[#1C2331] p-4 space-y-1">
          <div className="font-bold text-[#B8F227]">Akaunti imethibitishwa</div>
          <p className="text-xs text-[#94A3B8]">Uthibitisho wa kitambulisho chako umekamilika.</p>
        </div>
      )}

      {kycInfo.kycStatus === 'rejected' && (
        <div className="rounded-xl bg-[#EF4444]/15 p-4 text-xs">
          <div className="font-bold">Ombi limekataliwa</div>
          {kycInfo.rejectionReason && <p className="mt-1">{kycInfo.rejectionReason}</p>}
        </div>
      )}

      {canSubmit && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'national_id' as const, label: 'NIDA / ID' },
              { id: 'passport' as const, label: 'Passport' },
              { id: 'driving_licence' as const, label: 'Leseni' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDocType(t.id);
                  setFrontPreview(null);
                  setBackPreview(null);
                }}
                className={`rounded-lg border py-2.5 text-xs font-extrabold ${
                  docType === t.id
                    ? 'border-[#B8F227] bg-[#B8F227] text-[#131822]'
                    : 'border-[#334155] bg-[#1C2331] text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div>
            <input
              type="text"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder={
                docType === 'national_id'
                  ? 'National ID / NIDA / NIN / SSN'
                  : docType === 'passport'
                    ? 'Passport Number (e.g. AB123456)'
                    : 'Driving Licence Number'
              }
              className="w-full rounded-lg border border-[#334155] bg-[#1C2331] px-3 py-2.5 text-sm text-white focus:border-[#B8F227] focus:outline-none"
            />
            {formatCheck && (
              <p className={`mt-1 text-[11px] font-bold ${formatCheck.valid ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`}>
                {formatCheck.message}
              </p>
            )}
          </div>

          <label className="block cursor-pointer rounded-xl border border-[#334155] bg-[#1C2331] p-4 text-center">
            <span className="mb-2 block text-xs font-bold">
              {docType === 'passport' ? 'Ukurasa wa picha ya pasipoti' : 'Mbele ya Kitambulisho'}
            </span>
            {frontPreview ? (
              <img src={frontPreview} alt="Front" className="mx-auto h-32 rounded-lg object-cover" />
            ) : (
              <span className="text-xs text-[#94A3B8]">Bofya kuchagua picha</span>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFileAsDataUrl(f, setFrontPreview);
              }}
            />
          </label>

          {docType !== 'passport' && (
            <label className="block cursor-pointer rounded-xl border border-[#334155] bg-[#1C2331] p-4 text-center">
              <span className="mb-2 block text-xs font-bold">Nyuma ya Kitambulisho</span>
              {backPreview ? (
                <img src={backPreview} alt="Back" className="mx-auto h-32 rounded-lg object-cover" />
              ) : (
                <span className="text-xs text-[#94A3B8]">Bofya kuchagua picha</span>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFileAsDataUrl(f, setBackPreview);
                }}
              />
            </label>
          )}

          <button
            type="button"
            onClick={() => {
              const check = validateKycDocumentFormat(docType, docNumber);
              if (!check.valid) {
                showToast(check.message);
                return;
              }
              if (!frontPreview || (docType !== 'passport' && !backPreview)) {
                showToast('Pakia picha zote za kitambulisho zinazohitajika.');
                return;
              }
              localEngine.submitKyc(docType, docNumber, frontPreview, backPreview);
              refreshAll();
              showToast('Nyaraka za KYC zimetumwa!');
            }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#B8F227] text-xs font-black text-[#131822]"
          >
            <Upload className="h-4 w-4" />
            SUBMIT DOCUMENTS
          </button>
        </div>
      )}

      <div className="flex items-start gap-2 text-xs text-[#94A3B8]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Nyaraka zako ni za faragha. Zinaonekana kwako na admin anayezikagua pekee.</span>
      </div>
    </div>
  );
};
