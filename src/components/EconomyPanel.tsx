import React, { useState } from 'react';
import {
  ALL_GOOD_IDS,
  CROP_IDS,
  CROPS,
  getGoodName,
  INDUSTRIES,
  INDUSTRY_IDS,
  INFRASTRUCTURE,
  POWER_PLANTS,
  RESOURCES,
} from '../sim/catalog';
import {
  CropId,
  Currency,
  GoodId,
  IndustryId,
  InfraType,
  Language,
  PowerPlantType,
  ResourceId,
  WorldState,
} from '../sim/types';
import { formatMoney, tLoc, UI_TEXT } from '../sim/i18n';
import { getNationProvinces, getTotalStock } from '../sim/engine';

export type EconomySubTab = 'build' | 'agriculture' | 'mining' | 'industry' | 'market' | 'finance';

interface EconomyPanelProps {
  state: WorldState;
  lang: Language;
  currency: Currency;
  selectedProvinceId: string;
  initialSubTab?: EconomySubTab;
  onSelectProvince: (id: string) => void;
  onBuildFactory: (provinceId: string, industryId: IndustryId) => void;
  onBuildPower: (provinceId: string, plantType: PowerPlantType) => void;
  onBuildInfra: (provinceId: string, infraType: InfraType) => void;
  onExpandFarm: (provinceId: string, cropId: CropId, addKHa: number) => void;
  onExpandMine: (provinceId: string, resourceId: ResourceId) => void;
  onTradeMarket: (side: 'buy' | 'sell', goodId: GoodId, qty: number) => void;
  onBorrowDebt: (amount: number) => void;
  onRepayDebt: (amount: number) => void;
}

