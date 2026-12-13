import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Gift,
  LogIn,
  Play,
  Plus,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { CurrencyConverter, MoneyFormatter } from '../domain/businessLogic';
import { type CasinoGame, Lang } from '../domain/types';
import { useApp } from '../state/AppContext';
import { type CasinoHtmlAsset, CrashGameFrame } from '../components/CrashGameFrame';
import { CasinoMyHistorySection } from './casino/CasinoHistoryAndFeed';
import { Footer } from '../components/Footer';

const GAME_HTML_MAP: Record<string, { asset: CasinoHtmlAsset; bg: string; img: string }> = {
  'cg-golden7': { asset: 'golden777.html', bg: '#090c12', img: '/assets/img_casino_golden7.jpg' },
  'cg-fruits': { asset: 'fruit-fiesta.html', bg: '#120824', img: '/assets/img_casino_fruits.jpg' },
  'cg-lion': { asset: 'safari-lion.html', bg: '#160b06', img: '/assets/img_casino_lion.jpg' },
  'cg-roulette': { asset: 'royal-roulette.html', bg: '#051a14', img: '/assets/img_casino_roulette.jpg' },
  'cg-blackjack': { asset: 'vip-blackjack.html', bg: '#04120e', img: '/assets/img_casino_blackjack.jpg' },
  'cg-wheel': { asset: 'lucky-wheel.html', bg: '#0a0f1e', img: '/assets/img_casino_wheel.jpg' },
  'cg-jetx': { asset: 'jetx.html', bg: '#070B19', img: '/assets/img_casino_jetx.jpg' },
  'cg-aviator': { asset: 'aviator.html', bg: '#0b0e14', img: '/assets/img_casino_aviator.jpg' },
};

function resolveGameLogo(game: Pick<CasinoGame, 'id' | 'imageUrl'>): string {
  return GAME_HTML_MAP[game.id]?.img || game.imageUrl || '/assets/img_casino_golden7.jpg';
}

function ribbonClass(ribbon?: string): string {
  switch (ribbon) {
    case 'HOT':
      return 'bg-gradient-to-r from-red-500 to-orange-500 text-white';
    case 'POPULAR':
      return 'bg-gradient-to-r from-indigo-500 to-blue-500 text-white';
    case 'NEW':
      return 'bg-gradient-to-r from-cyan-400 to-lime-400 text-slate-950';
    case 'ALL':
      return 'bg-gradient-to-r from-emerald-400 to-amber-400 text-slate-950';
    default:
      return 'bg-slate-900/90 text-amber-300 border border-amber-400/40';
  }
}

