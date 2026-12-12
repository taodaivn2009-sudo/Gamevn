export type Language = 'vi' | 'en';
export type Currency = 'USD' | 'VND';
export type SimSpeed = 0 | 1 | 2 | 4;

export type CropId =
  | 'rice'
  | 'corn'
  | 'wheat'
  | 'vegetables'
  | 'fruits'
  | 'coffee'
  | 'rubber'
  | 'livestock'
  | 'aquaculture';

export type ResourceId =
  | 'iron'
  | 'copper'
  | 'coal'
  | 'oil'
  | 'gas'
  | 'gold'
  | 'bauxite'
  | 'limestone'
  | 'timber';

export type IndustryId =
  | 'steel'
  | 'cement'
  | 'textiles'
  | 'processed_food'
  | 'chemicals'
  | 'automobiles'
  | 'electronics'
  | 'machinery'
  | 'construction_materials';

export type GoodId = CropId | ResourceId | IndustryId;
export type GoodCategory = 'agriculture' | 'mining' | 'industry';

export type PowerPlantType = 'coal_power' | 'hydro_power' | 'gas_power' | 'solar_power' | 'nuclear_power';

export type InfraType = 'roads' | 'water' | 'schools' | 'hospitals' | 'housing' | 'research_centers';

export type MinistryId =
  | 'agriculture'
  | 'industry'
  | 'finance'
  | 'transport'
  | 'education'
  | 'health'
  | 'energy'
  | 'foreign'
  | 'environment'
  | 'science';

export type TechBranchId =
  | 'agriculture'
  | 'industry'
  | 'energy'
  | 'healthcare'
  | 'transport'
  | 'digital';

export type RegionTerrain = 'delta' | 'coastal' | 'highland' | 'mountain' | 'urban' | 'plains';

export type DiplomaticStatus = 'hostile' | 'tense' | 'neutral' | 'cooperative' | 'friendly';

export type AIStrategy = 'industrial' | 'agricultural' | 'tech' | 'trade' | 'resource';

export type MapOverlayMode = 'political' | 'gdp' | 'resources' | 'agriculture' | 'industry';

export interface LocalizedText {
  vi: string;
  en: string;
}

export interface CropDefinition {
  id: CropId;
  name: LocalizedText;
  growthDays: number;
  baseYieldPerHa: number; // metric tons per 1000 ha per harvest
  costPerHa: number; // $M per 1000 ha per month
  waterPerHa: number; // water units per 1000 ha
  idealTerrains: RegionTerrain[];
  basePrice: number; // $M per unit (1000 tons)
}

export interface ResourceDefinition {
  id: ResourceId;
  name: LocalizedText;
  basePrice: number; // $M per unit
  extractionCostPerUnit: number; // $M per unit extracted
  powerPerMineLevel: number; // MW
  workersPerMineLevel: number; // thousands
  buildCost: number; // $M
  constructionMaterialsCost: number;
}

export interface IndustryDefinition {
  id: IndustryId;
  name: LocalizedText;
  inputs: Partial<Record<GoodId, number>>; // units consumed per day at level 1 full capacity
  outputPerDay: number; // units produced per day at level 1 full capacity
  laborUnskilled: number; // thousands
  laborTechnical: number; // thousands
  laborHighEd: number; // thousands
  monthlyWagePerWorker: number; // $M per thousand workers / month
  powerMW: number;
  waterUnits: number;
  monthlyMaintenance: number; // $M
  buildCost: number; // $M
  constructionMaterialsCost: number;
  basePrice: number; // $M per unit
  pollutionPerLevel: number;
  requiredTechId?: string;
}

export interface PowerPlantDefinition {
  id: PowerPlantType;
  name: LocalizedText;
  capacityMW: number;
  buildCost: number; // $M
  constructionMaterialsCost: number;
  monthlyMaintenance: number; // $M
  fuelInput?: { goodId: GoodId; perDay: number };
  pollution: number;
  requiredTechId?: string;
}

export interface InfraDefinition {
  id: InfraType;
  name: LocalizedText;
  description: LocalizedText;
  buildCost: number;
  constructionMaterialsCost: number;
  monthlyMaintenance: number;
}

export interface MinisterCandidate {
  id: string;
  name: string;
  ministryId: MinistryId;
  competence: number; // 1..10
  monthlySalary: number; // $M
  bonusLabel: LocalizedText;
  tradeoffLabel: LocalizedText;
  effectKey: string;
  bonusValue: number;
  tradeoffValue: number;
}

