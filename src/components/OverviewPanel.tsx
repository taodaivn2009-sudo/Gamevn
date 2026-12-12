import React from 'react';
import { Award, Bell, Droplets, TrendingUp, Users, Zap } from 'lucide-react';
import { Currency, Language, WorldState } from '../sim/types';
import { formatMoney, formatPopulation, tLoc } from '../sim/i18n';
import { getNationPopulation, getNationProvinces } from '../sim/engine';
import { FlagBadge } from './FlagBadge';

interface OverviewPanelProps {
  state: WorldState;
  lang: Language;
  currency: Currency;
  onNavigateTab: (tab: 'map' | 'economy' | 'government' | 'international') => void;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  state,
  lang,
  currency,
  onNavigateTab,
}) => {
  const player = state.nations[state.playerNationId];
  const pop = getNationPopulation(state, player.id);
  const provs = getNationProvinces(state, player.id);
  const sortedByGdp = Object.values(state.nations).sort((a, b) => b.gdp - a.gdp);
  const playerRank = sortedByGdp.findIndex((n) => n.id === player.id) + 1;
  const topNation = sortedByGdp[0];

  const history = player.monthlyHistory.slice(-12);
  const maxVal = Math.max(
    10,
    ...history.map((h) => Math.max(h.totalRevenue, h.totalExpense)),
  );
  const maxGdp = Math.max(100, ...history.map((h) => h.gdpAnnualized));
  const minGdp = Math.min(...history.map((h) => h.gdpAnnualized)) * 0.92;

  const latestLedger = history[history.length - 1];
  const powerPct = player.powerDemandMW > 0 ? Math.min(150, Math.round((player.powerCapacityMW / player.powerDemandMW) * 100)) : 100;
  const waterPct = player.waterDemand > 0 ? Math.min(150, Math.round((player.waterCapacity / player.waterDemand) * 100)) : 100;

  return (
    <div className="w-full h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      {/* National Identity Banner */}
      <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <FlagBadge nation={player} size="lg" />
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {tLoc(player.name, lang)} — {lang === 'vi' ? 'Tổng quan Quốc gia' : 'National Overview'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'vi' ? 'Thủ đô' : 'Capital'}: {tLoc(player.capitalName, lang)} ·{' '}
              {provs.length} {lang === 'vi' ? 'vùng trọng điểm' : 'key regions'} ·{' '}
              {lang === 'vi' ? `Xếp hạng GDP thế giới: #${playerRank}/10` : `World GDP Rank: #${playerRank}/10`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
          >
            {lang === 'vi' ? 'Mở Bản đồ 2D/3D' : 'Open 2D/3D Map'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('economy')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs whitespace-nowrap"
          >
            {lang === 'vi' ? 'Điều hành Kinh tế' : 'Manage Economy'}
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">{lang === 'vi' ? 'Tổng sản phẩm quốc nội (GDP)' : 'Annualized GDP'}</div>
          <div className="text-xl font-mono-num font-bold text-white mt-1">
            {formatMoney(player.gdp, currency, player.exchangeRateVnd, lang)}
          </div>
          <div className={`text-xs font-mono-num mt-1 ${player.gdpGrowthPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {player.gdpGrowthPct >= 0 ? '▲' : '▼'} {player.gdpGrowthPct.toFixed(1)}% / {lang === 'vi' ? 'năm' : 'yr'}
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">{lang === 'vi' ? 'Ngân sách & Cân đối tháng' : 'Treasury & Monthly Net'}</div>
          <div className="text-xl font-mono-num font-bold text-amber-400 mt-1">
            {formatMoney(player.treasury, currency, player.exchangeRateVnd, lang)}
          </div>
          <div className={`text-xs font-mono-num mt-1 ${(latestLedger?.netBalance ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {(latestLedger?.netBalance ?? 0) >= 0 ? '+' : ''}
            {formatMoney(latestLedger?.netBalance ?? 0, currency, player.exchangeRateVnd, lang)} / {lang === 'vi' ? 'tháng' : 'mo'}
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">{lang === 'vi' ? 'Lạm phát & Nợ công' : 'Inflation & Public Debt'}</div>
          <div className={`text-xl font-mono-num font-bold mt-1 ${player.inflationPct > 12 ? 'text-rose-400' : 'text-slate-100'}`}>
            {player.inflationPct.toFixed(1)}%
          </div>
          <div className="text-xs font-mono-num text-slate-400 mt-1">
            {lang === 'vi' ? 'Nợ' : 'Debt'}: {formatMoney(player.debt, currency, player.exchangeRateVnd, lang)}
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="text-xs text-slate-400">{lang === 'vi' ? 'Dân số & Thất nghiệp' : 'Population & Unemployment'}</div>
          <div className="text-xl font-mono-num font-bold text-white mt-1">
            {formatPopulation(pop.total, lang)}
          </div>
          <div className="text-xs font-mono-num text-slate-400 mt-1">
            {lang === 'vi' ? 'Thất nghiệp' : 'Unemp.'}: {player.unemploymentPct.toFixed(1)}% · QoL {player.qualityOfLife.toFixed(0)}
          </div>
        </div>
      </div>

      {/* Infrastructure Vital Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-400" />
              {lang === 'vi' ? 'Lưới điện Quốc gia' : 'National Power Grid'}
            </span>
            <span className={`font-mono-num font-semibold ${powerPct < 100 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {player.powerCapacityMW} / {player.powerDemandMW} MW
            </span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${powerPct < 100 ? 'bg-rose-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.min(100, powerPct)}%` }}
            />
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-sky-400" />
              {lang === 'vi' ? 'Thủy lợi & Cấp nước' : 'Water Supply'}
            </span>
            <span className={`font-mono-num font-semibold ${waterPct < 100 ? 'text-rose-400' : 'text-sky-400'}`}>
              {player.waterCapacity} / {player.waterDemand}
            </span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${waterPct < 100 ? 'bg-rose-500' : 'bg-sky-500'}`}
              style={{ width: `${Math.min(100, waterPct)}%` }}
            />
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-300 font-medium flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-400" />
              {lang === 'vi' ? 'Hài lòng & Chất lượng sống' : 'Happiness & QoL'}
            </span>
            <span className="font-mono-num font-semibold text-slate-100">
              {player.happiness.toFixed(0)} / 100
            </span>
          </div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${Math.min(100, player.happiness)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Charts Row: Revenue vs Expense & GDP Trajectory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              {lang === 'vi' ? 'Thu – Chi Ngân sách theo Tháng' : 'Monthly Fiscal Revenue vs Expense'}
            </h3>
            <div className="text-[11px] text-slate-400">
              <span className="text-emerald-400 font-medium">{lang === 'vi' ? 'Thu' : 'Rev'}</span> ·{' '}
              <span className="text-rose-400 font-medium">{lang === 'vi' ? 'Chi' : 'Exp'}</span>
            </div>
          </div>
          <svg viewBox="0 0 360 130" className="w-full h-36">
            {history.map((entry, idx) => {
              const slotW = 340 / Math.max(1, history.length);
              const barW = Math.max(5, slotW * 0.34);
              const x = 14 + idx * slotW;
              const revH = (entry.totalRevenue / maxVal) * 95;
              const expH = (entry.totalExpense / maxVal) * 95;
              return (
                <g key={`${entry.year}_${entry.month}_${idx}`}>
                  <rect x={x} y={108 - revH} width={barW} height={Math.max(2, revH)} rx="2" fill="#10B981" />
                  <rect x={x + barW + 2} y={108 - expH} width={barW} height={Math.max(2, expH)} rx="2" fill="#EF4444" />
                  <text x={x + barW} y="124" textAnchor="middle" fill="#64748B" fontSize="8">
                    T{entry.month}
                  </text>
                </g>
              );
            })}
            <line x1="10" y1="108" x2="352" y2="108" stroke="#334155" strokeWidth="1" />
          </svg>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-100">
              {lang === 'vi' ? 'Biểu đồ Tăng trưởng GDP Việt Nam' : 'Vietnam GDP Trajectory'}
            </h3>
            <span className="text-xs font-mono-num text-amber-400">
              {formatMoney(player.gdp, currency, player.exchangeRateVnd, lang)}
            </span>
          </div>
          <svg viewBox="0 0 360 130" className="w-full h-36">
            <line x1="10" y1="108" x2="352" y2="108" stroke="#334155" strokeWidth="1" />
            {history.length > 1 ? (
              <polyline
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={history
                  .map((entry, idx) => {
                    const x = 16 + (idx / Math.max(1, history.length - 1)) * 328;
                    const norm = (entry.gdpAnnualized - minGdp) / Math.max(1, maxGdp - minGdp);
                    const y = 102 - norm * 84;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />
            ) : (
              <line x1="16" y1="60" x2="344" y2="60" stroke="#F59E0B" strokeWidth="2.5" />
            )}
            {history.map((entry, idx) => {
              const x =
                history.length > 1 ? 16 + (idx / (history.length - 1)) * 328 : 180;
              const norm = (entry.gdpAnnualized - minGdp) / Math.max(1, maxGdp - minGdp);
              const y = history.length > 1 ? 102 - norm * 84 : 60;
              return <circle key={idx} cx={x} cy={y} r="3" fill="#FEF08A" />;
            })}
          </svg>
        </div>
      </div>

      {/* Bottom Split: Top-1 Milestones & Live Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              {lang === 'vi' ? 'Cột mốc Cường quốc Top 1' : 'Road to #1 Superpower'}
            </h3>
            <span className="text-xs text-slate-400 font-mono-num">
              #1: {tLoc(topNation.name, lang)} ({formatMoney(topNation.gdp, currency, player.exchangeRateVnd, lang)})
            </span>
          </div>
          <div className="space-y-2.5">
            {state.milestones.map((ms) => (
              <div
                key={ms.id}
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                  ms.achieved
                    ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-200'
                    : 'bg-slate-900/60 border-slate-800 text-slate-300'
                }`}
              >
                <div>
                  <div className="font-semibold">{tLoc(ms.title, lang)}</div>
                  <div className="text-[11px] text-slate-400">{tLoc(ms.description, lang)}</div>
                </div>
                <span className="font-mono-num font-semibold shrink-0">
                  {ms.achieved
                    ? `${lang === 'vi' ? 'Đạt' : 'Done'} ${ms.achievedYear}`
                    : lang === 'vi'
                      ? 'Đang tiến tới'
                      : 'In Progress'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-sky-400" />
            {lang === 'vi' ? 'Nhật ký Điều hành & Thông báo' : 'Executive Alerts & Feed'}
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {state.notifications.map((n) => (
              <div key={n.id} className="pb-2 border-b border-slate-800/80 last:border-none text-xs">
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-num mb-0.5">
                  <span>
                    {n.day}/{n.month}/{n.year}
                  </span>
                  <span
                    className={
                      n.type === 'success'
                        ? 'text-emerald-400'
                        : n.type === 'danger'
                          ? 'text-rose-400'
                          : n.type === 'warning'
                            ? 'text-amber-400'
                            : 'text-sky-400'
                    }
                  >
                    {n.type === 'success'
                      ? lang === 'vi'
                        ? 'Thành tựu'
                        : 'Achievement'
                      : n.type === 'warning'
                        ? lang === 'vi'
                          ? 'Cảnh báo'
                          : 'Warning'
                        : lang === 'vi'
                          ? 'Tin tức'
                          : 'Dispatch'}
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed">{tLoc(n.message, lang)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
