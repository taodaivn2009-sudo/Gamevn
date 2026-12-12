import {
  ALL_GOOD_IDS,
  CROPS,
  getGoodBasePrice,
  INDUSTRIES,
  INFRASTRUCTURE,
  MINISTER_POOL,
  POLICIES,
  POWER_PLANTS,
  RESOURCES,
  TECH_TREE,
} from './catalog';
import {
  CropId,
  FinancialLedgerEntry,
  GameEvent,
  GoodId,
  IndustryId,
  InfraType,
  MinistryId,
  Nation,
  NotificationItem,
  PowerPlantType,
  Province,
  ResourceId,
  TaxConfig,
  WorldState,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextRand(state: WorldState): number {
  let x = (state.rngSeed + 0x6d2b79f5) | 0;
  state.rngSeed = x;
  x = Math.imul(x ^ (x >>> 15), 1 | x);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

export function getNationProvinces(state: WorldState, nationId: string): Province[] {
  return Object.values(state.provinces).filter((p) => p.nationId === nationId);
}

export function getNationPopulation(state: WorldState, nationId: string): {
  total: number;
  children: number;
  working: number;
  elderly: number;
  unskilled: number;
  technical: number;
  highEd: number;
  employed: number;
  scientists: number;
  researchCenters: number;
} {
  const provs = getNationProvinces(state, nationId);
  let children = 0;
  let working = 0;
  let elderly = 0;
  let unskilled = 0;
  let technical = 0;
  let highEd = 0;
  let employed = 0;
  let researchCenters = 0;

  for (const p of provs) {
    children += p.population.children;
    working += p.population.working;
    elderly += p.population.elderly;
    unskilled += p.population.unskilled;
    technical += p.population.technical;
    highEd += p.population.highEd;
    employed += p.population.employed;
    researchCenters += p.infrastructure.research_centers;
  }

  const scientists = Number((highEd * 0.012 + researchCenters * 1.4).toFixed(1));
  return {
    total: children + working + elderly,
    children,
    working,
    elderly,
    unskilled,
    technical,
    highEd,
    employed,
    scientists,
    researchCenters,
  };
}

export function getNationModifiers(nation: Nation) {
  let agriYield = 1.0;
  let industryOutput = 1.0;
  let miningOutput = 1.0;
  let powerOutput = 1.0;
  let taxEfficiency = 1.0;
  let transportCostMult = 1.0;
  let researchSpeed = 1.0;
  let inflationPolicyDelta = 0;
  let happinessPolicyDelta = 0;
  let pollutionPolicyDelta = 0;
  let tradeBonus = 1.0;
  let healthTechBonus = 0;
  let policyMonthlyCost = 0;

  // Tech bonuses
  for (const techId of nation.researchedTechs) {
    const node = TECH_TREE.find((t) => t.id === techId);
    if (!node) continue;
    if (node.effects.agriYieldPct) agriYield += node.effects.agriYieldPct;
    if (node.effects.industryOutputPct) industryOutput += node.effects.industryOutputPct;
    if (node.effects.powerOutputPct) powerOutput += node.effects.powerOutputPct;
    if (node.effects.transportCostPct) transportCostMult *= 1 - node.effects.transportCostPct;
    if (node.effects.researchSpeedPct) researchSpeed += node.effects.researchSpeedPct;
    if (node.effects.healthBonus) healthTechBonus += node.effects.healthBonus;
  }

  // Active policy bonuses & trade-offs
  for (const polId of nation.activePolicies) {
    const pol = POLICIES.find((p) => p.id === polId);
    if (!pol) continue;
    policyMonthlyCost += pol.monthlyCost;
    if (pol.modifiers.agriOutputPct) agriYield += pol.modifiers.agriOutputPct;
    if (pol.modifiers.industryOutputPct) industryOutput += pol.modifiers.industryOutputPct;
    if (pol.modifiers.miningOutputPct) miningOutput += pol.modifiers.miningOutputPct;
    if (pol.modifiers.taxEfficiencyPct) taxEfficiency += pol.modifiers.taxEfficiencyPct;
    if (pol.modifiers.inflationDelta) inflationPolicyDelta += pol.modifiers.inflationDelta;
    if (pol.modifiers.happinessDelta) happinessPolicyDelta += pol.modifiers.happinessDelta;
    if (pol.modifiers.pollutionDelta) pollutionPolicyDelta += pol.modifiers.pollutionDelta;
    if (pol.modifiers.researchSpeedPct) researchSpeed += pol.modifiers.researchSpeedPct;
    if (pol.modifiers.tradeBonusPct) tradeBonus += pol.modifiers.tradeBonusPct;
    if (pol.modifiers.powerEfficiencyPct) powerOutput += pol.modifiers.powerEfficiencyPct;
  }

  // Appointed minister bonuses & trade-offs
  for (const mState of Object.values(nation.ministries)) {
    const cand = MINISTER_POOL.find((c) => c.id === mState.ministerId);
    if (!cand) continue;
    switch (cand.effectKey) {
      case 'agri_yield':
        agriYield += cand.bonusValue;
        break;
      case 'ind_output':
        industryOutput += cand.bonusValue;
        pollutionPolicyDelta += cand.tradeoffValue * 10;
        break;
      case 'fin_inflation':
        inflationPolicyDelta -= cand.bonusValue;
        break;
      case 'fin_tax':
        taxEfficiency += cand.bonusValue;
        happinessPolicyDelta -= cand.tradeoffValue;
        break;
      case 'tra_cost':
        transportCostMult *= 1 - cand.bonusValue;
        break;
      case 'ene_cap':
      case 'ene_eff':
        powerOutput += cand.bonusValue;
        break;
      case 'for_trade':
        tradeBonus += cand.bonusValue;
        break;
      case 'env_clean':
        pollutionPolicyDelta -= 4;
        industryOutput -= cand.tradeoffValue;
        break;
      case 'sci_speed':
        researchSpeed += cand.bonusValue;
        break;
      default:
        break;
    }
  }

  return {
    agriYield: Math.max(0.4, agriYield),
    industryOutput: Math.max(0.4, industryOutput),
    miningOutput: Math.max(0.4, miningOutput),
    powerOutput: Math.max(0.5, powerOutput),
    taxEfficiency: clamp(taxEfficiency, 0.5, 1.5),
    transportCostMult: clamp(transportCostMult, 0.3, 1.4),
    researchSpeed: Math.max(0.5, researchSpeed),
    inflationPolicyDelta,
    happinessPolicyDelta,
    pollutionPolicyDelta,
    tradeBonus,
    healthTechBonus,
    policyMonthlyCost,
  };
}

function takeFromWarehouses(nation: Nation, goodId: GoodId, amount: number): boolean {
  const totalAvail = (nation.enterpriseWarehouse[goodId] ?? 0) + (nation.nationalWarehouse[goodId] ?? 0);
  if (totalAvail + 1e-9 < amount) return false;
  const fromEnt = Math.min(nation.enterpriseWarehouse[goodId] ?? 0, amount);
  nation.enterpriseWarehouse[goodId] = Math.max(0, (nation.enterpriseWarehouse[goodId] ?? 0) - fromEnt);
  const rem = amount - fromEnt;
  if (rem > 0) {
    nation.nationalWarehouse[goodId] = Math.max(0, (nation.nationalWarehouse[goodId] ?? 0) - rem);
  }
  return true;
}

export function getTotalStock(nation: Nation, goodId: GoodId): number {
  return (nation.nationalWarehouse[goodId] ?? 0) + (nation.enterpriseWarehouse[goodId] ?? 0);
}

export function addNotification(
  state: WorldState,
  type: NotificationItem['type'],
  vi: string,
  en: string,
): void {
  state.notifications = [
    {
      id: `n_${state.year}_${state.month}_${state.day}_${Math.floor(nextRand(state) * 100000)}`,
      year: state.year,
      month: state.month,
      day: state.day,
      type,
      message: { vi, en },
    },
    ...state.notifications,
  ].slice(0, 24);
}

/**
 * Pure helper to calculate updated market price from supply, demand, inventory & transport.
 */
export function computeMarketPrice(
  basePrice: number,
  currentPrice: number,
  supply: number,
  demand: number,
  globalStock: number,
  transportFactor = 1.0,
): number {
  const safeSupply = Math.max(10, supply);
  const ratio = demand / safeSupply;
  const stockPressure = globalStock < demand * 1.2 ? 1.08 : globalStock > demand * 5 ? 0.93 : 1.0;
  const targetPrice = basePrice * clamp(ratio, 0.55, 1.85) * stockPressure * (0.92 + 0.08 * transportFactor);
  const blended = currentPrice * 0.72 + targetPrice * 0.28;
  return Number(clamp(blended, basePrice * 0.45, basePrice * 2.4).toFixed(3));
}

/**
 * Pure helper to compute monthly tax revenue & fiscal ledger from real economic activity.
 */
export function calculateMonthlyFinances(params: {
  year: number;
  month: number;
  taxes: TaxConfig;
  taxEfficiency: number;
  wagesPaid: number;
  factoryProfit: number;
  domesticConsumption: number;
  tradeVolume: number;
  ministrySpending: number;
  policyMonthlyCost: number;
  subsidyBase: number;
  debt: number;
  gdpAnnualized: number;
  inflationPct: number;
  tradeBalance: number;
}): FinancialLedgerEntry {
  const incomeTaxRev = params.wagesPaid * (params.taxes.incomeTax / 100) * params.taxEfficiency;
  const corporateTaxRev =
    Math.max(0, params.factoryProfit) * (params.taxes.corporateTax / 100) * params.taxEfficiency;
  const vatRev = params.domesticConsumption * (params.taxes.vatTax / 100) * params.taxEfficiency;
  const tariffRev = params.tradeVolume * (params.taxes.tariffRate / 100) * 0.55;
  const totalRevenue = incomeTaxRev + corporateTaxRev + vatRev + tariffRev;

  const ministryExpense = params.ministrySpending + params.policyMonthlyCost;
  const subsidyExpense = params.subsidyBase * (params.taxes.subsidyRate / 100);
  const debtInterestExpense = (params.debt * (params.taxes.interestRate / 100)) / 12;
  const totalExpense = ministryExpense + subsidyExpense + debtInterestExpense;
  const netBalance = totalRevenue - totalExpense;

  return {
    year: params.year,
    month: params.month,
    incomeTaxRev: Number(incomeTaxRev.toFixed(2)),
    corporateTaxRev: Number(corporateTaxRev.toFixed(2)),
    vatRev: Number(vatRev.toFixed(2)),
    tariffRev: Number(tariffRev.toFixed(2)),
    totalRevenue: Number(totalRevenue.toFixed(2)),
    ministryExpense: Number(ministryExpense.toFixed(2)),
    subsidyExpense: Number(subsidyExpense.toFixed(2)),
    debtInterestExpense: Number(debtInterestExpense.toFixed(2)),
    totalExpense: Number(totalExpense.toFixed(2)),
    netBalance: Number(netBalance.toFixed(2)),
    gdpAnnualized: Number(params.gdpAnnualized.toFixed(1)),
    inflationPct: Number(params.inflationPct.toFixed(2)),
    debt: Number(params.debt.toFixed(1)),
    tradeBalance: Number(params.tradeBalance.toFixed(2)),
  };
}

/**
 * Daily simulation tick: power/water balance, mining extraction, farming growth & harvest,
 * strict supply-chain factory production, and tech progress.
 */
export function runDailyTick(state: WorldState): void {
  // Reset daily global market flow accumulators slightly
  for (const g of ALL_GOOD_IDS) {
    state.market.supply[g] = Math.max(20, state.market.supply[g] * 0.96);
    state.market.demand[g] = Math.max(20, state.market.demand[g] * 0.96);
  }

  for (const nation of Object.values(state.nations)) {
    const provs = getNationProvinces(state, nation.id);
    const mods = getNationModifiers(nation);

    // 1. Power & Water Capacity vs Demand
    let powerCap = 0;
    let powerDem = 0;
    let waterCap = 0;
    let waterDem = 0;

    for (const p of provs) {
      for (const pp of p.powerPlants) {
        const def = POWER_PLANTS[pp.type];
        let fuelOk = true;
        if (def.fuelInput) {
          const fuelNeeded = def.fuelInput.perDay * pp.count;
          fuelOk = takeFromWarehouses(nation, def.fuelInput.goodId, fuelNeeded);
        }
        powerCap += def.capacityMW * pp.count * mods.powerOutput * (fuelOk ? 1 : 0.25);
      }
      waterCap += p.infrastructure.water * 140 + (p.hasRiver ? 180 : 0) + (p.hasLake ? 100 : 0);

      for (const f of p.farms) {
        waterDem += f.areaKHa * CROPS[f.cropId].waterPerHa * 0.25;
      }
      for (const m of p.mines) {
        if (m.reserves > 0) {
          powerDem += RESOURCES[m.resourceId].powerPerMineLevel * m.level;
        }
      }
      for (const fac of p.factories) {
        const def = INDUSTRIES[fac.industryId];
        powerDem += def.powerMW * fac.level;
        waterDem += def.waterUnits * fac.level;
      }
      // Civic residential power & water
      const popTotal = p.population.children + p.population.working + p.population.elderly;
      powerDem += popTotal * 0.004;
      waterDem += popTotal * 0.008;
    }

    nation.powerCapacityMW = Math.round(powerCap);
    nation.powerDemandMW = Math.round(powerDem);
    nation.waterCapacity = Math.round(waterCap);
    nation.waterDemand = Math.round(waterDem);

    const powerRatio = powerDem > 0 ? clamp(powerCap / powerDem, 0.15, 1) : 1;
    const waterRatio = waterDem > 0 ? clamp(waterCap / waterDem, 0.2, 1) : 1;

    // 2. Mining, Agriculture, and Strict Supply Chain Factories per province
    for (const p of provs) {
      let provDailyValue = 0;
      let provWorkersUsed = 0;

      // 2a. Mining (strict finite reserves!)
      for (const m of p.mines) {
        if (m.reserves <= 0 || m.level <= 0) {
          m.lastExtracted = 0;
          continue;
        }
        const def = RESOURCES[m.resourceId];
        const rawRate = m.level * 1.45 * mods.miningOutput * powerRatio;
        const extracted = Math.min(m.reserves, rawRate);
        m.reserves = Number(Math.max(0, m.reserves - extracted).toFixed(2));
        m.lastExtracted = Number(extracted.toFixed(2));

        nation.enterpriseWarehouse[m.resourceId] = Number(
          ((nation.enterpriseWarehouse[m.resourceId] ?? 0) + extracted * 0.7).toFixed(2),
        );
        nation.nationalWarehouse[m.resourceId] = Number(
          ((nation.nationalWarehouse[m.resourceId] ?? 0) + extracted * 0.3).toFixed(2),
        );
        state.market.supply[m.resourceId] += extracted;
        provWorkersUsed += def.workersPerMineLevel * m.level;

        const price = state.market.prices[m.resourceId];
        const rev = extracted * price;
        const cost = extracted * def.extractionCostPerUnit;
        provDailyValue += rev;
        nation.monthlyFactoryRevenue += rev;
        nation.monthlyFactoryProfit += rev - cost;
      }

      // 2b. Agriculture (9 crops with growth cycle, water, climate/terrain, yield)
      for (const farm of p.farms) {
        if (farm.areaKHa <= 0) continue;
        const def = CROPS[farm.cropId];
        const terrainMatch = def.idealTerrains.includes(p.terrain) ? 1.15 : 0.82;
        const infraBoost = 1 + p.infrastructure.water * 0.03;
        farm.productivity = Number((terrainMatch * waterRatio * mods.agriYield * infraBoost).toFixed(2));

        // Progress growth
        farm.growthProgress += 1 / def.growthDays;
        provWorkersUsed += farm.areaKHa * 0.45;

        // Daily farm upkeep paid out of real agricultural profit
        const dailyCost = (farm.areaKHa * def.costPerHa) / 30;
        nation.monthlyFactoryProfit -= dailyCost;

        if (farm.growthProgress >= 1) {
          farm.growthProgress -= 1;
          const harvestUnits = Number(((farm.areaKHa / 28) * def.baseYieldPerHa * farm.productivity).toFixed(2));
          farm.lastYield = harvestUnits;

          nation.nationalWarehouse[farm.cropId] = Number(
            ((nation.nationalWarehouse[farm.cropId] ?? 0) + harvestUnits * 0.55).toFixed(2),
          );
          nation.enterpriseWarehouse[farm.cropId] = Number(
            ((nation.enterpriseWarehouse[farm.cropId] ?? 0) + harvestUnits * 0.45).toFixed(2),
          );
          state.market.supply[farm.cropId] += harvestUnits;

          const harvestValue = harvestUnits * state.market.prices[farm.cropId];
          provDailyValue += harvestValue;
          nation.monthlyFactoryRevenue += harvestValue;
          nation.monthlyFactoryProfit += harvestValue;
        }
      }

      // 2c. Industry & Strict Supply Chain (NO output without inputs!)
      let availUnskilled = p.population.unskilled * 0.72;
      let availTech = p.population.technical * 0.85;
      let availHigh = p.population.highEd * 0.85;

      for (const fac of p.factories) {
        const def = INDUSTRIES[fac.industryId];
        const reqUnsk = def.laborUnskilled * fac.level;
        const reqTech = def.laborTechnical * fac.level;
        const reqHigh = def.laborHighEd * fac.level;

        const laborRatio = Math.min(
          reqUnsk > 0 ? clamp(availUnskilled / reqUnsk, 0, 1) : 1,
          reqTech > 0 ? clamp(availTech / reqTech, 0, 1) : 1,
          reqHigh > 0 ? clamp(availHigh / reqHigh, 0, 1) : 1,
        );

        availUnskilled = Math.max(0, availUnskilled - reqUnsk * laborRatio);
        availTech = Math.max(0, availTech - reqTech * laborRatio);
        availHigh = Math.max(0, availHigh - reqHigh * laborRatio);

        // Compute max achievable input ratio across ALL required materials
        let inputRatio = 1.0;
        for (const [inGood, qtyPerDay] of Object.entries(def.inputs) as Array<[GoodId, number]>) {
          const needed = qtyPerDay * fac.level;
          const avail = getTotalStock(nation, inGood);
          state.market.demand[inGood] += needed;
          if (needed > 0) {
            inputRatio = Math.min(inputRatio, clamp(avail / needed, 0, 1));
          }
        }

        const effectiveRatio = Math.min(powerRatio, waterRatio, laborRatio, inputRatio);
        fac.operatingRatio = Number(effectiveRatio.toFixed(2));

        // Determine clear shortage diagnostic
        if (inputRatio < 0.05) {
          fac.shortageReason = 'input';
        } else if (powerRatio < 0.75 && powerRatio <= waterRatio && powerRatio <= laborRatio) {
          fac.shortageReason = 'power';
        } else if (waterRatio < 0.75 && waterRatio <= laborRatio) {
          fac.shortageReason = 'water';
        } else if (laborRatio < 0.75) {
          fac.shortageReason = 'labor';
        } else if (inputRatio < 0.85) {
          fac.shortageReason = 'input';
        } else {
          fac.shortageReason = null;
        }

        const totalWorkers = (reqUnsk + reqTech + reqHigh) * Math.max(0.2, laborRatio);
        provWorkersUsed += totalWorkers;
        const dailyWages = (totalWorkers * def.monthlyWagePerWorker) / 30;
        const dailyMaint = (def.monthlyMaintenance * fac.level) / 30;
        nation.monthlyWagesPaid += dailyWages;

        if (effectiveRatio <= 0.001) {
          // Strict rule: zero production if missing raw materials / inputs!
          fac.lastDailyOutput = 0;
          fac.lastMonthlyProfit -= dailyWages + dailyMaint;
          nation.monthlyFactoryProfit -= dailyWages + dailyMaint;
          continue;
        }

        // Consume exact scaled raw materials
        let consumedCost = 0;
        for (const [inGood, qtyPerDay] of Object.entries(def.inputs) as Array<[GoodId, number]>) {
          const consumeQty = qtyPerDay * fac.level * effectiveRatio;
          takeFromWarehouses(nation, inGood, consumeQty);
          consumedCost += consumeQty * state.market.prices[inGood];
        }

        const produced = Number((def.outputPerDay * fac.level * effectiveRatio * mods.industryOutput).toFixed(3));
        fac.lastDailyOutput = produced;
        nation.enterpriseWarehouse[fac.industryId] = Number(
          ((nation.enterpriseWarehouse[fac.industryId] ?? 0) + produced * 0.75).toFixed(2),
        );
        nation.nationalWarehouse[fac.industryId] = Number(
          ((nation.nationalWarehouse[fac.industryId] ?? 0) + produced * 0.25).toFixed(2),
        );
        state.market.supply[fac.industryId] += produced;

        const outPrice = state.market.prices[fac.industryId];
        const revenue = produced * outPrice;
        const profit = revenue - consumedCost - dailyWages - dailyMaint;
        fac.lastMonthlyRevenue += revenue;
        fac.lastMonthlyProfit += profit;
        provDailyValue += Math.max(0, revenue - consumedCost * 0.6); // Value added for GDP
        nation.monthlyFactoryRevenue += revenue;
        nation.monthlyFactoryProfit += profit;
      }

      // Service sector baseline employment & wages tied to urban population and infrastructure
      const serviceWorkers = p.population.working * (0.28 + p.infrastructure.roads * 0.02);
      p.population.employed = Math.round(Math.min(p.population.working * 0.97, provWorkersUsed + serviceWorkers));
      const dailyServiceWages = (serviceWorkers * (p.population.avgWage / 1000)) / 30;
      nation.monthlyWagesPaid += dailyServiceWages;
      p.monthlyGdp += provDailyValue + dailyServiceWages * 1.45;
    }

    // 3. Tech Research Progress
    if (nation.currentResearch) {
      const node = TECH_TREE.find((t) => t.id === nation.currentResearch!.techId);
      if (node) {
        const popStats = getNationPopulation(state, nation.id);
        const sciFactor = clamp(popStats.scientists / Math.max(1, node.requiredScientists), 0.25, 1.5);
        const dailyBudget = node.costBudget / node.researchDays;
        if (nation.treasury >= dailyBudget) {
          nation.treasury = Number((nation.treasury - dailyBudget).toFixed(2));
          nation.currentResearch.spentBudget += dailyBudget;
          nation.currentResearch.progressDays += sciFactor * mods.researchSpeed;
          if (nation.currentResearch.progressDays >= node.researchDays) {
            if (!nation.researchedTechs.includes(node.id)) {
              nation.researchedTechs.push(node.id);
            }
            if (nation.isPlayer) {
              addNotification(
                state,
                'success',
                `Hoàn thành nghiên cứu công nghệ: ${node.name.vi}!`,
                `Technology unlocked: ${node.name.en}!`,
              );
            }
            nation.currentResearch = null;
          }
        }
      }
    }
  }
}

/**
 * Budget- and resource-constrained AI Nation monthly decision maker (ZERO cheating).
 */
export function runAiNationMonth(state: WorldState, nation: Nation): void {
  if (nation.isPlayer) return;
  const provs = getNationProvinces(state, nation.id);
  if (provs.length === 0) return;

  // 1. If power deficit, try building a real power plant if treasury & materials allow
  if (nation.powerCapacityMW < nation.powerDemandMW * 1.15) {
    const plantType: PowerPlantType = nation.researchedTechs.includes('ene_1') ? 'gas_power' : 'coal_power';
    const def = POWER_PLANTS[plantType];
    if (
      nation.treasury >= def.buildCost * 1.3 &&
      getTotalStock(nation, 'construction_materials') >= def.constructionMaterialsCost
    ) {
      const target = provs[Math.floor(nextRand(state) * provs.length)];
      nation.treasury -= def.buildCost;
      takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);
      const existing = target.powerPlants.find((pp) => pp.type === plantType);
      if (existing) existing.count += 1;
      else target.powerPlants.push({ type: plantType, count: 1 });
    }
  }

  // 2. Auto-trade surplus / buy missing raw materials using REAL treasury
  for (const g of ALL_GOOD_IDS) {
    const stock = getTotalStock(nation, g);
    const price = state.market.prices[g];
    if (stock > 260) {
      const sellQty = Math.round((stock - 180) * 0.35);
      if (sellQty > 5 && takeFromWarehouses(nation, g, sellQty)) {
        const rev = sellQty * price * 0.94;
        nation.treasury += rev;
        nation.monthlyTradeExports += rev;
        state.market.supply[g] += sellQty;
        state.market.globalStock[g] += sellQty;
      }
    } else if (stock < 22 && nation.treasury > price * 25 + 120) {
      const buyQty = 18;
      const cost = buyQty * price * 1.06;
      if (nation.treasury >= cost && state.market.globalStock[g] >= buyQty) {
        nation.treasury -= cost;
        nation.monthlyTradeImports += cost;
        nation.enterpriseWarehouse[g] += buyQty;
        state.market.demand[g] += buyQty;
        state.market.globalStock[g] = Math.max(0, state.market.globalStock[g] - buyQty);
      }
    }
  }

  // 3. Build factory or expand farm based on AI strategy (strictly paying real money & materials)
  if (nation.treasury > 260) {
    const targetProv = provs[Math.floor(nextRand(state) * provs.length)];
    const preferredIndustry: IndustryId =
      nation.aiStrategy === 'tech'
        ? nation.researchedTechs.includes('dig_1')
          ? 'electronics'
          : 'machinery'
        : nation.aiStrategy === 'industrial'
          ? 'steel'
          : nation.aiStrategy === 'agricultural'
            ? 'processed_food'
            : 'textiles';
    const def = INDUSTRIES[preferredIndustry];
    const techOk = !def.requiredTechId || nation.researchedTechs.includes(def.requiredTechId);
    if (
      techOk &&
      nation.treasury >= def.buildCost * 1.6 &&
      getTotalStock(nation, 'construction_materials') >= def.constructionMaterialsCost
    ) {
      nation.treasury -= def.buildCost;
      takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);
      const existing = targetProv.factories.find((f) => f.industryId === preferredIndustry);
      if (existing) {
        existing.level += 1;
      } else {
        targetProv.factories.push({
          id: `${targetProv.id}_ai_${preferredIndustry}_${state.year}_${state.month}`,
          industryId: preferredIndustry,
          level: 1,
          operatingRatio: 1,
          lastDailyOutput: 0,
          lastMonthlyRevenue: 0,
          lastMonthlyProfit: 0,
          shortageReason: null,
        });
      }
    }
  }

  // 4. Start research if idle and treasury permits
  if (!nation.currentResearch && nation.treasury > 220) {
    const available = TECH_TREE.filter(
      (t) =>
        !nation.researchedTechs.includes(t.id) &&
        (!t.prerequisiteId || nation.researchedTechs.includes(t.prerequisiteId)),
    );
    if (available.length > 0) {
      const pick = available[Math.floor(nextRand(state) * available.length)];
      if (nation.treasury >= pick.costBudget * 0.5) {
        nation.currentResearch = { techId: pick.id, progressDays: 0, spentBudget: 0 };
      }
    }
  }

  // 5. Occasionally send a realistic Trade or FDI offer to Vietnam (Player)
  const relToPlayer = nation.relations[state.playerNationId] ?? 0;
  const activeOffersCount = state.tradeOffers.length;
  if (activeOffersCount < 4 && relToPlayer > 5 && nextRand(state) < 0.09) {
    const expMonth = ((state.month + 3 - 1) % 12) + 1;
    const expYear = state.year + (state.month + 3 > 12 ? 1 : 0);

    if (nation.treasury > 1500 && relToPlayer >= 25 && nextRand(state) < 0.45) {
      const fdiAmount = Math.round(clamp(nation.treasury * 0.015, 25, 110));
      state.tradeOffers.push({
        id: `offer_${nation.id}_${state.year}_${state.month}_${Math.floor(nextRand(state) * 999)}`,
        fromNationId: nation.id,
        toNationId: state.playerNationId,
        type: 'fdi_investment',
        investmentAmount: fdiAmount,
        expiresMonth: expMonth,
        expiresYear: expYear,
        message: {
          vi: `${nation.name.vi} đề nghị gói đầu tư FDI $${fdiAmount}M vào các khu công nghiệp Việt Nam.`,
          en: `${nation.name.en} offers a $${fdiAmount}M FDI investment package for Vietnam's industrial zones.`,
        },
      });
    } else {
      const buyGoods: GoodId[] = ['rice', 'coffee', 'rubber', 'aquaculture', 'textiles', 'coal', 'oil'];
      const chosenGood = buyGoods[Math.floor(nextRand(state) * buyGoods.length)];
      const qty = 45 + Math.floor(nextRand(state) * 45);
      const premiumPrice = Number((state.market.prices[chosenGood] * 1.12).toFixed(3));
      state.tradeOffers.push({
        id: `offer_${nation.id}_${state.year}_${state.month}_${Math.floor(nextRand(state) * 999)}`,
        fromNationId: nation.id,
        toNationId: state.playerNationId,
        type: 'buy_from_player',
        goodId: chosenGood,
        quantity: qty,
        pricePerUnit: premiumPrice,
        expiresMonth: expMonth,
        expiresYear: expYear,
        message: {
          vi: `${nation.name.vi} đề nghị mua ${qty} đơn vị hàng xuất khẩu với giá ưu đãi +12%.`,
          en: `${nation.name.en} offers to buy ${qty} export units at a +12% premium price.`,
        },
      });
    }
  }
}

