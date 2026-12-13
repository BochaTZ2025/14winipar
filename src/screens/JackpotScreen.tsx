import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Crown, Gift, Shuffle, Sparkles, Trophy } from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { CurrencyConverter, MoneyFormatter, TimeFormatter } from '../domain/businessLogic';
import {
  DAILY_SPIN_SEGMENTS,
  buildJackpotPools,
} from '../domain/jackpotAndPromos';
import { Lang, type LeaderboardEntry } from '../domain/types';
import { useApp } from '../state/AppContext';
import { Footer } from '../components/Footer';

export const JackpotScreen: React.FC = () => {
  const { session, wallet, matches, lang, refreshAll, navigate, showToast } = useApp();
  const sw = lang === Lang.SW;
  const currency = session?.currency || 'USD';

  const [tab, setTab] = useState<'jackpot' | 'spin' | 'leaderboard'>('jackpot');
  const [selectedPoolIdx, setSelectedPoolIdx] = useState<0 | 1>(0);
  const [picks, setPicks] = useState<Record<string, '1' | 'X' | '2'>>({});
  const [spinning, setSpinning] = useState(false);
  const [spinRotation, setSpinRotation] = useState(0);
  const [spinOutcome, setSpinOutcome] = useState<string | null>(null);
  const [recentPoolEntries, setRecentPoolEntries] = useState<Array<{ id: string; phoneMask: string; poolId: string; createdAt: string }>>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoaded, setLeaderboardLoaded] = useState(false);

  const pools = useMemo(() => buildJackpotPools(matches), [matches]);
  const pool = pools[selectedPoolIdx] ?? pools[0];
  const myTickets = localEngine.getJackpotTickets();

  useEffect(() => {
    fetch('/api/jackpot/entries')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.entries) setRecentPoolEntries(j.entries);
      })
      .catch(() => {});

    fetch('/api/jackpot/leaderboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { entries?: LeaderboardEntry[] } | null) => {
        if (Array.isArray(j?.entries)) {
          setLeaderboard(j.entries);
        }
      })
      .catch(() => {})
      .finally(() => setLeaderboardLoaded(true));
  }, []);

  const handleLuckyDip = () => {
    if (!pool) return;
    const opts: Array<'1' | 'X' | '2'> = ['1', 'X', '2'];
    const next: Record<string, '1' | 'X' | '2'> = {};
    for (const m of pool.matches) {
      next[m.id] = opts[Math.floor(Math.random() * opts.length)];
    }
    setPicks(next);
    showToast(sw ? 'Lucky Dip imechagua mechi zote!' : 'Lucky Dip auto-filled all fixtures!');
  };

  const handleSubmitJackpot = async () => {
    if (!session) {
      navigate('auth?mode=login');
      return;
    }
    if (!pool) return;
    const pickedCount = pool.matches.filter((m) => picks[m.id]).length;
    if (pickedCount < Math.min(pool.matches.length, 5)) {
      showToast(sw ? `Chagua mechi zote (${pickedCount}/${pool.matches.length})` : `Pick all fixtures (${pickedCount}/${pool.matches.length})`);
      return;
    }
    try {
      const stake = CurrencyConverter.convertFromTzs(pool.ticketPriceTzs, currency);
      const ticketId = localEngine.placeJackpotTicket(
        pool.id,
        sw ? pool.titleSw : pool.titleEn,
        stake,
        picks
      );
      await fetch('/api/jackpot/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: session.userId,
          phoneMask: session.phone.slice(0, 5) + '***' + session.phone.slice(-3),
          poolId: pool.id,
          stake,
          picks,
        }),
      }).catch(() => {});
      setPicks({});
      refreshAll();
      showToast(`Jackpot Ticket #${ticketId} imewekwa!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Hitilafu ya Jackpot');
    }
  };

  const handleDailySpin = () => {
    if (!session) {
      navigate('auth?mode=login');
      return;
    }
    if (spinning) return;
    setSpinning(true);
    setSpinOutcome(null);
    const extraTurns = 1080 + Math.floor(Math.random() * 360);
    setSpinRotation((r) => r + extraTurns);
    setTimeout(() => {
      try {
        const res = localEngine.spinDailyLoyaltyWheel();
        setSpinOutcome(res.message);
        refreshAll();
        showToast(res.message);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Rudi kesho!';
        setSpinOutcome(msg);
        showToast(msg);
      } finally {
        setSpinning(false);
      }
    }, 1800);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 pt-3 pb-24">
      {/* Navigation Pills */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-1">
        <button
          type="button"
          onClick={() => setTab('jackpot')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold ${
            tab === 'jackpot' ? 'bg-[var(--wp-primary)] text-white' : 'text-[var(--wp-muted)]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" />
          Super Jackpot
        </button>
        <button
          type="button"
          onClick={() => setTab('spin')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold ${
            tab === 'spin' ? 'bg-[#EAB308] text-[#2D1B06]' : 'text-[var(--wp-muted)]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Daily Spin Wheel
        </button>
        <button
          type="button"
          onClick={() => setTab('leaderboard')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold ${
            tab === 'leaderboard' ? 'bg-[var(--wp-primary)] text-white' : 'text-[var(--wp-muted)]'
          }`}
        >
          <Crown className="h-3.5 w-3.5" />
          Leaderboard
        </button>
      </div>

      {tab === 'jackpot' && pool && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAB308]/50 bg-gradient-to-br from-[#1B2230] to-[#111722] p-4 text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase text-[#EAB308]">
                  WINPARI WEEKLY POOL
                </div>
                <h1 className="text-lg font-black">{sw ? pool.titleSw : pool.titleEn}</h1>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-[#9BA6B8]">ZAWADI KUU</div>
                <div className="text-xl font-black text-[#22C55E]">
                  {currency} {MoneyFormatter.intComma(CurrencyConverter.convertFromTzs(pool.prizeTzs, currency))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pools.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPoolIdx(i as 0 | 1);
                    setPicks({});
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                    selectedPoolIdx === i
                      ? 'bg-[#EAB308] text-[#2D1B06]'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  Jackpot {p.matchCount} ({MoneyFormatter.intComma(CurrencyConverter.convertFromTzs(p.ticketPriceTzs, currency))} {currency})
                </button>
              ))}
              <button
                type="button"
                onClick={handleLuckyDip}
                className="ml-auto inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Lucky Dip
              </button>
            </div>
          </div>

          {pool.matches.length === 0 ? (
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-6 text-center text-sm text-[var(--wp-muted)]">
              Inapakia ratiba ya mechi za Jackpot…
            </div>
          ) : (
            <div className="space-y-2">
              {pool.matches.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-[var(--wp-muted)]">
                      #{idx + 1} · {m.league.name} · {TimeFormatter.kickoffDateAndTime(m.kickoff).date}
                    </div>
                    <div className="truncate text-xs font-extrabold">
                      {m.home.name} vs {m.away.name}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {(['1', 'X', '2'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPicks((prev) => ({ ...prev, [m.id]: opt }))}
                        className={`h-8 w-9 rounded-lg text-xs font-black transition ${
                          picks[m.id] === opt
                            ? 'bg-[#16A34A] text-white'
                            : 'border border-[var(--wp-border)] bg-[var(--wp-surface-variant)]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-bold">
                    {Object.keys(picks).length} / {pool.matches.length} Selected
                  </div>
                  <div className="text-[var(--wp-muted)]">
                    Ticket: {currency} {MoneyFormatter.intComma(CurrencyConverter.convertFromTzs(pool.ticketPriceTzs, currency))} · Salio: {currency} {MoneyFormatter.tsh(wallet?.balance ?? 0)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSubmitJackpot}
                  className="rounded-xl bg-[#16A34A] px-5 py-2.5 text-xs font-black text-white shadow"
                >
                  {sw ? 'Weka Jackpot' : 'Submit Jackpot'}
                </button>
              </div>
            </div>
          )}

          {myTickets.length > 0 && (
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 space-y-2">
              <div className="text-xs font-black uppercase text-[var(--wp-muted)]">
                Tiketi Zako za Jackpot ({myTickets.length})
              </div>
              {myTickets.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center justify-between text-xs border-b last:border-b-0 border-[var(--wp-border)] pb-1.5">
                  <span className="font-bold">#{t.id} · {t.title}</span>
                  <span className="text-[var(--wp-success)] font-bold">
                    {Object.keys(t.picks).length} picks · {currency} {MoneyFormatter.intComma(t.stake)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {recentPoolEntries.length > 0 && (
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3 space-y-1.5 text-xs">
              <div className="font-bold text-[var(--wp-muted)]">Live Pool Tickets Placed</div>
              {recentPoolEntries.slice(0, 5).map((e) => (
                <div key={e.id} className="flex justify-between text-[11px] text-[var(--wp-muted)]">
                  <span>{e.phoneMask} · {e.poolId}</span>
                  <span className="text-emerald-400 font-bold">Confirmed</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'spin' && (
        <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-5 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-lg font-black text-[var(--wp-gold)]">
            <Gift className="h-5 w-5" />
            {sw ? 'Zungusha Gurudumu la Kila Siku' : 'Daily Spin-to-Win Loyalty Wheel'}
          </div>
          <p className="text-xs text-[var(--wp-muted)]">
            {sw ? 'Pata Free Bets, Bonus Cash na Zawadi za Pesa Halisi kila siku!' : 'Win Free Bets, Bonus Cash & Real Cash Prizes every day!'}
          </p>

          <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
            <div className="absolute -top-2 z-10 h-0 w-0 border-x-8 border-t-[14px] border-x-transparent border-t-[#EAB308]" />
            <div
              className="h-52 w-52 rounded-full border-4 border-[#EAB308] bg-gradient-to-tr from-[#16A34A] via-[#0F172A] to-[#E60023] shadow-2xl transition-transform duration-[1800ms] ease-out flex items-center justify-center"
              style={{ transform: `rotate(${spinRotation}deg)` }}
            >
              <div className="grid grid-cols-2 gap-2 p-4 text-[10px] font-black text-white">
                {DAILY_SPIN_SEGMENTS.slice(0, 4).map((s) => {
                  const localVal = s.valueTzs > 0 ? CurrencyConverter.convertFromTzs(s.valueTzs, currency) : 0;
                  return (
                    <span key={s.id} className="rounded bg-black/50 px-1.5 py-1">
                      {localVal > 0 ? `${s.label.split(' ')[0]} ${MoneyFormatter.money(localVal, currency)}` : s.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {spinOutcome && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-extrabold text-emerald-400">
              <CheckCircle2 className="mx-auto mb-1 h-5 w-5" />
              {spinOutcome}
            </div>
          )}

          <button
            type="button"
            disabled={spinning}
            onClick={handleDailySpin}
            className="mx-auto w-full max-w-xs rounded-xl bg-[#EAB308] py-3 text-sm font-black text-[#2D1B06] shadow disabled:opacity-50"
          >
            {spinning ? 'INAZUNGUKA…' : sw ? 'ZUNGUSHA SASA (BURE)' : 'SPIN FREE NOW'}
          </button>
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <Award className="h-4 w-4 text-[#EAB308]" />
              {sw ? 'Washindi Halisi wa Wiki' : 'Verified Real-Money Winners'}
            </h2>
          </div>
          {!leaderboardLoaded ? (
            <p className="py-4 text-center text-xs text-[var(--wp-muted)]">
              {sw ? 'Inapakia orodha ya washindi…' : 'Loading verified leaderboard…'}
            </p>
          ) : leaderboard.length === 0 ? (
            <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-bg)] p-6 text-center text-xs text-[var(--wp-muted)]">
              {sw
                ? 'Hakuna tiketi zilizoshinda zilizosajiliwa bado wiki hii. Weka dau lako uwe wa kwanza!'
                : 'No settled winning tickets recorded yet. Place a winning ticket to lead the board.'}
            </div>
          ) : (
            <div className="divide-y divide-[var(--wp-border)]">
              {leaderboard.map((row) => (
                <div key={row.rank} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--wp-surface-variant)] font-black text-[var(--wp-gold)]">
                      #{row.rank}
                    </span>
                    <div>
                      <div className="font-bold">
                        {row.countryFlag} {row.playerMask}
                      </div>
                      <div className="text-[11px] text-[var(--wp-muted)]">{row.highlight}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-[#22C55E]">
                      {MoneyFormatter.money(
                        CurrencyConverter.convertFromTzs(row.payoutTzs, currency),
                        currency
                      )}
                    </div>
                    <div className="text-[10px] font-bold text-[#EAB308]">{row.multiplierOrOdds}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Footer />
    </div>
  );
};
