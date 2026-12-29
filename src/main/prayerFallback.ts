import type { PrayerTimesData } from '../shared/types';

// Pure-offline astronomical prayer-time calculator (used as fallback if AlAdhan is unreachable).
function degToRad(d: number) { return (d * Math.PI) / 180; }
function radToDeg(r: number) { return (r * 180) / Math.PI; }
function fixHour(h: number) { return h - 24 * Math.floor(h / 24); }
function fixAngle(a: number) { return a - 360 * Math.floor(a / 360); }

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(degToRad(g)) + 0.020 * Math.sin(degToRad(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const RA = radToDeg(Math.atan2(Math.cos(degToRad(e)) * Math.sin(degToRad(L)), Math.cos(degToRad(L)))) / 15;
  const decl = radToDeg(Math.asin(Math.sin(degToRad(e)) * Math.sin(degToRad(L))));
  const eqt = q / 15 - fixHour(RA);
  return { decl, eqt };
}

function methodAngles(method: number): { fajr: number; isha: number; ishaMinutes?: number } {
  switch (method) {
    case 5: return { fajr: 19.5, isha: 17.5 }; // Egyptian General Authority
    case 4: return { fajr: 18.5, isha: 0, ishaMinutes: 90 }; // Umm al-Qura
    case 2: return { fajr: 15, isha: 15 }; // ISNA
    case 16: return { fajr: 18.2, isha: 18.2 }; // Dubai
    case 10: return { fajr: 18, isha: 0, ishaMinutes: 90 }; // Qatar
    case 13: return { fajr: 18, isha: 17 }; // Diyanet
    default: return { fajr: 18, isha: 17 }; // MWL
  }
}

function formatHour(h: number): string {
  const norm = fixHour(h + 0.5 / 60);
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function approximateHijri(date: Date) {
  try {
    const enFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = enFmt.formatToParts(date);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const monthNumber = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1448);
    const monthEn = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'long' }).format(date);
    const monthAr = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { month: 'long' }).format(date);
    return {
      day,
      monthNumber,
      monthEn,
      monthAr,
      year,
      formattedEn: `${day} ${monthEn} ${year}`,
      formattedAr: `${day} ${monthAr} ${year}`,
    };
  } catch {
    return {
      day: 1,
      monthNumber: 1,
      monthEn: 'Muharram',
      monthAr: 'محرم',
      year: 1448,
      formattedEn: 'Hijri unavailable',
      formattedAr: 'التقويم الهجري',
    };
  }
}

export function calculateOfflinePrayers(
  date: Date,
  lat: number,
  lon: number,
  method = 5
): PrayerTimesData {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const tzHours = -date.getTimezoneOffset() / 60;
  const jd = julianDate(y, m, d) - lon / (15 * 24);
  const { decl, eqt } = sunPosition(jd + 0.5);
  const midDay = fixHour(12 - eqt);
  const angles = methodAngles(method);

  const sunAngleTime = (angle: number, ccw: boolean): number => {
    const cosH =
      (-Math.sin(degToRad(angle)) - Math.sin(degToRad(lat)) * Math.sin(degToRad(decl))) /
      (Math.cos(degToRad(lat)) * Math.cos(degToRad(decl)));
    const clamped = Math.max(-1, Math.min(1, cosH));
    const t = radToDeg(Math.acos(clamped)) / 15;
    return midDay + (ccw ? -t : t);
  };

  const asrTime = (): number => {
    const shadow = 1; // Standard Shafi'i/Maliki/Hanbali
    const angle = -radToDeg(Math.atan(1 / (shadow + Math.tan(Math.abs(degToRad(lat - decl))))));
    return sunAngleTime(angle, false);
  };

  const adjust = (t: number) => t + tzHours - lon / 15;

  const fajr = adjust(sunAngleTime(angles.fajr, true));
  const sunrise = adjust(sunAngleTime(0.833, true));
  const dhuhr = adjust(midDay + 1 / 60);
  const asr = adjust(asrTime());
  const maghrib = adjust(sunAngleTime(0.833, false));
  const isha = angles.ishaMinutes
    ? maghrib + angles.ishaMinutes / 60
    : adjust(sunAngleTime(angles.isha, false));

  const dateKey = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  return {
    date: dateKey,
    timings: {
      Fajr: formatHour(fajr),
      Sunrise: formatHour(sunrise),
      Dhuhr: formatHour(dhuhr),
      Asr: formatHour(asr),
      Maghrib: formatHour(maghrib),
      Isha: formatHour(isha),
    },
    hijri: approximateHijri(date),
    source: 'offline-calc',
    updatedAt: Date.now(),
  };
}