export const EconomyPanel: React.FC<EconomyPanelProps> = ({
  state,
  lang,
  currency,
  selectedProvinceId,
  initialSubTab = 'build',
  onSelectProvince,
  onBuildFactory,
  onBuildPower,
  onBuildInfra,
  onExpandFarm,
  onExpandMine,
  onTradeMarket,
  onBorrowDebt,
  onRepayDebt,
}) => {
  const [subTab, setSubTab] = useState<EconomySubTab>(initialSubTab);
  const [ledgerMode, setLedgerMode] = useState<'monthly' | 'annual'>('monthly');
  const [tradeQty, setTradeQty] = useState<number>(25);

  const player = state.nations[state.playerNationId];
  const vnProvinces = getNationProvinces(state, player.id);
  const activeProv =
    vnProvinces.find((p) => p.id === selectedProvinceId) ?? vnProvinces[0];

  const tabs: Array<{ id: EconomySubTab; label: string }> = [
    { id: 'build', label: tLoc(UI_TEXT.economyTabs.build, lang) },
    { id: 'agriculture', label: tLoc(UI_TEXT.economyTabs.agriculture, lang) },
    { id: 'mining', label: tLoc(UI_TEXT.economyTabs.mining, lang) },
    { id: 'industry', label: tLoc(UI_TEXT.economyTabs.industry, lang) },
    { id: 'market', label: tLoc(UI_TEXT.economyTabs.market, lang) },
    { id: 'finance', label: tLoc(UI_TEXT.economyTabs.finance, lang) },
  ];

  const matStock = getTotalStock(player, 'construction_materials');

  return (
    <div className="flex flex-col w-full h-full overflow-hidden">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1.5 px-4 py-2.5 bg-[#0D1729] border-b border-slate-800 overflow-x-auto shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === tab.id
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Province Selector Strip for Provincial Tabs */}
      {(subTab === 'build' || subTab === 'agriculture' || subTab === 'mining' || subTab === 'industry') && (
        <div className="flex items-center justify-between gap-3 px-4 py-2 bg-[#111A2B] border-b border-slate-800/90 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5">
            {vnProvinces.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProvince(p.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  activeProv.id === p.id
                    ? 'bg-slate-100 text-slate-950 font-semibold'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {tLoc(p.name, lang).split('&')[0].split('–')[0].trim()}
              </button>
            ))}
          </div>
          <div className="text-xs font-mono-num text-slate-300 whitespace-nowrap shrink-0">
            {lang === 'vi' ? 'VL Xây dựng' : 'Const. Mat'}:{' '}
            <span className="text-amber-400 font-bold">{matStock.toFixed(0)}</span>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* === BUILD TAB === */}
        {subTab === 'build' && (
          <>
            <section>
              <h3 className="text-sm font-bold text-slate-100 mb-2.5">
                {lang === 'vi'
                  ? `Xây dựng Nhà máy Công nghiệp tại ${tLoc(activeProv.name, lang)}`
                  : `Build Industrial Factories in ${tLoc(activeProv.name, lang)}`}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {INDUSTRY_IDS.map((indId) => {
                  const def = INDUSTRIES[indId];
                  const locked = Boolean(def.requiredTechId && !player.researchedTechs.includes(def.requiredTechId));
                  const existing = activeProv.factories.find((f) => f.industryId === indId);
                  const inputsStr = (Object.entries(def.inputs) as Array<[GoodId, number]>)
                    .map(([g, q]) => `${q} ${tLoc(getGoodName(g), lang)}`)
                    .join(' + ');

                  return (
                    <div
                      key={indId}
                      className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-100">{tLoc(def.name, lang)}</span>
                          <span className="text-xs font-mono-num text-amber-400">
                            {existing ? `Lv.${existing.level}` : 'Lv.0'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {inputsStr} → <span className="text-emerald-400 font-medium">{def.outputPerDay}/ngày</span>
                        </p>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-1.5">
                          {def.powerMW} MW · {def.laborUnskilled + def.laborTechnical + def.laborHighEd}k{' '}
                          {lang === 'vi' ? 'LĐ' : 'workers'} · {def.constructionMaterialsCost}{' '}
                          {lang === 'vi' ? 'VLXD' : 'Mat'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onBuildFactory(activeProv.id, indId)}
                        className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          locked
                            ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {locked
                          ? lang === 'vi'
                            ? 'Cần nghiên cứu Công nghệ'
                            : 'Requires Technology'
                          : `${existing ? (lang === 'vi' ? 'Nâng cấp' : 'Upgrade') : lang === 'vi' ? 'Xây mới' : 'Build'} · ${formatMoney(
                              def.buildCost,
                              currency,
                              player.exchangeRateVnd,
                              lang,
                            )}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-sm font-bold text-slate-100 mb-2.5">
                {lang === 'vi' ? 'Năng lượng & Nhà máy Điện' : 'Power Generation Plants'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {(Object.keys(POWER_PLANTS) as PowerPlantType[]).map((pt) => {
                  const def = POWER_PLANTS[pt];
                  const locked = Boolean(def.requiredTechId && !player.researchedTechs.includes(def.requiredTechId));
                  const count = activeProv.powerPlants.find((p) => p.type === pt)?.count ?? 0;
                  return (
                    <div key={pt} className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-100">{tLoc(def.name, lang)}</span>
                          <span className="text-xs font-mono-num text-emerald-400">+{def.capacityMW} MW</span>
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-1">
                          {lang === 'vi' ? 'Hiện có' : 'Built'}: {count} · {def.constructionMaterialsCost}{' '}
                          {lang === 'vi' ? 'VLXD' : 'Mat'}
                          {def.fuelInput
                            ? ` · ${def.fuelInput.perDay} ${tLoc(getGoodName(def.fuelInput.goodId), lang)}/d`
                            : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onBuildPower(activeProv.id, pt)}
                        className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold ${
                          locked
                            ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                            : 'bg-sky-600 hover:bg-sky-500 text-white'
                        }`}
                      >
                        {locked
                          ? lang === 'vi'
                            ? 'Cần Công nghệ Năng lượng'
                            : 'Requires Energy Tech'
                          : `${lang === 'vi' ? 'Xây dựng' : 'Build'} · ${formatMoney(
                              def.buildCost,
                              currency,
                              player.exchangeRateVnd,
                              lang,
                            )}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-sm font-bold text-slate-100 mb-2.5">
                {lang === 'vi' ? 'Hạ tầng Công cộng & Đô thị' : 'Public Infrastructure'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {(Object.keys(INFRASTRUCTURE) as InfraType[]).map((infId) => {
                  const def = INFRASTRUCTURE[infId];
                  const lv = activeProv.infrastructure[infId];
                  return (
                    <div key={infId} className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-100">{tLoc(def.name, lang)}</span>
                          <span className="text-xs font-mono-num text-amber-400">Lv.{lv}/10</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{tLoc(def.description, lang)}</p>
                      </div>
                      <button
                        type="button"
                        disabled={lv >= 10}
                        onClick={() => onBuildInfra(activeProv.id, infId)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-slate-700 text-xs font-semibold"
                      >
                        {lv >= 10
                          ? lang === 'vi'
                            ? 'Đạt tối đa'
                            : 'Max Level'
                          : `${lang === 'vi' ? 'Nâng cấp' : 'Upgrade'} · ${formatMoney(
                              def.buildCost,
                              currency,
                              player.exchangeRateVnd,
                              lang,
                            )}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* === AGRICULTURE TAB (9 Crops) === */}
        {subTab === 'agriculture' && (
          <div className="space-y-4">
            <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-200 font-semibold">
                {tLoc(activeProv.name, lang)} — {lang === 'vi' ? 'Quỹ đất nông nghiệp đã dùng' : 'Arable Land Used'}
              </span>
              <span className="font-mono-num text-emerald-400 font-bold">
                {activeProv.farms.reduce((s, f) => s + f.areaKHa, 0)} / {activeProv.arableLandKHa} nghìn ha
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {CROP_IDS.map((cropId) => {
                const def = CROPS[cropId];
                const plot = activeProv.farms.find((f) => f.cropId === cropId);
                const area = plot?.areaKHa ?? 0;
                const ideal = def.idealTerrains.includes(activeProv.terrain);

                return (
                  <div key={cropId} className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-100">{tLoc(def.name, lang)}</div>
                        <div className="text-[11px] text-slate-400">
                          {lang === 'vi' ? 'Chu kỳ' : 'Cycle'}: {def.growthDays}d ·{' '}
                          {ideal ? (
                            <span className="text-emerald-400">{lang === 'vi' ? 'Khí hậu rất hợp' : 'Ideal climate'}</span>
                          ) : (
                            <span>{lang === 'vi' ? 'Khí hậu trung bình' : 'Standard climate'}</span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono-num font-bold text-emerald-400">{area}k ha</span>
                    </div>

                    {plot && area > 0 && (
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>{lang === 'vi' ? 'Tiến độ vụ mùa' : 'Harvest Progress'}</span>
                          <span className="font-mono-num">
                            {Math.round(plot.growthProgress * 100)}% · x{plot.productivity.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, plot.growthProgress * 100)}%` }} />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={area < 20}
                        onClick={() => onExpandFarm(activeProv.id, cropId, -20)}
                        className="flex-1 min-h-[38px] rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200"
                      >
                        -20k ha
                      </button>
                      <button
                        type="button"
                        onClick={() => onExpandFarm(activeProv.id, cropId, 20)}
                        className="flex-1 min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                      >
                        +20k ha ($3.6M)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* === MINING TAB (9 Finite Resources) === */}
        {subTab === 'mining' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Mọi mỏ tài nguyên đều có trữ lượng hữu hạn và giảm dần theo sản lượng khai thác mỗi ngày.'
                : 'Every mineral deposit has finite reserves that deplete strictly according to daily extraction.'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeProv.mines.length === 0 ? (
                <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-6 text-sm text-slate-400 col-span-full">
                  {lang === 'vi'
                    ? 'Tỉnh này không có mỏ khoáng sản lớn. Hãy chọn Hải Phòng – Quảng Ninh, Tây Nguyên, Đà Nẵng hoặc Đông Nam Bộ.'
                    : 'No major mineral deposits in this province. Inspect Quang Ninh, Central Highlands, Da Nang, or Southeast.'}
                </div>
              ) : (
                activeProv.mines.map((site) => {
                  const def = RESOURCES[site.resourceId];
                  const pct = Math.round((site.reserves / Math.max(1, site.initialReserves)) * 100);
                  return (
                    <div key={site.resourceId} className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-100">{tLoc(def.name, lang)}</div>
                          <div className="text-xs text-slate-400 font-mono-num">
                            {lang === 'vi' ? 'Cấp mỏ' : 'Mine Lv'}.{site.level} · +{site.lastExtracted.toFixed(1)}/
                            {lang === 'vi' ? 'ngày' : 'day'}
                          </div>
                        </div>
                        <div className="text-right font-mono-num">
                          <div className="text-xs font-bold text-amber-400">{Math.round(site.reserves).toLocaleString()}</div>
                          <div className="text-[11px] text-slate-400">{pct}% {lang === 'vi' ? 'trữ lượng' : 'reserves'}</div>
                        </div>
                      </div>
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => onExpandMine(activeProv.id, site.resourceId)}
                        className="w-full min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                      >
                        {lang === 'vi' ? 'Mở rộng mỏ' : 'Expand Mine'} ·{' '}
                        {formatMoney(def.buildCost, currency, player.exchangeRateVnd, lang)} ({def.constructionMaterialsCost}{' '}
                        {lang === 'vi' ? 'VLXD' : 'Mat'})
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* === INDUSTRY & SUPPLY CHAIN TAB === */}
        {subTab === 'industry' && (
          <div className="space-y-3">
            <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 text-xs text-slate-300">
              {lang === 'vi'
                ? 'Chuỗi sản xuất nghiêm ngặt: Quặng sắt + Than → Thép → Cơ khí → Ô tô. Nhà máy sẽ ngừng sản xuất (0%) nếu thiếu nguyên liệu đầu vào, điện, nước hoặc lao động.'
                : 'Strict supply chains: Iron Ore + Coal → Steel → Machinery → Automobiles. Factories halt if raw inputs, power, water, or workers are missing.'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeProv.factories.length === 0 ? (
                <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-6 text-sm text-slate-400 col-span-full">
                  {lang === 'vi' ? 'Chưa có nhà máy nào tại tỉnh này. Chuyển sang mục Xây dựng để khởi công.' : 'No factories built here yet. Open Construction to build one.'}
                </div>
              ) : (
                activeProv.factories.map((fac) => {
                  const def = INDUSTRIES[fac.industryId];
                  const shortageLabel =
                    fac.shortageReason === 'input'
                      ? lang === 'vi'
                        ? 'Thiếu nguyên liệu đầu vào'
                        : 'Missing raw inputs'
                      : fac.shortageReason === 'power'
                        ? lang === 'vi'
                          ? 'Thiếu điện lưới'
                          : 'Power shortage'
                        : fac.shortageReason === 'water'
                          ? lang === 'vi'
                            ? 'Thiếu nguồn nước'
                            : 'Water shortage'
                          : fac.shortageReason === 'labor'
                            ? lang === 'vi'
                              ? 'Thiếu nhân lực trình độ'
                              : 'Labor shortage'
                            : lang === 'vi'
                              ? 'Vận hành ổn định'
                              : 'Operating normally';

                  return (
                    <div key={fac.id} className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-100">
                          {tLoc(def.name, lang)} (Lv.{fac.level})
                        </span>
                        <span
                          className={`text-xs font-mono-num font-bold ${
                            fac.operatingRatio < 0.6 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {Math.round(fac.operatingRatio * 100)}%
                        </span>
                      </div>
                      <div className={`text-xs ${fac.shortageReason ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {shortageLabel}
                      </div>
                      <div className="text-xs text-slate-400 font-mono-num flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          {lang === 'vi' ? 'Sản lượng/ngày' : 'Daily Output'}: {fac.lastDailyOutput.toFixed(2)}
                        </span>
                        <span>
                          {lang === 'vi' ? 'Điện' : 'Power'}: {def.powerMW * fac.level} MW
                        </span>
                        <span>
                          {lang === 'vi' ? 'Lợi nhuận tháng' : 'Mo. Profit'}:{' '}
                          <span className={fac.lastMonthlyProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {formatMoney(fac.lastMonthlyProfit, currency, player.exchangeRateVnd, lang)}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* === WAREHOUSE & GLOBAL MARKET TAB (27 Goods) === */}
        {subTab === 'market' && (
          <div className="space-y-3">
            <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                {lang === 'vi'
                  ? 'Thị trường Quốc tế: Giá biến động theo cung – cầu – tồn kho – vận tải.'
                  : 'International Market: Prices fluctuate dynamically by supply, demand, stock & logistics.'}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400">{lang === 'vi' ? 'Khối lượng lệnh' : 'Order Qty'}:</span>
                {[10, 25, 50, 100].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setTradeQty(q)}
                    className={`px-2.5 py-1 min-h-[34px] rounded text-xs font-mono-num font-semibold ${
                      tradeQty === q ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#111A2B] border border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0D1729] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">{lang === 'vi' ? 'Hàng hóa' : 'Commodity'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{lang === 'vi' ? 'Kho QG / DN' : 'Nat / Ent Stock'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{lang === 'vi' ? 'Giá quốc tế' : 'Global Price'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{lang === 'vi' ? 'Giao dịch' : 'Trade'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ALL_GOOD_IDS.map((g) => {
                    const natStock = player.nationalWarehouse[g] ?? 0;
                    const entStock = player.enterpriseWarehouse[g] ?? 0;
                    const price = state.market.prices[g];
                    const hist = state.market.priceHistory[g];
                    const prevPrice = hist.length >= 2 ? hist[hist.length - 2] : price;
                    const deltaPct = prevPrice > 0 ? ((price - prevPrice) / prevPrice) * 100 : 0;

                    return (
                      <tr key={g} className="hover:bg-slate-800/35">
                        <td className="py-2.5 px-3 font-medium text-slate-100 whitespace-nowrap">
                          {tLoc(getGoodName(g), lang)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-slate-300 whitespace-nowrap">
                          {Math.round(natStock)} / {Math.round(entStock)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                          <span className="text-slate-100 font-semibold">${price.toFixed(2)}M</span>{' '}
                          <span className={deltaPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                            {deltaPct >= 0 ? '▲' : '▼'}
                            {Math.abs(deltaPct).toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onTradeMarket('buy', g, tradeQty)}
                              className="px-2.5 py-1.5 min-h-[34px] rounded bg-sky-600/80 hover:bg-sky-500 text-white font-semibold"
                            >
                              {lang === 'vi' ? 'Nhập' : 'Buy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onTradeMarket('sell', g, tradeQty)}
                              className="px-2.5 py-1.5 min-h-[34px] rounded bg-emerald-600/80 hover:bg-emerald-500 text-white font-semibold"
                            >
                              {lang === 'vi' ? 'Xuất' : 'Sell'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === FINANCE TAB (Monthly & Annual Ledger + Debt) === */}
        {subTab === 'finance' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Nợ công hiện tại' : 'Current Public Debt'}</div>
                <div className="text-xl font-mono-num font-bold text-rose-400 mt-1">
                  {formatMoney(player.debt, currency, player.exchangeRateVnd, lang)}
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono-num">
                  {lang === 'vi' ? 'Tỷ lệ Nợ / GDP' : 'Debt / GDP'}: {((player.debt / Math.max(1, player.gdp)) * 100).toFixed(1)}%
                </div>
              </div>

              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Lãi suất & Tỷ giá' : 'Interest & FX Rate'}</div>
                <div className="text-xl font-mono-num font-bold text-amber-400 mt-1">
                  {player.taxes.interestRate.toFixed(1)}% / {lang === 'vi' ? 'năm' : 'yr'}
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono-num">
                  1 USD ≈ {player.exchangeRateVnd.toLocaleString()} VND
                </div>
              </div>

              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 flex flex-col justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onBorrowDebt(150)}
                  className="w-full min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                >
                  {lang === 'vi' ? 'Phát hành Trái phiếu (+$150M)' : 'Issue Sovereign Bond (+$150M)'}
                </button>
                <button
                  type="button"
                  onClick={() => onRepayDebt(100)}
                  className="w-full min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                >
                  {lang === 'vi' ? 'Trả bớt Nợ công ($100M)' : 'Repay Public Debt ($100M)'}
                </button>
              </div>
            </div>

            {/* Ledger Mode Toggle */}
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100">
                {lang === 'vi' ? 'Bảng Thống kê Thu – Chi Ngân sách' : 'Fiscal Revenue & Expense Ledger'}
              </h3>
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setLedgerMode('monthly')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    ledgerMode === 'monthly' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {lang === 'vi' ? 'Theo Tháng' : 'Monthly'}
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerMode('annual')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    ledgerMode === 'annual' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {lang === 'vi' ? 'Theo Năm' : 'Annual'}
                </button>
              </div>
            </div>

            <div className="bg-[#111A2B] border border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0D1729] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">{lang === 'vi' ? 'Kỳ' : 'Period'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Thuế TN' : 'Income'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Thuế DN' : 'Corp'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'VAT & XNK' : 'VAT & Tariff'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Tổng Chi' : 'Total Exp'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Cân đối' : 'Net'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-num">
                  {(ledgerMode === 'monthly' ? [...player.monthlyHistory].reverse() : [...player.annualHistory].reverse()).map(
                    (row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 text-slate-200">
                          {ledgerMode === 'monthly' ? `${row.month}/${row.year}` : `${row.year}`}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {formatMoney(row.incomeTaxRev, currency, player.exchangeRateVnd, lang)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {formatMoney(row.corporateTaxRev, currency, player.exchangeRateVnd, lang)}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {formatMoney(row.vatRev + row.tariffRev, currency, player.exchangeRateVnd, lang)}
                        </td>
                        <td className="py-2 px-3 text-right text-rose-300">
                          {formatMoney(row.totalExpense, currency, player.exchangeRateVnd, lang)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-bold ${
                            row.netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {row.netBalance >= 0 ? '+' : ''}
                          {formatMoney(row.netBalance, currency, player.exchangeRateVnd, lang)}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