export interface PolicyDefinition {
  id: string;
  ministryId: MinistryId;
  name: LocalizedText;
  positiveEffect: LocalizedText;
  negativeEffect: LocalizedText;
  monthlyCost: number; // $M
  modifiers: {
    agriOutputPct?: number;
    industryOutputPct?: number;
    miningOutputPct?: number;
    taxEfficiencyPct?: number;
    inflationDelta?: number;
    happinessDelta?: number;
    pollutionDelta?: number;
    researchSpeedPct?: number;
    tradeBonusPct?: number;
    powerEfficiencyPct?: number;
  };
}

export interface TechNode {
  id: string;
  branch: TechBranchId;
  tier: 1 | 2 | 3;
  name: LocalizedText;
  description: LocalizedText;
  costBudget: number; // $M total
  researchDays: number;
  requiredScientists: number; // thousands
  prerequisiteId?: string;
  effects: {
    agriYieldPct?: number;
    industryOutputPct?: number;
    powerOutputPct?: number;
    healthBonus?: number;
    transportCostPct?: number;
    researchSpeedPct?: number;
    unlocks?: string[];
  };
}

export interface FarmPlot {
  cropId: CropId;
  areaKHa: number; // thousands of hectares
  growthProgress: number; // 0..1
  productivity: number; // multiplier 0.4..2.0
  lastYield: number;
}

export interface MineSite {
  resourceId: ResourceId;
  reserves: number; // remaining units
  initialReserves: number;
  level: number; // extraction capacity level
  lastExtracted: number;
}

export interface FactoryInstance {
  id: string;
  industryId: IndustryId;
  level: number;
  operatingRatio: number; // 0..1
  lastDailyOutput: number;
  lastMonthlyRevenue: number;
  lastMonthlyProfit: number;
  shortageReason: string | null; // null | 'input' | 'power' | 'water' | 'labor'
}

export interface PowerPlantInstance {
  type: PowerPlantType;
  count: number;
}

export interface ProvincePopulation {
  children: number; // thousands
  working: number; // thousands
  elderly: number; // thousands
  unskilled: number; // thousands (subset of working)
  technical: number; // thousands
  highEd: number; // thousands
  employed: number; // thousands
  avgWage: number; // USD/month per worker
  educationIndex: number; // 0..100
  healthIndex: number; // 0..100
  housingIndex: number; // 0..100
}

export interface Province {
  id: string;
  nationId: string;
  name: LocalizedText;
  isCapital: boolean;
  terrain: RegionTerrain;
  hasRiver: boolean;
  hasLake: boolean;
  hasMountains: boolean;
  mapX: number; // 0..1000 SVG space
  mapY: number; // 0..560 SVG space
  polygon: string; // SVG polygon points
  arableLandKHa: number;
  farms: FarmPlot[];
  mines: MineSite[];
  factories: FactoryInstance[];
  powerPlants: PowerPlantInstance[];
  infrastructure: Record<InfraType, number>; // level 1..10
  population: ProvincePopulation;
  pollution: number; // 0..100
  monthlyGdp: number; // $M
}

export interface MinistryState {
  id: MinistryId;
  ministerId: string;
  budgetAllocation: number; // $M/month
}

export interface TaxConfig {
  incomeTax: number; // % 5..45
  corporateTax: number; // % 5..50
  vatTax: number; // % 0..25
  tariffRate: number; // % 0..40
  interestRate: number; // % 1..25
  subsidyRate: number; // % 0..30
}

export interface FinancialLedgerEntry {
  year: number;
  month: number;
  incomeTaxRev: number;
  corporateTaxRev: number;
  vatRev: number;
  tariffRev: number;
  totalRevenue: number;
  ministryExpense: number;
  subsidyExpense: number;
  debtInterestExpense: number;
  totalExpense: number;
  netBalance: number;
  gdpAnnualized: number;
  inflationPct: number;
  debt: number;
  tradeBalance: number;
}

