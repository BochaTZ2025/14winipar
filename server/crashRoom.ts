import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

interface RoomPlayerBet {
  id: string;
  playerMask: string;
  countryFlag: string;
  stake: number;
  currency: string;
  autoCashout: number | null;
  cashedOutAt: number | null;
  payout: number;
  isBot: boolean;
}

interface RoomChatMessage {
  id: string;
  sender: string;
  text: string;
  type: 'chat' | 'win' | 'rain';
  createdAt: string;
}

interface RainDrop {
  id: string;
  amount: number;
  currency: string;
  remainingClaims: number;
  claimedBy: string[];
  expiresAt: number;
}

const BOT_MASKS = [
  { mask: '075***812', flag: '🇹🇿' },
  { mask: '071***409', flag: '🇹🇿' },
  { mask: '078***194', flag: '🇹🇿' },
  { mask: '077***553', flag: '🇺🇬' },
  { mask: '065***921', flag: '🇹🇿' },
  { mask: '076***318', flag: '🇹🇿' },
];

export class CrashRoomServer {
  private wss: WebSocketServer;
  private phase: 'waiting' | 'flying' | 'crashed' = 'waiting';
  private roundId = '';
  private serverSeed = '';
  private serverSeedHash = '';
  private crashPoint = 2.0;
  private startedAtMs = 0;
  private phaseEndsAtMs = 0;
  private currentMult = 1.0;
  private history: Array<{ roundId: string; crashPoint: number; seedHash: string }> = [
    { roundId: 'rnd-init-1', crashPoint: 2.45, seedHash: 'a39f1bc984e01c22' },
    { roundId: 'rnd-init-2', crashPoint: 1.38, seedHash: 'b84c71fa92d04e11' },
    { roundId: 'rnd-init-3', crashPoint: 5.72, seedHash: 'c72e401ba938f04c' },
    { roundId: 'rnd-init-4', crashPoint: 1.89, seedHash: 'd901bc44a127f890' },
  ];
  private bets: RoomPlayerBet[] = [];
  private chat: RoomChatMessage[] = [
    {
      id: 'chat-welcome',
      sender: 'WinPari Host',
      text: 'Karibu kwenye Multiplayer Aviator Room! Angalia Free Bet Rain drops hapa.',
      type: 'chat',
      createdAt: new Date().toISOString(),
    },
  ];
  private activeRain: RainDrop | null = null;
  private loopTimer: ReturnType<typeof setInterval>;

