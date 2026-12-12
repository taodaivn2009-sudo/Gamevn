using System;
using System.Collections.Generic;

namespace RiseOfNations.Core
{
    public enum GoodId
    {
        // Agriculture (9)
        Rice, Corn, Wheat, Vegetables, Fruits, Coffee, Rubber, Livestock, Aquaculture,
        // Mining (9)
        Iron, Copper, Coal, Oil, Gas, Gold, Bauxite, Limestone, Timber,
        // Industry (9)
        Steel, Cement, Textiles, ProcessedFood, Chemicals, Automobiles, Electronics, Machinery, ConstructionMaterials
    }

    public enum MinistryId
    {
        Agriculture, Industry, Finance, Transport, Education, Health, Energy, Foreign, Environment, Science
    }

    public enum DiplomaticStatus
    {
        Hostile, Tense, Neutral, Cooperative, Friendly
    }

    public enum AIStrategy
    {
        Industrial, Agricultural, Tech, Trade, Resource
    }

    [Serializable]
    public class CropSpec
    {
        public GoodId Id;
        public string NameVi;
        public string NameEn;
        public int GrowthDays;
        public float BaseYieldPerHa;
        public float MonthlyCostPerKHa;
        public float WaterPerKHa;
        public float BasePrice;
    }

    [Serializable]
    public class IndustryRecipe
    {
        public GoodId OutputGood;
        public string NameVi;
        public string NameEn;
        public Dictionary<GoodId, float> Inputs = new Dictionary<GoodId, float>();
        public float OutputPerDay;
        public float LaborUnskilled;
        public float LaborTechnical;
        public float LaborHighEd;
        public float MonthlyWagePerWorker;
        public float PowerMW;
        public float WaterUnits;
        public float MonthlyMaintenance;
        public float BuildCost;
        public float ConstructionMaterialsCost;
        public string RequiredTechId;
    }

    [Serializable]
    public class FarmPlot
    {
        public GoodId CropId;
        public float AreaKHa;
        public float GrowthProgress;
        public float Productivity = 1f;
        public float LastYield;
    }

    [Serializable]
    public class MineSite
    {
        public GoodId ResourceId;
        public float Reserves;
        public float InitialReserves;
        public int Level;
        public float LastExtracted;
    }

    [Serializable]
    public class FactoryInstance
    {
        public string Id;
        public GoodId IndustryId;
        public int Level;
        public float OperatingRatio;
        public float LastDailyOutput;
        public float LastMonthlyRevenue;
        public float LastMonthlyProfit;
        public string ShortageReason;
    }

    [Serializable]
    public class ProvincePopulation
    {
        public float Children;
        public float Working;
        public float Elderly;
        public float Unskilled;
        public float Technical;
        public float HighEd;
        public float Employed;
        public float EducationIndex;
        public float HealthIndex;
        public float HousingIndex;
        public float Total => Children + Working + Elderly;
    }

    [Serializable]
    public class ProvinceData
    {
        public string Id;
        public string NationId;
        public string NameVi;
        public string NameEn;
        public bool IsCapital;
        public string Terrain;
        public float MapX;
        public float MapY;
        public float ArableLandKHa;
        public List<FarmPlot> Farms = new List<FarmPlot>();
        public List<MineSite> Mines = new List<MineSite>();
        public List<FactoryInstance> Factories = new List<FactoryInstance>();
        public float PowerCapacityMW;
        public float WaterCapacity;
        public int RoadLevel = 2;
        public int SchoolLevel = 2;
        public int HospitalLevel = 2;
        public int HousingLevel = 2;
        public int ResearchCenterLevel = 1;
        public ProvincePopulation Population = new ProvincePopulation();
        public float Pollution;
        public float MonthlyGdp;
    }

    [Serializable]
    public class TaxConfig
    {
        public float IncomeTax = 14f;
        public float CorporateTax = 20f;
        public float VatTax = 10f;
        public float TariffRate = 12f;
        public float InterestRate = 9.5f;
        public float SubsidyRate = 5f;
    }

    [Serializable]
    public class FinancialLedgerEntry
    {
        public int Year;
        public int Month;
        public float IncomeTaxRev;
        public float CorporateTaxRev;
        public float VatRev;
        public float TariffRev;
        public float TotalRevenue;
        public float MinistryExpense;
        public float SubsidyExpense;
        public float DebtInterestExpense;
        public float TotalExpense;
        public float NetBalance;
        public float GdpAnnualized;
        public float InflationPct;
    }

    [Serializable]
    public class NationData
    {
        public string Id;
        public string Code;
        public string NameVi;
        public string NameEn;
        public bool IsPlayer;
        public float Treasury;
        public float Debt;
        public float Gdp;
        public float PrevYearGdp;
        public float GdpGrowthPct;
        public float InflationPct;
        public float ExchangeRateVnd = 10000f;
        public float UnemploymentPct;
        public float QualityOfLife = 50f;
        public float Happiness = 62f;
        public float PowerCapacityMW;
        public float PowerDemandMW;
        public TaxConfig Taxes = new TaxConfig();
        public AIStrategy Strategy = AIStrategy.Agricultural;
        public Dictionary<GoodId, float> NationalWarehouse = new Dictionary<GoodId, float>();
        public Dictionary<GoodId, float> EnterpriseWarehouse = new Dictionary<GoodId, float>();
        public Dictionary<MinistryId, float> MinistryBudgets = new Dictionary<MinistryId, float>();
        public Dictionary<string, float> Relations = new Dictionary<string, float>();
        public List<string> ActivePolicies = new List<string>();
        public List<string> ResearchedTechs = new List<string>();
        public List<FinancialLedgerEntry> MonthlyHistory = new List<FinancialLedgerEntry>();
        public float MonthlyWagesPaid;
        public float MonthlyFactoryProfit;
        public float MonthlyDomesticConsumption;
        public float MonthlyTradeExports;
        public float MonthlyTradeImports;
    }

    [Serializable]
    public class GlobalMarketState
    {
        public Dictionary<GoodId, float> BasePrices = new Dictionary<GoodId, float>();
        public Dictionary<GoodId, float> Prices = new Dictionary<GoodId, float>();
        public Dictionary<GoodId, float> Supply = new Dictionary<GoodId, float>();
        public Dictionary<GoodId, float> Demand = new Dictionary<GoodId, float>();
        public Dictionary<GoodId, float> GlobalStock = new Dictionary<GoodId, float>();
    }

    [Serializable]
    public class WorldStateData
    {
        public int SchemaVersion = 1;
        public int Year = 1990;
        public int Month = 1;
        public int Day = 1;
        public int Hour = 6;
        public string PlayerNationId = "vn";
        public Dictionary<string, NationData> Nations = new Dictionary<string, NationData>();
        public Dictionary<string, ProvinceData> Provinces = new Dictionary<string, ProvinceData>();
        public GlobalMarketState Market = new GlobalMarketState();
    }
}
