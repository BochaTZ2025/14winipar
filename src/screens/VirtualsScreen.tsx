import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { localEngine } from '../data/localEngine';
import { MoneyFormatter } from '../domain/businessLogic';
import { type VirtualFixture, type VirtualStandingRow } from '../domain/types';
import { useApp } from '../state/AppContext';
import { Footer } from '../components/Footer';

const TEAMS = [
  { name: 'Simba Virtual', strength: 88 },
  { name: 'Yanga Virtual', strength: 87 },
  { name: 'Azam Stars', strength: 82 },
  { name: 'Singida FC', strength: 76 },
  { name: 'Coastal Virtual', strength: 72 },
  { name: 'Namungo FC', strength: 70 },
  { name: 'KMC FC', strength: 68 },
  { name: 'Dodoma Jiji', strength: 65 },
];

function generateRoundFixtures(matchday: number): VirtualFixture[] {
  const rotated = [...TEAMS];
  for (let r = 0; r < matchday % TEAMS.length; r++) {
    rotated.push(rotated.shift()!);
  }
  const out: VirtualFixture[] = [];
  for (let i = 0; i < 4; i++) {
    const h = rotated[i];
    const a = rotated[7 - i];
    const diff = (h.strength - a.strength) / 25;
    const oddHome = Math.max(1.35, Math.min(4.2, Math.round((2.1 - diff * 0.5) * 100) / 100));
    const oddAway = Math.max(1.4, Math.min(4.8, Math.round((2.6 + diff * 0.6) * 100) / 100));
    out.push({
      id: `vf-md${matchday}-${i}`,
      home: h.name,
      away: a.name,
      homeStrength: h.strength,
      awayStrength: a.strength,
      oddHome,
      oddDraw: 3.1,
      oddAway,
      oddOver25: 1.85,
      oddBttsYes: 1.78,
      homeGoals: 0,
      awayGoals: 0,
      settled: false,
    });
  }
  return out;
}