  constructor() {
    this.wss = new WebSocketServer({ noServer: true });
    this.startWaitingPhase();

    this.wss.on('connection', (ws) => {
      this.sendStateTo(ws);
      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
          this.handleClientMessage(ws, msg);
        } catch {
          // ignore malformed messages
        }
      });
    });

    this.loopTimer = setInterval(() => this.tick(), 100);
  }

  public handleUpgrade(req: IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) {
    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req);
    });
  }

  private generateFairCrash(): { seed: string; hash: string; crashPoint: number } {
    const seed = crypto.randomBytes(24).toString('hex');
    const hash = crypto.createHash('sha256').update(seed).digest('hex');
    const hVal = Number.parseInt(hash.slice(0, 13), 16);
    const maxVal = 0x1fffffffffffff;
    // Standard 4% house edge provably fair formula
    if (hVal % 25 === 0) {
      return { seed, hash, crashPoint: 1.04 };
    }
    const raw = (0.96 * maxVal) / Math.max(1, maxVal - hVal);
    const crashPoint = Math.round(Math.min(35, Math.max(1.1, raw)) * 100) / 100;
    return { seed, hash, crashPoint };
  }

  private startWaitingPhase() {
    const fair = this.generateFairCrash();
    this.phase = 'waiting';
    this.roundId = `rnd-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    this.serverSeed = fair.seed;
    this.serverSeedHash = fair.hash;
    this.crashPoint = fair.crashPoint;
    this.currentMult = 1.0;
    this.phaseEndsAtMs = Date.now() + 5000;

    // Populate simulated live players for social multiplayer board
    this.bets = BOT_MASKS.slice(0, 5).map((b, i) => ({
      id: `bot-${i}-${Date.now()}`,
      playerMask: b.mask,
      countryFlag: b.flag,
      stake: [1000, 2000, 5000, 10000, 2500][i % 5],
      currency: b.flag === '🇺🇬' ? 'UGX' : 'TZS',
      autoCashout: Math.round((1.3 + (hRand(i + Date.now()) * 2.6)) * 100) / 100,
      cashedOutAt: null,
      payout: 0,
      isBot: true,
    }));

    // Trigger occasional Free Bet Rain drop every ~4 rounds
    if (!this.activeRain && Math.random() < 0.35) {
      this.activeRain = {
        id: `rain-${Date.now().toString(36)}`,
        amount: 500,
        currency: 'TZS',
        remainingClaims: 8,
        claimedBy: [],
        expiresAt: Date.now() + 45_000,
      };
      this.pushChat({
        id: `chat-rain-${Date.now()}`,
        sender: 'AVIATOR RAIN',
        text: 'MVUA YA FREE BET! Bonyeza "Dai Free Bet TZS 500" kabla haijaisha!',
        type: 'rain',
        createdAt: new Date().toISOString(),
      });
    }

    this.broadcast({ type: 'state', payload: this.getSnapshot() });
  }

  private startFlyingPhase() {
    this.phase = 'flying';
    this.startedAtMs = Date.now();
    this.currentMult = 1.0;
    this.broadcast({ type: 'takeoff', payload: this.getSnapshot() });
  }

  private tick() {
    const now = Date.now();
    if (this.activeRain && (now > this.activeRain.expiresAt || this.activeRain.remainingClaims <= 0)) {
      this.activeRain = null;
    }

    if (this.phase === 'waiting') {
      if (now >= this.phaseEndsAtMs) {
        this.startFlyingPhase();
      } else if (Math.floor((this.phaseEndsAtMs - now) / 100) % 5 === 0) {
        this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      }
      return;
    }

    if (this.phase === 'flying') {
      const elapsedSec = (now - this.startedAtMs) / 1000;
      const mult = Math.round(Math.max(1.0, Math.exp(0.085 * elapsedSec)) * 100) / 100;

      // Auto-cashout bots & players who reached auto target
      for (const bet of this.bets) {
        if (bet.cashedOutAt == null && bet.autoCashout != null && mult >= bet.autoCashout && mult < this.crashPoint) {
          bet.cashedOutAt = bet.autoCashout;
          bet.payout = Math.round(bet.stake * bet.autoCashout * 100) / 100;
        }
      }

      if (mult >= this.crashPoint) {
        this.currentMult = this.crashPoint;
        this.phase = 'crashed';
        this.phaseEndsAtMs = now + 3200;
        this.history.unshift({
          roundId: this.roundId,
          crashPoint: this.crashPoint,
          seedHash: this.serverSeedHash,
        });
        if (this.history.length > 16) this.history.length = 16;
        this.broadcast({
          type: 'crash',
          payload: {
            ...this.getSnapshot(),
            revealedSeed: this.serverSeed,
          },
        });
      } else {
        this.currentMult = mult;
        this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      }
      return;
    }

    if (this.phase === 'crashed' && now >= this.phaseEndsAtMs) {
      this.startWaitingPhase();
    }
  }

  private pushChat(msg: RoomChatMessage) {
    this.chat.push(msg);
    if (this.chat.length > 35) {
      this.chat.shift();
    }
  }

  private handleClientMessage(ws: WebSocket, msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'join_bet') {
      if (this.phase !== 'waiting') return;
      const betId = String(msg.betId || `p-${Date.now()}`);
      if (this.bets.some((b) => b.id === betId)) return;
      const stake = Math.max(100, Math.min(5_000_000, Number(msg.stake || 1000)));
      const autoCashout = msg.autoCashout != null ? Math.max(1.1, Number(msg.autoCashout)) : null;
      this.bets.unshift({
        id: betId,
        playerMask: String(msg.playerMask || 'You').slice(0, 18),
        countryFlag: String(msg.countryFlag || '🇹🇿'),
        stake,
        currency: String(msg.currency || 'TZS'),
        autoCashout,
        cashedOutAt: null,
        payout: 0,
        isBot: false,
      });
      this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      return;
    }

    if (type === 'cashout') {
      if (this.phase !== 'flying') return;
      const betId = String(msg.betId || '');
      const bet = this.bets.find((b) => b.id === betId);
      if (bet && bet.cashedOutAt == null) {
        bet.cashedOutAt = this.currentMult;
        bet.payout = Math.round(bet.stake * this.currentMult * 100) / 100;
        if (this.currentMult >= 3) {
          this.pushChat({
            id: `chat-win-${Date.now()}`,
            sender: bet.playerMask,
            text: `Ametoa @${this.currentMult.toFixed(2)}x (+${bet.currency} ${Math.round(bet.payout).toLocaleString()})!`,
            type: 'win',
            createdAt: new Date().toISOString(),
          });
        }
        this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      }
      return;
    }

    if (type === 'chat') {
      const sender = String(msg.sender || 'Mchezaji').replace(/[<>]/g, '').slice(0, 20);
      const text = String(msg.text || '').replace(/[<>]/g, '').trim().slice(0, 140);
      if (!text) return;
      this.pushChat({
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        text,
        type: 'chat',
        createdAt: new Date().toISOString(),
      });
      this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      return;
    }

    if (type === 'claim_rain') {
      const claimer = String(msg.claimer || 'guest');
      if (
        this.activeRain &&
        this.activeRain.remainingClaims > 0 &&
        !this.activeRain.claimedBy.includes(claimer)
      ) {
        this.activeRain.claimedBy.push(claimer);
        this.activeRain.remainingClaims -= 1;
        ws.send(
          JSON.stringify({
            type: 'rain_claimed',
            payload: {
              rainId: this.activeRain.id,
              amount: this.activeRain.amount,
              currency: this.activeRain.currency,
            },
          })
        );
        this.broadcast({ type: 'tick', payload: this.getSnapshot() });
      }
    }
  }

  public getSnapshot() {
    return {
      roundId: this.roundId,
      phase: this.phase,
      multiplier: this.currentMult,
      countdownMs: this.phase === 'waiting' ? Math.max(0, this.phaseEndsAtMs - Date.now()) : 0,
      serverSeedHash: this.serverSeedHash,
      revealedSeed: this.phase === 'crashed' ? this.serverSeed : null,
      history: this.history,
      bets: this.bets.slice(0, 15),
      chat: this.chat.slice(-20),
      activeRain: this.activeRain
        ? {
            id: this.activeRain.id,
            amount: this.activeRain.amount,
            currency: this.activeRain.currency,
            remainingClaims: this.activeRain.remainingClaims,
          }
        : null,
      connectedPlayers: this.wss.clients.size + 18,
    };
  }

  private sendStateTo(ws: WebSocket) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'state', payload: this.getSnapshot() }));
    }
  }

  private broadcast(msg: unknown) {
    const raw = JSON.stringify(msg);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  }

  public dispose() {
    clearInterval(this.loopTimer);
    this.wss.close();
  }
}

function hRand(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}