function maybeTriggerEvent(state: WorldState): void {
  if (state.activeEvent) return;
  const player = state.nations[state.playerNationId];

  // Condition-triggered events first
  if (player.powerCapacityMW < player.powerDemandMW * 0.85 && nextRand(state) < 0.35) {
    state.activeEvent = {
      id: `evt_power_${state.year}_${state.month}`,
      templateId: 'power_shortage',
      year: state.year,
      month: state.month,
      category: 'crisis',
      title: { vi: 'Thiếu điện nghiêm trọng trên lưới quốc gia', en: 'National Power Grid Shortage' },
      description: {
        vi: 'Nhu cầu điện sản xuất vượt quá công suất phát điện. Nhiều khu công nghiệp phải chạy luân phiên.',
        en: 'Industrial power demand has exceeded grid capacity, forcing rolling blackouts across factories.',
      },
      choices: [
        {
          id: 'import_emergency_fuel',
          label: { vi: 'Nhập khẩn cấp nhiên liệu & máy phát ($35M)', en: 'Emergency fuel & generator import ($35M)' },
          effectSummary: { vi: '-$35M ngân sách, +80 Than & Khí đốt, +3 Hài lòng', en: '-$35M treasury, +80 Coal & Gas, +3 Happiness' },
          treasuryDelta: -35,
          happinessDelta: 3,
          goodDelta: { coal: 50, gas: 30 },
        },
        {
          id: 'ration_power',
          label: { vi: 'Cắt điện luân phiên để giữ ngân sách', en: 'Enforce rolling rationing to protect budget' },
          effectSummary: { vi: 'Không tốn tiền ngay, -6 Hài lòng, +0.8% Lạm phát', en: 'No upfront cost, -6 Happiness, +0.8% Inflation' },
          happinessDelta: -6,
          inflationDelta: 0.8,
        },
      ],
    };
    return;
  }

  if (player.inflationPct > 16 && nextRand(state) < 0.3) {
    state.activeEvent = {
      id: `evt_infl_${state.year}_${state.month}`,
      templateId: 'inflation_surge',
      year: state.year,
      month: state.month,
      category: 'economy',
      title: { vi: 'Làn sóng lạm phát tăng cao', en: 'Inflation Surge Pressure' },
      description: {
        vi: 'Giá hàng hóa thiết yếu tăng nhanh làm giảm sức mua người lao động và gây áp lực lên đồng nội tệ.',
        en: 'Rapidly rising consumer prices are eroding worker purchasing power and pressuring the currency.',
      },
      choices: [
        {
          id: 'stabilize_reserves',
          label: { vi: 'Xuất quỹ bình ổn giá ($40M)', en: 'Deploy price stabilization fund ($40M)' },
          effectSummary: { vi: '-$40M ngân sách, -3.5% Lạm phát, +4 Hài lòng', en: '-$40M treasury, -3.5% Inflation, +4 Happiness' },
          treasuryDelta: -40,
          inflationDelta: -3.5,
          happinessDelta: 4,
        },
        {
          id: 'let_market_adjust',
          label: { vi: 'Thả nổi giá theo thị trường', en: 'Let market prices adjust freely' },
          effectSummary: { vi: 'Không tốn ngân sách, -5 Hài lòng, +1.2% Lạm phát', en: 'No fiscal cost, -5 Happiness, +1.2% Inflation' },
          happinessDelta: -5,
          inflationDelta: 1.2,
        },
      ],
    };
    return;
  }

  // Periodic random events (approx every 5-6 months)
  if (nextRand(state) > 0.18) return;
  const roll = nextRand(state);

  if (roll < 0.22) {
    state.activeEvent = {
      id: `evt_flood_${state.year}_${state.month}`,
      templateId: 'mekong_flood',
      year: state.year,
      month: state.month,
      category: 'climate',
      title: { vi: 'Lũ lớn tại Đồng bằng Sông Cửu Long', en: 'Major Flood in Mekong Delta' },
      description: {
        vi: 'Mưa bão kéo dài gây ngập nhiều vùng trồng lúa và nuôi trồng thủy sản miền Tây.',
        en: 'Heavy monsoon rains have flooded rice paddies and aquaculture farms across the Mekong Delta.',
      },
      choices: [
        {
          id: 'relief_dikes',
          label: { vi: 'Cứu trợ khẩn cấp & gia cố đê điều ($30M)', en: 'Emergency relief & dike reinforcement ($30M)' },
          effectSummary: { vi: '-$30M ngân sách, giảm thiệt hại lúa gạo, +5 Hài lòng', en: '-$30M treasury, limits crop loss, +5 Happiness' },
          treasuryDelta: -30,
          happinessDelta: 5,
          goodDelta: { rice: -20 },
        },
        {
          id: 'local_response',
          label: { vi: 'Để địa phương tự khắc phục', en: 'Leave response to local authorities' },
          effectSummary: { vi: '-70 Lúa gạo, -35 Thủy sản, -6 Hài lòng', en: '-70 Rice, -35 Aquaculture, -6 Happiness' },
          happinessDelta: -6,
          goodDelta: { rice: -70, aquaculture: -35 },
        },
      ],
    };
  } else if (roll < 0.44) {
    state.activeEvent = {
      id: `evt_drought_${state.year}_${state.month}`,
      templateId: 'central_drought',
      year: state.year,
      month: state.month,
      category: 'climate',
      title: { vi: 'Hạn hán kéo dài tại Miền Trung & Tây Nguyên', en: 'Severe Drought in Central Highlands' },
      description: {
        vi: 'Nắng nóng gay gắt làm suy giảm mực nước hồ thủy điện và ảnh hưởng mạnh vùng trồng cà phê, cao su.',
        en: 'Prolonged dry weather lowers hydro reservoirs and threatens coffee and rubber plantations.',
      },
      choices: [
        {
          id: 'irrigation_aid',
          label: { vi: 'Cấp kinh phí bơm tưới chống hạn ($24M)', en: 'Fund emergency irrigation pumps ($24M)' },
          effectSummary: { vi: '-$24M ngân sách, giữ ổn định cà phê, +3 Hài lòng', en: '-$24M treasury, preserves coffee output, +3 Happiness' },
          treasuryDelta: -24,
          happinessDelta: 3,
        },
        {
          id: 'accept_crop_drop',
          label: { vi: 'Chấp nhận sụt giảm vụ mùa', en: 'Accept seasonal harvest loss' },
          effectSummary: { vi: '-45 Cà phê, -35 Cao su, -4 Hài lòng', en: '-45 Coffee, -35 Rubber, -4 Happiness' },
          happinessDelta: -4,
          goodDelta: { coffee: -45, rubber: -35 },
        },
      ],
    };
  } else if (roll < 0.66) {
    state.activeEvent = {
      id: `evt_discovery_${state.year}_${state.month}`,
      templateId: 'resource_discovery',
      year: state.year,
      month: state.month,
      category: 'opportunity',
      title: { vi: 'Phát hiện mỏ Dầu khí mới ngoài khơi thềm lục địa', en: 'Offshore Oil & Gas Deposit Discovered' },
      description: {
        vi: 'Đội thăm dò địa chất xác nhận trữ lượng dầu mỏ mới có giá trị thương mại cao gần Đông Nam Bộ.',
        en: 'Geological survey confirms a commercially viable offshore oil field near the Southeast coast.',
      },
      choices: [
        {
          id: 'national_explore',
          label: { vi: 'Đầu tư thăm dò khai thác quốc gia ($28M)', en: 'Invest in national extraction survey ($28M)' },
          effectSummary: { vi: '-$28M ngân sách, +8,500 trữ lượng Dầu mỏ & +45 Dầu ngay', en: '-$28M treasury, +8,500 Oil reserves & +45 Oil stock' },
          treasuryDelta: -28,
          reserveDiscovery: { resourceId: 'oil', amount: 8500 },
          goodDelta: { oil: 45 },
        },
        {
          id: 'joint_venture',
          label: { vi: 'Liên doanh quốc tế thu phí bản quyền', en: 'License international joint venture' },
          effectSummary: { vi: '+$38M ngân sách, +3,500 trữ lượng Dầu, +4 Quan hệ quốc tế', en: '+$38M treasury, +3,500 Oil reserves, +4 Relations' },
          treasuryDelta: 38,
          reserveDiscovery: { resourceId: 'oil', amount: 3500 },
          relationAllDelta: 4,
        },
      ],
    };
  } else if (roll < 0.84) {
    state.activeEvent = {
      id: `evt_fdi_${state.year}_${state.month}`,
      templateId: 'fdi_opportunity',
      year: state.year,
      month: state.month,
      category: 'diplomacy',
      title: { vi: 'Cơ hội làn sóng đầu tư FDI Châu Á', en: 'Asia-Pacific FDI Investment Wave' },
      description: {
        vi: 'Các tập đoàn sản xuất từ Nhật Bản, Hàn Quốc và Singapore đang tìm địa điểm mở rộng nhà máy tại Việt Nam.',
        en: 'Manufacturers from Japan, South Korea, and Singapore are looking to expand factories into Vietnam.',
      },
      choices: [
        {
          id: 'welcome_fdi',
          label: { vi: 'Mở rộng ưu đãi hạ tầng đón FDI', en: 'Approve streamlined FDI incentives' },
          effectSummary: { vi: '+$65M vốn ngoại, +40 Vật liệu xây dựng, +6 Quan hệ quốc tế', en: '+$65M capital inflow, +40 Construction Materials, +6 Relations' },
          treasuryDelta: 65,
          relationAllDelta: 6,
          goodDelta: { construction_materials: 40 },
        },
        {
          id: 'require_tech_transfer',
          label: { vi: 'Yêu cầu chuyển giao công nghệ đi kèm', en: 'Require domestic technology transfer' },
          effectSummary: { vi: '+$30M vốn ngoại, +35 ngày tiến độ nghiên cứu công nghệ', en: '+$30M capital, +35 days tech research progress' },
          treasuryDelta: 30,
          techProgressBonusDays: 35,
          relationAllDelta: 2,
        },
      ],
    };
  } else {
    state.activeEvent = {
      id: `evt_tech_${state.year}_${state.month}`,
      templateId: 'tech_breakthrough',
      year: state.year,
      month: state.month,
      category: 'opportunity',
      title: { vi: 'Đột phá nghiên cứu tại Viện Khoa học Việt Nam', en: 'Breakthrough at Vietnam Academy of Science' },
      description: {
        vi: 'Các kỹ sư trong nước đạt tiến bộ quan trọng trong tối ưu dây chuyền và nâng cao năng suất.',
        en: 'Domestic engineers achieved a major breakthrough in process optimization and industrial yield.',
      },
      choices: [
        {
          id: 'fund_scaleup',
          label: { vi: 'Tài trợ nhân rộng ứng dụng ($20M)', en: 'Fund national scale-up ($20M)' },
          effectSummary: { vi: '-$20M ngân sách, +55 ngày tiến độ công nghệ, +4 Hài lòng', en: '-$20M treasury, +55 days tech research, +4 Happiness' },
          treasuryDelta: -20,
          techProgressBonusDays: 55,
          happinessDelta: 4,
        },
        {
          id: 'publish_openly',
          label: { vi: 'Công bố hợp tác khoa học quốc tế', en: 'Publish for international scientific exchange' },
          effectSummary: { vi: '+25 ngày nghiên cứu, +5 Quan hệ với mọi quốc gia', en: '+25 research days, +5 Relations with all nations' },
          techProgressBonusDays: 25,
          relationAllDelta: 5,
        },
      ],
    };
  }
}