export const VirtualsScreen: React.FC = () => {
  const { session, virtualBets, navigate, refreshAll, showToast } = useApp();
  const [season, setSeason] = useState(1);
  const [matchday, setMatchday] = useState(1);
  const [phase, setPhase] = useState<'betting' | 'playing' | 'results'>('betting');
  const [secondsLeft, setSecondsLeft] = useState(14);
  const [fixtures, setFixtures] = useState<VirtualFixture[]>(() => generateRoundFixtures(1));
  const [standings, setStandings] = useState<VirtualStandingRow[]>(() =>
    TEAMS.map((t) => ({
      team: t.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    }))
  );
  const [selectedPick, setSelectedPick] = useState<{ fx: VirtualFixture; pick: string; odds: number } | null>(null);
  const [stakeText, setStakeText] = useState('1000');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) {
          if (phase === 'playing') {
            setFixtures((fxs) =>
              fxs.map((fx) => {
                const hg = fx.homeGoals + (Math.random() < 0.22 ? 1 : 0);
                const ag = fx.awayGoals + (Math.random() < 0.18 ? 1 : 0);
                return { ...fx, homeGoals: hg, awayGoals: ag };
              })
            );
          }
          return prev - 1;
        }

        if (phase === 'betting') {
          setPhase('playing');
          return 7;
        }

        if (phase === 'playing') {
          setFixtures((fxs) => {
            const finalized = fxs.map((fx) => ({ ...fx, settled: true }));
            localEngine.settleVirtualFixtures(season, matchday, finalized);
            setStandings((st) => {
              const map = new Map(st.map((row) => [row.team, { ...row }]));
              for (const fx of finalized) {
                const hr = map.get(fx.home);
                const ar = map.get(fx.away);
                if (!hr || !ar) continue;
                hr.played++;
                ar.played++;
                hr.gf += fx.homeGoals;
                hr.ga += fx.awayGoals;
                ar.gf += fx.awayGoals;
                ar.ga += fx.homeGoals;
                if (fx.homeGoals > fx.awayGoals) {
                  hr.won++;
                  hr.points += 3;
                  ar.lost++;
                } else if (fx.awayGoals > fx.homeGoals) {
                  ar.won++;
                  ar.points += 3;
                  hr.lost++;
                } else {
                  hr.drawn++;
                  ar.drawn++;
                  hr.points += 1;
                  ar.points += 1;
                }
              }
              return Array.from(map.values()).sort((a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga));
            });
            refreshAll();
            return finalized;
          });
          setPhase('results');
          return 4;
        }

        // results -> next matchday
        const nextMd = matchday >= 7 ? 1 : matchday + 1;
        if (matchday >= 7) {
          setSeason((s) => s + 1);
          setStandings(
            TEAMS.map((t) => ({
              team: t.name,
              played: 0,
              won: 0,
              drawn: 0,
              lost: 0,
              gf: 0,
              ga: 0,
              points: 0,
            }))
          );
        }
        setMatchday(nextMd);
        setFixtures(generateRoundFixtures(nextMd));
        setPhase('betting');
        return 14;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, season, matchday, refreshAll]);

  const placeVirtualBet = () => {
    if (!session) {
      navigate('auth?mode=login');
      return;
    }
    if (!selectedPick || phase !== 'betting') return;
    const amt = Number(stakeText) || 0;
    try {
      localEngine.placeVirtualBet(
        season,
        matchday,
        selectedPick.fx.id,
        `${selectedPick.fx.home} vs ${selectedPick.fx.away}`,
        selectedPick.pick,
        selectedPick.odds,
        amt
      );
      refreshAll();
      showToast(`Virtual Bet ${selectedPick.pick} @${selectedPick.odds.toFixed(2)} imewekwa!`);
      setSelectedPick(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Hitilafu');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 pt-3">
      <div className="flex items-center justify-between rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-4">
        <div>
          <div className="text-xs font-bold text-[var(--wp-gold)]">TANZANIA VIRTUAL PREMIER LEAGUE</div>
          <h1 className="text-lg font-black">
            Season {season} · Matchday {matchday}/7
          </h1>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-bold uppercase text-[var(--wp-muted)]">
            {phase === 'betting' ? 'Weka Dau' : phase === 'playing' ? 'Inachezwa LIVE' : 'Matokeo'}
          </div>
          <div className="text-2xl font-black text-[var(--wp-success)]">{secondsLeft}s</div>
        </div>
      </div>

      {/* Fixtures */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fixtures.map((fx) => (
          <div
            key={fx.id}
            className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between text-sm font-bold">
              <span>{fx.home}</span>
              <span className="rounded bg-[var(--wp-surface-variant)] px-2.5 py-0.5 text-xs font-black text-[var(--wp-gold)]">
                {phase === 'betting' ? 'VS' : `${fx.homeGoals} - ${fx.awayGoals}`}
              </span>
              <span>{fx.away}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 text-center text-[11px] font-bold">
              {[
                { pick: '1', odds: fx.oddHome },
                { pick: 'X', odds: fx.oddDraw },
                { pick: '2', odds: fx.oddAway },
                { pick: 'Over 2.5', odds: fx.oddOver25 },
                { pick: 'GG', odds: fx.oddBttsYes },
              ].map((opt) => {
                const active = selectedPick?.fx.id === fx.id && selectedPick.pick === opt.pick;
                return (
                  <button
                    key={opt.pick}
                    type="button"
                    disabled={phase !== 'betting'}
                    onClick={() => setSelectedPick({ fx, pick: opt.pick, odds: opt.odds })}
                    className={`rounded-lg border py-1.5 disabled:opacity-50 ${
                      active
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[var(--wp-border)] bg-[var(--wp-bg)]'
                    }`}
                  >
                    <div className="text-[9px] text-[var(--wp-muted)]">{opt.pick}</div>
                    <div>{opt.odds.toFixed(2)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bet Slip Box for Selected Virtual Pick */}
      {selectedPick && phase === 'betting' && (
        <div className="rounded-xl border border-[#16A34A] bg-[var(--wp-surface)] p-3.5 space-y-2">
          <div className="text-xs font-bold">
            {selectedPick.fx.home} vs {selectedPick.fx.away} · Pick:{' '}
            <span className="text-[var(--wp-gold)]">{selectedPick.pick} @{selectedPick.odds.toFixed(2)}</span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={stakeText}
              onChange={(e) => setStakeText(e.target.value)}
              className="w-1/2 rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2 text-sm font-black"
            />
            <button
              type="button"
              onClick={placeVirtualBet}
              className="w-1/2 rounded-lg bg-[#16A34A] py-2 text-xs font-black text-white"
            >
              WEKA VIRTUAL BET
            </button>
          </div>
        </div>
      )}

      {/* Standings Table */}
      <div className="overflow-hidden rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)]">
        <div className="flex items-center gap-2 bg-[var(--wp-surface-variant)] px-3.5 py-2 text-xs font-black">
          <Trophy className="h-4 w-4 text-[var(--wp-gold)]" />
          Jedwali la Ligi (Season {season})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--wp-border)] text-[var(--wp-muted)]">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Timu</th>
              <th className="p-2 text-center">P</th>
              <th className="p-2 text-center">W</th>
              <th className="p-2 text-center">D</th>
              <th className="p-2 text-center">L</th>
              <th className="p-2 text-right">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wp-border)]">
            {standings.map((r, i) => (
              <tr key={r.team}>
                <td className="p-2 font-bold">{i + 1}</td>
                <td className="p-2 font-bold">{r.team}</td>
                <td className="p-2 text-center">{r.played}</td>
                <td className="p-2 text-center">{r.won}</td>
                <td className="p-2 text-center">{r.drawn}</td>
                <td className="p-2 text-center">{r.lost}</td>
                <td className="p-2 text-right font-black text-[var(--wp-gold)]">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {virtualBets.length > 0 && (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-3.5 space-y-2">
          <div className="text-xs font-black">Virtual Bets Zako ({virtualBets.length})</div>
          <div className="divide-y divide-[var(--wp-border)] text-xs">
            {virtualBets.slice(0, 8).map((vb) => (
              <div key={vb.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-bold">{vb.matchLabel}</div>
                  <div className="text-[11px] text-[var(--wp-muted)]">
                    S{vb.season} MD{vb.matchday} · Pick {vb.pickLabel} @{vb.odds.toFixed(2)}
                  </div>
                </div>
                <span
                  className={`font-black uppercase ${
                    vb.status === 'won'
                      ? 'text-[#22C55E]'
                      : vb.status === 'lost'
                        ? 'text-[#EF4444]'
                        : 'text-[#EAB308]'
                  }`}
                >
                  {vb.status === 'won' ? `+${MoneyFormatter.intComma(vb.payout)}` : vb.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};
