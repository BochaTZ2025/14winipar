import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './state/AppContext';
import { WinPariBottomBar, WinPariHeader } from './components/WinPariChrome';
import { LeagueBrowserModal } from './components/LeagueBrowserModal';
import { ShowOffWinModal, VerifyBetModal } from './components/BetVerificationModals';
import { SecurityGateModal } from './components/SecurityGateModal';
import { TicketStatusTicker } from './components/TicketStatusTicker';
import { HomeScreen } from './screens/HomeScreen';
import { LiveScreen, SearchScreen, UpcomingScreen } from './screens/UpcomingAndLiveScreens';
import { SportScoreScreen } from './screens/SportScoreScreen';
import { BetSlipScreen } from './screens/BetSlipScreen';
import { BetDetailScreen, MyBetsScreen } from './screens/MyBetsAndDetailScreens';
import { WalletScreen } from './screens/WalletScreen';
import { AuthScreen } from './screens/AuthScreen';
import {
  AccountScreen,
  AgentScreen,
  HelpScreen,
  KycScreen,
} from './screens/AccountHelpAgentKycScreens';
import { AviatorScreen } from './screens/AviatorScreen';
import {
  CasinoPlayScreen,
  CasinoScreen,
  PromotionsScreen,
} from './screens/CasinoAndPromotionsScreens';
import { VirtualsScreen } from './screens/VirtualsScreen';
import { AdminScreen } from './screens/AdminScreen';
import { JackpotScreen } from './screens/JackpotScreen';

const MainRouter: React.FC = () => {
  const {
    route,
    navigate,
    lang,
    securitySettings,
    verifyModalOpen,
    setVerifyModalOpen,
    verifyBetCode,
    showOffBet,
    setShowOffBet,
    setSearchOpen,
    toasts,
    showToast,
  } = useApp();

  const [walletUnlocked, setWalletUnlocked] = useState(false);

  // Global keyboard accessibility shortcuts: 'b' -> Betslip, 's' or '/' -> Search (#37, #40)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        navigate('betslip');
      } else if (e.key === '/' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSearchOpen(true);
        navigate('search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, setSearchOpen]);

  const [pathPart, queryPart] = route.split('?');
  const params = new URLSearchParams(queryPart || '');

  const requiresSecurityGate =
    pathPart === 'wallet' &&
    securitySettings.lockWalletAndBets &&
    Boolean(securitySettings.securityPin) &&
    !walletUnlocked;

  const renderScreen = () => {
    if (pathPart === 'home') return <HomeScreen />;
    if (pathPart === 'live') return <LiveScreen />;
    if (pathPart === 'upcoming') {
      return (
        <UpcomingScreen
          initialSport={params.get('sport') || 'all'}
          initialWindow={params.get('window') || 'all'}
        />
      );
    }
    if (pathPart === 'search') return <SearchScreen />;
    if (pathPart === 'scores') return <SportScoreScreen />;
    if (pathPart === 'betslip') return <BetSlipScreen />;
    if (pathPart === 'my-bets') return <MyBetsScreen />;
    if (pathPart.startsWith('bet/')) return <BetDetailScreen betId={pathPart.slice(4)} />;
    if (pathPart === 'wallet') return <WalletScreen initialTab={params.get('tab') || 'deposit'} />;
    if (pathPart === 'auth') {
      return (
        <AuthScreen
          initialMode={params.get('mode') || 'login'}
          initialPromo={params.get('promo') || ''}
        />
      );
    }
    if (pathPart === 'account') return <AccountScreen />;
    if (pathPart === 'help') return <HelpScreen />;
    if (pathPart === 'agent') return <AgentScreen />;
    if (pathPart === 'kyc') return <KycScreen />;
    if (pathPart === 'aviator') return <AviatorScreen />;
    if (pathPart === 'casino') return <CasinoScreen />;
    if (pathPart.startsWith('casino/')) return <CasinoPlayScreen gameId={pathPart.slice(7)} />;
    if (pathPart === 'virtuals') return <VirtualsScreen />;
    if (pathPart === 'promotions') return <PromotionsScreen />;
    if (pathPart === 'jackpot') return <JackpotScreen />;
    if (pathPart === 'admin') return <AdminScreen />;
    return <HomeScreen />;
  };

  return (
    <div className="min-h-screen bg-[var(--wp-bg)] text-[var(--wp-text)]">
      <WinPariHeader />
      <TicketStatusTicker />

      <main className="min-h-[calc(100vh-140px)]">{renderScreen()}</main>

      <WinPariBottomBar />

      {/* Global Dialogs */}
      <LeagueBrowserModal />

      <VerifyBetModal
        visible={verifyModalOpen}
        onVerifyCode={verifyBetCode}
        onCopyCode={(code) => {
          navigator.clipboard?.writeText(code);
          showToast(`Code imenakiliwa: ${code}`);
        }}
        onDismiss={() => setVerifyModalOpen(false)}
      />

      <ShowOffWinModal
        bet={showOffBet}
        onCopyCode={(code) => {
          navigator.clipboard?.writeText(code);
          showToast(`Verify code imenakiliwa: ${code}`);
        }}
        onToast={showToast}
        onDismiss={() => setShowOffBet(null)}
      />

      <SecurityGateModal
        visible={requiresSecurityGate}
        lang={lang}
        securitySettings={securitySettings}
        title="Thibitisha Pochi (Wallet Security)"
        onUnlocked={() => setWalletUnlocked(true)}
        onDismiss={() => setWalletUnlocked(true)}
      />

      {/* Toast Stack */}
      <div className="pointer-events-none fixed bottom-22 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-full border border-white/15 bg-[#0E141F]/95 px-4 py-2 text-xs font-extrabold text-white shadow-2xl"
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}

export default App;
