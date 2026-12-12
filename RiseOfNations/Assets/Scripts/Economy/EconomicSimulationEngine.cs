using System;
using System.Collections.Generic;
using RiseOfNations.Core;

namespace RiseOfNations.Economy
{
    /// <summary>
    /// Core real input/output economic simulation engine.
    /// Enforces strict supply-chain inputs, finite mineral reserves, dynamic supply/demand pricing, and real fiscal accounting.
    /// </summary>
    public class EconomicSimulationEngine
    {
        public Dictionary<GoodId, IndustryRecipe> Recipes { get; } = new Dictionary<GoodId, IndustryRecipe>();

        public EconomicSimulationEngine()
        {
            InitializeDefaultRecipes();
        }

        private void InitializeDefaultRecipes()
        {
            Recipes[GoodId.Steel] = new IndustryRecipe
            {
                OutputGood = GoodId.Steel,
                NameVi = "Nhà máy Thép",
                NameEn = "Steel Mill",
                Inputs = new Dictionary<GoodId, float> { { GoodId.Iron, 1.8f }, { GoodId.Coal, 1.2f } },
                OutputPerDay = 1.5f,
                LaborUnskilled = 8f,
                LaborTechnical = 4f,
                LaborHighEd = 1f,
                MonthlyWagePerWorker = 0.12f,
                PowerMW = 38f,
                WaterUnits = 18f,
                MonthlyMaintenance = 2.8f,
                BuildCost = 58f,
                ConstructionMaterialsCost = 30f
            };

            Recipes[GoodId.Cement] = new IndustryRecipe
            {
                OutputGood = GoodId.Cement,
                NameVi = "Nhà máy Xi măng",
                NameEn = "Cement Plant",
                Inputs = new Dictionary<GoodId, float> { { GoodId.Limestone, 2.0f }, { GoodId.Coal, 0.7f } },
                OutputPerDay = 1.8f,
                LaborUnskilled = 6f,
                LaborTechnical = 2f,
                LaborHighEd = 0.5f,
                MonthlyWagePerWorker = 0.10f,
                PowerMW = 24f,
                WaterUnits = 12f,
                MonthlyMaintenance = 1.9f,
                BuildCost = 38f,
                ConstructionMaterialsCost = 22f
            };

            Recipes[GoodId.Machinery] = new IndustryRecipe
            {
                OutputGood = GoodId.Machinery,
                NameVi = "Nhà máy Cơ khí",
                NameEn = "Machinery Plant",
                Inputs = new Dictionary<GoodId, float> { { GoodId.Steel, 1.2f }, { GoodId.Copper, 0.5f }, { GoodId.Chemicals, 0.3f } },
                OutputPerDay = 1.1f,
                LaborUnskilled = 5f,
                LaborTechnical = 8f,
                LaborHighEd = 3f,
                MonthlyWagePerWorker = 0.17f,
                PowerMW = 42f,
                WaterUnits = 14f,
                MonthlyMaintenance = 3.6f,
                BuildCost = 85f,
                ConstructionMaterialsCost = 40f,
                RequiredTechId = "ind_1"
            };

            Recipes[GoodId.Automobiles] = new IndustryRecipe
            {
                OutputGood = GoodId.Automobiles,
                NameVi = "Nhà máy Ô tô",
                NameEn = "Automotive Plant",
                Inputs = new Dictionary<GoodId, float> { { GoodId.Steel, 1.1f }, { GoodId.Rubber, 0.6f }, { GoodId.Machinery, 0.5f }, { GoodId.Electronics, 0.45f } },
                OutputPerDay = 0.85f,
                LaborUnskilled = 6f,
                LaborTechnical = 9f,
                LaborHighEd = 4f,
                MonthlyWagePerWorker = 0.20f,
                PowerMW = 52f,
                WaterUnits = 18f,
                MonthlyMaintenance = 4.8f,
                BuildCost = 135f,
                ConstructionMaterialsCost = 52f,
                RequiredTechId = "ind_2"
            };
        }

        public float GetTotalStock(NationData nation, GoodId good)
        {
            float nat = nation.NationalWarehouse.TryGetValue(good, out var nVal) ? nVal : 0f;
            float ent = nation.EnterpriseWarehouse.TryGetValue(good, out var eVal) ? eVal : 0f;
            return nat + ent;
        }

