import React, { useEffect } from 'react';
import { FolderOpen, Globe, Play, RotateCcw } from 'lucide-react';
import { Currency, Language, SaveSlotSummary } from '../sim/types';
import { formatMoney, tLoc, UI_TEXT } from '../sim/i18n';

interface TitleScreenProps {
  lang: Language;
  currency: Currency;
  latestSave: SaveSlotSummary | null;
  onStartNew: () => void;
  onContinueLatest: () => void;
  onOpenSaves: () => void;
  onToggleLang: () => void;
  onToggleCurrency: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  currency,
  latestSave,
  onStartNew,
  onContinueLatest,
  onOpenSaves,
  onToggleLang,
  onToggleCurrency,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartNew]);

  return (
    <div className="relative w-full h-full bg-[#07101E] text-slate-100 overflow-y-auto flex flex-col justify-between">
      {/* Tactical Satellite Contour Map Background (Calm negative space on left for typography) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-60"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="titleGlobe" cx="72%" cy="48%" r="55%">
            <stop offset="0%" stopColor="#163253" />
            <stop offset="55%" stopColor="#0A192F" />
            <stop offset="100%" stopColor="#07101E" />
          </radialGradient>
          <pattern id="titleGrid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1440" height="900" fill="url(#titleGlobe)" />
        <rect width="1440" height="900" fill="url(#titleGrid)" />
        {/* Concentric Orbital Rings anchored right */}
        <g fill="none" stroke="rgba(245,158,11,0.12)" strokeWidth="1">
          <circle cx="1040" cy="440" r="190" />
          <circle cx="1040" cy="440" r="300" strokeDasharray="6 6" />
          <circle cx="1040" cy="440" r="420" />
        </g>
        {/* Stylized Vietnam S-Curve Satellite Silhouette Highlight */}
        <path
          d="M 980,255 L 1038,278 L 1048,332 L 1074,405 L 1086,496 L 1052,580 L 1002,638 L 976,612 L 1018,542 L 1034,462 L 1012,382 L 968,318 Z"
          fill="rgba(245,158,11,0.16)"
          stroke="#F59E0B"
          strokeWidth="2.2"
        />
        {/* Capital & Economic Nodes along Vietnam */}
        <g fill="#FEF08A">
          <circle cx="1008" cy="296" r="5" />
          <circle cx="1038" cy="316" r="3.5" />
          <circle cx="1052" cy="436" r="3.5" />
          <circle cx="1040" cy="548" r="5" />
          <circle cx="1008" cy="602" r="3.5" />
        </g>
        <path
          d="M 1008,296 Q 1044,365 1052,436 Q 1056,495 1040,548 L 1008,602"
          fill="none"
          stroke="rgba(254,240,138,0.55)"
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />
      </svg>

      {/* Top Utility Row (Language & Currency only) */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5">
        <div className="text-xs font-medium text-slate-400">
          {lang === 'vi' ? 'Bản đồ 2D Vệ tinh · Mô phỏng 3D Low-Poly · Chơi Offline' : '2D Satellite Map · 3D Low-Poly · Offline Play'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs font-semibold text-slate-200 hover:border-amber-500/60 flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            {lang === 'vi' ? 'Tiếng Việt' : 'English'}
          </button>
          <button
            type="button"
            onClick={onToggleCurrency}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-xs font-mono-num font-semibold text-amber-300 hover:border-amber-500/60"
          >
            {currency}
          </button>
        </div>
      </div>

      {/* Main Title Stage */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-10 py-8 flex-1 flex flex-col justify-center">
        <div className="max-w-xl">
          {/* Bespoke SVG Emblem Lockup */}
          <div className="flex items-center gap-4 mb-5">
            <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden="true">
              <polygon
                points="32,4 58,18 58,46 32,60 6,46 6,18"
                fill="#111C31"
                stroke="#F59E0B"
                strokeWidth="2.5"
              />
              <polygon
                points="32,12 50,22 50,42 32,52 14,42 14,22"
                fill="#DA251D"
                fillOpacity="0.92"
              />
              <polygon
                points="32,20 35,28.5 44,28.5 36.8,33.8 39.5,42.5 32,37.2 24.5,42.5 27.2,33.8 20,28.5 29,28.5"
                fill="#FEF08A"
              />
            </svg>
            <div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
                RISE OF NATIONS
              </h1>
              <p className="text-sm text-amber-400 font-semibold mt-1.5">
                {tLoc(UI_TEXT.subtitle1990, lang)}
              </p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-7">
            {lang === 'vi'
              ? 'Khởi đầu từ tháng 1/1990 với 6 vùng kinh tế trọng điểm của Việt Nam. Quy hoạch nông nghiệp, khai khoáng, chuỗi sản xuất công nghiệp, điều hành 10 bộ ngành và cạnh tranh sòng phẳng cùng 9 quốc gia AI để vươn lên Cường quốc Top 1 thế giới.'
              : 'Begin in January 1990 across Vietnam’s 6 key economic regions. Balance agriculture, mining, strict industrial supply chains, 10 ministries, and real budget-constrained AI nations on your rise to #1 Global Power.'}
          </p>

          {/* Primary Actions (<= 3 menu actions) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStartNew}
              className="min-h-[50px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-amber-500/15 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              {tLoc(UI_TEXT.startNew, lang)}
            </button>

            {latestSave && !latestSave.corrupted && (
              <button
                type="button"
                onClick={onContinueLatest}
                className="min-h-[50px] px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-emerald-400" />
                {tLoc(UI_TEXT.continueGame, lang)} ({latestSave.month}/{latestSave.year})
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSaves}
              className="min-h-[50px] px-5 py-3 rounded-xl bg-[#111A2B] hover:bg-slate-800 border border-slate-700/80 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4 text-slate-400" />
              {tLoc(UI_TEXT.loadSave, lang)}
            </button>
          </div>

          {latestSave && !latestSave.corrupted && (
            <div className="mt-4 text-xs text-slate-400 font-mono-num">
              {lang === 'vi' ? 'Bản lưu gần nhất' : 'Latest Save'}: {tLoc(latestSave.nationName, lang)} ·{' '}
              {latestSave.month}/{latestSave.year} · GDP{' '}
              {formatMoney(latestSave.gdp, currency, 10000, lang)}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Safe Margin Control Hint */}
      <div className="relative z-10 px-5 sm:px-10 pb-5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          {lang === 'vi'
            ? '10 Quốc gia · 50 Tỉnh thành · 27 Mặt hàng & Chuỗi cung ứng · Dự án Unity 6 LTS + GitHub Actions APK'
            : '10 Nations · 50 Provinces · 27 Commodities & Supply Chains · Unity 6 LTS + GitHub Actions APK'}
        </span>
        <span className="font-mono-num text-slate-500">
          {lang === 'vi' ? 'Nhấn Enter để bắt đầu' : 'Press Enter to start'}
        </span>
      </div>
    </div>
  );
};
