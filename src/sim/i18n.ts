import { Currency, DiplomaticStatus, Language, LocalizedText } from './types';

export function tLoc(text: LocalizedText, lang: Language): string {
  return lang === 'vi' ? text.vi : text.en;
}

export function formatMoney(
  amountMillionsUsd: number,
  currency: Currency,
  exchangeRateVnd: number,
  lang: Language,
  compact = true,
): string {
  const sign = amountMillionsUsd < 0 ? '-' : '';
  const absM = Math.abs(amountMillionsUsd);

  if (currency === 'USD') {
    if (compact && absM >= 1_000_000) {
      return `${sign}$${(absM / 1_000_000).toFixed(2)}T`;
    }
    if (compact && absM >= 1_000) {
      return `${sign}$${(absM / 1_000).toFixed(2)}B`;
    }
    return `${sign}$${absM.toFixed(absM >= 100 ? 0 : 1)}M`;
  }

  // Convert $M USD to Billion VND: $1M * 10,000 VND/$ = 10 Billion VND
  const billionsVnd = (absM * exchangeRateVnd) / 1_000;
  if (compact && billionsVnd >= 1_000_000) {
    return `${sign}${(billionsVnd / 1_000_000).toFixed(2)} ${lang === 'vi' ? 'triệu tỷ ₫' : 'Q VND'}`;
  }
  if (compact && billionsVnd >= 1_000) {
    return `${sign}${(billionsVnd / 1_000).toFixed(1)} ${lang === 'vi' ? 'nghìn tỷ ₫' : 'T VND'}`;
  }
  return `${sign}${billionsVnd.toFixed(billionsVnd >= 100 ? 0 : 1)} ${lang === 'vi' ? 'tỷ ₫' : 'B VND'}`;
}

export function formatPopulation(thousands: number, lang: Language): string {
  if (thousands >= 1_000_000) {
    return `${(thousands / 1_000_000).toFixed(2)} ${lang === 'vi' ? 'tỷ' : 'B'}`;
  }
  if (thousands >= 1_000) {
    return `${(thousands / 1_000).toFixed(2)} ${lang === 'vi' ? 'triệu' : 'M'}`;
  }
  return `${Math.round(thousands)} ${lang === 'vi' ? 'nghìn' : 'K'}`;
}

export function getDiplomaticStatus(score: number): DiplomaticStatus {
  if (score <= -40) return 'hostile';
  if (score <= -10) return 'tense';
  if (score < 25) return 'neutral';
  if (score < 60) return 'cooperative';
  return 'friendly';
}

export function getDiplomaticLabel(status: DiplomaticStatus, lang: Language): string {
  const map: Record<DiplomaticStatus, LocalizedText> = {
    hostile: { vi: 'Đối đầu', en: 'Hostile' },
    tense: { vi: 'Căng thẳng', en: 'Tense' },
    neutral: { vi: 'Trung lập', en: 'Neutral' },
    cooperative: { vi: 'Hợp tác', en: 'Cooperative' },
    friendly: { vi: 'Thân thiện', en: 'Friendly' },
  };
  return tLoc(map[status], lang);
}

export function getTerrainLabel(terrain: string, lang: Language): string {
  const map: Record<string, LocalizedText> = {
    delta: { vi: 'Đồng bằng', en: 'Delta' },
    coastal: { vi: 'Ven biển', en: 'Coastal' },
    highland: { vi: 'Cao nguyên', en: 'Highland' },
    mountain: { vi: 'Đồi núi', en: 'Mountain' },
    urban: { vi: 'Đô thị', en: 'Urban' },
    plains: { vi: 'Bình nguyên', en: 'Plains' },
  };
  return map[terrain] ? tLoc(map[terrain], lang) : terrain;
}

export function getAiStrategyLabel(strategy: string, lang: Language): string {
  const map: Record<string, LocalizedText> = {
    industrial: { vi: 'Công nghiệp', en: 'Industrial' },
    tech: { vi: 'Công nghệ cao', en: 'High-Tech' },
    export: { vi: 'Xuất khẩu', en: 'Export-Led' },
    balanced: { vi: 'Cân bằng', en: 'Balanced' },
  };
  return map[strategy] ? tLoc(map[strategy], lang) : strategy;
}