/**
 * Monthly tick: domestic demand, dynamic global market prices, taxes, spending, inflation, GDP, AI decisions & events.
 */
export function runMonthlyTick(state: WorldState): void {
  // 1. Population-driven domestic consumption & market demand
  for (const nation of Object.values(state.nations)) {
    const pop = getNationPopulation(state, nation.id);
    const popM = pop.total / 1000;
    const livingMult = 0.6 + (nation.qualityOfLife / 100) * 1.1;

    const consumerBasket: Array<[GoodId, number]> = [
      ['rice', popM * 0.65],
      ['vegetables', popM * 0.35],
      ['processed_food', popM * 0.32 * livingMult],
      ['textiles', popM * 0.22 * livingMult],
      ['construction_materials', popM * 0.14 * livingMult],
      ['electronics', popM * 0.08 * livingMult],
      ['automobiles', popM * 0.03 * livingMult],
    ];

    let domesticConsValue = 0;
    let foodFulfilled = 0;
    let foodRequired = 0;

    for (const [goodId, qty] of consumerBasket) {
      state.market.demand[goodId] += qty;
      const avail = getTotalStock(nation, goodId);
      const bought = Math.min(avail, qty);
      if (bought > 0) {
        takeFromWarehouses(nation, goodId, bought);
      }
      const price = state.market.prices[goodId];
      domesticConsValue += bought * price;
      if (goodId === 'rice' || goodId === 'vegetables' || goodId === 'processed_food') {
        foodFulfilled += bought;
        foodRequired += qty;
      }
    }

    nation.monthlyDomesticConsumption = domesticConsValue;

    // Food security affects happiness & inflation
    const foodRatio = foodRequired > 0 ? clamp(foodFulfilled / foodRequired, 0, 1) : 1;
    if (foodRatio < 0.72) {
      nation.happiness = clamp(nation.happiness - 2.2, 5, 100);
      nation.inflationPct = clamp(nation.inflationPct + 0.65, -2, 65);
    } else if (foodRatio > 0.92) {
      nation.happiness = clamp(nation.happiness + 0.5, 5, 100);
    }

    // 2. Run AI decisions (non-cheating)
    runAiNationMonth(state, nation);
  }

  // 3. Update global market prices dynamically from supply, demand & global stock
  for (const g of ALL_GOOD_IDS) {
    const bp = getGoodBasePrice(g);
    let totalWorldStock = 0;
    for (const n of Object.values(state.nations)) {
      totalWorldStock += getTotalStock(n, g);
    }
    state.market.globalStock[g] = Number(totalWorldStock.toFixed(1));
    const newPrice = computeMarketPrice(
      bp,
      state.market.prices[g],
      state.market.supply[g],
      state.market.demand[g],
      state.market.globalStock[g],
      1.0,
    );
    state.market.prices[g] = newPrice;
    const hist = state.market.priceHistory[g];
    hist.push(newPrice);
    if (hist.length > 18) hist.shift();
  }

  // 4. Monthly fiscal accounting, inflation, GDP, relations drift
  for (const nation of Object.values(state.nations)) {
    const provs = getNationProvinces(state, nation.id);
    const mods = getNationModifiers(nation);
    const pop = getNationPopulation(state, nation.id);

    const ministrySpending = Object.values(nation.ministries).reduce((sum, m) => sum + m.budgetAllocation, 0);
    const provMonthlyGdpSum = provs.reduce((sum, p) => sum + p.monthlyGdp, 0);
    const annualizedGdp = Math.max(
      nation.gdp * 0.85,
      nation.gdp * 0.78 + (provMonthlyGdpSum * 12 + nation.monthlyDomesticConsumption * 12 + (nation.monthlyTradeExports - nation.monthlyTradeImports) * 12) * 0.22,
    );
    nation.gdp = Number(annualizedGdp.toFixed(1));

    const tradeVolume = nation.monthlyTradeExports + nation.monthlyTradeImports;
    const tradeBalance = nation.monthlyTradeExports - nation.monthlyTradeImports;

    const ledger = calculateMonthlyFinances({
      year: state.year,
      month: state.month,
      taxes: nation.taxes,
      taxEfficiency: mods.taxEfficiency,
      wagesPaid: Math.max(nation.monthlyWagesPaid, nation.gdp * 0.028),
      factoryProfit: Math.max(nation.monthlyFactoryProfit, nation.gdp * 0.015),
      domesticConsumption: Math.max(nation.monthlyDomesticConsumption, nation.gdp * 0.025),
      tradeVolume,
      ministrySpending,
      policyMonthlyCost: mods.policyMonthlyCost,
      subsidyBase: Math.max(nation.monthlyFactoryRevenue * 0.15, 25),
      debt: nation.debt,
      gdpAnnualized: nation.gdp,
      inflationPct: nation.inflationPct,
      tradeBalance,
    });

    nation.treasury = Number((nation.treasury + ledger.netBalance).toFixed(2));
    // If treasury goes negative, emergency sovereign borrowing automatically adds real debt
    if (nation.treasury < 0) {
      const shortfall = Math.abs(nation.treasury);
      nation.debt = Number((nation.debt + shortfall).toFixed(2));
      nation.treasury = 0;
      nation.inflationPct = clamp(nation.inflationPct + 0.45, -2, 65);
    }

    // Inflation dynamics: interest rate dampens inflation; deficit & debt raise it
    const debtToGdp = nation.debt / Math.max(100, nation.gdp);
    const interestCooling = (nation.taxes.interestRate - 5.5) * 0.18;
    const deficitPressure = ledger.netBalance < 0 ? 0.35 : -0.12;
    const targetInfl = clamp(
      nation.inflationPct +
        (deficitPressure + debtToGdp * 1.4 - interestCooling + mods.inflationPolicyDelta * 0.15) * 0.35,
      0.5,
      45,
    );
    nation.inflationPct = Number(targetInfl.toFixed(2));
    // VND exchange rate shifts realistically with Vietnam inflation
    if (nation.id === 'vn') {
      nation.exchangeRateVnd = Math.round(nation.exchangeRateVnd * (1 + Math.max(0, nation.inflationPct - 3) / 1400));
    }

    // Unemployment & happiness
    nation.unemploymentPct = Number(
      clamp(((pop.working - pop.employed) / Math.max(1, pop.working)) * 100, 1.5, 35).toFixed(1),
    );
    const taxDrag = Math.max(0, (nation.taxes.incomeTax + nation.taxes.vatTax - 30) * 0.12);
    const inflDrag = Math.max(0, (nation.inflationPct - 6) * 0.12);
    nation.happiness = Number(
      clamp(
        nation.happiness + (mods.happinessPolicyDelta * 0.08 - taxDrag - inflDrag + (nation.qualityOfLife - 50) * 0.03),
        10,
        100,
      ).toFixed(1),
    );

    nation.monthlyHistory.push(ledger);
    if (nation.monthlyHistory.length > 24) nation.monthlyHistory.shift();

    // Diplomatic relation gradual normalization with Foreign Minister
    const foreignMin = MINISTER_POOL.find((m) => m.id === nation.ministries.foreign.ministerId);
    if (foreignMin && foreignMin.effectKey === 'for_rel') {
      for (const otherId of Object.keys(nation.relations)) {
        nation.relations[otherId] = clamp(Number((nation.relations[otherId] + 0.25).toFixed(1)), -100, 100);
      }
    }

    // Reset monthly accumulators
    nation.monthlyTradeExports = 0;
    nation.monthlyTradeImports = 0;
    nation.monthlyFactoryRevenue = 0;
    nation.monthlyFactoryProfit = 0;
    nation.monthlyWagesPaid = 0;
    nation.monthlyDomesticConsumption = 0;
    for (const p of provs) {
      p.monthlyGdp = 0;
      for (const fac of p.factories) {
        fac.lastMonthlyRevenue = 0;
        fac.lastMonthlyProfit = 0;
      }
    }
  }

  // Expire old trade offers
  state.tradeOffers = state.tradeOffers.filter(
    (o) => o.expiresYear > state.year || (o.expiresYear === state.year && o.expiresMonth >= state.month),
  );

  // Trigger condition/random event for player
  maybeTriggerEvent(state);
}