export const CasinoScreen: React.FC = () => {
  const { lang, session, wallet, casinoGames, casinoHistory, navigate, casinoSoundEnabled, toggleCasinoSound } = useApp();
  const sw = lang === Lang.SW;
  const [cat, setCat] = useState('ALL');
  const [query, setQuery] = useState('');

  const currency = session?.currency || 'USD';
  const realBalance = session ? (wallet?.balance ?? 0) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return casinoGames.filter((g) => {
      if (!g.active) return false;
      const matchesCat =
        cat === 'ALL'
          ? true
          : cat === 'HOT'
            ? g.ribbon === 'HOT'
            : cat === 'POPULAR'
              ? g.ribbon === 'POPULAR'
              : cat === 'NEW'
                ? g.ribbon === 'NEW'
                : cat === 'SLOTS'
                  ? g.category === 'slots'
                  : cat === 'TABLE'
                    ? g.category === 'table' || g.category === 'live'
                    : cat === 'CRASH'
                      ? g.category === 'crash'
                      : true;
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        g.provider.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [casinoGames, cat, query]);

  return (
    <div className="min-h-screen bg-[#090c12] pb-24 text-slate-100">
      {/* Sticky Casino Sub-Header */}
      <div className="sticky top-0 z-30 border-b border-white/10 bg-[#090c12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-3 py-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/img_winpari_logo.png"
              alt="WinPari Casino"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl border border-amber-400/40 object-cover shadow-lg shadow-amber-500/20"
            />
            <div>
              <div className="flex items-center gap-1.5 text-base font-black tracking-wider">
                <span className="bg-gradient-to-r from-amber-200 to-amber-400 bg-clip-text text-transparent">
                  WINPARI
                </span>
                <span className="text-emerald-400">CASINO</span>
              </div>
              <p className="text-[11px] text-slate-400">
                {sw ? 'Cheza kwa salio halisi la akaunti yako' : 'Real-Money HTML5 Casino Suite'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-[#131824] px-3 py-1.5">
                <span className="text-xs font-black tabular-nums text-emerald-300">
                  {MoneyFormatter.money(realBalance, currency)}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('wallet?tab=deposit')}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-slate-950 transition hover:bg-emerald-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Deposit
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth?mode=login')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
              >
                <LogIn className="h-3.5 w-3.5" />
                {sw ? 'Ingia Kucheza' : 'Login to Play'}
              </button>
            )}
            <button
              type="button"
              onClick={toggleCasinoSound}
              aria-label="Toggle Casino Sound"
              className="rounded-xl border border-white/10 bg-[#131824] p-2 text-slate-200 transition hover:border-amber-400/40"
            >
              {casinoSoundEnabled ? <Volume2 className="h-4 w-4 text-emerald-400" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-4 px-3 pt-4">
        {/* Daily Spin & Jackpot Shortcuts */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate('jackpot')}
            className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-[#131824] p-3 text-left transition hover:border-amber-400/60"
          >
            <div>
              <div className="text-xs font-black text-amber-400">Spin & Win Wheel</div>
              <div className="text-[11px] text-slate-400">{sw ? 'Zungusha bure kila siku' : 'Daily free bonus spins'}</div>
            </div>
            <Sparkles className="h-5 w-5 text-amber-400" />
          </button>
          <button
            type="button"
            onClick={() => navigate('jackpot')}
            className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-[#131824] p-3 text-left transition hover:border-emerald-400/60"
          >
            <div>
              <div className="text-xs font-black text-emerald-400">Weekly Jackpot</div>
              <div className="text-[11px] text-slate-400">{sw ? 'Zawadi kubwa za kila wiki' : 'Live jackpot leaderboard'}</div>
            </div>
            <Crown className="h-5 w-5 text-emerald-400" />
          </button>
        </div>

        {/* Category Pills + Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {['ALL', 'HOT', 'POPULAR', 'NEW', 'SLOTS', 'TABLE', 'CRASH'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-[11px] font-black tracking-wider transition ${
                  cat === c
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'border border-white/10 bg-[#131824] text-slate-300 hover:border-amber-400/40'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={sw ? 'Tafuta mchezo...' : 'Search games...'}
              className="w-full rounded-xl border border-white/10 bg-[#131824] py-2 pl-9 pr-3 text-xs font-semibold text-white placeholder:text-slate-500 focus:border-amber-400/50 focus:outline-none"
            />
          </div>
        </div>

        {/* 2 columns mobile, 3 columns desktop */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          {filtered.map((game: CasinoGame) => (
            <button
              key={game.id}
              type="button"
              onClick={() => navigate(`casino/${game.id}`)}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#131824] text-left shadow-lg transition duration-200 hover:-translate-y-0.5 hover:border-amber-400/50"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#07090e]">
                <img
                  src={resolveGameLogo(game)}
                  alt={game.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090c12]/80 via-transparent to-black/25" />
                {game.ribbon && (
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[9.5px] font-black tracking-wider ${ribbonClass(
                      game.ribbon
                    )}`}
                  >
                    {game.ribbon}
                  </span>
                )}
                {game.rtp && (
                  <span className="absolute bottom-2 right-2 rounded-full border border-emerald-400/40 bg-[#090c12]/85 px-2 py-0.5 text-[9.5px] font-black text-emerald-300">
                    {game.rtp}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-black text-white">{game.name}</div>
                  <div className="truncate text-[11px] text-slate-400">{game.provider}</div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-black text-emerald-300 transition group-hover:bg-emerald-500 group-hover:text-slate-950">
                  <Play className="h-3 w-3 fill-current" />
                  PLAY
                </span>
              </div>
            </button>
          ))}
        </div>

        {casinoHistory.length > 0 && (
          <CasinoMyHistorySection records={casinoHistory} currency={currency} lang={lang} />
        )}

        <Footer />
      </div>
    </div>
  );
};

export const CasinoPlayScreen: React.FC<{ gameId: string }> = ({ gameId }) => {
  const { lang, session, wallet, casinoGames, casinoHistory, casinoSoundEnabled, toggleCasinoSound, navigate } = useApp();
  const game = casinoGames.find((g) => g.id === gameId);
  const htmlConfig = GAME_HTML_MAP[gameId] || {
    asset: 'golden777.html' as CasinoHtmlAsset,
    bg: '#090c12',
    img: '/assets/img_casino_golden7.jpg',
  };
  const currency = session?.currency || 'USD';
  const realBalance = session ? (wallet?.balance ?? 0) : 0;

  return (
    <div className="min-h-screen bg-[#090c12] pb-20 text-white">
      <div className="mx-auto max-w-6xl space-y-3 px-2.5 pt-2.5 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#131824] px-3 py-2.5">
          <button
            type="button"
            onClick={() => navigate('casino')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:bg-amber-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Lobby
          </button>

          <div className="flex items-center gap-2">
            <img
              src={game ? resolveGameLogo(game) : htmlConfig.img}
              alt={game?.name || 'Casino Game'}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-lg border border-amber-400/40 object-cover"
            />
            <span className="text-sm font-black tracking-wide text-amber-300">
              {game?.name || 'WinPari HTML5'}
            </span>
            {game?.rtp && (
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                {game.rtp}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {session ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-[#090c12] px-2.5 py-1">
                <span className="text-xs font-black tabular-nums text-emerald-300">
                  {MoneyFormatter.money(realBalance, currency)}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('wallet?tab=deposit')}
                  className="rounded-lg bg-emerald-500 px-2 py-0.5 text-[10px] font-black text-slate-950 hover:bg-emerald-400"
                >
                  + Deposit
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth?mode=login')}
                className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
              >
                Login
              </button>
            )}
            <button
              type="button"
              onClick={toggleCasinoSound}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#090c12] px-3 py-1.5 text-xs font-extrabold text-slate-200"
            >
              {casinoSoundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                  Sound ON
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-slate-400" />
                  Muted
                </>
              )}
            </button>
          </div>
        </div>

        <CrashGameFrame
          assetFileName={htmlConfig.asset}
          backgroundHex={htmlConfig.bg}
          soundEnabled={casinoSoundEnabled}
          className="h-[80vh] min-h-[600px] w-full"
        />

        {casinoHistory.length > 0 && (
          <CasinoMyHistorySection records={casinoHistory} currency={currency} lang={lang} />
        )}
      </div>
    </div>
  );
};

export const PromotionsScreen: React.FC = () => {
  const { lang, session, bonusProgress, navigate, refreshAll, showToast } = useApp();
  const sw = lang === Lang.SW;
  const currency = session?.currency || 'USD';
  const promos = localEngine.getPromotions();
  const campaigns = localEngine.getBonusCampaigns();
  const cashback = localEngine.getWeeklyCashbackQuote();

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 pt-3 pb-24">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-[var(--wp-gold)]" />
          <h1 className="text-lg font-black">{sw ? 'Ofa na Cashback' : 'Promotions & Cashback'}</h1>
        </div>
        <span className="rounded-full bg-[#EAB308]/20 px-3 py-1 text-xs font-black text-[#EAB308]">
          {cashback.pct}% Weekly Cashback
        </span>
      </div>

      {/* Weekly Cashback & Daily Wheel Highlight Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2">
          <div className="text-xs font-black uppercase text-emerald-400">Weekly Net-Loss Cashback ({cashback.pct}%)</div>
          <div className="text-base font-black">{MoneyFormatter.money(cashback.cashbackAmount, currency)}</div>
          <p className="text-xs text-[var(--wp-muted)]">
            {cashback.alreadyClaimed
              ? sw ? 'Tayari umedai Cashback ya wiki hii.' : 'Already claimed this week.'
              : cashback.eligible
                ? sw ? 'Inapatikana kudai sasa moja kwa moja kwenye pochi!' : 'Available to claim directly to your wallet!'
                : sw
                  ? `Cheza zaidi wiki hii — kila mchezaji hurejeshewa ${cashback.pct}% ya hasara halisi.`
                  : `Place settled bets this week to earn ${cashback.pct}% net-loss cashback.`}
          </p>
          {cashback.eligible && (
            <button
              type="button"
              onClick={() => {
                try {
                  const amt = localEngine.claimWeeklyCashback();
                  refreshAll();
                  showToast(`Cashback ${MoneyFormatter.money(amt, currency)} imewekwa!`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Hitilafu');
                }
              }}
              className="rounded-lg bg-[#16A34A] px-4 py-1.5 text-xs font-extrabold text-white"
            >
              Dai Cashback Sasa
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-[#EAB308]/40 bg-[#EAB308]/10 p-4 space-y-2">
          <div className="text-xs font-black uppercase text-[#EAB308]">Daily Spin & Weekly Jackpot</div>
          <div className="text-base font-black">Zungusha Gurudumu Kila Siku</div>
          <p className="text-xs text-[var(--wp-muted)]">
            Jishindie Free Bets za bure, Cash prizes, na Jackpot ya mechi 13/17!
          </p>
          <button
            type="button"
            onClick={() => navigate('jackpot')}
            className="rounded-lg bg-[#EAB308] px-4 py-1.5 text-xs font-black text-[#2D1B06]"
          >
            Fungua Spin Wheel & Jackpot
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {promos.map((p) => (
          <div
            key={p.id}
            className="overflow-hidden rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] shadow-sm"
          >
            {p.imageUrl && (
              <div className="relative h-36 bg-black">
                <img src={p.imageUrl} alt={p.title} className="h-full w-full object-cover opacity-85" />
                {p.tag && (
                  <span className="absolute left-3 top-3 rounded-full bg-[#EAB308] px-2.5 py-0.5 text-[10px] font-black text-[#2D1B06]">
                    {p.tag}
                  </span>
                )}
              </div>
            )}
            <div className="p-4 space-y-2">
              <h2 className="text-base font-black">{p.title}</h2>
              {p.subtitle && <p className="text-xs text-[var(--wp-muted)]">{p.subtitle}</p>}
              {p.ctaText && (
                <button
                  type="button"
                  onClick={() => navigate(p.ctaLink || 'home')}
                  className="mt-1 rounded-lg bg-[var(--wp-primary)] px-4 py-2 text-xs font-extrabold text-white"
                >
                  {p.ctaText}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4 space-y-3">
        <h3 className="text-sm font-black">{sw ? 'Code za Bonasi' : 'Active Bonus Codes'}</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {campaigns.map((c) => (
            <div key={c.id} className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-bg)] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-black text-[var(--wp-gold)]">{c.code}</span>
                <span className="font-bold text-[var(--wp-success)]">
                  {c.matchPct}% up to {currency} {MoneyFormatter.intComma(CurrencyConverter.convertFromTzs(c.maxBonus, currency))}
                </span>
              </div>
              <div className="font-bold">{c.title}</div>
              <div className="text-[var(--wp-muted)]">{c.description}</div>
            </div>
          ))}
        </div>

        {bonusProgress.length > 0 && (
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-bold text-[var(--wp-muted)]">Rollover Yako</h4>
            {bonusProgress.map((bp) => (
              <div key={bp.id} className="rounded-lg bg-[var(--wp-surface-variant)] p-2.5 text-xs flex justify-between">
                <span className="font-bold">{bp.title}</span>
                <span className="font-black text-[var(--wp-gold)]">
                  {MoneyFormatter.intComma(bp.rolloverCompleted)} / {MoneyFormatter.intComma(bp.rolloverRequired)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};
