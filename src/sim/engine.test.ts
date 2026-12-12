import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialWorldState } from './worldSeed';
import {
  advanceSimulationHours,
  buildFactory,
  calculateMonthlyFinances,
  computeMarketPrice,
  getNationProvinces,
  getTotalStock,
  runAiNationMonth,
  runDailyTick,
  sendDiplomaticAction,
  tradeOnGlobalMarket,
} from './engine';
import {
  createSaveEnvelope,
  validateAndDeserializeEnvelope,
} from './saveSystem';

test('World seed starts in 1990 Vietnam with 10 nations and 50 provinces', () => {
  const state = createInitialWorldState();
  assert.equal(state.year, 1990);
  assert.equal(state.month, 1);
  assert.equal(state.playerNationId, 'vn');
  assert.equal(Object.keys(state.nations).length, 10);
  assert.equal(Object.keys(state.provinces).length, 50);
  assert.equal(getNationProvinces(state, 'vn').length, 6);
});

test('Tax and budget accounting computes real revenue, spending, debt interest, and net balance', () => {
  const entry = calculateMonthlyFinances({
    year: 1990,
    month: 2,
    taxes: {
      incomeTax: 15,
      corporateTax: 20,
      vatTax: 10,
      tariffRate: 10,
      interestRate: 12,
      subsidyRate: 10,
    },
    taxEfficiency: 1.0,
    wagesPaid: 200,
    factoryProfit: 100,
    domesticConsumption: 300,
    tradeVolume: 100,
    ministrySpending: 60,
    policyMonthlyCost: 5,
    subsidyBase: 50,
    debt: 1200,
    gdpAnnualized: 14000,
    inflationPct: 12,
    tradeBalance: 20,
  });

  assert.equal(entry.incomeTaxRev, 30);
  assert.equal(entry.corporateTaxRev, 20);
  assert.equal(entry.vatRev, 30);
  assert.equal(entry.tariffRev, 5.5);
  assert.equal(entry.totalRevenue, 85.5);
  assert.equal(entry.ministryExpense, 65);
  assert.equal(entry.subsidyExpense, 5);
  assert.equal(entry.debtInterestExpense, 12); // 1200 * 12% / 12
  assert.equal(entry.totalExpense, 82);
  assert.equal(entry.netBalance, 3.5);
});

test('Strict supply chain halts steel factory output when iron ore and coal are 0', () => {
  const state = createInitialWorldState();
  const vn = state.nations.vn;
  // Drain iron and coal from warehouses and disable mines in Hai Phong so inputs are truly zero
  vn.nationalWarehouse.iron = 0;
  vn.enterpriseWarehouse.iron = 0;
  vn.nationalWarehouse.coal = 0;
  vn.enterpriseWarehouse.coal = 0;
  for (const p of getNationProvinces(state, 'vn')) {
    for (const m of p.mines) {
      if (m.resourceId === 'iron' || m.resourceId === 'coal') m.reserves = 0;
    }
  }

  const steelBefore = getTotalStock(vn, 'steel');
  runDailyTick(state);
  const steelAfter = getTotalStock(vn, 'steel');
  const hpSteelFactory = state.provinces.vn_haiphong.factories.find((f) => f.industryId === 'steel')!;

  assert.equal(hpSteelFactory.lastDailyOutput, 0);
  assert.equal(hpSteelFactory.shortageReason, 'input');
  assert.ok(steelAfter <= steelBefore, 'No steel should be produced when inputs are missing');
});

test('Strict supply chain produces steel and consumes iron + coal when materials exist', () => {
  const state = createInitialWorldState();
  const vn = state.nations.vn;
  // Disable iron/coal mines briefly so we measure pure factory consumption cleanly
  for (const p of getNationProvinces(state, 'vn')) {
    for (const m of p.mines) {
      if (m.resourceId === 'iron' || m.resourceId === 'coal') m.level = 0;
    }
  }
  vn.enterpriseWarehouse.iron = 100;
  vn.enterpriseWarehouse.coal = 100;
  const steelBefore = getTotalStock(vn, 'steel');

  runDailyTick(state);

  const ironAfter = getTotalStock(vn, 'iron');
  const steelAfter = getTotalStock(vn, 'steel');
  const hpSteelFactory = state.provinces.vn_haiphong.factories.find((f) => f.industryId === 'steel')!;

  assert.ok(hpSteelFactory.lastDailyOutput > 0, 'Steel factory should produce output');
  assert.ok(ironAfter < 100 + vn.nationalWarehouse.iron, 'Iron ore must be consumed');
  assert.ok(steelAfter > steelBefore, 'Steel warehouse stock must increase');
});

