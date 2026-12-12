using System.Collections.Generic;
using NUnit.Framework;
using RiseOfNations.AI;
using RiseOfNations.Core;
using RiseOfNations.Economy;
using RiseOfNations.Persistence;

namespace RiseOfNations.Tests.EditMode
{
    public class EconomicSimulationTests
    {
        private WorldStateData CreateSampleVietnamWorld()
        {
            var world = new WorldStateData { Year = 1990, Month = 1, Day = 1, PlayerNationId = "vn" };
            var vn = new NationData
            {
                Id = "vn",
                Code = "VNM",
                NameVi = "Việt Nam",
                NameEn = "Vietnam",
                IsPlayer = true,
                Treasury = 340f,
                Debt = 420f,
                Gdp = 12800f,
                InflationPct = 13.8f
            };
            vn.EnterpriseWarehouse[GoodId.Iron] = 50f;
            vn.EnterpriseWarehouse[GoodId.Coal] = 50f;
            vn.NationalWarehouse[GoodId.ConstructionMaterials] = 100f;

            var prov = new ProvinceData
            {
                Id = "vn_haiphong",
                NationId = "vn",
                NameVi = "Hải Phòng – Quảng Ninh",
                NameEn = "Hai Phong – Quang Ninh",
                PowerCapacityMW = 280f
            };
            prov.Mines.Add(new MineSite { ResourceId = GoodId.Coal, Reserves = 5000f, InitialReserves = 5000f, Level = 2 });
            prov.Factories.Add(new FactoryInstance { Id = "f_steel", IndustryId = GoodId.Steel, Level = 1 });

            world.Nations["vn"] = vn;
            world.Provinces[prov.Id] = prov;
            world.Market.Prices[GoodId.Iron] = 0.45f;
            world.Market.Prices[GoodId.Coal] = 0.38f;
            world.Market.Prices[GoodId.Steel] = 1.65f;
            return world;
        }

        [Test]
        public void TaxCalculation_ComputesRevenueExpenseAndNetBalanceAccurately()
        {
            var engine = new EconomicSimulationEngine();
            var entry = engine.CalculateMonthlyFinances(
                1990, 2,
                new TaxConfig { IncomeTax = 15f, CorporateTax = 20f, VatTax = 10f, TariffRate = 10f, InterestRate = 12f, SubsidyRate = 10f },
                1f, 200f, 100f, 300f, 100f, 60f, 50f, 1200f, 14000f, 12f
            );

            Assert.AreEqual(85.5f, entry.TotalRevenue, 0.01f);
            Assert.AreEqual(77.0f, entry.TotalExpense, 0.01f);
            Assert.AreEqual(8.5f, entry.NetBalance, 0.01f);
        }

        [Test]
        public void StrictSupplyChain_ProducesZeroWhenRawInputsMissing()
        {
            var world = CreateSampleVietnamWorld();
            world.Nations["vn"].EnterpriseWarehouse[GoodId.Iron] = 0f;
            world.Nations["vn"].EnterpriseWarehouse[GoodId.Coal] = 0f;
            world.Provinces["vn_haiphong"].Mines[0].Reserves = 0f;

            var engine = new EconomicSimulationEngine();
            engine.RunDailyTick(world);

            var steelFactory = world.Provinces["vn_haiphong"].Factories[0];
            Assert.AreEqual(0f, steelFactory.LastDailyOutput);
            Assert.AreEqual("input", steelFactory.ShortageReason);
        }

        [Test]
        public void ResourceDepletion_StrictlyReducesFiniteReserves()
        {
            var world = CreateSampleVietnamWorld();
            var coalMine = world.Provinces["vn_haiphong"].Mines[0];
            float before = coalMine.Reserves;

            var engine = new EconomicSimulationEngine();
            engine.RunDailyTick(world);

            Assert.Greater(coalMine.LastExtracted, 0f);
            Assert.Less(coalMine.Reserves, before);
        }

        [Test]
        public void DynamicMarketPrice_RespondsToSupplyAndDemand()
        {
            var engine = new EconomicSimulationEngine();
            float highDemand = engine.ComputeMarketPrice(1.0f, 1.0f, 100f, 220f, 80f);
            float highSupply = engine.ComputeMarketPrice(1.0f, 1.0f, 300f, 100f, 1200f);

            Assert.Greater(highDemand, 1.05f);
            Assert.Less(highSupply, 0.95f);
        }

        [Test]
        public void AINation_NeverCheatsWhenTreasuryIsInsufficient()
        {
            var world = CreateSampleVietnamWorld();
            var jp = new NationData { Id = "jp", IsPlayer = false, Treasury = 5f, Strategy = AIStrategy.Industrial };
            world.Nations["jp"] = jp;
            world.Provinces["jp_tokyo"] = new ProvinceData { Id = "jp_tokyo", NationId = "jp" };

            var engine = new EconomicSimulationEngine();
            var ai = new NationAIManager(engine);
            ai.RunMonthlyAIDecisions(world, jp);

            Assert.AreEqual(0, world.Provinces["jp_tokyo"].Factories.Count);
            Assert.AreEqual(5f, jp.Treasury);
        }

        [Test]
        public void SaveLoad_DetectsCorruptedSaveChecksum()
        {
            var world = CreateSampleVietnamWorld();
            var mgr = new SaveLoadManager(System.IO.Path.GetTempPath());
            string raw = mgr.SerializeEnvelope(world, 1);

            Assert.IsTrue(mgr.TryDeserializeEnvelope(raw, out var restored, out _));
            Assert.AreEqual(1990, restored.Year);

            string tampered = raw.Replace("\"Year\": 1990", "\"Year\": 2099");
            Assert.IsFalse(mgr.TryDeserializeEnvelope(tampered, out _, out var err));
            Assert.IsNotNull(err);
        }
    }
}