        public bool ConsumeStock(NationData nation, GoodId good, float amount)
        {
            if (GetTotalStock(nation, good) + 1e-5f < amount) return false;
            float ent = nation.EnterpriseWarehouse.TryGetValue(good, out var eVal) ? eVal : 0f;
            float fromEnt = Math.Min(ent, amount);
            nation.EnterpriseWarehouse[good] = Math.Max(0f, ent - fromEnt);
            float rem = amount - fromEnt;
            if (rem > 0f)
            {
                float nat = nation.NationalWarehouse.TryGetValue(good, out var nVal) ? nVal : 0f;
                nation.NationalWarehouse[good] = Math.Max(0f, nat - rem);
            }
            return true;
        }

        public void AddStock(NationData nation, GoodId good, float amount, float enterpriseShare = 0.7f)
        {
            float entCur = nation.EnterpriseWarehouse.TryGetValue(good, out var eVal) ? eVal : 0f;
            float natCur = nation.NationalWarehouse.TryGetValue(good, out var nVal) ? nVal : 0f;
            nation.EnterpriseWarehouse[good] = entCur + amount * enterpriseShare;
            nation.NationalWarehouse[good] = natCur + amount * (1f - enterpriseShare);
        }

        public void RunDailyTick(WorldStateData world)
        {
            foreach (var nation in world.Nations.Values)
            {
                float totalPowerCap = 0f;
                float totalPowerDem = 0f;
                var nationProvs = new List<ProvinceData>();

                foreach (var prov in world.Provinces.Values)
                {
                    if (prov.NationId != nation.Id) continue;
                    nationProvs.Add(prov);
                    totalPowerCap += prov.PowerCapacityMW;
                    foreach (var fac in prov.Factories)
                    {
                        if (Recipes.TryGetValue(fac.IndustryId, out var rec))
                            totalPowerDem += rec.PowerMW * fac.Level;
                    }
                }

                nation.PowerCapacityMW = totalPowerCap;
                nation.PowerDemandMW = totalPowerDem;
                float powerRatio = totalPowerDem > 0f ? Math.Clamp(totalPowerCap / totalPowerDem, 0.15f, 1f) : 1f;

                foreach (var prov in nationProvs)
                {
                    // 1. Finite Reserve Mining
                    foreach (var mine in prov.Mines)
                    {
                        if (mine.Reserves <= 0f || mine.Level <= 0)
                        {
                            mine.LastExtracted = 0f;
                            continue;
                        }
                        float extracted = Math.Min(mine.Reserves, mine.Level * 1.45f * powerRatio);
                        mine.Reserves = Math.Max(0f, mine.Reserves - extracted);
                        mine.LastExtracted = extracted;
                        AddStock(nation, mine.ResourceId, extracted, 0.7f);
                    }

                    // 2. Agriculture Growth & Harvest
                    foreach (var farm in prov.Farms)
                    {
                        if (farm.AreaKHa <= 0f) continue;
                        farm.GrowthProgress += 1f / 90f;
                        if (farm.GrowthProgress >= 1f)
                        {
                            farm.GrowthProgress -= 1f;
                            float harvest = (farm.AreaKHa / 28f) * 4.2f * farm.Productivity;
                            farm.LastYield = harvest;
                            AddStock(nation, farm.CropId, harvest, 0.45f);
                        }
                    }

                    // 3. Strict Supply-Chain Factory Execution
                    foreach (var fac in prov.Factories)
                    {
                        if (!Recipes.TryGetValue(fac.IndustryId, out var rec)) continue;
                        float inputRatio = 1f;
                        foreach (var kv in rec.Inputs)
                        {
                            float needed = kv.Value * fac.Level;
                            float avail = GetTotalStock(nation, kv.Key);
                            if (needed > 0f)
                                inputRatio = Math.Min(inputRatio, Math.Clamp(avail / needed, 0f, 1f));
                        }

                        float eff = Math.Min(powerRatio, inputRatio);
                        fac.OperatingRatio = eff;
                        if (eff <= 0.001f)
                        {
                            fac.LastDailyOutput = 0f;
                            fac.ShortageReason = inputRatio <= 0.001f ? "input" : "power";
                            continue;
                        }

                        fac.ShortageReason = null;
                        float rawCost = 0f;
                        foreach (var kv in rec.Inputs)
                        {
                            float qty = kv.Value * fac.Level * eff;
                            ConsumeStock(nation, kv.Key, qty);
                            float p = world.Market.Prices.TryGetValue(kv.Key, out var pr) ? pr : 1f;
                            rawCost += qty * p;
                        }

                        float output = rec.OutputPerDay * fac.Level * eff;
                        fac.LastDailyOutput = output;
                        AddStock(nation, fac.IndustryId, output, 0.75f);

                        float outPrice = world.Market.Prices.TryGetValue(fac.IndustryId, out var op) ? op : 1.5f;
                        float rev = output * outPrice;
                        float wages = (rec.LaborUnskilled + rec.LaborTechnical + rec.LaborHighEd) * rec.MonthlyWagePerWorker / 30f;
                        float maint = (rec.MonthlyMaintenance * fac.Level) / 30f;

                        fac.LastMonthlyRevenue += rev;
                        fac.LastMonthlyProfit += (rev - rawCost - wages - maint);
                        nation.MonthlyWagesPaid += wages;
                        nation.MonthlyFactoryProfit += (rev - rawCost - wages - maint);
                        prov.MonthlyGdp += Math.Max(0f, rev - rawCost * 0.6f);
                    }
                }
            }
        }