test('Mining strictly depletes finite mineral reserves', () => {
  const state = createInitialWorldState();
  const coalSite = state.provinces.vn_haiphong.mines.find((m) => m.resourceId === 'coal')!;
  const reservesBefore = coalSite.reserves;

  runDailyTick(state);

  assert.ok(coalSite.lastExtracted > 0, 'Coal should be extracted');
  assert.ok(coalSite.reserves < reservesBefore, 'Finite coal reserves must decrease');
});

test('Dynamic market price rises under high demand and falls under excess supply', () => {
  const rising = computeMarketPrice(1.0, 1.0, 100, 220, 80, 1.0);
  const falling = computeMarketPrice(1.0, 1.0, 300, 100, 1200, 1.0);
  assert.ok(rising > 1.05, `Expected rising price > 1.05, got ${rising}`);
  assert.ok(falling < 0.95, `Expected falling price < 0.95, got ${falling}`);
});

test('Building a factory deducts real treasury and construction materials', () => {
  const state = createInitialWorldState();
  const treasuryBefore = state.nations.vn.treasury;
  const matBefore = getTotalStock(state.nations.vn, 'construction_materials');

  const res = buildFactory(state, 'vn_hanoi', 'textiles');
  assert.equal(res.ok, true);
  assert.ok(res.state.nations.vn.treasury < treasuryBefore);
  assert.ok(getTotalStock(res.state.nations.vn, 'construction_materials') < matBefore);
});

test('AI nation operates within real budget without creating free money', () => {
  const state = createInitialWorldState();
  const jp = state.nations.jp;
  jp.treasury = 10; // Too poor to build any factory or power plant
  for (const g of Object.keys(jp.nationalWarehouse) as Array<keyof typeof jp.nationalWarehouse>) {
    jp.nationalWarehouse[g] = 0;
    jp.enterpriseWarehouse[g] = 0;
  }
  const factoryCountBefore = getNationProvinces(state, 'jp').reduce((s, p) => s + p.factories.length, 0);

  runAiNationMonth(state, jp);

  const factoryCountAfter = getNationProvinces(state, 'jp').reduce((s, p) => s + p.factories.length, 0);
  assert.equal(factoryCountAfter, factoryCountBefore, 'Poor AI must not cheat to build factories');
  assert.equal(jp.treasury, 10, 'AI must not invent money out of thin air');
});

test('Global market trade and diplomacy update stocks, treasury, and clamped relations', () => {
  const state = createInitialWorldState();
  const sellRes = tradeOnGlobalMarket(state, 'sell', 'rice', 30);
  assert.equal(sellRes.ok, true);
  assert.ok(sellRes.state.nations.vn.treasury > state.nations.vn.treasury);

  const dipRes = sendDiplomaticAction(sellRes.state, 'jp', 'improve_ties');
  assert.equal(dipRes.ok, true);
  assert.equal(dipRes.state.nations.vn.relations.jp, state.nations.vn.relations.jp + 12);
});

test('Full 1-month simulation advances date, records ledger, and updates GDP', () => {
  const state = createInitialWorldState();
  const { state: next, didMonthPass } = advanceSimulationHours(state, 24 * 31);
  assert.equal(didMonthPass, true);
  assert.equal(next.month, 2);
  assert.ok(next.nations.vn.monthlyHistory.length >= 2);
  assert.ok(next.nations.vn.gdp > 0);
});

test('Save/Load envelope verifies checksum and rejects corrupted save data', () => {
  const state = createInitialWorldState();
  const envelope = createSaveEnvelope(state, 1);
  const raw = JSON.stringify(envelope);

  const valid = validateAndDeserializeEnvelope(raw);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.envelope.state.year, 1990);
    assert.equal(valid.envelope.state.playerNationId, 'vn');
  }

  // Tamper with treasury inside JSON without updating checksum
  const tampered = raw.replace('"treasury":340', '"treasury":999999');
  const invalid = validateAndDeserializeEnvelope(tampered);
  assert.equal(invalid.ok, false);
});
