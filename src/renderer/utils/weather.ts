import type { Language } from '@shared/types';

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export function weatherLabel(code: number, lang: Language): string {
  const ar = lang === 'ar';
  if (code === 0) return ar ? 'صافٍ' : 'Clear sky';
  if (code <= 2) return ar ? 'غائم جزئياً' : 'Partly cloudy';
  if (code === 3) return ar ? 'غائم' : 'Overcast';
  if (code === 45 || code === 48) return ar ? 'ضباب' : 'Fog';
  if (code >= 51 && code <= 57) return ar ? 'رذاذ' : 'Drizzle';
  if (code >= 61 && code <= 67) return ar ? 'ممطر' : 'Rain';
  if (code >= 71 && code <= 77) return ar ? 'ثلوج' : 'Snow';
  if (code >= 80 && code <= 82) return ar ? 'زخات مطر' : 'Rain showers';
  if (code >= 85 && code <= 86) return ar ? 'زخات ثلج' : 'Snow showers';
  if (code >= 95) return ar ? 'عاصفة رعدية' : 'Thunderstorm';
  return ar ? 'معتدل' : 'Mild';
}