/**
 * Quarterly tick: population growth, aging, education skill upgrades, health & housing quality of life.
 */
export function runQuarterlyTick(state: WorldState): void {
  for (const nation of Object.values(state.nations)) {
    const provs = getNationProvinces(state, nation.id);
    const mods = getNationModifiers(nation);
    const eduBudgetFactor = clamp(nation.ministries.education.budgetAllocation / 12, 0.4, 2.2);
    const healthBudgetFactor = clamp(nation.ministries.health.budgetAllocation / 12, 0.4, 2.2);

    let qolSum = 0;
    for (const p of provs) {
      const pop = p.population;
      const totalPop = pop.children + pop.working + pop.elderly;
      const birthRate = 0.0045 * (0.85 + pop.healthIndex / 250);
      const agingToWork = Math.round(pop.children * 0.012);
      const agingToElder = Math.round(pop.working * 0.005);
      const deaths = Math.round(pop.elderly * (0.018 - pop.healthIndex / 12000));

      pop.children = Math.max(10, pop.children + Math.round(totalPop * birthRate) - agingToWork);
      pop.working = Math.max(20, pop.working + agingToWork - agingToElder);
      pop.elderly = Math.max(5, pop.elderly + agingToElder - deaths);

      // Update education, health, housing indices
      pop.educationIndex = Number(
        clamp(pop.educationIndex + (p.infrastructure.schools * 0.14 * eduBudgetFactor - 0.2), 20, 99).toFixed(1),
      );
      pop.healthIndex = Number(
        clamp(
          pop.healthIndex + (p.infrastructure.hospitals * 0.14 * healthBudgetFactor + mods.healthTechBonus * 0.02 - 0.18 - p.pollution * 0.005),
          20,
          99,
        ).toFixed(1),
      );
      pop.housingIndex = Number(
        clamp(pop.housingIndex + (p.infrastructure.housing * 0.12 - 0.15), 20, 99).toFixed(1),
      );

      // Skill tier upgrades from education
      const upgradeRate = (pop.educationIndex / 100) * 0.012 * eduBudgetFactor;
      const toTech = Math.round(pop.unskilled * upgradeRate);
      const toHigh = Math.round(pop.technical * upgradeRate * 0.65);
      pop.unskilled = Math.max(10, pop.unskilled + agingToWork - toTech);
      pop.technical = Math.max(5, pop.technical + toTech - toHigh);
      pop.highEd = Math.max(2, pop.highEd + toHigh);

      // Normalize working tiers to equal pop.working
      const tierSum = pop.unskilled + pop.technical + pop.highEd;
      if (tierSum > 0) {
        const scale = pop.working / tierSum;
        pop.unskilled = Math.round(pop.unskilled * scale);
        pop.technical = Math.round(pop.technical * scale);
        pop.highEd = Math.max(1, pop.working - pop.unskilled - pop.technical);
      }

      // Province pollution update
      const facPoll = p.factories.reduce((s, f) => s + INDUSTRIES[f.industryId].pollutionPerLevel * f.level, 0);
      const pwrPoll = p.powerPlants.reduce((s, pp) => s + POWER_PLANTS[pp.type].pollution * pp.count, 0);
      p.pollution = Number(clamp(facPoll + pwrPoll + mods.pollutionPolicyDelta, 0, 100).toFixed(1));

      qolSum += pop.educationIndex * 0.35 + pop.healthIndex * 0.35 + pop.housingIndex * 0.3 - p.pollution * 0.12;
    }

    if (provs.length > 0) {
      nation.qualityOfLife = Number(clamp(qolSum / provs.length, 15, 99).toFixed(1));
    }
  }
}

