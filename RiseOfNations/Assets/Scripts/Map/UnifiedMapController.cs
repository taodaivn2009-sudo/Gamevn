using UnityEngine;
using RiseOfNations.Core;

namespace RiseOfNations.Map
{
    /// <summary>
    /// Bridges the 2D Satellite World Map and 3D Low-Poly Province Diorama using one shared WorldStateData source.
    /// </summary>
    public class UnifiedMapController : MonoBehaviour
    {
        [SerializeField] private GameObject map2DRoot;
        [SerializeField] private Transform province3DRoot;
        [SerializeField] private Camera mainCamera;

        private WorldStateData _world;
        private string _selectedProvinceId = "vn_hanoi";
        private bool _is3DMode;

        public bool Is3DMode => _is3DMode;
        public string SelectedProvinceId => _selectedProvinceId;

        public void BindWorld(WorldStateData world)
        {
            _world = world;
            SetMapMode(false);
        }

        public void SelectProvince(string provinceId)
        {
            if (_world == null || !_world.Provinces.ContainsKey(provinceId)) return;
            _selectedProvinceId = provinceId;
            if (_is3DMode) Rebuild3DProvinceScene(_world.Provinces[provinceId]);
        }

        public void SetMapMode(bool enable3D)
        {
            _is3DMode = enable3D;
            if (map2DRoot != null) map2DRoot.SetActive(!enable3D);
            if (province3DRoot != null) province3DRoot.gameObject.SetActive(enable3D);

            if (enable3D && _world != null && _world.Provinces.TryGetValue(_selectedProvinceId, out var prov))
            {
                Rebuild3DProvinceScene(prov);
            }
        }

        private void Rebuild3DProvinceScene(ProvinceData province)
        {
            if (province3DRoot == null) return;
            for (int i = province3DRoot.childCount - 1; i >= 0; i--)
            {
                Destroy(province3DRoot.GetChild(i).gameObject);
            }

            // Spawn terrain disc, city blocks, factories, and farm plots strictly matching province data
            var ground = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            ground.name = $"Terrain_{province.Id}";
            ground.transform.SetParent(province3DRoot, false);
            ground.transform.localScale = new Vector3(24f, 0.4f, 24f);

            int factoryIdx = 0;
            foreach (var fac in province.Factories)
            {
                var facObj = GameObject.CreatePrimitive(PrimitiveType.Cube);
                facObj.name = $"Factory_{fac.IndustryId}_Lv{fac.Level}";
                facObj.transform.SetParent(province3DRoot, false);
                facObj.transform.localPosition = new Vector3(4f + (factoryIdx % 3) * 3f, 0.8f, -4f + (factoryIdx / 3) * 3f);
                facObj.transform.localScale = new Vector3(1.8f, 1.2f + fac.Level * 0.25f, 1.5f);
                factoryIdx++;
            }

            int farmIdx = 0;
            foreach (var farm in province.Farms)
            {
                var plotObj = GameObject.CreatePrimitive(PrimitiveType.Cube);
                plotObj.name = $"Farm_{farm.CropId}";
                plotObj.transform.SetParent(province3DRoot, false);
                plotObj.transform.localPosition = new Vector3(-6f + (farmIdx % 3) * 3.2f, 0.2f, 4f + (farmIdx / 3) * 2.8f);
                plotObj.transform.localScale = new Vector3(2.4f, 0.25f, 2.0f);
                farmIdx++;
            }
        }
    }
}
