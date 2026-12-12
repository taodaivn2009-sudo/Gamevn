import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Globe,
  Landmark,
  LayoutDashboard,
  Map as MapIcon,
  Pause,
  Play,
  Save,
  TrendingUp,
} from 'lucide-react';
import {
  advanceSimulationHours,
  buildFactory,
  buildInfrastructure,
  buildPowerPlant,
  expandFarm,
  expandMine,
  getNationPopulation,
  repaySovereignDebt,
  resolveActiveEvent,
  respondToTradeOffer,
  sendDiplomaticAction,
  startResearch,
  takeSovereignLoan,
  togglePolicy,
  tradeOnGlobalMarket,
  updateMinistry,
  updateTaxPolicy,
} from './sim/engine';
import { createInitialWorldState } from './sim/worldSeed';
import {
  AUTOSAVE_SLOT_ID,
  deleteSaveSlot,
  listSaveSlots,
  loadGameFromSlot,
  saveGameToSlot,
  validateAndDeserializeEnvelope,
} from './sim/saveSystem';
import { formatMoney, formatPopulation, tLoc, UI_TEXT } from './sim/i18n';
import {
  CropId,
  Currency,
  GoodId,
  IndustryId,
  InfraType,
  Language,
  MinistryId,
  PowerPlantType,
  ResourceId,
  SaveSlotSummary,
  SimSpeed,
  TaxConfig,
  WorldState,
} from './sim/types';
import { TitleScreen } from './components/TitleScreen';
import { FlagBadge } from './components/FlagBadge';
import { WorldMap2D } from './components/WorldMap2D';
import { ProvinceView3D } from './components/ProvinceView3D';
import { OverviewPanel } from './components/OverviewPanel';
import { EconomyPanel, EconomySubTab } from './components/EconomyPanel';
import { GovernmentPanel } from './components/GovernmentPanel';
import { DiplomacyPanel } from './components/DiplomacyPanel';
import { ConfirmDialog, EventModal, SavesAndUnityModal } from './components/Modals';

