import React, { useState } from 'react';
import {
  MINISTER_POOL,
  MINISTRIES,
  MINISTRY_IDS,
  POLICIES,
  TECH_BRANCH_IDS,
  TECH_TREE,
} from '../sim/catalog';
import { Currency, Language, MinistryId, TaxConfig, TechBranchId, WorldState } from '../sim/types';
import { formatMoney, formatPopulation, tLoc, UI_TEXT } from '../sim/i18n';
import { getNationPopulation, getNationProvinces } from '../sim/engine';

type GovSubTab = 'ministries' | 'policies' | 'population' | 'tech';

interface GovernmentPanelProps {
  state: WorldState;
  lang: Language;
  currency: Currency;
  onUpdateMinistry: (ministryId: MinistryId, patch: { ministerId?: string; budgetAllocation?: number }) => void;
  onUpdateTaxes: (patch: Partial<TaxConfig>) => void;
  onTogglePolicy: (policyId: string) => void;
  onStartResearch: (techId: string) => void;
}

const BRANCH_NAMES: Record<TechBranchId, { vi: string; en: string }> = {
  agriculture: { vi: '1. Nông nghiệp', en: '1. Agriculture' },
  industry: { vi: '2. Công nghiệp', en: '2. Industry' },
  energy: { vi: '3. Năng lượng', en: '3. Energy' },
  healthcare: { vi: '4. Y tế', en: '4. Healthcare' },
  transport: { vi: '5. Giao thông', en: '5. Transport' },
  digital: { vi: '6. Công nghệ số', en: '6. Digital Tech' },
};

