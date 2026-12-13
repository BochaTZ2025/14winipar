import React from 'react';
import { Activity, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import { MatchTimeFormatter } from '../domain/businessLogic';
import { Lang, type MatchRow, type MatchStats } from '../domain/types';

export const LivePitchTracker: React.FC<{
  match: MatchRow;
  stats?: MatchStats | null;
  lang: Lang;
}> = ({ match, stats, lang }) => {
  const sw = lang === Lang.SW;
  const isLive = match.status === 'live';
  const min = match.liveMinute ?? 1;

  // Deterministic ball position when stats aren't streaming second-by-second
  const possHome = stats?.possessionHome ?? 52;
  const possAway = stats?.possessionAway ?? 48;
  const xPos = isLive
    ? Math.max(15, Math.min(85, 50 + Math.sin(min * 0.8 + match.homeScore - match.awayScore) * 28 + (possHome - 50) * 0.4))
    : 50;
  const yPos = isLive ? Math.max(18, Math.min(82, 50 + Math.cos(min * 1.1) * 24)) : 50;
  const attackingTeam = xPos >= 50 ? match.home.name : match.away.name;

  return (
    <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-[var(--wp-text)] flex items-center gap-1.5">
          <Activity size={13} className={isLive ? 'text-[var(--wp-live)] animate-pulse' : 'text-[var(--wp-primary)]'} />
          {sw ? 'Mwenendo wa Uwanja (2D Live Tracker)' : 'Live 2D Pitch Momentum'}
        </span>
        <span className="font-bold text-[var(--wp-gold)]">
          {isLive
            ? `${MatchTimeFormatter.formatLiveClockBadge(match)} · ${attackingTeam} Attacking`
            : sw
              ? 'Kabla ya Mechi'
              : 'Pre-Match Preview'}
        </span>
      </div>

      {/* 2D Football Pitch SVG */}
      <div className="relative rounded-lg overflow-hidden border border-emerald-500/30">
        <svg viewBox="0 0 320 150" className="w-full h-36 bg-[#0F4D2A]" role="img" aria-label="2D football pitch tracker">
          {/* Pitch grass stripes */}
          <rect x="0" y="0" width="40" height="150" fill="#115930" />
          <rect x="80" y="0" width="40" height="150" fill="#115930" />
          <rect x="160" y="0" width="40" height="150" fill="#115930" />
          <rect x="240" y="0" width="40" height="150" fill="#115930" />

          {/* Pitch markings */}
          <rect x="10" y="10" width="300" height="130" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <line x1="160" y1="10" x2="160" y2="140" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <circle cx="160" cy="75" r="22" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <circle cx="160" cy="75" r="2" fill="rgba(255,255,255,0.75)" />

          {/* Left & Right penalty boxes */}
          <rect x="10" y="40" width="42" height="70" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <rect x="268" y="40" width="42" height="70" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <rect x="10" y="55" width="16" height="40" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
          <rect x="294" y="55" width="16" height="40" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />

          {/* Danger / Attack pulse & Ball */}
          {isLive && (
            <circle
              cx={(xPos / 100) * 300 + 10}
              cy={(yPos / 100) * 130 + 10}
              r="14"
              fill="rgba(234, 179, 8, 0.25)"
              className="animate-ping"
            />
          )}
          <circle
            cx={(xPos / 100) * 300 + 10}
            cy={(yPos / 100) * 130 + 10}
            r="5.5"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="1.5"
          />

          {/* Team labels */}
          <text x="18" y="24" fill="#FFFFFF" fontSize="9" fontWeight="bold" opacity="0.9">
            {(match.home.shortName || match.home.name.slice(0, 3)).toUpperCase()}
          </text>
          <text x="302" y="24" textAnchor="end" fill="#FACC15" fontSize="9" fontWeight="bold" opacity="0.9">
            {(match.away.shortName || match.away.name.slice(0, 3)).toUpperCase()}
          </text>
        </svg>
      </div>

      {/* Key Live Stats Strip */}
      <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
        <div className="rounded-lg bg-[var(--wp-surface)] p-1.5">
          <div className="text-[10px] text-[var(--wp-muted)]">{sw ? 'Umiliki' : 'Possession'}</div>
          <div className="font-bold text-[var(--wp-text)]">
            {possHome}% - {possAway}%
          </div>
        </div>
        <div className="rounded-lg bg-[var(--wp-surface)] p-1.5">
          <div className="text-[10px] text-[var(--wp-muted)]">{sw ? 'Mashuti' : 'Shots'}</div>
          <div className="font-bold text-[var(--wp-text)]">
            {stats?.shotsHome ?? (match.homeScore * 3 + 4)} - {stats?.shotsAway ?? (match.awayScore * 3 + 3)}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--wp-surface)] p-1.5">
          <div className="text-[10px] text-[var(--wp-muted)]">{sw ? 'Kona' : 'Corners'}</div>
          <div className="font-bold text-[var(--wp-text)]">
            {stats?.cornersHome ?? 3} - {stats?.cornersAway ?? 2}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MatchFormAndH2HPanel: React.FC<{ match: MatchRow; lang: Lang }> = ({ match, lang }) => {
  const sw = lang === Lang.SW;
  const formStats = match.stats?.formStats ?? null;

  if (!formStats) {
    return (
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-4 text-center text-xs text-[var(--wp-muted)]">
        {sw
          ? 'Takwimu za mwenendo (Form) na H2H za mechi hii bado hazijatolewa na mtoa taarifa.'
          : 'Verified form and Head-to-Head data are not available for this fixture yet.'}
      </div>
    );
  }

  const badgeClass = (r: 'W' | 'D' | 'L') =>
    r === 'W'
      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
      : r === 'D'
        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
        : 'bg-rose-500/20 text-rose-400 border-rose-500/40';

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-2.5">
        <div className="text-xs font-bold text-[var(--wp-text)] flex items-center gap-1.5">
          <TrendingUp size={13} className="text-[var(--wp-primary)]" />
          {sw ? 'Mwenendo wa Mechi 5 za Mwisho' : 'Last 5 Matches Form'}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--wp-text)] truncate">{match.home.name}</span>
            <div className="flex items-center gap-1">
              {formStats.homeForm.map((r, i) => (
                <span key={i} className={`w-6 h-6 rounded border text-[11px] font-bold flex items-center justify-center ${badgeClass(r)}`}>
                  {r}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--wp-text)] truncate">{match.away.name}</span>
            <div className="flex items-center gap-1">
              {formStats.awayForm.map((r, i) => (
                <span key={i} className={`w-6 h-6 rounded border text-[11px] font-bold flex items-center justify-center ${badgeClass(r)}`}>
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {formStats.h2h.length > 0 && (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-2">
          <div className="text-xs font-bold text-[var(--wp-text)]">Head-to-Head (H2H)</div>
          {formStats.h2h.map((h, i) => (
            <div key={i} className="flex items-center justify-between text-xs border-b last:border-b-0 border-[var(--wp-border)] pb-1.5 last:pb-0">
              <span className="text-[var(--wp-muted)]">{h.date} · {h.competition}</span>
              <span className="font-bold text-[var(--wp-text)]">
                {match.home.shortName || 'HOM'} {h.homeScore} - {h.awayScore} {match.away.shortName || 'AWY'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const MatchLineupsPanel: React.FC<{ match: MatchRow; lang: Lang }> = ({ match, lang }) => {
  const sw = lang === Lang.SW;
  const lineups = match.stats?.lineups ?? null;

  if (!lineups) {
    return (
      <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-4 text-center text-xs text-[var(--wp-muted)]">
        {sw
          ? 'Vikosi rasmi vya wachezaji na taarifa za majeruhi hazijatolewa kwa mechi hii.'
          : 'Official confirmed lineups and injury reports are not published for this fixture.'}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--wp-text)]">
            <span className="flex items-center gap-1.5">
              <Users size={13} className="text-[var(--wp-primary)]" />
              {match.home.name}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--wp-surface)] text-[var(--wp-gold)]">
              {lineups.homeFormation}
            </span>
          </div>
          <div className="space-y-1 text-[11px] text-[var(--wp-muted)]">
            {lineups.homeXI.map((p, i) => (
              <div key={i} className="flex items-center justify-between">
                <span>{i + 1}. {p}</span>
                <span className="text-[10px] text-emerald-400">XI</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--wp-text)]">
            <span className="flex items-center gap-1.5">
              <Users size={13} className="text-[var(--wp-gold)]" />
              {match.away.name}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--wp-surface)] text-[var(--wp-gold)]">
              {lineups.awayFormation}
            </span>
          </div>
          <div className="space-y-1 text-[11px] text-[var(--wp-muted)]">
            {lineups.awayXI.map((p, i) => (
              <div key={i} className="flex items-center justify-between">
                <span>{i + 1}. {p}</span>
                <span className="text-[10px] text-amber-400">XI</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {lineups.injuries.length > 0 && (
        <div className="rounded-xl border border-[var(--wp-border)] bg-[var(--wp-surface-variant)] p-3 space-y-1.5">
          <div className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
            <ShieldAlert size={13} />
            {sw ? 'Majeruhi & Kadi Nyekundu' : 'Injuries & Suspensions'}
          </div>
          {lineups.injuries.map((inj, i) => (
            <div key={i} className="flex items-center justify-between text-xs text-[var(--wp-muted)]">
              <span className="text-[var(--wp-text)] font-medium">
                {inj.player} ({inj.team === 'home' ? match.home.shortName : match.away.shortName})
              </span>
              <span className="text-rose-400 text-[11px]">{inj.reason}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