export const UI_TEXT = {
  appTitle: { vi: 'RISE OF NATIONS', en: 'RISE OF NATIONS' },
  subtitle1990: {
    vi: 'Việt Nam 1990 · Thời kỳ Đổi Mới · Chiến lược Kinh tế Quốc gia',
    en: 'Vietnam 1990 · Doi Moi Era · National Economic Strategy',
  },
  startNew: { vi: 'Bắt đầu chiến dịch (Việt Nam 1990)', en: 'Start Campaign (Vietnam 1990)' },
  continueGame: { vi: 'Tiếp tục bản lưu gần nhất', en: 'Continue Latest Save' },
  loadSave: { vi: 'Quản lý 5 ô lưu', en: 'Manage 5 Save Slots' },
  nav: {
    overview: { vi: 'Tổng quan', en: 'Overview' },
    map: { vi: 'Bản đồ', en: 'Map' },
    economy: { vi: 'Kinh tế', en: 'Economy' },
    government: { vi: 'Chính phủ', en: 'Government' },
    international: { vi: 'Quốc tế', en: 'Diplomacy' },
  },
  hud: {
    budget: { vi: 'Ngân sách', en: 'Treasury' },
    gdp: { vi: 'GDP', en: 'GDP' },
    population: { vi: 'Dân số', en: 'Population' },
    inflation: { vi: 'Lạm phát', en: 'Inflation' },
    power: { vi: 'Điện năng', en: 'Power Grid' },
    water: { vi: 'Nguồn nước', en: 'Water' },
    debt: { vi: 'Nợ công', en: 'Public Debt' },
    happiness: { vi: 'Hài lòng', en: 'Happiness' },
    qol: { vi: 'Chất lượng sống', en: 'Quality of Life' },
    unemployment: { vi: 'Thất nghiệp', en: 'Unemployment' },
    paused: { vi: 'Tạm dừng', en: 'Paused' },
  },
  map: {
    mode2d: { vi: 'Bản đồ 2D Vệ tinh', en: '2D Satellite Map' },
    mode3d: { vi: 'Thành phố 3D', en: '3D Province View' },
    overlayPolitical: { vi: 'Chính trị', en: 'Political' },
    overlayGdp: { vi: 'GDP', en: 'GDP' },
    overlayResources: { vi: 'Tài nguyên', en: 'Resources' },
    overlayAgriculture: { vi: 'Nông nghiệp', en: 'Agriculture' },
    overlayIndustry: { vi: 'Công nghiệp', en: 'Industry' },
    inspect3d: { vi: 'Xem 3D tỉnh này', en: 'Inspect 3D Province' },
    backTo2d: { vi: 'Quay lại bản đồ 2D', en: 'Back to 2D World Map' },
    buildHere: { vi: 'Xây dựng tại tỉnh', en: 'Build in Province' },
  },
  economyTabs: {
    build: { vi: 'Xây dựng', en: 'Construction' },
    agriculture: { vi: 'Nông nghiệp', en: 'Agriculture' },
    mining: { vi: 'Khai khoáng', en: 'Mining' },
    industry: { vi: 'Công nghiệp', en: 'Industry' },
    market: { vi: 'Kho & Thị trường', en: 'Stock & Market' },
    finance: { vi: 'Tài chính', en: 'Finance' },
  },
  govTabs: {
    ministries: { vi: '10 Bộ ngành', en: '10 Ministries' },
    policies: { vi: 'Thuế & Chính sách', en: 'Tax & Policies' },
    population: { vi: 'Dân số & Lao động', en: 'Population' },
    tech: { vi: 'Khoa học Công nghệ', en: 'Tech Tree' },
  },
  confirm: { vi: 'Xác nhận', en: 'Confirm' },
  cancel: { vi: 'Hủy bỏ', en: 'Cancel' },
  close: { vi: 'Đóng', en: 'Close' },
  save: { vi: 'Lưu game', en: 'Save' },
  load: { vi: 'Tải', en: 'Load' },
  delete: { vi: 'Xóa', en: 'Delete' },
};
