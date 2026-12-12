using System;
using UnityEngine;

namespace RiseOfNations.Core
{
    /// <summary>
    /// Scheduled simulation clock supporting Pause, 1x, 2x, 4x without running full economic simulation every frame.
    /// </summary>
    public class TimeManager : MonoBehaviour
    {
        public event Action<int> OnHourTick;
        public event Action OnDayTick;
        public event Action OnMonthTick;
        public event Action OnQuarterTick;
        public event Action OnYearTick;

        [SerializeField] private float baseSecondsPerGameHour = 0.12f;
        private float _accumulator;
        private int _speedMultiplier = 1; // 0 = Pause, 1, 2, 4

        public WorldStateData World { get; private set; }
        public int SpeedMultiplier => _speedMultiplier;

        public void Initialize(WorldStateData world)
        {
            World = world;
            _accumulator = 0f;
        }

        public void SetSpeed(int speed)
        {
            if (speed != 0 && speed != 1 && speed != 2 && speed != 4) return;
            _speedMultiplier = speed;
        }

        private void Update()
        {
            if (World == null || _speedMultiplier == 0) return;

            _accumulator += Time.deltaTime * _speedMultiplier;
            while (_accumulator >= baseSecondsPerGameHour)
            {
                _accumulator -= baseSecondsPerGameHour;
                AdvanceOneHour();
            }
        }

        public void AdvanceOneHour()
        {
            World.Hour++;
            OnHourTick?.Invoke(World.Hour);

            if (World.Hour < 24) return;
            World.Hour = 0;
            World.Day++;
            OnDayTick?.Invoke();

            if (World.Day <= 30) return;
            World.Day = 1;
            World.Month++;
            OnMonthTick?.Invoke();

            if (World.Month == 4 || World.Month == 7 || World.Month == 10 || World.Month == 13)
            {
                OnQuarterTick?.Invoke();
            }

            if (World.Month <= 12) return;
            World.Month = 1;
            World.Year++;
            OnYearTick?.Invoke();
        }
    }
}
