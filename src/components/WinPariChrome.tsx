import React, { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Coins,
  Gamepad2,
  HelpCircle,
  Home,
  LayoutGrid,
  Moon,
  Receipt,
  Search,
  ShieldCheck,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { MoneyFormatter, StringsDict, TimeFormatter } from '../domain/businessLogic';
import { Lang } from '../domain/types';
import { localEngine } from '../data/localEngine';
import { OfflineIndicator, PWAInstallButton } from './PwaHelpers';

export const WinPariLogo: React.FC<{ onClick?: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-1.5 text-left focus:outline-none cursor-pointer"
  >
    <img
      src="/assets/img_winpari_logo.png"
      alt="WinPari"
      className="h-7 w-7 rounded-md object-cover border border-white/25"
    />
    <span className="text-xl font-black italic tracking-tight">
      <span className="text-white">Win</span>
      <span className="text-[#EAB308]">Pari</span>
    </span>
  </button>
);

export const WinPariHeader: React.FC = () => {
  const {
    route,
    navigate,
    lang,
    setLang,
    darkTheme,
    toggleTheme,
    session,
    wallet,
    siteSettings,
    notifications,
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    verifyModalOpen,
    setVerifyModalOpen,
    refreshAll,
    sseConnected,
    liveAnnouncements,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const sw = lang === Lang.SW;
  const isDetailSubHeader =
    route.startsWith('wallet') || route.startsWith('bet/') || route === 'admin';
  const isAccountHeader = route === 'account';

  const liveScheduledBanner = liveAnnouncements[0];
  const announcement = liveScheduledBanner
    ? sw
      ? liveScheduledBanner.textSw
      : liveScheduledBanner.textEn || liveScheduledBanner.textSw
    : sw
      ? siteSettings.announcement
      : siteSettings.announcementEn || siteSettings.announcement;

  const navTabs = [
    { id: 'home', label: StringsDict.t(lang, 'sports') },
    { id: 'live', label: StringsDict.t(lang, 'live') },
    { id: 'jackpot', label: StringsDict.t(lang, 'jackpot') },
    { id: 'aviator', label: StringsDict.t(lang, 'aviator') },
    { id: 'casino', label: StringsDict.t(lang, 'casino') },
    { id: 'virtuals', label: StringsDict.t(lang, 'virtuals') },
    { id: 'promotions', label: StringsDict.t(lang, 'promotions') },
    { id: 'upcoming', label: StringsDict.t(lang, 'upcoming') },
    { id: 'scores', label: sw ? 'Matokeo' : 'Scores' },
    { id: 'help', label: StringsDict.t(lang, 'help') },
  ];

  if (isDetailSubHeader) {
    const title = route.startsWith('wallet')
      ? StringsDict.t(lang, 'wallet')
      : route === 'admin'
        ? 'Admin Console'
        : sw
          ? 'Maelezo ya Tiketi'
          : 'Ticket Details';
    return (
      <header className="sticky top-0 z-40 border-b border-[var(--wp-border)] bg-[var(--wp-surface)]">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--wp-surface-variant)]"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="text-base font-bold">{title}</span>
          </div>
          {session && (
            <button
              type="button"
              onClick={() => navigate('wallet?tab=deposit')}
              className="flex items-center gap-1.5 rounded-full bg-[var(--wp-primary)]/15 px-3 py-1 text-xs font-bold text-[var(--wp-success)]"
            >
              <Wallet className="h-3.5 w-3.5" />
              {MoneyFormatter.money(wallet?.balance ?? 0, session.currency)}
            </button>
          )}
        </div>
      </header>
    );
  }

  if (isAccountHeader) {
    return (
      <header className="sticky top-0 z-40 bg-[#E60023] text-white shadow">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between px-4">
          <WinPariLogo onClick={() => navigate('home')} />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('help')}
              className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {StringsDict.t(lang, 'help')}
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="no-print sticky top-0 z-40 shadow-md">
      <OfflineIndicator />
      {announcement && (
        <div className="bg-[#EAB308] px-3 py-1 text-center text-[11px] font-bold text-[#2D1B06]">
          {announcement}
        </div>
      )}

      {/* Main Red Topbar */}
      <div className="bg-[#E60023] text-white">
        <div className="mx-auto flex h-13 max-w-5xl items-center justify-between gap-2 px-3">
          <div className="flex items-center gap-2">
            <WinPariLogo onClick={() => navigate('home')} />
            {sseConnected && (
              <span
                title="Live odds stream connected"
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => {
                setSearchOpen(!searchOpen);
                if (!searchOpen && route !== 'search') navigate('search');
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              title={StringsDict.t(lang, 'search')}
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              title="Toggle theme"
            >
              {darkTheme ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === Lang.SW ? Lang.EN : Lang.SW)}
              className="rounded-md bg-white/15 px-2 py-1 text-xs font-extrabold tracking-wide hover:bg-white/25"
            >
              {lang}
            </button>

            {session ? (
              <>
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EAB308] px-1 text-[10px] font-black text-[#2D1B06]">
                      {unreadCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('wallet?tab=deposit')}
                  className="flex items-center gap-1 rounded-md bg-[#16A34A] px-2.5 py-1.5 text-xs font-extrabold text-white shadow hover:bg-[#15803D]"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span className="max-w-[110px] truncate">
                    {MoneyFormatter.money(wallet?.balance ?? 0, session.currency)}
                  </span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('auth?mode=register')}
                  className="rounded-md bg-[#EAB308] px-2.5 py-1.5 text-xs font-black text-[#2D1B06] hover:bg-yellow-400"
                >
                  {StringsDict.t(lang, 'joinNow')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('auth?mode=login')}
                  className="rounded-md bg-white/20 px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-white/30"
                >
                  {StringsDict.t(lang, 'login')}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-white/15 bg-[#C5001E] px-3 py-2">
            <div className="mx-auto flex max-w-5xl items-center gap-2 rounded-lg bg-black/25 px-3 py-1.5">
              <Search className="h-4 w-4 text-white/75" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (route !== 'search') navigate('search');
                }}
                placeholder={sw ? 'Tafuta timu, ligi au mechi…' : 'Search teams, leagues or matches…'}
                className="w-full bg-transparent text-sm text-white placeholder-white/65 focus:outline-none"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-white/80 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Sub-Nav Row + Verify Bet Gold Trigger */}
      <div className="border-b border-[var(--wp-border)] bg-[var(--wp-surface)]">
        <div className="no-scrollbar mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-2 py-1.5">
          {navTabs.map((tab) => {
            const active =
              route === tab.id ||
              (tab.id === 'upcoming' && route.startsWith('upcoming')) ||
              (tab.id === 'casino' && route.startsWith('casino'));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[var(--wp-primary)] text-white'
                    : 'text-[var(--wp-muted)] hover:bg-[var(--wp-surface-variant)] hover:text-[var(--wp-text)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setVerifyModalOpen(true)}
            className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-[#EAB308]/20 border border-[#EAB308]/60 px-3 py-1 text-xs font-extrabold text-[#EAB308] hover:bg-[#EAB308]/30"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verify Bet
          </button>
        </div>
      </div>

      {/* Notifications Modal */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[82vh] w-full max-w-md overflow-hidden rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--wp-border)] px-4 py-3">
              <h3 className="text-base font-bold">
                {sw ? 'Taarifa' : 'Notifications'} ({notifications.length})
              </h3>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      localEngine.markAllNotificationsRead();
                      refreshAll();
                    }}
                    className="text-xs font-bold text-[var(--wp-success)] hover:underline"
                  >
                    {sw ? 'Soma zote' : 'Mark all read'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="rounded-full p-1 hover:bg-[var(--wp-surface-variant)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-[65vh] divide-y divide-[var(--wp-border)] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="p-6 text-center text-sm text-[var(--wp-muted)]">
                  {sw ? 'Hakuna taarifa bado.' : 'No notifications yet.'}
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 ${!n.read ? 'bg-[var(--wp-primary)]/10' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{n.title}</span>
                      <span className="text-[11px] text-[var(--wp-muted)]">
                        {TimeFormatter.statementDate(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--wp-muted)]">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export const WinPariBottomBar: React.FC = () => {
  const {
    route,
    navigate,
    lang,
    siteSettings,
    selections,
    setLeagueBrowserOpen,
  } = useApp();

  const sw = lang === Lang.SW;
  const strip = sw ? siteSettings.stripText : siteSettings.stripTextEn || siteSettings.stripText;

  const items = [
    { id: 'home', label: StringsDict.t(lang, 'home'), icon: Home, onClick: () => navigate('home') },
    {
      id: 'leagues',
      label: 'A–Z Menu',
      icon: LayoutGrid,
      onClick: () => setLeagueBrowserOpen(true),
    },
    { id: 'casino', label: StringsDict.t(lang, 'games'), icon: Gamepad2, onClick: () => navigate('casino') },
    { id: 'my-bets', label: StringsDict.t(lang, 'myBets'), icon: Receipt, onClick: () => navigate('my-bets') },
    { id: 'account', label: StringsDict.t(lang, 'me'), icon: User, onClick: () => navigate('account') },
  ];

  return (
    <>
      {/* Floating Green Betslip FAB */}
      {route !== 'betslip' && (
        <button
          type="button"
          onClick={() => navigate('betslip')}
          aria-label="Open Betslip"
          className="no-print fixed bottom-18 right-4 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-xl ring-2 ring-white/25 transition hover:scale-105 hover:bg-[#15803D]"
        >
          <Coins className="h-6 w-6" />
          {selections.length > 0 && (
            <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#EAB308] px-1 text-xs font-black text-[#2D1B06] shadow">
              {selections.length}
            </span>
          )}
        </button>
      )}

      <div className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--wp-border)] bg-[var(--wp-surface)]">
        {strip && (
          <div className="truncate bg-[#EAB308]/15 px-3 py-0.5 text-center text-[10px] font-semibold text-[#EAB308]">
            {strip}
          </div>
        )}
        <nav className="mx-auto grid h-14 max-w-5xl grid-cols-5 items-center">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.id ||
              (item.id === 'casino' && (route.startsWith('casino') || route === 'aviator'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition ${
                  active ? 'text-[var(--wp-success)]' : 'text-[var(--wp-muted)] hover:text-[var(--wp-text)]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
};
