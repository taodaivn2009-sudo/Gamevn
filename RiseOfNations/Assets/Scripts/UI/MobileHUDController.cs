using System;
using UnityEngine;
using RiseOfNations.Core;

namespace RiseOfNations.UI
{
    public enum GameLanguage { Vi, En }
    public enum CurrencyMode { USD, VND }

    /// <summary>
    /// Mobile touch HUD & bilingual (VI/EN) + dual-currency (USD/VND) presentation controller.
    /// Automatically adapts between portrait and landscape orientations on Android.
    /// </summary>
    public class MobileHUDController : MonoBehaviour
    {
        public GameLanguage CurrentLanguage { get; private set; } = GameLanguage.Vi;
        public CurrencyMode CurrentCurrency { get; private set; } = CurrencyMode.USD;

        public event Action OnPresentationChanged;

        public void ToggleLanguage()
        {
            CurrentLanguage = CurrentLanguage == GameLanguage.Vi ? GameLanguage.En : GameLanguage.Vi;
            OnPresentationChanged?.Invoke();
        }

        public void ToggleCurrency()
        {
            CurrentCurrency = CurrentCurrency == CurrencyMode.USD ? CurrencyMode.VND : CurrencyMode.USD;
            OnPresentationChanged?.Invoke();
        }

        public string FormatMoney(float millionsUsd, float exchangeRateVnd = 10000f)
        {
            if (CurrentCurrency == CurrencyMode.USD)
            {
                return Math.Abs(millionsUsd) >= 1000f
                    ? $"${millionsUsd / 1000f:F2}B"
                    : $"${millionsUsd:F1}M";
            }

            float billionsVnd = (millionsUsd * exchangeRateVnd) / 1000f;
            if (Math.Abs(billionsVnd) >= 1000f)
            {
                return CurrentLanguage == GameLanguage.Vi
                    ? $"{billionsVnd / 1000f:F1} nghìn tỷ ₫"
                    : $"{billionsVnd / 1000f:F1}T VND";
            }
            return CurrentLanguage == GameLanguage.Vi
                ? $"{billionsVnd:F0} tỷ ₫"
                : $"{billionsVnd:F0}B VND";
        }
    }
}