        public float ComputeMarketPrice(float basePrice, float currentPrice, float supply, float demand, float globalStock, float transportFactor = 1f)
        {
            float safeSupply = Math.Max(10f, supply);
            float ratio = Math.Clamp(demand / safeSupply, 0.55f, 1.85f);
            float stockPressure = globalStock < demand * 1.2f ? 1.08f : (globalStock > demand * 5f ? 0.93f : 1.0f);
            float target = basePrice * ratio * stockPressure * (0.92f + 0.08f * transportFactor);
            float blended = currentPrice * 0.72f + target * 0.28f;
            return (float)Math.Round(Math.Clamp(blended, basePrice * 0.45f, basePrice * 2.4f), 3);
        }

        public FinancialLedgerEntry CalculateMonthlyFinances(
            int year,
            int month,
            TaxConfig taxes,
            float taxEfficiency,
            float wagesPaid,
            float factoryProfit,
            float domesticConsumption,
            float tradeVolume,
            float ministrySpending,
            float subsidyBase,
            float debt,
            float gdpAnnualized,
            float inflationPct)
        {
            float incomeTaxRev = wagesPaid * (taxes.IncomeTax / 100f) * taxEfficiency;
            float corporateTaxRev = Math.Max(0f, factoryProfit) * (taxes.CorporateTax / 100f) * taxEfficiency;
            float vatRev = domesticConsumption * (taxes.VatTax / 100f) * taxEfficiency;
            float tariffRev = tradeVolume * (taxes.TariffRate / 100f) * 0.55f;
            float totalRevenue = incomeTaxRev + corporateTaxRev + vatRev + tariffRev;

            float subsidyExpense = subsidyBase * (taxes.SubsidyRate / 100f);
            float debtInterestExpense = (debt * (taxes.InterestRate / 100f)) / 12f;
            float totalExpense = ministrySpending + subsidyExpense + debtInterestExpense;

            return new FinancialLedgerEntry
            {
                Year = year,
                Month = month,
                IncomeTaxRev = (float)Math.Round(incomeTaxRev, 2),
                CorporateTaxRev = (float)Math.Round(corporateTaxRev, 2),
                VatRev = (float)Math.Round(vatRev, 2),
                TariffRev = (float)Math.Round(tariffRev, 2),
                TotalRevenue = (float)Math.Round(totalRevenue, 2),
                MinistryExpense = (float)Math.Round(ministrySpending, 2),
                SubsidyExpense = (float)Math.Round(subsidyExpense, 2),
                DebtInterestExpense = (float)Math.Round(debtInterestExpense, 2),
                TotalExpense = (float)Math.Round(totalExpense, 2),
                NetBalance = (float)Math.Round(totalRevenue - totalExpense, 2),
                GdpAnnualized = (float)Math.Round(gdpAnnualized, 1),
                InflationPct = (float)Math.Round(inflationPct, 2)
            };
        }
    }
}
