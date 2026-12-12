using System;
using System.Collections.Generic;
using RiseOfNations.Core;
using RiseOfNations.Economy;

namespace RiseOfNations.AI
{
    /// <summary>
    /// Budget- and resource-constrained AI controller for all 9 AI nations.
    /// Never cheats or generates free currency/materials.
    /// </summary>
    public class NationAIManager
    {
        private readonly EconomicSimulationEngine _economy;

        public NationAIManager(EconomicSimulationEngine economy)
        {
            _economy = economy;
        }

        public static DiplomaticStatus GetStatus(float relationScore)
        {
            if (relationScore <= -40f) return DiplomaticStatus.Hostile;
            if (relationScore <= -10f) return DiplomaticStatus.Tense;
            if (relationScore < 25f) return DiplomaticStatus.Neutral;
            if (relationScore < 60f) return DiplomaticStatus.Cooperative;
            return DiplomaticStatus.Friendly;
        }

        public void AdjustRelation(WorldStateData world, string nationA, string nationB, float delta)
        {
            if (!world.Nations.TryGetValue(nationA, out var a) || !world.Nations.TryGetValue(nationB, out var b))
                return;
            float cur = a.Relations.TryGetValue(nationB, out var val) ? val : 0f;
            float next = Math.Clamp(cur + delta, -100f, 100f);
            a.Relations[nationB] = next;
            b.Relations[nationA] = next;
        }

        public void RunMonthlyAIDecisions(WorldStateData world, NationData nation)
        {
            if (nation.IsPlayer) return;

            var provinces = new List<ProvinceData>();
            foreach (var p in world.Provinces.Values)
            {
                if (p.NationId == nation.Id) provinces.Add(p);
            }
            if (provinces.Count == 0) return;

            // Only construct a factory if real treasury and real construction materials are sufficient
            GoodId preferred = nation.Strategy == AIStrategy.Industrial ? GoodId.Steel : GoodId.Cement;
            if (!_economy.Recipes.TryGetValue(preferred, out var recipe)) return;

            if (nation.Treasury >= recipe.BuildCost * 1.5f &&
                _economy.GetTotalStock(nation, GoodId.ConstructionMaterials) >= recipe.ConstructionMaterialsCost)
            {
                nation.Treasury -= recipe.BuildCost;
                _economy.ConsumeStock(nation, GoodId.ConstructionMaterials, recipe.ConstructionMaterialsCost);

                var target = provinces[0];
                var existing = target.Factories.Find(f => f.IndustryId == preferred);
                if (existing != null)
                {
                    existing.Level += 1;
                }
                else
                {
                    target.Factories.Add(new FactoryInstance
                    {
                        Id = $"{target.Id}_ai_{preferred}_{world.Year}_{world.Month}",
                        IndustryId = preferred,
                        Level = 1,
                        OperatingRatio = 1f
                    });
                }
            }
        }
    }
}
