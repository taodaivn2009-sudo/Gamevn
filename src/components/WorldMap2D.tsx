import React, { useMemo, useState } from 'react';
import { Box, Building2, Compass, Layers, Minus, Plus, RotateCcw } from 'lucide-react';
import { Currency, Language, MapOverlayMode, Province, WorldState } from '../sim/types';
import { formatMoney, formatPopulation, getTerrainLabel, tLoc, UI_TEXT } from '../sim/i18n';
import { CROPS, INDUSTRIES, RESOURCES } from '../sim/catalog';
import { FlagBadge } from './FlagBadge';

interface WorldMap2DProps {
  state: WorldState;
  lang: Language;
  currency: Currency;
  selectedProvinceId: string;
  onSelectProvince: (provinceId: string) => void;
  onOpen3D: (provinceId: string) => void;
  onQuickBuild: (provinceId: string) => void;
}

export const WorldMap2D: React.FC<WorldMap2DProps> = ({
  state,
  lang,
  currency,
  selectedProvinceId,
  onSelectProvince,
  onOpen3D,
  onQuickBuild,
}) => {
  const [overlay, setOverlay] = useState<MapOverlayMode>('political');
  const [zoom, setZoom] = useState<number>(1.35);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: -135, y: -65 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number; px: number; py: number } | null>(null);

  const selectedProv = state.provinces[selectedProvinceId] ?? state.provinces.vn_hanoi;
  const selectedNation = state.nations[selectedProv.nationId];
  const playerNation = state.nations[state.playerNationId];

  const provincesList = useMemo(() => Object.values(state.provinces), [state.provinces]);

  const getProvinceFill = (p: Province): string => {
    const nation = state.nations[p.nationId];
    if (overlay === 'political') {
      return p.nationId === state.playerNationId ? '#D97706' : nation.color;
    }
    if (overlay === 'gdp') {
      const score = Math.min(1, (p.factories.length * 14 + p.population.working / 5000) / 85);
      return score > 0.65 ? '#10B981' : score > 0.35 ? '#0D9488' : '#1E3A5F';
    }
    if (overlay === 'resources') {
      const totalRes = p.mines.reduce((s, m) => s + m.reserves, 0);
      return totalRes > 40000 ? '#F59E0B' : totalRes > 12000 ? '#B45309' : '#1E293B';
    }
    if (overlay === 'agriculture') {
      const totalFarm = p.farms.reduce((s, f) => s + f.areaKHa, 0);
      return totalFarm > 900 ? '#16A34A' : totalFarm > 350 ? '#15803D' : '#1E293B';
    }
    // industry
    const totalFac = p.factories.reduce((s, f) => s + f.level, 0);
    return totalFac >= 8 ? '#3B82F6' : totalFac >= 4 ? '#1D4ED8' : '#1E293B';
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('g[data-province]')) return;
    setDragging(true);
    setDragOrigin({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragOrigin) return;
    const dx = (e.clientX - dragOrigin.x) / zoom;
    const dy = (e.clientY - dragOrigin.y) / zoom;
    setPan({
      x: Math.max(-450, Math.min(280, dragOrigin.px + dx)),
      y: Math.max(-280, Math.min(200, dragOrigin.py + dy)),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    setDragOrigin(null);
  };

  const focusVietnam = () => {
    setZoom(2.1);
    setPan({ x: -165, y: -125 });
    onSelectProvince('vn_hanoi');
  };

  const resetWorldView = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  };

  const overlayButtons: Array<{ id: MapOverlayMode; label: string }> = [
    { id: 'political', label: tLoc(UI_TEXT.map.overlayPolitical, lang) },
    { id: 'gdp', label: tLoc(UI_TEXT.map.overlayGdp, lang) },
    { id: 'resources', label: tLoc(UI_TEXT.map.overlayResources, lang) },
    { id: 'agriculture', label: tLoc(UI_TEXT.map.overlayAgriculture, lang) },
    { id: 'industry', label: tLoc(UI_TEXT.map.overlayIndustry, lang) },
  ];

  const popTotalK =
    selectedProv.population.children + selectedProv.population.working + selectedProv.population.elderly;

  return (
    <div className="relative flex flex-col w-full h-full bg-[#07111F] overflow-hidden select-none">
      {/* Compact Overlay & Zoom Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0D1729] border-b border-slate-800/90 z-20">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <Layers className="w-4 h-4 text-slate-400 mr-1 shrink-0" aria-hidden="true" />
          {overlayButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setOverlay(btn.id)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                overlay === btn.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700/80'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={focusVietnam}
            className="px-2.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25 flex items-center gap-1 whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            {lang === 'vi' ? 'Việt Nam' : 'Vietnam'}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.3).toFixed(2))))}
            aria-label={lang === 'vi' ? 'Phóng to bản đồ' : 'Zoom in map'}
            className="w-9 h-9 flex items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
            aria-label={lang === 'vi' ? 'Thu nhỏ bản đồ' : 'Zoom out map'}
            className="w-9 h-9 flex items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetWorldView}
            aria-label={lang === 'vi' ? 'Xem toàn thế giới' : 'Reset world view'}
            className="w-9 h-9 flex items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Satellite Tactical World Map Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <svg
          viewBox="0 0 1000 560"
          className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          data-testid="world-map-2d"
        >
          <defs>
            <radialGradient id="oceanBathymetry" cx="46%" cy="52%" r="65%">
              <stop offset="0%" stopColor="#122742" />
              <stop offset="55%" stopColor="#0A182C" />
              <stop offset="100%" stopColor="#050C17" />
            </radialGradient>
            <pattern id="satGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.07)" strokeWidth="0.8" />
            </pattern>
            <filter id="glowSelected" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.8" floodColor="#F59E0B" floodOpacity="0.85" />
            </filter>
          </defs>

          <rect width="1000" height="560" fill="url(#oceanBathymetry)" />
          <rect width="1000" height="560" fill="url(#satGrid)" />

          {/* Latitude / Longitude Tactical Lines */}
          <g stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" strokeDasharray="4 4">
            <line x1="0" y1="140" x2="1000" y2="140" />
            <line x1="0" y1="280" x2="1000" y2="280" />
            <line x1="0" y1="420" x2="1000" y2="420" />
            <line x1="250" y1="0" x2="250" y2="560" />
            <line x1="500" y1="0" x2="500" y2="560" />
            <line x1="750" y1="0" x2="750" y2="560" />
          </g>

          <g transform={`translate(${500 + pan.x * zoom}, ${280 + pan.y * zoom}) scale(${zoom}) translate(-500, -280)`}>
            {/* Continental Satellite Landmass Silhouettes */}
            <g fill="#122336" stroke="rgba(148,163,184,0.16)" strokeWidth="1.2">
              {/* Mainland Asia + India + Indochina */}
              <path d="M 190,150 Q 250,120 350,110 L 545,85 Q 580,120 555,185 Q 515,245 462,272 L 456,368 Q 418,386 384,368 L 368,315 Q 345,260 322,258 L 280,335 Q 240,342 206,275 Z" />
              {/* Japan Archipelago */}
              <path d="M 565,205 Q 608,180 638,155 L 656,115 Q 674,125 654,165 Q 624,205 578,220 Z" />
              {/* Sumatra & Java & Kalimantan & Sulawesi */}
              <path d="M 362,388 L 415,435 L 494,462 L 486,472 L 408,452 L 352,402 Z" />
              <path d="M 434,394 Q 478,382 496,422 Q 470,444 438,430 Z" />
              <path d="M 502,405 Q 530,400 532,438 Q 504,442 502,405 Z" />
              {/* Australia */}
              <path d="M 476,460 Q 545,428 638,442 Q 652,498 602,535 Q 518,528 476,498 Z" />
              {/* North America (US Pacific Rim) */}
              <path d="M 758,104 Q 855,95 968,118 L 966,204 Q 900,256 836,246 L 766,210 Z" />
            </g>

            {/* Major Rivers & Water Features */}
            <g fill="none" stroke="rgba(56,189,248,0.42)" strokeWidth="1.4" strokeLinecap="round">
              {/* Red River & Mekong */}
              <path d="M 402,240 Q 418,252 442,264" />
              <path d="M 392,246 Q 408,305 416,362" />
              {/* Yangtze & Yellow River */}
              <path d="M 404,194 Q 460,192 512,188" />
              <path d="M 442,144 Q 475,152 498,162" />
              {/* Ganges */}
              <path d="M 244,204 Q 276,222 308,238" />
              {/* Mississippi */}
              <path d="M 874,146 Q 868,190 852,228" />
            </g>

            {/* Transport Highways & Maritime Trade Corridors */}
            <g>
              {state.roads.map((r, idx) => {
                const a = state.provinces[r.fromProvinceId];
                const b = state.provinces[r.toProvinceId];
                if (!a || !b) return null;
                return (
                  <line
                    key={idx}
                    x1={a.mapX}
                    y1={a.mapY}
                    x2={b.mapX}
                    y2={b.mapY}
                    stroke={r.isSeaRoute ? 'rgba(56,189,248,0.28)' : 'rgba(251,191,36,0.42)'}
                    strokeWidth={r.isSeaRoute ? 1.1 : 1.5}
                    strokeDasharray={r.isSeaRoute ? '4 4' : undefined}
                  />
                );
              })}
            </g>

            {/* 50 Interactive Province Polygons */}
            {provincesList.map((prov) => {
              const isSelected = prov.id === selectedProv.id;
              const isPlayer = prov.nationId === state.playerNationId;
              const fill = getProvinceFill(prov);

              return (
                <g
                  key={prov.id}
                  data-province={prov.id}
                  onClick={() => onSelectProvince(prov.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${tLoc(prov.name, lang)} (${tLoc(state.nations[prov.nationId].name, lang)})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectProvince(prov.id);
                  }}
                >
                  <polygon
                    points={prov.polygon}
                    fill={fill}
                    fillOpacity={isSelected ? 0.92 : isPlayer ? 0.72 : 0.48}
                    stroke={isSelected ? '#FEF08A' : isPlayer ? '#FBBF24' : 'rgba(226,232,240,0.42)'}
                    strokeWidth={isSelected ? 2.2 : isPlayer ? 1.4 : 0.85}
                    filter={isSelected ? 'url(#glowSelected)' : undefined}
                  />

                  {/* Terrain Micro-Markers (Mountains / Lake) */}
                  {prov.hasMountains && (
                    <path
                      d={`M ${prov.mapX - 4},${prov.mapY + 6} L ${prov.mapX},${prov.mapY + 1} L ${prov.mapX + 4},${prov.mapY + 6}`}
                      fill="none"
                      stroke="rgba(241,245,249,0.55)"
                      strokeWidth="0.9"
                    />
                  )}

                  {/* Capital Star or City Node */}
                  {prov.isCapital ? (
                    <circle
                      cx={prov.mapX}
                      cy={prov.mapY - 1}
                      r={isPlayer ? 3.2 : 2.6}
                      fill="#FEF08A"
                      stroke="#0B1220"
                      strokeWidth="0.9"
                    />
                  ) : (
                    <circle
                      cx={prov.mapX}
                      cy={prov.mapY - 1}
                      r={1.6}
                      fill="#E2E8F0"
                      fillOpacity="0.8"
                    />
                  )}

                  {/* Resource Indicator Dot in Resources Overlay */}
                  {overlay === 'resources' && prov.mines.length > 0 && (
                    <circle
                      cx={prov.mapX + 6}
                      cy={prov.mapY - 5}
                      r={2.5}
                      fill="#FBBF24"
                      stroke="#0B1220"
                      strokeWidth="0.7"
                    />
                  )}

                  {/* Province Label for Vietnam or Capitals */}
                  {(isPlayer || prov.isCapital || isSelected) && (
                    <text
                      x={prov.mapX}
                      y={prov.mapY - 7}
                      textAnchor="middle"
                      fontSize={isPlayer ? 6.4 : 6.0}
                      fontWeight={isPlayer || isSelected ? 700 : 600}
                      fill={isSelected ? '#FEF08A' : '#F8FAFC'}
                      style={{ paintOrder: 'stroke', stroke: '#07111F', strokeWidth: '2px' }}
                    >
                      {tLoc(prov.name, lang).split('–')[0].split('&')[0].trim()}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Ocean Region Watermark Labels (Cartographic Geography Only) */}
            <g fill="rgba(148,163,184,0.22)" fontSize="9" fontWeight="600" letterSpacing="2">
              <text x="485" y="348">{lang === 'vi' ? 'BIỂN ĐÔNG' : 'EAST SEA'}</text>
              <text x="678" y="295">{lang === 'vi' ? 'THÁI BÌNH DƯƠNG' : 'PACIFIC OCEAN'}</text>
              <text x="275" y="400">{lang === 'vi' ? 'ẤN ĐỘ DƯƠNG' : 'INDIAN OCEAN'}</text>
            </g>
          </g>
        </svg>

        {/* Bottom Province Tactical Inspector Drawer */}
        <div className="absolute bottom-3 left-3 right-3 md:left-auto md:right-4 md:w-[410px] bg-[#0F1A2E]/95 border border-slate-700/80 rounded-xl p-3.5 shadow-2xl z-20">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FlagBadge nation={selectedNation} size="md" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-100 truncate">
                  {tLoc(selectedProv.name, lang)}
                </h3>
                <p className="text-xs text-slate-400 truncate">
                  {tLoc(selectedNation.name, lang)} · {formatPopulation(popTotalK, lang)} ·{' '}
                  {lang === 'vi' ? 'Địa hình' : 'Terrain'}: {getTerrainLabel(selectedProv.terrain, lang)}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-slate-400">GDP {lang === 'vi' ? 'Quốc gia' : 'Nation'}</div>
              <div className="text-xs font-mono-num font-bold text-amber-400">
                {formatMoney(selectedNation.gdp, currency, playerNation.exchangeRateVnd, lang)}
              </div>
            </div>
          </div>

          {/* Quick Data Strip */}
          <div className="grid grid-cols-3 gap-2 mt-2.5 pt-2.5 border-t border-slate-800 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">
                {lang === 'vi' ? 'Nông trại' : 'Farms'}
              </span>
              <span className="font-mono-num font-semibold text-emerald-400">
                {selectedProv.farms.length > 0
                  ? selectedProv.farms
                      .slice(0, 2)
                      .map((f) => tLoc(CROPS[f.cropId].name, lang))
                      .join(', ')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">
                {lang === 'vi' ? 'Khoáng sản' : 'Resources'}
              </span>
              <span className="font-mono-num font-semibold text-amber-300">
                {selectedProv.mines.length > 0
                  ? selectedProv.mines
                      .slice(0, 2)
                      .map((m) => tLoc(RESOURCES[m.resourceId].name, lang))
                      .join(', ')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">
                {lang === 'vi' ? 'Nhà máy' : 'Factories'}
              </span>
              <span className="font-mono-num font-semibold text-sky-300">
                {selectedProv.factories.length > 0
                  ? `${selectedProv.factories.reduce((s, f) => s + f.level, 0)} (${tLoc(
                      INDUSTRIES[selectedProv.factories[0].industryId].name,
                      lang,
                    ).replace('Nhà máy ', '')})`
                  : '0'}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => onOpen3D(selectedProv.id)}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Box className="w-4 h-4" />
              {tLoc(UI_TEXT.map.inspect3d, lang)}
            </button>
            {selectedProv.nationId === state.playerNationId && (
              <button
                type="button"
                onClick={() => onQuickBuild(selectedProv.id)}
                className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Building2 className="w-4 h-4" />
                {tLoc(UI_TEXT.map.buildHere, lang)}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