/**
 * Annual tick: real YoY GDP growth calculation, annual ledger snapshot, milestone checks.
 */
export function runAnnualTick(state: WorldState): void {
  for (const nation of Object.values(state.nations)) {
    const prev = Math.max(1, nation.prevYearGdp);
    nation.gdpGrowthPct = Number((((nation.gdp - prev) / prev) * 100).toFixed(2));
    nation.prevYearGdp = nation.gdp;

    const latestMonth = nation.monthlyHistory[nation.monthlyHistory.length - 1];
    if (latestMonth) {
      const yearMonths = nation.monthlyHistory.slice(-12);
      const annualEntry: FinancialLedgerEntry = {
        ...latestMonth,
        incomeTaxRev: Number(yearMonths.reduce((s, e) => s + e.incomeTaxRev, 0).toFixed(1)),
        corporateTaxRev: Number(yearMonths.reduce((s, e) => s + e.corporateTaxRev, 0).toFixed(1)),
        vatRev: Number(yearMonths.reduce((s, e) => s + e.vatRev, 0).toFixed(1)),
        tariffRev: Number(yearMonths.reduce((s, e) => s + e.tariffRev, 0).toFixed(1)),
        totalRevenue: Number(yearMonths.reduce((s, e) => s + e.totalRevenue, 0).toFixed(1)),
        ministryExpense: Number(yearMonths.reduce((s, e) => s + e.ministryExpense, 0).toFixed(1)),
        subsidyExpense: Number(yearMonths.reduce((s, e) => s + e.subsidyExpense, 0).toFixed(1)),
        debtInterestExpense: Number(yearMonths.reduce((s, e) => s + e.debtInterestExpense, 0).toFixed(1)),
        totalExpense: Number(yearMonths.reduce((s, e) => s + e.totalExpense, 0).toFixed(1)),
        netBalance: Number(yearMonths.reduce((s, e) => s + e.netBalance, 0).toFixed(1)),
        tradeBalance: Number(yearMonths.reduce((s, e) => s + e.tradeBalance, 0).toFixed(1)),
      };
      nation.annualHistory.push(annualEntry);
      if (nation.annualHistory.length > 30) nation.annualHistory.shift();
    }
  }

  // Evaluate Vietnam Milestones (up to #1 Global Superpower)
  const player = state.nations[state.playerNationId];
  const sortedByGdp = Object.values(state.nations).sort((a, b) => b.gdp - a.gdp);
  const playerRank = sortedByGdp.findIndex((n) => n.id === player.id) + 1;

  for (const ms of state.milestones) {
    if (ms.achieved) continue;
    let reached = false;
    if (ms.targetType === 'gdp' && player.gdp >= ms.targetValue) reached = true;
    if (ms.targetType === 'rank' && playerRank <= ms.targetValue) reached = true;
    if (ms.targetType === 'tech' && player.researchedTechs.length >= ms.targetValue) reached = true;
    if (ms.targetType === 'qol' && player.qualityOfLife >= ms.targetValue) reached = true;

    if (reached) {
      ms.achieved = true;
      ms.achievedYear = state.year;
      addNotification(
        state,
        'success',
        `Cột mốc lịch sử đạt được: ${ms.title.vi} (${state.year})!`,
        `Historic milestone achieved: ${ms.title.en} (${state.year})!`,
      );
    }
  }
}

