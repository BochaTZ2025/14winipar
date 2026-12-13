# WinPari Web

Tanzania & Uganda sportsbook, live odds, betslip, Aviator, casino games, virtual football, and admin console rewritten in React + TypeScript + Vite + Express.

## Features
- **Sportsbook & Live Betting**: Live in-play scores/minute ticker, upcoming filters (`6h`, `today`, `tomorrow`, `weekend`), A–Z league browser, full market modal with stats & timeline, and Bet Builder.
- **Betslip & Ticket Verification**: Single, Multiple, System, and Bet Builder slips, 10% withholding tax & win-bonus calculation, Free Bet vouchers, Booking Code creation/loading + QR scanning (`jsqr`), Cash Out quotes, and 13-character ticket verification + PNG receipt export/sharing.
- **Aviator, JetX & Casino**: Dual-panel Aviator with Auto-Bet / Auto-Cashout & Provably Fair hash dialog, JetX, Blackjack Classic, European Speed Roulette, 3x3 Slots, Mega Wheel TZ, and HTML5 arcade views.
- **Tanzania Virtual Premier League**: Live matchday simulator, standings table, and instant bet settlement.
- **Wallet, Agent & KYC**: Mobile money routing (`M-Pesa`, `Mixx by Yas`, `Airtel Money`, `HaloPesa`, `MTN MoMo`), bonus rollover tracking, CSV statements, responsible gaming limits, KYC uploads, and Admin Console.

## Environment Variables
See `.env.example`:
- `MOVIODDS_API_KEY` (optional, server-side proxy)
- `FANLINEWIRE_API_KEY` (optional, server-side proxy)
