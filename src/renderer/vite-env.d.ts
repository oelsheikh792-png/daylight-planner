/// <reference types="vite/client" />
import type { DaylightAPI } from '../main/preload';

declare global {
  interface Window {
    daylight: DaylightAPI;
  }
}

export {};
