import React from 'react';
import { Check, Handshake, X } from 'lucide-react';
import { Currency, Language, WorldState } from '../sim/types';
import {
  formatMoney,
  formatPopulation,
  getAiStrategyLabel,
  getDiplomaticLabel,
  getDiplomaticStatus,
  tLoc,
} from '../sim/i18n';
import { getNationPopulation } from '../sim/engine';
import { getGoodName } from '../sim/catalog';
import { FlagBadge } from './FlagBadge';

interface DiplomacyPanelProps {
  state: WorldState;
  lang: Language;
  currency: Currency;
  onDiplomaticAction: (targetNationId: string, action: 'improve_ties' | 'sign_trade_pact' | 'request_fdi') => void;
  onRespondOffer: (offerId: string, accept: boolean) => void;
}

export const DiplomacyPanel: React.FC<DiplomacyPanelProps> = ({
  state,
  lang,
  currency,
  onDiplomaticAction,
  onRespondOffer,
}) => {
  const player = state.nations[state.playerNationId];
  const rankedNations = Object.values(state.nations).sort((a, b) => b.gdp - a.gdp);
  const aiNations = rankedNations.filter((n) => !n.isPlayer);

  return (
    <div className="w-full h-full overflow-y-auto p-4 sm:p-5 space-y-5">
      {/* Incoming AI Trade & FDI Proposals */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <Handshake className="w-4 h-4 text-amber-400" />
          {lang === 'vi'
            ? `Đề nghị Thương mại & Đầu tư FDI từ các Quốc gia AI (${state.tradeOffers.length})`
            : `Incoming AI Trade & FDI Proposals (${state.tradeOffers.length})`}
        </h2>

        {state.tradeOffers.length === 0 ? (
          <div className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 text-xs text-slate-400">
            {lang === 'vi'
              ? 'Hiện chưa có đề nghị mới. Hãy cải thiện quan hệ ngoại giao để thu hút FDI và hợp đồng xuất khẩu.'
              : 'No active trade offers. Improve bilateral ties to attract FDI and export contracts.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.tradeOffers.map((offer) => {
              const partner = state.nations[offer.fromNationId];
              if (!partner) return null;
              return (
                <div key={offer.id} className="bg-[#111A2B] border border-amber-500/35 rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <FlagBadge nation={partner} size="md" />
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-100">
                        {tLoc(partner.name, lang)} ·{' '}
                        <span className="text-amber-400 text-xs font-mono-num">
                          {offer.type === 'fdi_investment'
                            ? `FDI ${formatMoney(offer.investmentAmount ?? 0, currency, player.exchangeRateVnd, lang)}`
                            : `${offer.quantity} ${offer.goodId ? tLoc(getGoodName(offer.goodId), lang) : ''}`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{tLoc(offer.message, lang)}</p>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {lang === 'vi' ? 'Hạn chót' : 'Expires'}: {offer.expiresMonth}/{offer.expiresYear}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRespondOffer(offer.id, true)}
                      className="flex-1 min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {lang === 'vi' ? 'Chấp nhận' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondOffer(offer.id, false)}
                      className="flex-1 min-h-[38px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      {lang === 'vi' ? 'Từ chối' : 'Decline'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* World Power GDP Ranking */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-100">
          {lang === 'vi' ? 'Bảng Xếp hạng 10 Quốc gia Thế giới (GDP Thực)' : 'World Power GDP Rankings (10 Nations)'}
        </h2>
        <div className="bg-[#111A2B] border border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0D1729] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">{lang === 'vi' ? 'Quốc gia' : 'Nation'}</th>
                <th className="py-2.5 px-3 text-right">GDP</th>
                <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Ngân sách' : 'Treasury'}</th>
                <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Dân số' : 'Population'}</th>
                <th className="py-2.5 px-3 text-right">{lang === 'vi' ? 'Công nghệ' : 'Techs'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rankedNations.map((n, idx) => {
                const pop = getNationPopulation(state, n.id);
                return (
                  <tr key={n.id} className={n.isPlayer ? 'bg-amber-500/10' : ''}>
                    <td className="py-2.5 px-3 font-mono-num font-bold text-amber-400">#{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <FlagBadge nation={n} size="sm" />
                        <span className={`font-semibold ${n.isPlayer ? 'text-amber-300' : 'text-slate-100'}`}>
                          {tLoc(n.name, lang)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-100">
                      {formatMoney(n.gdp, currency, player.exchangeRateVnd, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-300">
                      {formatMoney(n.treasury, currency, player.exchangeRateVnd, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-300">
                      {formatPopulation(pop.total, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-sky-400">
                      {n.researchedTechs.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bilateral Relations with 9 AI Nations (-100 to +100) */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-slate-100">
          {lang === 'vi' ? 'Quan hệ Ngoại giao với 9 Quốc gia AI (-100 đến +100)' : 'Bilateral Relations with 9 AI Nations (-100 to +100)'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {aiNations.map((ai) => {
            const rel = Math.round(player.relations[ai.id] ?? 0);
            const status = getDiplomaticStatus(rel);
            const treaty = player.treaties[ai.id] ?? { tradePact: false, fdiPact: false };
            const relPct = ((rel + 100) / 200) * 100;
            const statusColor =
              status === 'friendly'
                ? 'text-emerald-400'
                : status === 'cooperative'
                  ? 'text-sky-400'
                  : status === 'neutral'
                    ? 'text-slate-300'
                    : status === 'tense'
                      ? 'text-amber-400'
                      : 'text-rose-400';

            return (
              <div key={ai.id} className="bg-[#111A2B] border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FlagBadge nation={ai} size="md" />
                    <div>
                      <div className="text-sm font-bold text-slate-100">{tLoc(ai.name, lang)}</div>
                      <div className="text-[11px] text-slate-400">
                        {lang === 'vi' ? 'Chiến lược' : 'Strategy'}: {getAiStrategyLabel(ai.aiStrategy, lang)}
                        {treaty.tradePact ? ` · ${lang === 'vi' ? 'Đã ký FTA' : 'Trade Pact'}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className={`text-sm font-bold ${statusColor}`}>{rel > 0 ? `+${rel}` : rel}</div>
                    <div className={`text-[11px] ${statusColor}`}>{getDiplomaticLabel(status, lang)}</div>
                  </div>
                </div>

                {/* Relation bar -100..+100 */}
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${rel >= 25 ? 'bg-emerald-500' : rel >= -10 ? 'bg-amber-500' : 'bg-rose-500'}`}
                    style={{ width: `${relPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDiplomaticAction(ai.id, 'improve_ties')}
                    className="min-h-[36px] px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold truncate"
                  >
                    {lang === 'vi' ? 'Hội đàm' : 'Summit'} ({formatMoney(12, currency, player.exchangeRateVnd, lang)})
                  </button>
                  <button
                    type="button"
                    disabled={treaty.tradePact}
                    onClick={() => onDiplomaticAction(ai.id, 'sign_trade_pact')}
                    className="min-h-[36px] px-2 py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 disabled:opacity-40 text-white text-[11px] font-semibold"
                  >
                    {treaty.tradePact
                      ? lang === 'vi'
                        ? 'Đã ký FTA'
                        : 'Signed'
                      : lang === 'vi'
                        ? 'Ký FTA (+25)'
                        : 'Trade Pact'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDiplomaticAction(ai.id, 'request_fdi')}
                    className="min-h-[36px] px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold"
                  >
                    {lang === 'vi' ? 'Kêu gọi FDI' : 'Attract FDI'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
