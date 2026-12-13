import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Gift,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { CashoutHelper, MoneyFormatter, OddsFormatter, TimeFormatter } from '../domain/businessLogic';
import { type BetRow } from '../domain/types';
import { useApp } from '../state/AppContext';
import { downloadReceiptPng, generateQrDataUrl, shareBetReceipt } from '../utils/qrAndReceipt';

function formatBetStatusBadge(status: BetRow['status']): { label: string; cls: string } {
  switch (status) {
    case 'won':
      return { label: 'Won', cls: 'text-[#22C55E] bg-[#22C55E]/15' };
    case 'cashed_out':
      return { label: 'Cashed Out', cls: 'text-[#22C55E] bg-[#22C55E]/15' };
    case 'lost':
      return { label: 'Lost', cls: 'text-[#EF4444] bg-[#EF4444]/15' };
    case 'void':
      return { label: 'Void / Push', cls: 'text-[#38BDF8] bg-[#38BDF8]/15' };
    default:
      return { label: 'Open / Pending', cls: 'text-[#EAB308] bg-[#EAB308]/15' };
  }
}

export const MyBetsScreen: React.FC = () => {
  const { session, bets, vouchers, matches, navigate, refreshAll, setShowOffBet, showToast } = useApp();
  const [tab, setTab] = useState<'all' | 'pending' | 'settled'>('all');
  const currency = session?.currency || 'TZS';

  const matchById = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  const filtered = useMemo(() => {
    if (tab === 'pending') return bets.filter((b) => b.status === 'pending');
    if (tab === 'settled') return bets.filter((b) => b.status !== 'pending');
    return bets;
  }, [bets, tab]);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center space-y-4">
        <h1 className="text-xl font-black">Bets Zangu</h1>
        <p className="text-sm text-[var(--wp-muted)]">Ingia kwenye akaunti kuona tiketi zako zote na Cash Out.</p>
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

  return (
    <div className="mx-auto max-w-3xl space-y-3 px-3 py-4 pb-24">
      <h1 className="text-lg font-black">Bets Zangu ({bets.length})</h1>

      {vouchers.filter((v) => !v.used).length > 0 && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#22C55E]">
            <Gift className="h-4 w-4" />
            Una Free Bet {vouchers.filter((v) => !v.used).length} zinazoweza kutumika!
          </div>
          <button
            type="button"
            onClick={() => navigate('betslip')}
            className="rounded-lg bg-[#16A34A] px-3 py-1 text-xs font-bold text-white"
          >
            Tumia
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'all' as const, label: `Zote (${bets.length})` },
          { id: 'pending' as const, label: `Zinazosubiri (${bets.filter((b) => b.status === 'pending').length})` },
          { id: 'settled' as const, label: `Zilizokamilika (${bets.filter((b) => b.status !== 'pending').length})` },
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

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-8 text-center text-sm text-[var(--wp-muted)]">
          Hakuna tiketi kwenye kichujio hiki.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((bet) => {
            const quote = CashoutHelper.quoteForBet(bet, matchById);
            const has2Up = bet.legs.some((l) => l.earlyPayout2Up);
            const statusBadge = formatBetStatusBadge(bet.status);

            return (
              <div
                key={bet.id}
                className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`bet/${bet.id}`)}
                    className="text-left min-w-0"
                  >
                    <div className="text-sm font-black hover:underline">
                      Ticket #{bet.betCode || bet.id.slice(0, 8)} · {bet.legs.length} Mechi
                    </div>
                    <div className="text-[11px] text-[var(--wp-muted)] tabular-nums">
                      {TimeFormatter.exactReceiptTime(bet.placedAt)}
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {has2Up && (
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-400">
                        2-UP WON
                      </span>
                    )}
                    {bet.cut1Refunded && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-400">
                        CUT-1 REFUND
                      </span>
                    )}
                    <span className={`rounded px-2.5 py-1 text-[11px] font-black uppercase ${statusBadge.cls}`}>
                      {statusBadge.label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[var(--wp-surface-variant)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--wp-muted)]">
                    Verify: <strong className="text-[var(--wp-gold)]">{bet.verificationCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bet.verificationCode);
                      showToast(`Verify code imenakiliwa: ${bet.verificationCode}`);
                    }}
                    className="p-1 hover:text-[var(--wp-gold)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[var(--wp-muted)]">Dau</div>
                    <div className="font-bold">{currency} {MoneyFormatter.tsh(bet.stake)}</div>
                  </div>
                  <div>
                    <div className="text-[var(--wp-muted)]">Odds</div>
                    <div className="font-bold">{bet.totalOdds.toFixed(2)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[var(--wp-muted)]">
                      {bet.status === 'pending' ? 'Ushindi Tarajiwa' : 'Malipo'}
                    </div>
                    <div className="font-black text-[var(--wp-success)]">
                      {currency} {MoneyFormatter.tsh(bet.status === 'pending' ? bet.finalPayout : bet.payout)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`bet/${bet.id}`)}
                    className="rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] px-3 py-1.5 text-xs font-bold"
                  >
                    Angalia Mechi / Partial Cashout ({bet.legs.length})
                  </button>
                  {quote.eligible && (
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localEngine.cashoutBet(bet.id, quote.amount, 100);
                          refreshAll();
                          showToast(`Cash Out ${currency} ${MoneyFormatter.tsh(quote.amount)} imefanikiwa!`);
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Cash Out imeshindikana');
                        }
                      }}
                      className="rounded-lg bg-[#EAB308] px-3 py-1.5 text-xs font-extrabold text-[#2D1B06]"
                    >
                      Cash Out {currency} {MoneyFormatter.tsh(quote.amount)}
                    </button>
                  )}
                  {bet.status === 'won' && (
                    <button
                      type="button"
                      onClick={() => setShowOffBet(bet)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-extrabold text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Onyesha Ushindi
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const BetDetailScreen: React.FC<{ betId: string }> = ({ betId }) => {
  const { session, bets, matches, oddsFormat, refreshAll, setShowOffBet, showToast } = useApp();
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [cashoutPct, setCashoutPct] = useState<number>(100);
  const [autoTargetInput, setAutoTargetInput] = useState<string>('');
  const currency = session?.currency || 'TZS';

  const bet: BetRow | null = bets.find((b) => b.id === betId) ?? localEngine.getBetById(betId);
  const matchById = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  useEffect(() => {
    if (!bet) return;
    setAutoTargetInput(bet.autoCashoutTarget ? String(bet.autoCashoutTarget) : '');
    generateQrDataUrl(`WINPARI:VERIFY:${bet.verificationCode}`, 240).then(setQrUrl);
  }, [bet]);

  if (!bet) {
    return (
      <div className="mx-auto max-w-lg p-6 text-center text-sm text-[var(--wp-muted)]">
        Tiketi haijapatikana.
      </div>
    );
  }

  const quote = CashoutHelper.quoteForBet(bet, matchById);
  const partialReceive = Math.round(((quote.amount * cashoutPct) / 100) * 100) / 100;
  const statusBadge = formatBetStatusBadge(bet.status);

  return (
    <div className="mx-auto max-w-lg space-y-4 px-3 py-4 pb-24">
      <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-base font-black">Ticket #{bet.betCode || bet.id.slice(0, 8)}</div>
            <div className="text-xs text-[var(--wp-muted)] tabular-nums">
              {TimeFormatter.exactReceiptTime(bet.placedAt)}
            </div>
          </div>
          <span className={`rounded-lg px-3 py-1 text-xs font-black uppercase ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
        </div>

        {bet.cut1Refunded && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs font-bold text-amber-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Cut-1 Insurance Triggered: 100% Free Bet imerejeshwa!
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-[var(--wp-bg)] p-3 text-xs">
          <div>
            <div className="text-[var(--wp-muted)]">VERIFICATION CODE</div>
            <div className="text-sm font-black text-[var(--wp-gold)]">{bet.verificationCode}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(bet.verificationCode);
              showToast(`Imenakiliwa: ${bet.verificationCode}`);
            }}
            className="rounded-lg bg-[var(--wp-surface-variant)] p-2"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--wp-muted)]">
              {bet.freeBetAmount > 0 ? 'Free Bet Token' : 'Stake Deducted'}
            </span>
            <span className="font-bold tabular-nums">
              {currency} {MoneyFormatter.tsh(bet.stake)}
            </span>
          </div>
          {bet.partialCashoutsTotal ? (
            <div className="flex justify-between text-[#EAB308]">
              <span>Partial Cashouts Taken</span>
              <span className="font-bold tabular-nums">{currency} {MoneyFormatter.tsh(bet.partialCashoutsTotal)}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span className="text-[var(--wp-muted)]">Locked-In Total Odds</span>
            <span className="font-bold tabular-nums">{bet.totalOdds.toFixed(2)}</span>
          </div>
          {bet.winBonus > 0 && (
            <div className="flex justify-between text-[#EAB308]">
              <span>Win Bonus ({bet.bonusPct}%)</span>
              <span className="font-bold tabular-nums">+{currency} {MoneyFormatter.tsh(bet.winBonus)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[var(--wp-muted)]">Kodi ({bet.taxRate}%)</span>
            <span className="font-bold tabular-nums">{currency} {MoneyFormatter.tsh(bet.taxAmount)}</span>
          </div>
          <div className="flex justify-between text-sm font-black text-[var(--wp-success)]">
            <span>{bet.status === 'pending' ? 'Potential Return' : 'Payout'}</span>
            <span className="tabular-nums">
              {currency} {MoneyFormatter.tsh(bet.status === 'pending' ? bet.finalPayout : bet.payout)}
            </span>
          </div>
        </div>

        {qrUrl && (
          <div className="flex justify-center pt-1">
            <div className="rounded-xl bg-white p-2">
              <img src={qrUrl} alt="Ticket Verify QR" className="h-32 w-32" />
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1 no-print">
          <button
            type="button"
            onClick={async () => {
              const ok = await downloadReceiptPng(bet);
              showToast(ok ? 'Risiti imepakuliwa (PNG)' : 'Imeshindikana kupakua');
            }}
            className="flex items-center justify-center gap-1 rounded-lg bg-[#EAB308] py-2.5 text-xs font-extrabold text-[#2D1B06]"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] py-2.5 text-xs font-extrabold"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await shareBetReceipt(bet);
              if (res === 'copied') showToast('Taarifa imenakiliwa kushiriki');
            }}
            className="flex items-center justify-center gap-1 rounded-lg bg-[#16A34A] py-2.5 text-xs font-extrabold text-white"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>

        {/* Partial & Auto Cash Out (#4) */}
        {quote.eligible && (
          <div className="no-print rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#EAB308]">
              <span>Partial / Full Cash Out</span>
              <span>{cashoutPct}% ({currency} {MoneyFormatter.tsh(partialReceive)})</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={cashoutPct}
              onChange={(e) => setCashoutPct(Number(e.target.value))}
              className="w-full accent-[#EAB308]"
            />
            <div className="grid grid-cols-4 gap-1.5 text-[11px]">
              {[25, 50, 75, 100].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCashoutPct(p)}
                  className={`rounded py-1 font-bold ${cashoutPct === p ? 'bg-[#EAB308] text-[#2D1B06]' : 'bg-[var(--wp-surface)] text-[var(--wp-muted)]'}`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                localEngine.cashoutBet(bet.id, quote.amount, cashoutPct);
                refreshAll();
                showToast(`Cash Out ${cashoutPct}% (${currency} ${MoneyFormatter.tsh(partialReceive)}) imefanikiwa!`);
              }}
              className="w-full rounded-lg bg-[#EAB308] py-2.5 text-xs font-black text-[#2D1B06]"
            >
              CASH OUT {cashoutPct}% · {currency} {MoneyFormatter.tsh(partialReceive)}
            </button>

            <div className="pt-2 border-t border-[#EAB308]/20 flex items-center gap-2">
              <input
                type="number"
                value={autoTargetInput}
                onChange={(e) => setAutoTargetInput(e.target.value)}
                placeholder="Auto Cash Out Target…"
                className="flex-1 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const target = Number(autoTargetInput) || null;
                  localEngine.setAutoCashoutTarget(bet.id, target);
                  refreshAll();
                  showToast(target ? `Auto Cash Out imewekwa @ ${currency} ${MoneyFormatter.tsh(target)}` : 'Auto Cash Out imezimwa');
                }}
                className="rounded-lg bg-[var(--wp-primary)] px-3 py-1.5 text-xs font-bold text-white"
              >
                Set Auto
              </button>
            </div>
          </div>
        )}

        {bet.status === 'won' && (
          <button
            type="button"
            onClick={() => setShowOffBet(bet)}
            className="no-print flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#22C55E] py-2 text-xs font-extrabold text-[#22C55E]"
          >
            <Trophy className="h-4 w-4" />
            Onyesha Ushindi Card
          </button>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-extrabold uppercase text-[var(--wp-muted)]">
          Selections ({bet.legs.length})
        </h3>
        {bet.legs.map((leg) => {
          const legKickoff = leg.kickoff || matchById.get(leg.matchId)?.kickoff || null;
          return (
            <div
              key={leg.id}
              className="flex items-center gap-3 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 text-xs"
            >
              {leg.result === 'won' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22C55E]" />
              ) : leg.result === 'lost' ? (
                <XCircle className="h-5 w-5 shrink-0 text-[#EF4444]" />
              ) : (
                <Clock className="h-5 w-5 shrink-0 text-[#EAB308]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>{leg.matchLabel}</span>
                  {leg.earlyPayout2Up && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-400">
                      2-UP
                    </span>
                  )}
                </div>
                <div className="text-[var(--wp-muted)]">
                  {leg.marketName}: {leg.selectionLabel}
                </div>
                {legKickoff && (
                  <div className="mt-0.5 text-[10px] font-semibold text-[var(--wp-muted)] tabular-nums">
                    Kickoff: {TimeFormatter.ticketTime(legKickoff)} EAT
                  </div>
                )}
              </div>
              <span className="font-black text-[var(--wp-gold)] tabular-nums">
                @{OddsFormatter.format(leg.price, oddsFormat)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