type MainTab = 'overview' | 'map' | 'economy' | 'government' | 'international';

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [screen, setScreen] = useState<'title' | 'playing'>(autostart ? 'playing' : 'title');
  const [lang, setLang] = useState<Language>('vi');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [world, setWorld] = useState<WorldState>(() => createInitialWorldState());
  const [activeTab, setActiveTab] = useState<MainTab>('map');
  const [mapMode, setMapMode] = useState<'2d' | '3d'>('2d');
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>('vn_hanoi');
  const [economyInitialTab, setEconomyInitialTab] = useState<EconomySubTab>('build');
  const [showSavesModal, setShowSavesModal] = useState<boolean>(false);
  const [saveSlots, setSaveSlots] = useState<Array<SaveSlotSummary | null>>(() => listSaveSlots());
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Mirror state to document.body.dataset.state for accessibility & testing
  useEffect(() => {
    document.body.dataset.state = screen === 'title' ? 'title' : world.speed === 0 ? 'paused' : 'playing';
  }, [screen, world.speed]);

  const refreshSlots = useCallback(() => {
    setSaveSlots(listSaveSlots());
  }, []);

  // Scheduled Simulation Loop (never runs full monthly economy per frame!)
  useEffect(() => {
    if (screen !== 'playing' || world.speed === 0 || world.activeEvent) return;
    const intervalMs = world.speed === 4 ? 180 : world.speed === 2 ? 360 : 720;
    const hoursPerTick = world.speed === 4 ? 24 : world.speed === 2 ? 12 : 6;

    const timer = window.setInterval(() => {
      setWorld((prev) => {
        if (prev.speed === 0 || prev.activeEvent) return prev;
        const { state: next, didYearPass } = advanceSimulationHours(prev, hoursPerTick);
        if (didYearPass) {
          saveGameToSlot(next, AUTOSAVE_SLOT_ID);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [screen, world.speed, world.activeEvent]);

  const latestSave = useMemo(() => {
    const valid = saveSlots.filter((s): s is SaveSlotSummary => Boolean(s && !s.corrupted));
    if (valid.length === 0) return null;
    return valid.sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
  }, [saveSlots]);

  const handleStartNew = useCallback(() => {
    const fresh = createInitialWorldState();
    setWorld(fresh);
    setSelectedProvinceId('vn_hanoi');
    setMapMode('2d');
    setActiveTab('map');
    setScreen('playing');
    saveGameToSlot(fresh, AUTOSAVE_SLOT_ID);
    refreshSlots();
  }, [refreshSlots]);

  const handleContinueLatest = useCallback(() => {
    if (!latestSave) return;
    const res = loadGameFromSlot(latestSave.slotId);
    if (res.ok) {
      setWorld(res.state);
      setScreen('playing');
      showToast('ok', lang === 'vi' ? 'Đã tải bản lưu gần nhất.' : 'Loaded latest save.');
    } else {
      showToast('err', res.error);
    }
  }, [latestSave, lang, showToast]);

  const applyAction = useCallback(
    (result: { ok: boolean; state: WorldState; error?: { vi: string; en: string } }, successMsg?: { vi: string; en: string }) => {
      if (result.ok) {
        setWorld(result.state);
        if (successMsg) showToast('ok', tLoc(successMsg, lang));
      } else if (result.error) {
        showToast('err', tLoc(result.error, lang));
      }
    },
    [lang, showToast],
  );

  const player = world.nations[world.playerNationId];
  const playerPop = useMemo(() => getNationPopulation(world, player.id), [world, player.id]);

  const handleSpeedChange = (s: SimSpeed) => {
    setWorld((prev) => ({ ...prev, speed: s }));
  };

  const handleQuickBuildFromMap = (provinceId: string) => {
    setSelectedProvinceId(provinceId);
    setEconomyInitialTab('build');
    setActiveTab('economy');
  };

  const handleSaveSlot = (slotId: number) => {
    const res = saveGameToSlot(world, slotId);
    if (res.ok) {
      refreshSlots();
      showToast('ok', lang === 'vi' ? `Đã lưu vào Ô #${slotId}.` : `Saved to Slot #${slotId}.`);
    } else {
      showToast('err', res.error ?? 'Save error');
    }
  };

  const handleLoadSlot = (slotId: number) => {
    const res = loadGameFromSlot(slotId);
    if (res.ok) {
      setWorld(res.state);
      setScreen('playing');
      setShowSavesModal(false);
      showToast('ok', lang === 'vi' ? 'Đã tải bản lưu thành công.' : 'Save loaded successfully.');
    } else {
      showToast('err', res.error);
    }
  };

  const handleDeleteSlot = (slotId: number) => {
    setConfirmState({
      title: lang === 'vi' ? 'Xác nhận xóa bản lưu' : 'Confirm Delete Save',
      message:
        lang === 'vi'
          ? `Bạn có chắc muốn xóa vĩnh viễn dữ liệu ở ô lưu #${slotId}?`
          : `Permanently delete data in save slot #${slotId}?`,
      onConfirm: () => {
        deleteSaveSlot(slotId);
        refreshSlots();
        setConfirmState(null);
        showToast('ok', lang === 'vi' ? 'Đã xóa bản lưu.' : 'Save slot deleted.');
      },
    });
  };

  const handleImportJson = (jsonText: string) => {
    const res = validateAndDeserializeEnvelope(jsonText);
    if (res.ok) {
      setWorld(res.envelope.state);
      setScreen('playing');
      setShowSavesModal(false);
      showToast('ok', lang === 'vi' ? 'Nhập bản lưu JSON hợp lệ thành công!' : 'Imported verified JSON save!');
    } else {
      showToast('err', `${lang === 'vi' ? 'File lưu bị lỗi' : 'Corrupted save'}: ${res.error}`);
    }
  };

  const handleBorrowDebt = (amount: number) => {
    setConfirmState({
      title: lang === 'vi' ? 'Xác nhận phát hành Trái phiếu Chính phủ' : 'Confirm Sovereign Bond Issuance',
      message:
        lang === 'vi'
          ? `Vay thêm $${amount}M sẽ tăng nợ công, chịu lãi suất ${player.taxes.interestRate}%/năm và tăng nhẹ lạm phát.`
          : `Borrowing $${amount}M increases public debt at ${player.taxes.interestRate}% annual interest and adds inflation pressure.`,
      onConfirm: () => {
        applyAction(takeSovereignLoan(world, amount), {
          vi: `Đã phát hành trái phiếu +$${amount}M.`,
          en: `Issued $${amount}M sovereign bond.`,
        });
        setConfirmState(null);
      },
    });
  };

  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: tLoc(UI_TEXT.nav.overview, lang), icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'map', label: tLoc(UI_TEXT.nav.map, lang), icon: <MapIcon className="w-5 h-5" /> },
    { id: 'economy', label: tLoc(UI_TEXT.nav.economy, lang), icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'government', label: tLoc(UI_TEXT.nav.government, lang), icon: <Landmark className="w-5 h-5" /> },
    { id: 'international', label: tLoc(UI_TEXT.nav.international, lang), icon: <Globe className="w-5 h-5" /> },
  ];

  if (screen === 'title') {
    return (
      <>
        <TitleScreen
          lang={lang}
          currency={currency}
          latestSave={latestSave}
          onStartNew={handleStartNew}
          onContinueLatest={handleContinueLatest}
          onOpenSaves={() => {
            refreshSlots();
            setShowSavesModal(true);
          }}
          onToggleLang={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
          onToggleCurrency={() => setCurrency((c) => (c === 'USD' ? 'VND' : 'USD'))}
        />
        {showSavesModal && (
          <SavesAndUnityModal
            isPlaying={false}
            state={world}
            lang={lang}
            currency={currency}
            slots={saveSlots}
            onSaveSlot={handleSaveSlot}
            onLoadSlot={handleLoadSlot}
            onDeleteSlot={handleDeleteSlot}
            onImportJson={handleImportJson}
            onClose={() => setShowSavesModal(false)}
          />
        )}
        {confirmState && (
          <ConfirmDialog
            title={confirmState.title}
            message={confirmState.message}
            lang={lang}
            onConfirm={confirmState.onConfirm}
            onCancel={() => setConfirmState(null)}
          />
        )}
      </>
    );
  }

  const selectedProv = world.provinces[selectedProvinceId] ?? world.provinces.vn_hanoi;
  const selectedNation = world.nations[selectedProv.nationId];

  return (
    <div className="flex flex-col w-full h-full bg-[#0B1220] text-slate-100 overflow-hidden">
      {/* === TOP GAME HUD BAR (Compact <= 54px on mobile, collision-free) === */}
      <header className="h-[52px] sm:h-[56px] px-2 sm:px-4 bg-[#0D1729] border-b border-slate-800 flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 z-30">
        {/* Left: Nation Flag + Name (sm+) + Date */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <FlagBadge nation={player} size="sm" />
          <div className="min-w-0">
            <div className="hidden sm:block text-sm font-bold text-white leading-tight truncate">
              {tLoc(player.name, lang)}
            </div>
            <div className="text-[11px] font-mono-num text-amber-400 leading-tight whitespace-nowrap">
              {lang === 'vi'
                ? `Ng${world.day} Th${world.month}/${String(world.year).slice(-2)}`
                : `${world.year}-${String(world.month).padStart(2, '0')}-${String(world.day).padStart(2, '0')}`}
            </div>
          </div>
        </div>

        {/* Center: Live Tabular Readouts (Budget always visible; GDP & Pop on sm+) */}
        <div className="flex-1 min-w-0 flex items-center justify-center sm:justify-center gap-3 sm:gap-5 overflow-hidden">
          <div className="min-w-0 text-center sm:text-left">
            <div className="text-[10px] text-slate-400 leading-none truncate">{tLoc(UI_TEXT.hud.budget, lang)}</div>
            <div className="text-xs sm:text-sm font-mono-num font-bold text-amber-400 leading-tight mt-0.5 truncate">
              {formatMoney(player.treasury, currency, player.exchangeRateVnd, lang)}
            </div>
          </div>
          <div className="hidden sm:block whitespace-nowrap">
            <div className="text-[10px] text-slate-400 leading-none">{tLoc(UI_TEXT.hud.gdp, lang)}</div>
            <div className="text-xs sm:text-sm font-mono-num font-bold text-emerald-400 leading-tight mt-0.5">
              {formatMoney(player.gdp, currency, player.exchangeRateVnd, lang)}
            </div>
          </div>
          <div className="hidden md:block whitespace-nowrap">
            <div className="text-[10px] text-slate-400 leading-none">{tLoc(UI_TEXT.hud.population, lang)}</div>
            <div className="text-xs sm:text-sm font-mono-num font-bold text-slate-100 leading-tight mt-0.5">
              {formatPopulation(playerPop.total, lang)}
            </div>
          </div>
        </div>

        {/* Right: Speed Controls + Lang/Currency + Save/Unity */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => handleSpeedChange(0)}
              aria-label={tLoc(UI_TEXT.hud.paused, lang)}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-md flex items-center justify-center transition-colors ${
                world.speed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
            {([1, 2, 4] as SimSpeed[]).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => handleSpeedChange(spd)}
                aria-label={`${spd}x`}
                className={`min-w-[24px] sm:min-w-[28px] h-7 sm:h-8 px-1 sm:px-1.5 rounded-md text-[11px] font-mono-num font-bold flex items-center justify-center transition-colors ${
                  world.speed === spd ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {spd === 1 ? <Play className="w-3 h-3 fill-current" /> : `${spd}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCurrency((c) => (c === 'USD' ? 'VND' : 'USD'))}
            aria-label="Toggle currency USD or VND"
            className="hidden sm:flex min-h-[34px] px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono-num font-bold text-amber-300 items-center"
          >
            {currency}
          </button>

          <button
            type="button"
            onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
            aria-label="Toggle language Vietnamese or English"
            className="min-h-[32px] sm:min-h-[34px] px-1.5 sm:px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200"
          >
            {lang.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => {
              refreshSlots();
              setShowSavesModal(true);
            }}
            aria-label={lang === 'vi' ? 'Lưu game & Dự án Unity' : 'Saves & Unity Project'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
          >
            <Save className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* === ADAPTIVE WORKSPACE (Left Rail on Desktop/Landscape + Main Content) === */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop & Landscape Left Navigation Rail */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex flex-col justify-between w-[84px] lg:w-[172px] bg-[#0D1729] border-r border-slate-800 py-3 px-2 shrink-0"
        >
          <div className="space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-2.5 py-2.5 rounded-xl flex flex-col lg:flex-row items-center lg:justify-start justify-center gap-1.5 lg:gap-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Compact sidebar utility controls for Landscape/Desktop */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800/90">
            <button
              type="button"
              onClick={() => setCurrency((c) => (c === 'USD' ? 'VND' : 'USD'))}
              className="w-full min-h-[38px] px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-mono-num text-amber-300 flex items-center justify-center lg:justify-between"
            >
              <span className="hidden lg:inline text-slate-400">{lang === 'vi' ? 'Tiền tệ' : 'Currency'}</span>
              <span className="font-bold">{currency}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                refreshSlots();
                setShowSavesModal(true);
              }}
              className="w-full min-h-[38px] px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 flex items-center justify-center lg:justify-start gap-2"
            >
              <BarChart3 className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="hidden lg:inline truncate">{lang === 'vi' ? 'Lưu & Unity APK' : 'Save & Unity'}</span>
            </button>
          </div>
        </nav>

        {/* Active Screen Viewport */}
        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          {activeTab === 'overview' && (
            <OverviewPanel
              state={world}
              lang={lang}
              currency={currency}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}

          {activeTab === 'map' &&
            (mapMode === '2d' ? (
              <WorldMap2D
                state={world}
                lang={lang}
                currency={currency}
                selectedProvinceId={selectedProvinceId}
                onSelectProvince={(id) => setSelectedProvinceId(id)}
                onOpen3D={(id) => {
                  setSelectedProvinceId(id);
                  setMapMode('3d');
                }}
                onQuickBuild={handleQuickBuildFromMap}
              />
            ) : (
              <ProvinceView3D
                province={selectedProv}
                nation={selectedNation}
                lang={lang}
                isPlayerProvince={selectedProv.nationId === world.playerNationId}
                onBackTo2D={() => setMapMode('2d')}
                onQuickBuild={handleQuickBuildFromMap}
              />
            ))}

          {activeTab === 'economy' && (
            <EconomyPanel
              state={world}
              lang={lang}
              currency={currency}
              selectedProvinceId={selectedProvinceId}
              initialSubTab={economyInitialTab}
              onSelectProvince={(id) => setSelectedProvinceId(id)}
              onBuildFactory={(provId: string, indId: IndustryId) =>
                applyAction(buildFactory(world, provId, indId), {
                  vi: 'Đã xây dựng nhà máy mới!',
                  en: 'Factory constructed!',
                })
              }
              onBuildPower={(provId: string, pt: PowerPlantType) =>
                applyAction(buildPowerPlant(world, provId, pt), {
                  vi: 'Đã xây nhà máy điện!',
                  en: 'Power plant commissioned!',
                })
              }
              onBuildInfra={(provId: string, inf: InfraType) =>
                applyAction(buildInfrastructure(world, provId, inf), {
                  vi: 'Đã nâng cấp hạ tầng!',
                  en: 'Infrastructure upgraded!',
                })
              }
              onExpandFarm={(provId: string, crop: CropId, addKHa: number) =>
                applyAction(expandFarm(world, provId, crop, addKHa))
              }
              onExpandMine={(provId: string, resId: ResourceId) =>
                applyAction(expandMine(world, provId, resId), {
                  vi: 'Đã mở rộng mỏ tài nguyên!',
                  en: 'Mine expanded!',
                })
              }
              onTradeMarket={(side: 'buy' | 'sell', goodId: GoodId, qty: number) =>
                applyAction(tradeOnGlobalMarket(world, side, goodId, qty), {
                  vi: side === 'buy' ? `Đã nhập ${qty} đơn vị.` : `Đã xuất ${qty} đơn vị.`,
                  en: side === 'buy' ? `Imported ${qty} units.` : `Exported ${qty} units.`,
                })
              }
              onBorrowDebt={handleBorrowDebt}
              onRepayDebt={(amt: number) =>
                applyAction(repaySovereignDebt(world, amt), {
                  vi: `Đã thanh toán $${amt}M nợ công.`,
                  en: `Repaid $${amt}M public debt.`,
                })
              }
            />
          )}

          {activeTab === 'government' && (
            <GovernmentPanel
              state={world}
              lang={lang}
              currency={currency}
              onUpdateMinistry={(mId: MinistryId, patch) => applyAction(updateMinistry(world, mId, patch))}
              onUpdateTaxes={(patch: Partial<TaxConfig>) => applyAction(updateTaxPolicy(world, patch))}
              onTogglePolicy={(polId: string) => applyAction(togglePolicy(world, polId))}
              onStartResearch={(techId: string) =>
                applyAction(startResearch(world, techId), {
                  vi: 'Đã khởi động dự án nghiên cứu công nghệ!',
                  en: 'Technology research started!',
                })
              }
            />
          )}

          {activeTab === 'international' && (
            <DiplomacyPanel
              state={world}
              lang={lang}
              currency={currency}
              onDiplomaticAction={(targetId, action) => applyAction(sendDiplomaticAction(world, targetId, action))}
              onRespondOffer={(offerId, accept) => applyAction(respondToTradeOffer(world, offerId, accept))}
            />
          )}

          {/* Action Toast */}
          {toast && (
            <div
              role="status"
              className={`fixed top-16 right-4 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-xl ${
                toast.type === 'ok'
                  ? 'bg-emerald-950/95 border-emerald-600 text-emerald-100'
                  : 'bg-rose-950/95 border-rose-600 text-rose-100'
              }`}
            >
              {toast.text}
            </div>
          )}
        </main>
      </div>

      {/* === MOBILE PORTRAIT BOTTOM NAVIGATION BAR (Thumb Zone, 56px height) === */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden h-[56px] bg-[#0D1729] border-t border-slate-800 grid grid-cols-5 items-center shrink-0 z-30"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* === MODALS === */}
      {world.activeEvent && (
        <EventModal
          event={world.activeEvent}
          lang={lang}
          onResolve={(choiceId) => applyAction(resolveActiveEvent(world, choiceId))}
        />
      )}

      {showSavesModal && (
        <SavesAndUnityModal
          isPlaying={true}
          state={world}
          lang={lang}
          currency={currency}
          slots={saveSlots}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onImportJson={handleImportJson}
          onClose={() => setShowSavesModal(false)}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          lang={lang}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}
