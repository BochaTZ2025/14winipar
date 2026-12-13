import { type PlayingCard, type SlotSpinResult } from './types';

export interface WheelSegment {
  label: string;
  multiplier: number;
  colorHex: number;
}

export interface SlotSymbolSpec {
  id: string;
  emoji: string;
  label: string;
  weight: number;
  threeMatchMult: number;
}

export interface SlotTheme {
  gameId: string;
  title: string;
  subtitle: string;
  accentHex: number;
  symbols: SlotSymbolSpec[];
}

export const CasinoGameLogic = {
  EUROPEAN_WHEEL_ORDER: [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ] as const,

  ROULETTE_RED_NUMBERS: new Set<number>([
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
  ]),

  rouletteColor(number: number): 'red' | 'black' | 'green' {
    if (number === 0) return 'green';
    return this.ROULETTE_RED_NUMBERS.has(number) ? 'red' : 'black';
  },

  evaluateRouletteBetMultiplier(target: string, winningNumber: number): number {
    if (target.startsWith('NUM_')) {
      const picked = Number.parseInt(target.slice(4), 10);
      return picked === winningNumber ? 36.0 : 0.0;
    }
    if (winningNumber === 0) return 0.0;
    const isRed = this.ROULETTE_RED_NUMBERS.has(winningNumber);
    switch (target) {
      case 'RED': return isRed ? 2.0 : 0.0;
      case 'BLACK': return !isRed ? 2.0 : 0.0;
      case 'EVEN': return winningNumber % 2 === 0 ? 2.0 : 0.0;
      case 'ODD': return winningNumber % 2 === 1 ? 2.0 : 0.0;
      case 'LOW': return winningNumber >= 1 && winningNumber <= 18 ? 2.0 : 0.0;
      case 'HIGH': return winningNumber >= 19 && winningNumber <= 36 ? 2.0 : 0.0;
      case 'D1': return winningNumber >= 1 && winningNumber <= 12 ? 3.0 : 0.0;
      case 'D2': return winningNumber >= 13 && winningNumber <= 24 ? 3.0 : 0.0;
      case 'D3': return winningNumber >= 25 && winningNumber <= 36 ? 3.0 : 0.0;
      case 'C1': return winningNumber % 3 === 1 ? 3.0 : 0.0;
      case 'C2': return winningNumber % 3 === 2 ? 3.0 : 0.0;
      case 'C3': return winningNumber % 3 === 0 ? 3.0 : 0.0;
      default: return 0.0;
    }
  },

  slotThemeFor(gameId: string): SlotTheme {
    switch (gameId) {
      case 'cg-fruits':
        return {
          gameId: 'cg-fruits',
          title: 'Fruit Party 777',
          subtitle: '5-Payline Classic Fruits · Up to 25x',
          accentHex: 0xffe11d48,
          symbols: [
            { id: 'cherry', emoji: '🍒', label: 'Cherry', weight: 32, threeMatchMult: 3.0 },
            { id: 'lemon', emoji: '🍋', label: 'Lemon', weight: 28, threeMatchMult: 4.0 },
            { id: 'melon', emoji: '🍉', label: 'Melon', weight: 22, threeMatchMult: 6.0 },
            { id: 'bell', emoji: '🔔', label: 'Bell', weight: 14, threeMatchMult: 10.0 },
            { id: 'seven', emoji: '7️⃣', label: 'Lucky 7', weight: 8, threeMatchMult: 18.0 },
            { id: 'diamond', emoji: '💎', label: 'Wild', weight: 4, threeMatchMult: 25.0 },
          ],
        };
      case 'cg-lion':
        return {
          gameId: 'cg-lion',
          title: 'Serengeti Gold',
          subtitle: 'Safari Jackpot · Wild Lion Doubles Wins',
          accentHex: 0xffd97706,
          symbols: [
            { id: 'zebra', emoji: '🦓', label: 'Zebra', weight: 30, threeMatchMult: 3.0 },
            { id: 'giraffe', emoji: '🦒', label: 'Giraffe', weight: 26, threeMatchMult: 4.5 },
            { id: 'elephant', emoji: '🐘', label: 'Tembo', weight: 20, threeMatchMult: 7.0 },
            { id: 'sun', emoji: '🌅', label: 'Savannah', weight: 14, threeMatchMult: 11.0 },
            { id: 'crown', emoji: '👑', label: 'Crown', weight: 8, threeMatchMult: 16.0 },
            { id: 'lion', emoji: '🦁', label: 'Simba', weight: 5, threeMatchMult: 30.0 },
          ],
        };
      default:
        return {
          gameId: 'cg-golden7',
          title: 'Golden 7s Deluxe',
          subtitle: '5-Payline Classic Reel · Triple 777 Pays 35x',
          accentHex: 0xffeab308,
          symbols: [
            { id: 'plum', emoji: '🍇', label: 'Grapes', weight: 32, threeMatchMult: 3.0 },
            { id: 'clover', emoji: '🍀', label: 'Clover', weight: 26, threeMatchMult: 4.0 },
            { id: 'chip', emoji: '🪙', label: 'Coin', weight: 20, threeMatchMult: 6.5 },
            { id: 'bar', emoji: 'BAR', label: 'Gold BAR', weight: 14, threeMatchMult: 12.0 },
            { id: 'star', emoji: '⭐', label: 'Star', weight: 8, threeMatchMult: 18.0 },
            { id: 'seven77', emoji: '777', label: 'Triple 7', weight: 4, threeMatchMult: 35.0 },
          ],
        };
    }
  },

  spinSlot(gameId: string, stake: number): SlotSpinResult {
    const theme = this.slotThemeFor(gameId);
    const totalWeight = theme.symbols.reduce((s, x) => s + x.weight, 0);

    const pickSymbol = (): SlotSymbolSpec => {
      let r = Math.floor(Math.random() * totalWeight);
      for (const sym of theme.symbols) {
        r -= sym.weight;
        if (r < 0) return sym;
      }
      return theme.symbols[0];
    };

    const gridSpecs: SlotSymbolSpec[][] = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => pickSymbol())
    );
    const grid = gridSpecs.map((row) => row.map((s) => s.emoji));

    const lines: Array<Array<[number, number]>> = [
      [[0, 0], [0, 1], [0, 2]],
      [[1, 0], [1, 1], [1, 2]],
      [[2, 0], [2, 1], [2, 2]],
      [[0, 0], [1, 1], [2, 2]],
      [[2, 0], [1, 1], [0, 2]],
    ];

    const wildIds = new Set(['diamond', 'lion', 'seven77']);
    let bestMult = 0.0;
    const winLines: number[] = [];
    const hitLabels: string[] = [];

    lines.forEach((coords, lineIdx) => {
      const syms = coords.map(([r, c]) => gridSpecs[r][c]);
      const nonWilds = syms.filter((s) => !wildIds.has(s.id));
      const allSameNonWild = nonWilds.length > 0 && nonWilds.every((s) => s.id === nonWilds[0].id);
      const allWild = nonWilds.length === 0;

      if (allWild) {
        const lineMult = syms[0].threeMatchMult;
        bestMult += lineMult;
        winLines.push(lineIdx + 1);
        hitLabels.push(`3x ${syms[0].label}`);
      } else if (allSameNonWild && syms.length === 3) {
        const wildBoost = nonWilds.length < 3 ? 1.5 : 1.0;
        const lineMult = nonWilds[0].threeMatchMult * wildBoost;
        bestMult += lineMult;
        winLines.push(lineIdx + 1);
        hitLabels.push(`3x ${nonWilds[0].label}`);
      }
    });

    if (bestMult === 0.0) {
      const midRow = gridSpecs[1];
      if (midRow[0].id === midRow[1].id || midRow[1].id === midRow[2].id) {
        bestMult = 0.5;
        winLines.push(2);
        hitLabels.push('2-Match (0.5x)');
      }
    }

    const totalMult = Math.round(bestMult * 100) / 100;
    const payout = Math.round(stake * totalMult * 100) / 100;
    const summary =
      winLines.length === 0
        ? 'Hakuna line iliyoshinda'
        : `${hitLabels.slice(0, 2).join(' + ')} (Line ${winLines.join(',')})`;

    return {
      grid,
      stake,
      payout,
      multiplier: totalMult,
      winningLines: winLines,
      summary,
    };
  },

  wheelSegments(riskMode: string): WheelSegment[] {
    switch (riskMode) {
      case 'LOW':
        return [
          { label: '1.2x', multiplier: 1.2, colorHex: 0xff22c55e },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '1.5x', multiplier: 1.5, colorHex: 0xff38bdf8 },
          { label: '1.2x', multiplier: 1.2, colorHex: 0xff22c55e },
          { label: '0.5x', multiplier: 0.5, colorHex: 0xfff59e0b },
          { label: '2x', multiplier: 2.0, colorHex: 0xffa855f7 },
          { label: '1.2x', multiplier: 1.2, colorHex: 0xff22c55e },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '1.5x', multiplier: 1.5, colorHex: 0xff38bdf8 },
          { label: '3x', multiplier: 3.0, colorHex: 0xffeab308 },
          { label: '1.2x', multiplier: 1.2, colorHex: 0xff22c55e },
          { label: '0.5x', multiplier: 0.5, colorHex: 0xfff59e0b },
        ];
      case 'HIGH':
        return [
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '3x', multiplier: 3.0, colorHex: 0xff38bdf8 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
          { label: '5x', multiplier: 5.0, colorHex: 0xffa855f7 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '10x', multiplier: 10.0, colorHex: 0xffeab308 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
          { label: '2x', multiplier: 2.0, colorHex: 0xff22c55e },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '20x', multiplier: 20.0, colorHex: 0xffe11d48 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
        ];
      default:
        return [
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '1.5x', multiplier: 1.5, colorHex: 0xff22c55e },
          { label: '2x', multiplier: 2.0, colorHex: 0xff38bdf8 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
          { label: '3x', multiplier: 3.0, colorHex: 0xffa855f7 },
          { label: '0.5x', multiplier: 0.5, colorHex: 0xfff59e0b },
          { label: '5x', multiplier: 5.0, colorHex: 0xffeab308 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff334155 },
          { label: '1.5x', multiplier: 1.5, colorHex: 0xff22c55e },
          { label: '10x', multiplier: 10.0, colorHex: 0xffe11d48 },
          { label: '0x', multiplier: 0.0, colorHex: 0xff1e293b },
          { label: '2x', multiplier: 2.0, colorHex: 0xff38bdf8 },
        ];
    }
  },

  createShuffledDeck(): PlayingCard[] {
    const ranks = [
      ['A', 11],
      ['2', 2],
      ['3', 3],
      ['4', 4],
      ['5', 5],
      ['6', 6],
      ['7', 7],
      ['8', 8],
      ['9', 9],
      ['10', 10],
      ['J', 10],
      ['Q', 10],
      ['K', 10],
    ] as const;
    const suits = ['♠', '♥', '♦', '♣'];
    const deck: PlayingCard[] = [];
    for (const s of suits) {
      for (const [r, v] of ranks) {
        deck.push({ rank: r, suit: s, value: v });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  },

  scoreHand(cards: PlayingCard[]): number {
    let total = cards.reduce((s, c) => s + c.value, 0);
    let aces = cards.filter((c) => c.rank === 'A').length;
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  },

  isBlackjack(cards: PlayingCard[]): boolean {
    return cards.length === 2 && this.scoreHand(cards) === 21;
  },
};
