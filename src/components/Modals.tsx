import React, { useState } from 'react';
import { AlertTriangle, Download, FolderArchive, Save, Trash2, Upload, X } from 'lucide-react';
import { Currency, GameEvent, Language, SaveSlotSummary, WorldState } from '../sim/types';
import { formatMoney, tLoc, UI_TEXT } from '../sim/i18n';
import { AUTOSAVE_SLOT_ID, createSaveEnvelope, SAVE_SLOT_IDS } from '../sim/saveSystem';

interface EventModalProps {
  event: GameEvent;
  lang: Language;
  onResolve: (choiceId: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ event, lang, onResolve }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tLoc(event.title, lang)}
    >
      <div className="w-full max-w-lg bg-[#111A2B] border border-amber-500/50 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-mono-num text-amber-400">
              {lang === 'vi' ? 'Sự kiện Quốc gia' : 'National Event'} · {event.month}/{event.year}
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">{tLoc(event.title, lang)}</h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{tLoc(event.description, lang)}</p>

        <div className="space-y-2.5 pt-1">
          {event.choices.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onResolve(ch.id)}
              className="w-full text-left p-3.5 rounded-xl bg-[#0B1220] hover:bg-slate-800 border border-slate-700 hover:border-amber-500/70 transition-colors"
            >
              <div className="text-sm font-semibold text-slate-100">{tLoc(ch.label, lang)}</div>
              <div className="text-xs text-amber-300 mt-1">{tLoc(ch.effectSummary, lang)}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  title: string;
  message: string;
  lang: Language;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  message,
  lang,
  onConfirm,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-[#111A2B] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4">
        <h3 className="text-base font-bold text-white">{title}</h3>
        <p className="text-sm text-slate-300">{message}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
          >
            {tLoc(UI_TEXT.cancel, lang)}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
          >
            {tLoc(UI_TEXT.confirm, lang)}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SavesAndUnityModalProps {
  isPlaying: boolean;
  state: WorldState;
  lang: Language;
  currency: Currency;
  slots: Array<SaveSlotSummary | null>;
  onSaveSlot: (slotId: number) => void;
  onLoadSlot: (slotId: number) => void;
  onDeleteSlot: (slotId: number) => void;
  onImportJson: (jsonText: string) => void;
  onClose: () => void;
}

export const SavesAndUnityModal: React.FC<SavesAndUnityModalProps> = ({
  isPlaying,
  state,
  lang,
  currency,
  slots,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onImportJson,
  onClose,
}) => {
  const [tab, setTab] = useState<'saves' | 'unity'>('saves');
  const allSlotIds = [AUTOSAVE_SLOT_ID, ...SAVE_SLOT_IDS];

  const handleExportCurrent = () => {
    const env = createSaveEnvelope(state, 1);
    const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RiseOfNations-VN-${state.year}-${state.month}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#111A2B] border border-slate-700 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0D1729] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('saves')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'saves' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {lang === 'vi' ? '5 Ô Lưu & Tự động Lưu' : '5 Save Slots & Autosave'}
            </button>
            <button
              type="button"
              onClick={() => setTab('unity')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'unity' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <FolderArchive className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Unity 6 LTS & APK Build' : 'Unity 6 LTS & APK Build'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tLoc(UI_TEXT.close, lang)}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'saves' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  {lang === 'vi'
                    ? 'Lưu offline hoàn toàn kèm kiểm tra toàn vẹn checksum & phiên bản hóa dữ liệu.'
                    : 'Offline versioned saves with FNV-1a corruption detection.'}
                </p>
                <div className="flex items-center gap-2">
                  {isPlaying && (
                    <button
                      type="button"
                      onClick={handleExportCurrent}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {lang === 'vi' ? 'Xuất JSON' : 'Export JSON'}
                    </button>
                  )}
                  <label className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {lang === 'vi' ? 'Nhập JSON' : 'Import JSON'}
                    <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="space-y-2.5">
                {allSlotIds.map((slotId, index) => {
                  const summary = slots[index];
                  const isAuto = slotId === AUTOSAVE_SLOT_ID;
                  return (
                    <div
                      key={slotId}
                      className="bg-[#0B1220] border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-amber-400">
                          {isAuto
                            ? lang === 'vi'
                              ? 'Ô Tự động lưu (Autosave)'
                              : 'Autosave Slot'
                            : `${lang === 'vi' ? 'Ô lưu' : 'Save Slot'} #${slotId}`}
                        </div>
                        {summary ? (
                          summary.corrupted ? (
                            <div className="text-xs text-rose-400 mt-0.5">
                              {lang === 'vi' ? 'Cảnh báo: Dữ liệu bản lưu bị hỏng checksum!' : 'Warning: Corrupted save checksum!'}
                            </div>
                          ) : (
                            <div className="text-xs text-slate-300 font-mono-num mt-0.5">
                              {tLoc(summary.nationName, lang)} · {summary.month}/{summary.year} · GDP{' '}
                              {formatMoney(summary.gdp, currency, 10000, lang)} · {summary.populationM}M
                            </div>
                          )
                        ) : (
                          <div className="text-xs text-slate-500 mt-0.5">{lang === 'vi' ? 'Trống' : 'Empty Slot'}</div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPlaying && !isAuto && (
                          <button
                            type="button"
                            onClick={() => onSaveSlot(slotId)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
                          >
                            {tLoc(UI_TEXT.save, lang)}
                          </button>
                        )}
                        {summary && !summary.corrupted && (
                          <button
                            type="button"
                            onClick={() => onLoadSlot(slotId)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                          >
                            {tLoc(UI_TEXT.load, lang)}
                          </button>
                        )}
                        {summary && (
                          <button
                            type="button"
                            onClick={() => onDeleteSlot(slotId)}
                            aria-label={`${tLoc(UI_TEXT.delete, lang)} slot ${slotId}`}
                            className="w-9 h-9 rounded-lg bg-rose-950/60 hover:bg-rose-800 text-rose-300 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'unity' && (
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <div className="bg-[#0B1220] border border-amber-500/40 rounded-xl p-4 space-y-1.5">
                <div className="font-bold text-amber-400 text-sm">
                  {lang === 'vi'
                    ? 'Bộ Dự án Unity 6 LTS (URP · Android ARM64) & GitHub Actions APK'
                    : 'Unity 6 LTS (URP · Android ARM64) Project & GitHub Actions APK'}
                </div>
                <p>
                  {lang === 'vi'
                    ? 'Toàn bộ mã nguồn Unity 6 LTS C# (6000.0.32f1), dữ liệu JSON 10 quốc gia/50 tỉnh, NUnit tests, tài liệu README/BUILD/GAMEPLAY/ARCHITECTURE và workflow .github/workflows/android-build.yml đã được tạo đầy đủ trong thư mục RiseOfNations/ của kho mã nguồn.'
                    : 'The complete Unity 6 LTS C# project (6000.0.32f1), 10-nation/50-province JSON data, NUnit tests, documentation, and .github/workflows/android-build.yml are bundled in the RiseOfNations/ repository folder.'}
                </p>
              </div>

              <div className="bg-[#0B1220] border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="font-bold text-slate-100">
                  {lang === 'vi' ? '3 GitHub Secrets cần cấu hình để tự động tạo APK:' : '3 GitHub Secrets required for automated APK builds:'}
                </div>
                <ul className="list-disc pl-5 space-y-1 font-mono-num text-amber-300">
                  <li>UNITY_LICENSE — {lang === 'vi' ? 'Nội dung file Unity_lic.ulf' : 'Contents of Unity_lic.ulf'}</li>
                  <li>UNITY_EMAIL — {lang === 'vi' ? 'Email tài khoản Unity' : 'Unity account email'}</li>
                  <li>UNITY_PASSWORD — {lang === 'vi' ? 'Mật khẩu tài khoản Unity' : 'Unity account password'}</li>
                </ul>
                <p className="text-slate-400 pt-1">
                  {lang === 'vi'
                    ? 'Khi push lên nhánh main hoặc chạy thủ công workflow_dispatch, GitHub Actions sẽ biên dịch ARM64 IL2CPP và xuất file Artifact tại: Build/Android/RiseOfNations-Android.apk.'
                    : 'On push to main or manual workflow_dispatch, GitHub Actions builds ARM64 IL2CPP and uploads the Artifact at: Build/Android/RiseOfNations-Android.apk.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
