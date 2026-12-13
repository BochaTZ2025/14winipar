import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Minus,
  Share2,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { MoneyFormatter, TimeFormatter } from '../domain/businessLogic';
import { type BetRow, type Payout, type Selection, type VerifiedBetSlip } from '../domain/types';
import { WinPariLogo } from './WinPariChrome';
import { downloadReceiptPng, generateQrDataUrl, shareBetReceipt } from '../utils/qrAndReceipt';

export const ShowOffWinModal: React.FC<{
  bet: BetRow | null;
  onCopyCode: (code: string) => void;
  onToast: (msg: string) => void;
  onDismiss: () => void;
}> = ({ bet, onCopyCode, onToast, onDismiss }) => {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const ticketId = bet?.betCode || bet?.id.slice(0, 8) || '';
  const verifyCode = bet?.verificationCode || `${bet?.countryPrefix || 'US'}${ticketId}`;
  const cur = bet?.currency || 'USD';

  useEffect(() => {
    if (!bet) return;
    generateQrDataUrl(`WINPARI:VERIFY:${verifyCode}`, 240).then(setQrUrl);
  }, [bet, verifyCode]);

  if (!bet) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-[#22C55E]/70 bg-[#0E141F] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-b from-[#172824] to-[#0E141F] p-4">
          <div className="flex items-center gap-2">
            <WinPariLogo />
            <span className="inline-flex items-center gap-1 rounded-full border border-[#22C55E] bg-[#22C55E]/20 px-2.5 py-0.5 text-xs font-extrabold text-[#22C55E]">
              <Trophy className="h-3.5 w-3.5" />
              WON
            </span>
          </div>
          <button type="button" onClick={onDismiss} className="rounded-full p-1 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-3">
          <div className="rounded-xl border border-[#283548] bg-[#17202E] p-3.5 space-y-2.5">
            <div className="flex justify-between text-xs">
              <div>
                <div className="text-[#94A3B8]">TICKET ID</div>
                <div className="font-extrabold">#{ticketId}</div>
              </div>
              <div className="text-right">
                <div className="text-[#94A3B8]">WINNER</div>
                <div className="font-semibold">{bet.holderLabel || 'Anonymous Winner'}</div>
              </div>
            </div>
            <hr className="border-[#283548]" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[#94A3B8]">VERIFICATION CODE</div>
                <div className="text-base font-extrabold text-[#EAB308]">{verifyCode}</div>
              </div>
              <button
                type="button"
                onClick={() => onCopyCode(verifyCode)}
                className="rounded-lg bg-white/5 p-2 text-[#EAB308] hover:bg-white/10"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#22C55E]/50 bg-[#11261E] p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Stake</span>
              <span className="font-bold">{cur} {MoneyFormatter.tsh(bet.stake)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Total Odds</span>
              <span className="font-bold text-[#EAB308]">{bet.totalOdds.toFixed(2)}</span>
            </div>
            {bet.winBonus > 0 && (
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Win Bonus</span>
                <span className="font-bold text-[#EAB308]">{cur} {MoneyFormatter.tsh(bet.winBonus)}</span>
              </div>
            )}
            <hr className="border-[#22C55E]/25" />
            <div className="flex items-center justify-between pt-1">
              <span className="font-bold text-[#CBD5E1]">TOTAL PAYOUT</span>
              <span className="text-xl font-black text-[#22C55E]">{cur} {MoneyFormatter.tsh(bet.payout)}</span>
            </div>
          </div>

          <div className="text-[11px] font-bold text-[#94A3B8]">
            MATCH SELECTIONS ({bet.legs.length})
          </div>

          <div className="space-y-2">
            {bet.legs.map((leg) => (
              <div
                key={leg.id}
                className="flex items-center gap-2.5 rounded-lg border border-[#283548] bg-[#17202E] p-2.5 text-xs"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{leg.matchLabel}</div>
                  <div className="text-[#94A3B8]">
                    {leg.marketName} · {leg.selectionLabel}
                  </div>
                </div>
                <span className="font-extrabold text-[#EAB308]">@{leg.price.toFixed(2)}</span>
              </div>
            ))}
          </div>

          {qrUrl && (
            <div className="flex flex-col items-center pt-1">
              <div className="rounded-lg bg-white p-2">
                <img src={qrUrl} alt="Verify QR" className="h-28 w-28" />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="space-y-2 bg-[#141D29] p-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await downloadReceiptPng(bet);
                onToast(ok ? 'Picha ya risiti imepakuliwa!' : 'Imeshindikana kupakua');
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#EAB308] py-2.5 text-xs font-extrabold text-[#2D1B06]"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await shareBetReceipt(bet);
                if (res === 'copied') onToast('Taarifa imenakiliwa kushiriki WhatsApp');
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] py-2.5 text-xs font-extrabold text-white"
            >
              <Share2 className="h-4 w-4" />
              Share WhatsApp
            </button>
          </div>
          <button
            type="button"
            onClick={() => onCopyCode(verifyCode)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#EAB308]/60 py-2 text-xs font-bold text-[#EAB308]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Verification Code ({verifyCode})
          </button>
        </div>
      </div>
    </div>
  );
};

export const VerifyBetModal: React.FC<{
  visible: boolean;
  onVerifyCode: (code: string) => Promise<VerifiedBetSlip | null>;
  onCopyCode: (code: string) => void;
  onDismiss: () => void;
}> = ({ visible, onVerifyCode, onCopyCode, onDismiss }) => {
  const [codeInput, setCodeInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [verifiedSlip, setVerifiedSlip] = useState<VerifiedBetSlip | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!visible) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (clean.length < 6) return;
    setSearching(true);
    const result = await onVerifyCode(clean);
    setVerifiedSlip(result);
    setErrorMsg(
      result ? null : 'Invalid or unrecognized verification code. Please check the code and try again.'
    );
    setSearching(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] shadow-2xl">
        <div className="flex items-center justify-between bg-[#E60023] px-4 py-3 text-white">
          <div className="flex items-center gap-2 font-extrabold">
            <ShieldCheck className="h-5 w-5 text-[#EAB308]" />
            <span>Verify Bet Slip</span>
          </div>
          <button type="button" onClick={onDismiss} className="rounded-full p-1 hover:bg-white/20">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <p className="text-xs text-[var(--wp-muted)]">
            Weka Verification Code ya herufi 13 (mf. TZWKA19228WWB) kuhakiki uhalali na matokeo ya tiketi bila kuingia kwenye akaunti.
          </p>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 16))}
              placeholder="Enter Verification Code (e.g. TZWKA19228WWB)"
              className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-sm font-bold focus:border-[var(--wp-primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={codeInput.trim().length < 6 || searching}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--wp-primary)] py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {searching ? 'Verifying…' : 'Verify Slip'}
            </button>
          </form>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--wp-error)]/50 bg-[var(--wp-error)]/10 p-3 text-xs font-semibold text-[var(--wp-error)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {verifiedSlip && (
            <div className="space-y-2.5">
              <div
                className={`flex items-center justify-between rounded-xl border p-3 ${
                  verifiedSlip.status === 'won'
                    ? 'border-[#22C55E] bg-[#22C55E]/15'
                    : 'border-[var(--wp-border)] bg-[var(--wp-surface-variant)]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                  <span>
                    {verifiedSlip.status === 'won' ? 'VERIFIED WINNING SLIP' : 'OFFICIAL VERIFIED SLIP'}
                  </span>
                </div>
                <span className="rounded bg-[#EAB308]/20 px-2 py-0.5 text-[11px] font-bold text-[#EAB308]">
                  {verifiedSlip.countryCode} · {verifiedSlip.countryName}
                </span>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-bg)] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-extrabold">Ticket ID #{verifiedSlip.ticketId}</div>
                    <div className="text-[var(--wp-muted)]">{TimeFormatter.ticketTime(verifiedSlip.placedAt)}</div>
                  </div>
                  <span className="rounded bg-[var(--wp-surface-variant)] px-2 py-1 font-extrabold uppercase text-[var(--wp-gold)]">
                    {verifiedSlip.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[var(--wp-success)]">
                    Code: {verifiedSlip.verificationCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyCode(verifiedSlip.verificationCode)}
                    className="p-1 hover:text-[var(--wp-gold)]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                <hr className="border-[var(--wp-border)]" />
                <div className="flex justify-between">
                  <span className="text-[var(--wp-muted)]">Stake</span>
                  <span className="font-bold">{verifiedSlip.currency || 'USD'} {MoneyFormatter.tsh(verifiedSlip.stake)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--wp-muted)]">Total Odds</span>
                  <span className="font-bold">{verifiedSlip.totalOdds.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--wp-muted)]">
                    {verifiedSlip.status === 'pending' ? 'Potential Return' : 'Actual Return'}
                  </span>
                  <span className="font-extrabold text-[var(--wp-success)]">
                    {verifiedSlip.currency || 'USD'}{' '}
                    {MoneyFormatter.tsh(
                      verifiedSlip.status === 'pending' ? verifiedSlip.finalPayout : verifiedSlip.payout
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {verifiedSlip.legs.map((leg) => (
                  <div
                    key={leg.id}
                    className="flex items-center gap-2.5 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] p-2.5 text-xs"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        leg.result === 'won'
                          ? 'bg-[#16A34A] text-white'
                          : leg.result === 'lost'
                            ? 'bg-[#EF4444] text-white'
                            : 'bg-[var(--wp-surface-variant)] text-[var(--wp-muted)]'
                      }`}
                    >
                      {leg.result === 'won' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : leg.result === 'lost' ? (
                        <X className="h-3.5 w-3.5" />
                      ) : leg.result === 'void' ? (
                        <Minus className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{leg.matchLabel}</div>
                      <div className="text-[var(--wp-muted)]">
                        {leg.marketName}: {leg.selectionLabel}
                      </div>
                    </div>
                    <span className="font-extrabold">@{leg.price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const BookingShareModal: React.FC<{
  code: string | null;
  selections: Selection[];
  stake: number;
  payout: Payout;
  currency?: string;
  onCopy: () => void;
  onShare: () => void;
  onDismiss: () => void;
}> = ({ code, selections, stake, payout, currency = 'USD', onCopy, onShare, onDismiss }) => {
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    generateQrDataUrl(`WINPARI:BOOK:${code}`, 240).then(setQrUrl);
  }, [code]);

  if (!code) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Share mkeka</h3>
          <button type="button" onClick={onDismiss} className="rounded-full p-1 hover:bg-[var(--wp-surface-variant)]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {qrUrl && (
          <div className="flex justify-center">
            <div className="rounded-xl border border-[var(--wp-border)] bg-white p-2.5">
              <img src={qrUrl} alt="Booking QR" className="h-40 w-40" />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl bg-[var(--wp-surface-variant)] px-3.5 py-2.5">
          <div>
            <div className="text-[10px] font-bold text-[var(--wp-muted)]">BOOKING CODE</div>
            <div className="text-xl font-black text-[var(--wp-success)]">{code}</div>
          </div>
          <button type="button" onClick={onCopy} className="rounded-lg p-2 hover:bg-black/15">
            <Copy className="h-4 w-4" />
          </button>
        </div>

        <p className="text-center text-xs text-[var(--wp-muted)]">
          {selections.length} mechi · Odds {payout.totalOdds.toFixed(2)} · Stake {currency} {MoneyFormatter.tsh(stake)} · Payout{' '}
          {currency} {MoneyFormatter.tsh(payout.payout)}
        </p>

        <button
          type="button"
          onClick={onShare}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--wp-primary)] py-2.5 text-sm font-extrabold text-white"
        >
          <Share2 className="h-4 w-4" />
          Tuma kwenye WhatsApp / Apps
        </button>
      </div>
    </div>
  );
};