export interface Nation {
  id: string;
  code: string;
  name: LocalizedText;
  capitalName: LocalizedText;
  isPlayer: boolean;
  color: string;
  flag: {
    primary: string;
    secondary: string;
    accent: string;
    emblem: 'star' | 'sun' | 'taegeuk' | 'stripes' | 'crescent' | 'chakra' | 'stars' | 'southern_cross' | 'tricolor';
  };
  treasury: number; // $M USD
  debt: number; // $M USD
  gdp: number; // $M USD annualized
  prevYearGdp: number;
  gdpGrowthPct: number;
  inflationPct: number;
  exchangeRateVnd: number; // VND per 1 USD (starts 10000 in 1990)
  unemploymentPct: number;
  qualityOfLife: number; // 0..100
  happiness: number; // 0..100
  nationalWarehouse: Record<GoodId, number>;
  enterpriseWarehouse: Record<GoodId, number>;
  powerCapacityMW: number;
  powerDemandMW: number;
  waterCapacity: number;
  waterDemand: number;
  taxes: TaxConfig;
  ministries: Record<MinistryId, MinistryState>;
  activePolicies: string[];
  researchedTechs: string[];
  currentResearch: {
    techId: string;
    progressDays: number;
    spentBudget: number;
  } | null;
  relations: Record<string, number>; // nationId -> -100..+100
  treaties: Record<string, { tradePact: boolean; fdiPact: boolean }>;
  aiStrategy: AIStrategy;
  monthlyHistory: FinancialLedgerEntry[];
  annualHistory: FinancialLedgerEntry[];
  monthlyTradeExports: number;
  monthlyTradeImports: number;
  monthlyFactoryRevenue: number;
  monthlyFactoryProfit: number;
  monthlyWagesPaid: number;
  monthlyDomesticConsumption: number;
}

export interface GlobalMarket {
  prices: Record<GoodId, number>;
  supply: Record<GoodId, number>;
  demand: Record<GoodId, number>;
  globalStock: Record<GoodId, number>;
  priceHistory: Record<GoodId, number[]>;
}

export interface TradeOffer {
  id: string;
  fromNationId: string;
  toNationId: string;
  type: 'buy_from_player' | 'sell_to_player' | 'fdi_investment' | 'trade_pact';
  goodId?: GoodId;
  quantity?: number;
  pricePerUnit?: number;
  investmentAmount?: number; // $M for FDI
  expiresMonth: number;
  expiresYear: number;
  message: LocalizedText;
}

export interface EventChoice {
  id: string;
  label: LocalizedText;
  effectSummary: LocalizedText;
  treasuryDelta?: number;
  inflationDelta?: number;
  happinessDelta?: number;
  relationAllDelta?: number;
  goodDelta?: Partial<Record<GoodId, number>>;
  reserveDiscovery?: { resourceId: ResourceId; amount: number };
  techProgressBonusDays?: number;
}

export interface GameEvent {
  id: string;
  templateId: string;
  year: number;
  month: number;
  category: 'crisis' | 'opportunity' | 'economy' | 'climate' | 'diplomacy';
  title: LocalizedText;
  description: LocalizedText;
  choices: EventChoice[];
  resolvedChoiceId?: string;
}

export interface Milestone {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  achieved: boolean;
  achievedYear?: number;
  targetType: 'gdp' | 'rank' | 'industry' | 'tech' | 'qol';
  targetValue: number;
}

export interface NotificationItem {
  id: string;
  year: number;
  month: number;
  day: number;
  type: 'info' | 'warning' | 'success' | 'danger';
  message: LocalizedText;
}

export interface WorldState {
  schemaVersion: number;
  year: number;
  month: number; // 1..12
  day: number; // 1..30
  hour: number; // 0..23
  speed: SimSpeed;
  playerNationId: string;
  nations: Record<string, Nation>;
  provinces: Record<string, Province>;
  market: GlobalMarket;
  activeEvent: GameEvent | null;
  eventHistory: GameEvent[];
  tradeOffers: TradeOffer[];
  milestones: Milestone[];
  notifications: NotificationItem[];
  roads: Array<{ fromProvinceId: string; toProvinceId: string; isSeaRoute?: boolean }>;
  rngSeed: number;
}

export interface SaveSlotSummary {
  slotId: number;
  isAutosave: boolean;
  savedAt: string;
  nationName: LocalizedText;
  year: number;
  month: number;
  gdp: number;
  treasury: number;
  populationM: number;
  schemaVersion: number;
  corrupted?: boolean;
}

export interface SaveEnvelope {
  schemaVersion: number;
  slotId: number;
  savedAt: string;
  checksum: string;
  summary: SaveSlotSummary;
  state: WorldState;
}