/**
 * Advances simulation clock by `hours` (scheduled ticks: hour -> day -> month -> quarter -> year).
 * Returns a fresh cloned state cleanly for React immutability.
 */
export function advanceSimulationHours(prevState: WorldState, hours: number): {
  state: WorldState;
  didMonthPass: boolean;
  didYearPass: boolean;
} {
  const state: WorldState = structuredClone(prevState);
  let didMonthPass = false;
  let didYearPass = false;

  state.hour += hours;
  while (state.hour >= 24) {
    state.hour -= 24;
    state.day += 1;
    runDailyTick(state);

    if (state.day > 30) {
      state.day = 1;
      state.month += 1;
      didMonthPass = true;
      runMonthlyTick(state);

      if (state.month === 4 || state.month === 7 || state.month === 10 || state.month === 13) {
        runQuarterlyTick(state);
      }

      if (state.month > 12) {
        state.month = 1;
        state.year += 1;
        didYearPass = true;
        runAnnualTick(state);
      }
    }
  }

  return { state, didMonthPass, didYearPass };
}

// =============================================================================
// PLAYER ACTIONS (Validated, Pure Reducers)
// =============================================================================

export interface ActionResult {
  ok: boolean;
  state: WorldState;
  error?: { vi: string; en: string };
}

export function buildFactory(prevState: WorldState, provinceId: string, industryId: IndustryId): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  const def = INDUSTRIES[industryId];

  if (!prov || prov.nationId !== nation.id) {
    return { ok: false, state: prevState, error: { vi: 'Chỉ có thể xây trong tỉnh của Việt Nam.', en: 'Can only build inside Vietnam provinces.' } };
  }
  if (def.requiredTechId && !nation.researchedTechs.includes(def.requiredTechId)) {
    return { ok: false, state: prevState, error: { vi: 'Cần nghiên cứu công nghệ mở khóa ngành này trước.', en: 'Required technology not yet researched.' } };
  }
  if (nation.treasury < def.buildCost) {
    return { ok: false, state: prevState, error: { vi: 'Không đủ ngân sách để xây nhà máy.', en: 'Insufficient treasury funds.' } };
  }
  if (getTotalStock(nation, 'construction_materials') < def.constructionMaterialsCost) {
    return {
      ok: false,
      state: prevState,
      error: {
        vi: `Cần ${def.constructionMaterialsCost} Vật liệu Xây dựng trong kho.`,
        en: `Requires ${def.constructionMaterialsCost} Construction Materials in stock.`,
      },
    };
  }

  nation.treasury = Number((nation.treasury - def.buildCost).toFixed(2));
  takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);

  const existing = prov.factories.find((f) => f.industryId === industryId);
  if (existing) {
    existing.level += 1;
  } else {
    prov.factories.push({
      id: `${prov.id}_fac_${industryId}_${Date.now()}`,
      industryId,
      level: 1,
      operatingRatio: 1,
      lastDailyOutput: 0,
      lastMonthlyRevenue: 0,
      lastMonthlyProfit: 0,
      shortageReason: null,
    });
  }

  addNotification(
    state,
    'success',
    `Đã xây dựng ${def.name.vi} tại ${prov.name.vi}.`,
    `Built ${def.name.en} in ${prov.name.en}.`,
  );
  return { ok: true, state };
}