export const GovernmentPanel: React.FC<GovernmentPanelProps> = ({
  state,
  lang,
  currency,
  onUpdateMinistry,
  onUpdateTaxes,
  onTogglePolicy,
  onStartResearch,
}) => {
  const [subTab, setSubTab] = useState<GovSubTab>('ministries');
  const player = state.nations[state.playerNationId];
  const pop = getNationPopulation(state, player.id);
  const provs = getNationProvinces(state, player.id);

  const tabs: Array<{ id: GovSubTab; label: string }> = [
    { id: 'ministries', label: tLoc(UI_TEXT.govTabs.ministries, lang) },
    { id: 'policies', label: tLoc(UI_TEXT.govTabs.policies, lang) },
    { id: 'population', label: tLoc(UI_TEXT.govTabs.population, lang) },
    { id: 'tech', label: tLoc(UI_TEXT.govTabs.tech, lang) },
  ];

  return (
    <div className="flex flex-col w-full h-full overflow-hidden">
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

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* === 10 MINISTRIES === */}
        {subTab === 'ministries' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MINISTRY_IDS.map((mId) => {
              const mDef = MINISTRIES[mId];
              const mState = player.ministries[mId];
              const candidates = MINISTER_POOL.filter((c) => c.ministryId === mId);
              const current = candidates.find((c) => c.id === mState.ministerId) ?? candidates[0];

              return (
                <div key={mId} className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-100">{tLoc(mDef.name, lang)}</h3>
                      <span className="text-xs font-mono-num text-amber-400 font-semibold">
                        {formatMoney(mState.budgetAllocation, currency, player.exchangeRateVnd, lang)}/{lang === 'vi' ? 'th' : 'mo'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{tLoc(mDef.shortDesc, lang)}</p>
                  </div>

                  {/* Appoint / Replace Minister */}
                  <div className="space-y-1.5">
                    <label htmlFor={`min-${mId}`} className="text-[11px] font-medium text-slate-400 block">
                      {lang === 'vi' ? 'Bộ trưởng đương nhiệm' : 'Appointed Minister'}
                    </label>
                    <select
                      id={`min-${mId}`}
                      value={mState.ministerId}
                      onChange={(e) => onUpdateMinistry(mId, { ministerId: e.target.value })}
                      className="w-full min-h-[38px] rounded-lg bg-[#0B1220] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    >
                      {candidates.map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {cand.name} (★{cand.competence}/10)
                        </option>
                      ))}
                    </select>
                    {current && (
                      <div className="text-[11px] flex flex-col gap-0.5 pt-1">
                        <span className="text-emerald-400">+ {tLoc(current.bonusLabel, lang)}</span>
                        <span className="text-rose-400">- {tLoc(current.tradeoffLabel, lang)}</span>
                      </div>
                    )}
                  </div>

                  {/* Budget Allocation Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>{lang === 'vi' ? 'Phân bổ ngân sách tháng' : 'Monthly Budget Allocation'}</span>
                      <span className="font-mono-num">${mState.budgetAllocation}M</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={60}
                      step={2}
                      value={mState.budgetAllocation}
                      aria-label={`${tLoc(mDef.name, lang)} budget`}
                      onChange={(e) => onUpdateMinistry(mId, { budgetAllocation: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* === TAXES & POLICIES === */}
        {subTab === 'policies' && (
          <>
            <section className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-100">
                {lang === 'vi' ? 'Điều chỉnh Thuế, Lãi suất & Trợ cấp Doanh nghiệp' : 'Tax Rates, Interest Rate & Subsidies'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(
                  [
                    ['incomeTax', lang === 'vi' ? 'Thuế Thu nhập' : 'Income Tax', 5, 45],
                    ['corporateTax', lang === 'vi' ? 'Thuế Doanh nghiệp' : 'Corporate Tax', 5, 50],
                    ['vatTax', lang === 'vi' ? 'Thuế Tiêu dùng (VAT)' : 'Consumption Tax (VAT)', 0, 25],
                    ['tariffRate', lang === 'vi' ? 'Thuế Xuất Nhập khẩu' : 'Import/Export Tariffs', 0, 40],
                    ['interestRate', lang === 'vi' ? 'Lãi suất Cơ bản' : 'Central Interest Rate', 1, 25],
                    ['subsidyRate', lang === 'vi' ? 'Trợ cấp Doanh nghiệp' : 'Enterprise Subsidies', 0, 30],
                  ] as Array<[keyof TaxConfig, string, number, number]>
                ).map(([key, label, min, max]) => (
                  <div key={key} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">{label}</span>
                      <span className="font-mono-num font-bold text-amber-400">{player.taxes[key]}%</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={0.5}
                      value={player.taxes[key]}
                      aria-label={label}
                      onChange={(e) => onUpdateTaxes({ [key]: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-100">
                {lang === 'vi'
                  ? 'Chính sách Quốc gia (Mỗi chính sách đều có lợi ích và đánh đổi)'
                  : 'National Policies (Every policy carries positive & negative trade-offs)'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {POLICIES.map((pol) => {
                  const active = player.activePolicies.includes(pol.id);
                  return (
                    <div
                      key={pol.id}
                      className={`border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors ${
                        active
                          ? 'bg-amber-950/20 border-amber-500/60'
                          : 'bg-[#111A2B] border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-100">{tLoc(pol.name, lang)}</span>
                          <span className="text-xs font-mono-num text-slate-400 shrink-0">
                            ${pol.monthlyCost}M/{lang === 'vi' ? 'th' : 'mo'}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-xs">
                          <div className="text-emerald-400">+ {tLoc(pol.positiveEffect, lang)}</div>
                          <div className="text-rose-400">- {tLoc(pol.negativeEffect, lang)}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTogglePolicy(pol.id)}
                        className={`w-full min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-rose-600/80 hover:bg-rose-500 text-white'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {active
                          ? lang === 'vi'
                            ? 'Bãi bỏ Chính sách'
                            : 'Repeal Policy'
                          : lang === 'vi'
                            ? 'Ban hành Chính sách'
                            : 'Enact Policy'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* === POPULATION & LABOR === */}
        {subTab === 'population' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Tổng Dân số' : 'Total Population'}</div>
                <div className="text-xl font-mono-num font-bold text-white mt-1">{formatPopulation(pop.total, lang)}</div>
                <div className="text-[11px] text-slate-400 mt-1 font-mono-num">
                  {lang === 'vi' ? 'Trẻ em' : 'Youth'}: {formatPopulation(pop.children, lang)} ·{' '}
                  {lang === 'vi' ? 'Cao tuổi' : 'Elderly'}: {formatPopulation(pop.elderly, lang)}
                </div>
              </div>
              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Lực lượng Lao động' : 'Workforce'}</div>
                <div className="text-xl font-mono-num font-bold text-emerald-400 mt-1">
                  {formatPopulation(pop.working, lang)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 font-mono-num">
                  {lang === 'vi' ? 'Có việc' : 'Employed'}: {formatPopulation(pop.employed, lang)}
                </div>
              </div>
              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Cơ cấu Trình độ' : 'Labor Skill Tiers'}</div>
                <div className="text-xs font-mono-num text-slate-200 mt-1.5 space-y-0.5">
                  <div>{lang === 'vi' ? 'Phổ thông' : 'Unskilled'}: {formatPopulation(pop.unskilled, lang)}</div>
                  <div className="text-sky-400">{lang === 'vi' ? 'Kỹ thuật' : 'Technical'}: {formatPopulation(pop.technical, lang)}</div>
                  <div className="text-amber-400">{lang === 'vi' ? 'Trình độ cao' : 'High-Ed'}: {formatPopulation(pop.highEd, lang)}</div>
                </div>
              </div>
              <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-3.5">
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Chất lượng Sống & R&D' : 'QoL & Scientists'}</div>
                <div className="text-xl font-mono-num font-bold text-amber-400 mt-1">{player.qualityOfLife.toFixed(1)}/100</div>
                <div className="text-[11px] text-slate-400 mt-1 font-mono-num">
                  {pop.scientists}k {lang === 'vi' ? 'nhà khoa học' : 'scientists'} · {pop.researchCenters} R&D
                </div>
              </div>
            </div>

            <div className="bg-[#111A2B] border border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0D1729] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">{lang === 'vi' ? 'Vùng / Tỉnh' : 'Province'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Dân số' : 'Pop'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Giáo dục' : 'Edu'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Y tế' : 'Health'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Nhà ở' : 'Housing'}</th>
                    <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Ô nhiễm' : 'Pollution'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-num">
                  {provs.map((p) => {
                    const tot = p.population.children + p.population.working + p.population.elderly;
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-sans font-medium text-slate-100">{tLoc(p.name, lang)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-200">{formatPopulation(tot, lang)}</td>
                        <td className="py-2.5 px-3 text-right text-sky-400">{p.population.educationIndex.toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-400">{p.population.healthIndex.toFixed(0)}</td>
                        <td className="py-2.5 px-3 text-right text-amber-300">{p.population.housingIndex.toFixed(0)}</td>
                        <td className={`py-2.5 px-3 text-right ${p.pollution > 45 ? 'text-rose-400' : 'text-slate-300'}`}>
                          {p.pollution.toFixed(0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === 6-BRANCH TECH TREE === */}
        {subTab === 'tech' && (
          <div className="space-y-4">
            <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400">{lang === 'vi' ? 'Năng lực Nghiên cứu Quốc gia' : 'National Research Capacity'}</div>
                <div className="text-sm font-bold text-white mt-0.5 font-mono-num">
                  {pop.scientists}k {lang === 'vi' ? 'Nhà khoa học' : 'Scientists'} · {pop.researchCenters}{' '}
                  {lang === 'vi' ? 'Trung tâm R&D' : 'Research Centers'} · {player.researchedTechs.length}/{TECH_TREE.length}{' '}
                  {lang === 'vi' ? 'Công nghệ' : 'Techs'}
                </div>
              </div>
              {player.currentResearch && (() => {
                const node = TECH_TREE.find((t) => t.id === player.currentResearch!.techId);
                if (!node) return null;
                const pct = Math.min(100, Math.round((player.currentResearch!.progressDays / node.researchDays) * 100));
                return (
                  <div className="min-w-[220px]">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-amber-400 font-semibold">{tLoc(node.name, lang)}</span>
                      <span className="font-mono-num text-slate-200">{pct}%</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="space-y-4">
              {TECH_BRANCH_IDS.map((branch) => {
                const nodes = TECH_TREE.filter((t) => t.branch === branch);
                return (
                  <div key={branch} className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-300">{tLoc(BRANCH_NAMES[branch], lang)}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {nodes.map((node) => {
                        const done = player.researchedTechs.includes(node.id);
                        const researching = player.currentResearch?.techId === node.id;
                        const prereqMet = !node.prerequisiteId || player.researchedTechs.includes(node.prerequisiteId);
                        return (
                          <div
                            key={node.id}
                            className={`border rounded-xl p-3.5 flex flex-col justify-between gap-2.5 ${
                              done
                                ? 'bg-emerald-950/25 border-emerald-700/60'
                                : researching
                                  ? 'bg-amber-950/25 border-amber-500/70'
                                  : 'bg-[#111A2B] border-slate-800'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-100">{tLoc(node.name, lang)}</span>
                                <span className="text-[11px] font-mono-num text-slate-400">T{node.tier}</span>
                              </div>
                              <p className="text-xs text-slate-400 mt-1">{tLoc(node.description, lang)}</p>
                              <div className="text-[11px] font-mono-num text-slate-400 mt-1.5">
                                {formatMoney(node.costBudget, currency, player.exchangeRateVnd, lang)} · {node.researchDays}d ·{' '}
                                {node.requiredScientists}k {lang === 'vi' ? 'NKH' : 'Sci'}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={done || researching || !prereqMet}
                              onClick={() => onStartResearch(node.id)}
                              className={`w-full min-h-[38px] rounded-lg text-xs font-semibold ${
                                done
                                  ? 'bg-emerald-700/40 text-emerald-200 cursor-default'
                                  : researching
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 cursor-default'
                                    : prereqMet
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-800/50 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {done
                                ? lang === 'vi'
                                  ? 'Đã hoàn thành'
                                  : 'Completed'
                                : researching
                                  ? lang === 'vi'
                                    ? 'Đang nghiên cứu...'
                                    : 'Researching...'
                                  : prereqMet
                                    ? lang === 'vi'
                                      ? 'Bắt đầu Nghiên cứu'
                                      : 'Start Research'
                                    : lang === 'vi'
                                      ? 'Cần cấp trước'
                                      : 'Locked'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
