import springDay from '../assets/wallpapers/spring_day.jpg';
import summerDay from '../assets/wallpapers/summer_day.jpg';
import autumnDay from '../assets/wallpapers/autumn_day.jpg';
import winterDay from '../assets/wallpapers/winter_day.jpg';
import winterNight from '../assets/wallpapers/winter_night.jpg';
import ramadanNight from '../assets/wallpapers/ramadan_night.jpg';
import eidDawn from '../assets/wallpapers/eid_dawn.jpg';
import christmasTwilight from '../assets/wallpapers/christmas_twilight.jpg';
import type { ResolvedSeason } from '@shared/types';

export function getWallpaperUrl(season: ResolvedSeason, isDark: boolean): string {
  switch (season) {
    case 'ramadan':
      return ramadanNight;
    case 'eid-fitr':
    case 'eid-adha':
    case 'eid':
      return eidDawn;
    case 'christmas':
      return christmasTwilight;
    case 'spring':
      return springDay;
    case 'summer':
      return summerDay;
    case 'autumn':
      return autumnDay;
    case 'winter':
    default:
      return isDark ? winterNight : winterDay;
  }
}