export function buildPowerPlant(prevState: WorldState, provinceId: string, plantType: PowerPlantType): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  const def = POWER_PLANTS[plantType];

  if (!prov || prov.nationId !== nation.id) {
    return { ok: false, state: prevState, error: { vi: 'Tỉnh không hợp lệ.', en: 'Invalid province.' } };
  }
  if (def.requiredTechId && !nation.researchedTechs.includes(def.requiredTechId)) {
    return { ok: false, state: prevState, error: { vi: 'Chưa mở khóa công nghệ năng lượng này.', en: 'Energy tech not unlocked yet.' } };
  }
  if (nation.treasury < def.buildCost) {
    return { ok: false, state: prevState, error: { vi: 'Không đủ ngân sách xây nhà máy điện.', en: 'Insufficient treasury.' } };
  }
  if (getTotalStock(nation, 'construction_materials') < def.constructionMaterialsCost) {
    return {
      ok: false,
      state: prevState,
      error: {
        vi: `Cần ${def.constructionMaterialsCost} Vật liệu Xây dựng.`,
        en: `Requires ${def.constructionMaterialsCost} Construction Materials.`,
      },
    };
  }

  nation.treasury = Number((nation.treasury - def.buildCost).toFixed(2));
  takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);

  const existing = prov.powerPlants.find((p) => p.type === plantType);
  if (existing) existing.count += 1;
  else prov.powerPlants.push({ type: plantType, count: 1 });
  nation.powerCapacityMW += def.capacityMW;

  addNotification(
    state,
    'success',
    `Khánh thành ${def.name.vi} (+${def.capacityMW} MW) tại ${prov.name.vi}.`,
    `Commissioned ${def.name.en} (+${def.capacityMW} MW) in ${prov.name.en}.`,
  );
  return { ok: true, state };
}

export function buildInfrastructure(prevState: WorldState, provinceId: string, infraType: InfraType): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  const def = INFRASTRUCTURE[infraType];

  if (!prov || prov.nationId !== nation.id) {
    return { ok: false, state: prevState, error: { vi: 'Tỉnh không hợp lệ.', en: 'Invalid province.' } };
  }
  if (prov.infrastructure[infraType] >= 10) {
    return { ok: false, state: prevState, error: { vi: 'Hạ tầng đã đạt cấp tối đa (10).', en: 'Infrastructure already at max level (10).' } };
  }
  if (nation.treasury < def.buildCost) {
    return { ok: false, state: prevState, error: { vi: 'Không đủ ngân sách.', en: 'Insufficient treasury.' } };
  }
  if (getTotalStock(nation, 'construction_materials') < def.constructionMaterialsCost) {
    return {
      ok: false,
      state: prevState,
      error: {
        vi: `Cần ${def.constructionMaterialsCost} Vật liệu Xây dựng.`,
        en: `Requires ${def.constructionMaterialsCost} Construction Materials.`,
      },
    };
  }

  nation.treasury = Number((nation.treasury - def.buildCost).toFixed(2));
  takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);
  prov.infrastructure[infraType] += 1;

  addNotification(
    state,
    'success',
    `Nâng cấp ${def.name.vi} lên cấp ${prov.infrastructure[infraType]} tại ${prov.name.vi}.`,
    `Upgraded ${def.name.en} to Lv.${prov.infrastructure[infraType]} in ${prov.name.en}.`,
  );
  return { ok: true, state };
}

export function expandFarm(prevState: WorldState, provinceId: string, cropId: CropId, addKHa: number): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];

  if (!prov || prov.nationId !== nation.id) {
    return { ok: false, state: prevState, error: { vi: 'Tỉnh không hợp lệ.', en: 'Invalid province.' } };
  }

  const usedArable = prov.farms.reduce((s, f) => s + f.areaKHa, 0);
  if (addKHa > 0 && usedArable + addKHa > prov.arableLandKHa) {
    return { ok: false, state: prevState, error: { vi: 'Vượt quá quỹ đất nông nghiệp của tỉnh.', en: 'Exceeds province arable land limit.' } };
  }

  const cost = addKHa > 0 ? Number((addKHa * 0.18).toFixed(2)) : 0;
  if (cost > 0 && nation.treasury < cost) {
    return { ok: false, state: prevState, error: { vi: 'Không đủ ngân sách mở rộng canh tác.', en: 'Insufficient treasury to expand farming.' } };
  }

  nation.treasury = Number((nation.treasury - cost).toFixed(2));
  const existing = prov.farms.find((f) => f.cropId === cropId);
  if (existing) {
    existing.areaKHa = Math.max(0, existing.areaKHa + addKHa);
  } else if (addKHa > 0) {
    prov.farms.push({
      cropId,
      areaKHa: addKHa,
      growthProgress: 0,
      productivity: 1.0,
      lastYield: 0,
    });
  }

  return { ok: true, state };
}

export function expandMine(prevState: WorldState, provinceId: string, resourceId: ResourceId): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const prov = state.provinces[provinceId];
  const def = RESOURCES[resourceId];

  if (!prov || prov.nationId !== nation.id) {
    return { ok: false, state: prevState, error: { vi: 'Tỉnh không hợp lệ.', en: 'Invalid province.' } };
  }
  const site = prov.mines.find((m) => m.resourceId === resourceId);
  if (!site || site.reserves <= 0) {
    return { ok: false, state: prevState, error: { vi: 'Tỉnh không còn trữ lượng tài nguyên này.', en: 'No remaining reserves in this province.' } };
  }
  if (nation.treasury < def.buildCost) {
    return { ok: false, state: prevState, error: { vi: 'Không đủ ngân sách mở rộng mỏ.', en: 'Insufficient treasury.' } };
  }
  if (getTotalStock(nation, 'construction_materials') < def.constructionMaterialsCost) {
    return {
      ok: false,
      state: prevState,
      error: {
        vi: `Cần ${def.constructionMaterialsCost} Vật liệu Xây dựng.`,
        en: `Requires ${def.constructionMaterialsCost} Construction Materials.`,
      },
    };
  }

  nation.treasury = Number((nation.treasury - def.buildCost).toFixed(2));
  takeFromWarehouses(nation, 'construction_materials', def.constructionMaterialsCost);
  site.level += 1;

  addNotification(
    state,
    'success',
    `Mở rộng mỏ ${def.name.vi} lên cấp ${site.level} tại ${prov.name.vi}.`,
    `Expanded ${def.name.en} mine to Lv.${site.level} in ${prov.name.en}.`,
  );
  return { ok: true, state };
}

export function tradeOnGlobalMarket(
  prevState: WorldState,
  side: 'buy' | 'sell',
  goodId: GoodId,
  quantity: number,
): ActionResult {
  if (quantity <= 0) {
    return { ok: false, state: prevState, error: { vi: 'Số lượng phải lớn hơn 0.', en: 'Quantity must be positive.' } };
  }
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const mods = getNationModifiers(nation);
  const price = state.market.prices[goodId];
  const transportPct = 0.06 * mods.transportCostMult;

  if (side === 'buy') {
    const tariffPct = nation.taxes.tariffRate / 100;
    const totalCost = Number((quantity * price * (1 + transportPct + tariffPct * 0.5)).toFixed(2));
    if (nation.treasury < totalCost) {
      return { ok: false, state: prevState, error: { vi: 'Ngân sách không đủ để nhập khẩu.', en: 'Insufficient treasury for import.' } };
    }
    nation.treasury = Number((nation.treasury - totalCost).toFixed(2));
    nation.nationalWarehouse[goodId] = Number(((nation.nationalWarehouse[goodId] ?? 0) + quantity).toFixed(2));
    nation.monthlyTradeImports += totalCost;
    state.market.demand[goodId] += quantity;
  } else {
    if (getTotalStock(nation, goodId) < quantity) {
      return { ok: false, state: prevState, error: { vi: 'Kho không đủ hàng để xuất khẩu.', en: 'Insufficient stock for export.' } };
    }
    takeFromWarehouses(nation, goodId, quantity);
    const totalRevenue = Number((quantity * price * (1 - transportPct) * mods.tradeBonus).toFixed(2));
    nation.treasury = Number((nation.treasury + totalRevenue).toFixed(2));
    nation.monthlyTradeExports += totalRevenue;
    state.market.supply[goodId] += quantity;
  }

  return { ok: true, state };
}

export function updateTaxPolicy(prevState: WorldState, patch: Partial<TaxConfig>): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  nation.taxes = {
    incomeTax: clamp(patch.incomeTax ?? nation.taxes.incomeTax, 5, 45),
    corporateTax: clamp(patch.corporateTax ?? nation.taxes.corporateTax, 5, 50),
    vatTax: clamp(patch.vatTax ?? nation.taxes.vatTax, 0, 25),
    tariffRate: clamp(patch.tariffRate ?? nation.taxes.tariffRate, 0, 40),
    interestRate: clamp(patch.interestRate ?? nation.taxes.interestRate, 1, 25),
    subsidyRate: clamp(patch.subsidyRate ?? nation.taxes.subsidyRate, 0, 30),
  };
  return { ok: true, state };
}

export function updateMinistry(
  prevState: WorldState,
  ministryId: MinistryId,
  patch: { ministerId?: string; budgetAllocation?: number },
): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const m = nation.ministries[ministryId];
  if (!m) return { ok: false, state: prevState };
  if (patch.ministerId) m.ministerId = patch.ministerId;
  if (typeof patch.budgetAllocation === 'number') {
    m.budgetAllocation = clamp(patch.budgetAllocation, 1, 150);
  }
  return { ok: true, state };
}

export function togglePolicy(prevState: WorldState, policyId: string): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const idx = nation.activePolicies.indexOf(policyId);
  if (idx >= 0) {
    nation.activePolicies.splice(idx, 1);
  } else {
    nation.activePolicies.push(policyId);
  }
  return { ok: true, state };
}

export function startResearch(prevState: WorldState, techId: string): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const node = TECH_TREE.find((t) => t.id === techId);
  if (!node) return { ok: false, state: prevState };
  if (nation.researchedTechs.includes(techId)) {
    return { ok: false, state: prevState, error: { vi: 'Công nghệ này đã hoàn thành.', en: 'Technology already researched.' } };
  }
  if (node.prerequisiteId && !nation.researchedTechs.includes(node.prerequisiteId)) {
    return { ok: false, state: prevState, error: { vi: 'Cần hoàn thành công nghệ cấp trước.', en: 'Prerequisite technology required.' } };
  }
  nation.currentResearch = {
    techId,
    progressDays: 0,
    spentBudget: 0,
  };
  return { ok: true, state };
}

export function takeSovereignLoan(prevState: WorldState, amount: number): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const maxDebt = Math.max(1500, nation.gdp * 0.9);
  if (nation.debt + amount > maxDebt) {
    return { ok: false, state: prevState, error: { vi: 'Vượt trần nợ công an toàn (90% GDP).', en: 'Exceeds safe sovereign debt ceiling (90% GDP).' } };
  }
  nation.debt = Number((nation.debt + amount).toFixed(2));
  nation.treasury = Number((nation.treasury + amount).toFixed(2));
  nation.inflationPct = Number(clamp(nation.inflationPct + 0.5, 0.5, 50).toFixed(2));
  return { ok: true, state };
}

export function repaySovereignDebt(prevState: WorldState, amount: number): ActionResult {
  const state = structuredClone(prevState);
  const nation = state.nations[state.playerNationId];
  const actual = Math.min(amount, nation.debt, nation.treasury);
  if (actual <= 0) {
    return { ok: false, state: prevState, error: { vi: 'Không có nợ hoặc ngân sách không đủ.', en: 'No debt to repay or insufficient treasury.' } };
  }
  nation.debt = Number((nation.debt - actual).toFixed(2));
  nation.treasury = Number((nation.treasury - actual).toFixed(2));
  return { ok: true, state };
}

export function sendDiplomaticAction(
  prevState: WorldState,
  targetNationId: string,
  action: 'improve_ties' | 'sign_trade_pact' | 'request_fdi',
): ActionResult {
  const state = structuredClone(prevState);
  const player = state.nations[state.playerNationId];
  const target = state.nations[targetNationId];
  if (!target || target.id === player.id) return { ok: false, state: prevState };

  if (action === 'improve_ties') {
    if (player.treasury < 12) {
      return { ok: false, state: prevState, error: { vi: 'Cần $12M cho hoạt động ngoại giao.', en: 'Requires $12M for diplomatic summit.' } };
    }
    player.treasury = Number((player.treasury - 12).toFixed(2));
    player.relations[target.id] = clamp((player.relations[target.id] ?? 0) + 12, -100, 100);
    target.relations[player.id] = player.relations[target.id];
    addNotification(
      state,
      'info',
      `Tổ chức hội nghị song phương với ${target.name.vi} (+12 quan hệ).`,
      `Held bilateral summit with ${target.name.en} (+12 relations).`,
    );
  } else if (action === 'sign_trade_pact') {
    const rel = player.relations[target.id] ?? 0;
    if (rel < 25) {
      return {
        ok: false,
        state: prevState,
        error: { vi: 'Cần điểm quan hệ tối thiểu +25 để ký Hiệp định Thương mại.', en: 'Requires at least +25 relations to sign a Trade Pact.' },
      };
    }
    player.treaties[target.id] = { ...(player.treaties[target.id] ?? { tradePact: false, fdiPact: false }), tradePact: true };
    target.treaties[player.id] = { ...(target.treaties[player.id] ?? { tradePact: false, fdiPact: false }), tradePact: true };
    player.relations[target.id] = clamp(rel + 10, -100, 100);
    target.relations[player.id] = player.relations[target.id];
    addNotification(
      state,
      'success',
      `Đã ký Hiệp định Thương mại Song phương với ${target.name.vi}!`,
      `Signed Bilateral Trade Agreement with ${target.name.en}!`,
    );
  } else if (action === 'request_fdi') {
    const rel = player.relations[target.id] ?? 0;
    if (rel < 40) {
      return {
        ok: false,
        state: prevState,
        error: { vi: 'Cần quan hệ từ +40 trở lên để thu hút đầu tư FDI.', en: 'Requires +40 relations or higher to attract FDI.' },
      };
    }
    if (target.treasury < 300) {
      return { ok: false, state: prevState, error: { vi: `${target.name.vi} hiện không đủ ngân sách dư để đầu tư.`, en: `${target.name.en} currently lacks surplus capital for FDI.` } };
    }
    const fdi = Math.min(80, Math.round(target.treasury * 0.025));
    target.treasury = Number((target.treasury - fdi).toFixed(2));
    player.treasury = Number((player.treasury + fdi).toFixed(2));
    player.treaties[target.id] = { ...(player.treaties[target.id] ?? { tradePact: false, fdiPact: false }), fdiPact: true };
    player.relations[target.id] = clamp(rel - 6, -100, 100);
    target.relations[player.id] = player.relations[target.id];
    addNotification(
      state,
      'success',
      `Thu hút thành công $${fdi}M vốn FDI từ ${target.name.vi}!`,
      `Secured $${fdi}M FDI investment from ${target.name.en}!`,
    );
  }

  return { ok: true, state };
}

export function respondToTradeOffer(prevState: WorldState, offerId: string, accept: boolean): ActionResult {
  const state = structuredClone(prevState);
  const idx = state.tradeOffers.findIndex((o) => o.id === offerId);
  if (idx < 0) return { ok: false, state: prevState };
  const offer = state.tradeOffers[idx];
  const player = state.nations[state.playerNationId];
  const partner = state.nations[offer.fromNationId];

  if (accept && partner) {
    if (offer.type === 'fdi_investment' && offer.investmentAmount) {
      const actual = Math.min(offer.investmentAmount, Math.max(0, partner.treasury * 0.5));
      partner.treasury = Number((partner.treasury - actual).toFixed(2));
      player.treasury = Number((player.treasury + actual).toFixed(2));
      player.relations[partner.id] = clamp((player.relations[partner.id] ?? 0) + 8, -100, 100);
      partner.relations[player.id] = player.relations[partner.id];
      addNotification(
        state,
        'success',
        `Đã tiếp nhận $${actual.toFixed(0)}M vốn FDI từ ${partner.name.vi}.`,
        `Accepted $${actual.toFixed(0)}M FDI from ${partner.name.en}.`,
      );
    } else if (offer.type === 'buy_from_player' && offer.goodId && offer.quantity && offer.pricePerUnit) {
      if (getTotalStock(player, offer.goodId) < offer.quantity) {
        return {
          ok: false,
          state: prevState,
          error: { vi: 'Kho Việt Nam không đủ hàng để thực hiện hợp đồng này.', en: 'Insufficient warehouse stock to fulfill this export offer.' },
        };
      }
      const totalVal = Number((offer.quantity * offer.pricePerUnit).toFixed(2));
      if (partner.treasury < totalVal) {
        return { ok: false, state: prevState, error: { vi: 'Đối tác không đủ ngân sách thanh toán.', en: 'Partner lacks funds to settle trade.' } };
      }
      takeFromWarehouses(player, offer.goodId, offer.quantity);
      partner.nationalWarehouse[offer.goodId] = (partner.nationalWarehouse[offer.goodId] ?? 0) + offer.quantity;
      partner.treasury = Number((partner.treasury - totalVal).toFixed(2));
      player.treasury = Number((player.treasury + totalVal).toFixed(2));
      player.monthlyTradeExports += totalVal;
      player.relations[partner.id] = clamp((player.relations[partner.id] ?? 0) + 6, -100, 100);
      partner.relations[player.id] = player.relations[partner.id];
      addNotification(
        state,
        'success',
        `Hoàn thành hợp đồng xuất khẩu sang ${partner.name.vi} (+$${totalVal.toFixed(1)}M).`,
        `Completed export deal to ${partner.name.en} (+$${totalVal.toFixed(1)}M).`,
      );
    }
  }

  state.tradeOffers.splice(idx, 1);
  return { ok: true, state };
}

export function resolveActiveEvent(prevState: WorldState, choiceId: string): ActionResult {
  const state = structuredClone(prevState);
  const evt = state.activeEvent;
  if (!evt) return { ok: false, state: prevState };
  const choice = evt.choices.find((c) => c.id === choiceId);
  if (!choice) return { ok: false, state: prevState };

  const player = state.nations[state.playerNationId];

  if (choice.treasuryDelta) {
    player.treasury = Number((player.treasury + choice.treasuryDelta).toFixed(2));
    if (player.treasury < 0) {
      player.debt = Number((player.debt + Math.abs(player.treasury)).toFixed(2));
      player.treasury = 0;
    }
  }
  if (choice.inflationDelta) {
    player.inflationPct = Number(clamp(player.inflationPct + choice.inflationDelta, 0.5, 50).toFixed(2));
  }
  if (choice.happinessDelta) {
    player.happiness = Number(clamp(player.happiness + choice.happinessDelta, 5, 100).toFixed(1));
  }
  if (choice.relationAllDelta) {
    for (const otherId of Object.keys(player.relations)) {
      player.relations[otherId] = clamp(player.relations[otherId] + choice.relationAllDelta, -100, 100);
      if (state.nations[otherId]) state.nations[otherId].relations[player.id] = player.relations[otherId];
    }
  }
  if (choice.goodDelta) {
    for (const [gId, delta] of Object.entries(choice.goodDelta) as Array<[GoodId, number]>) {
      player.nationalWarehouse[gId] = Math.max(0, Number(((player.nationalWarehouse[gId] ?? 0) + delta).toFixed(2)));
    }
  }
  if (choice.reserveDiscovery) {
    const provs = getNationProvinces(state, player.id);
    const targetProv = provs.find((p) => p.mines.some((m) => m.resourceId === choice.reserveDiscovery!.resourceId)) ?? provs[0];
    if (targetProv) {
      const site = targetProv.mines.find((m) => m.resourceId === choice.reserveDiscovery!.resourceId);
      if (site) {
        site.reserves += choice.reserveDiscovery.amount;
        site.initialReserves += choice.reserveDiscovery.amount;
      } else {
        targetProv.mines.push({
          resourceId: choice.reserveDiscovery.resourceId,
          reserves: choice.reserveDiscovery.amount,
          initialReserves: choice.reserveDiscovery.amount,
          level: 1,
          lastExtracted: 0,
        });
      }
    }
  }
  if (choice.techProgressBonusDays && player.currentResearch) {
    player.currentResearch.progressDays += choice.techProgressBonusDays;
  }

  evt.resolvedChoiceId = choiceId;
  state.eventHistory = [evt, ...state.eventHistory].slice(0, 30);
  state.activeEvent = null;

  return { ok: true, state };
}
