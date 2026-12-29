import { contextBridge, ipcRenderer } from 'electron';
import type {
  AuthStatus,
  FootballResponse,
  NoteColor,
  PrayerTimesData,
  SnapshotMeta,
  SurahReaderData,
  VaultData,
  WeatherData,
} from '../shared/types';

export interface DaylightAPI {
  auth: {
    status: () => Promise<AuthStatus>;
    setup: (payload: {
      password: string;
      pin?: string;
      name: string;
      city: string;
      country: string;
      lat: number;
      lon: number;
      method: number;
    }) => Promise<{ status: AuthStatus; vault: VaultData }>;
    unlockPassword: (password: string) => Promise<{ status: AuthStatus; vault: VaultData }>;
    unlockPin: (pin: string) => Promise<{ status: AuthStatus; vault: VaultData }>;
    lock: () => Promise<AuthStatus>;
    changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
    setPin: (currentPassword: string, pin: string | null) => Promise<AuthStatus>;
  };
  vault: {
    get: () => Promise<VaultData>;
    save: (data: VaultData) => Promise<VaultData>;
    onUpdated: (cb: (data: VaultData) => void) => () => void;
    onLocked: (cb: (status: AuthStatus) => void) => () => void;
  };
  snapshots: {
    list: () => Promise<SnapshotMeta[]>;
    create: (label: string) => Promise<SnapshotMeta>;
    restore: (id: string) => Promise<{ vault: VaultData; snapshots: SnapshotMeta[] }>;
    remove: (id: string) => Promise<SnapshotMeta[]>;
    exportEncrypted: (passphrase: string) => Promise<{ canceled: boolean; filePath?: string }>;
    importEncrypted: (passphrase: string) => Promise<{ canceled: boolean; vault?: VaultData }>;
    exportJson: () => Promise<{ canceled: boolean; filePath?: string }>;
  };
  services: {
    weather: (lat: number, lon: number, force?: boolean) => Promise<WeatherData | null>;
    prayers: (
      dateKey: string,
      lat: number,
      lon: number,
      method: number,
      force?: boolean
    ) => Promise<PrayerTimesData>;
    football: (
      dateKey: string,
      enabledLeagues: string[],
      favoriteTeams: string[],
      force?: boolean
    ) => Promise<FootballResponse>;
    surah: (surahNumber: number) => Promise<SurahReaderData | null>;
  };
  app: {
    openQuickNote: (payload?: { noteId?: string; title?: string; content?: string; color?: NoteColor }) => Promise<void>;
    closeQuickNote: () => Promise<void>;
    saveQuickNote: (payload: { id?: string; title: string; content: string; color: NoteColor }) => Promise<boolean>;
    setStartup: (enabled: boolean) => Promise<boolean>;
    testNotification: () => Promise<boolean>;
    getVersion: () => Promise<string>;
    getRepoInfo: () => Promise<{ path: string; isGitRepo: boolean; userDataPath: string }>;
    createDesktopShortcut: () => Promise<{ ok: boolean; message: string }>;
    onQuickNotePayload: (
      cb: (payload: { noteId?: string; title?: string; content?: string; color?: NoteColor }) => void
    ) => () => void;
  };
}

const api: DaylightAPI = {
  auth: {
    status: () => ipcRenderer.invoke('auth:status'),
    setup: (payload) => ipcRenderer.invoke('auth:setup', payload),
    unlockPassword: (password) => ipcRenderer.invoke('auth:unlockPassword', password),
    unlockPin: (pin) => ipcRenderer.invoke('auth:unlockPin', pin),
    lock: () => ipcRenderer.invoke('auth:lock'),
    changePassword: (cur, next) => ipcRenderer.invoke('auth:changePassword', cur, next),
    setPin: (cur, pin) => ipcRenderer.invoke('auth:setPin', cur, pin),
  },
  vault: {
    get: () => ipcRenderer.invoke('vault:get'),
    save: (data) => ipcRenderer.invoke('vault:save', data),
    onUpdated: (cb) => {
      const listener = (_: unknown, data: VaultData) => cb(data);
      ipcRenderer.on('vault:updated', listener);
      return () => ipcRenderer.removeListener('vault:updated', listener);
    },
    onLocked: (cb) => {
      const listener = (_: unknown, status: AuthStatus) => cb(status);
      ipcRenderer.on('auth:locked', listener);
      return () => ipcRenderer.removeListener('auth:locked', listener);
    },
  },
  snapshots: {
    list: () => ipcRenderer.invoke('snapshots:list'),
    create: (label) => ipcRenderer.invoke('snapshots:create', label),
    restore: (id) => ipcRenderer.invoke('snapshots:restore', id),
    remove: (id) => ipcRenderer.invoke('snapshots:remove', id),
    exportEncrypted: (passphrase) => ipcRenderer.invoke('snapshots:exportEncrypted', passphrase),
    importEncrypted: (passphrase) => ipcRenderer.invoke('snapshots:importEncrypted', passphrase),
    exportJson: () => ipcRenderer.invoke('snapshots:exportJson'),
  },
  services: {
    weather: (lat, lon, force) => ipcRenderer.invoke('services:weather', lat, lon, force),
    prayers: (dateKey, lat, lon, method, force) =>
      ipcRenderer.invoke('services:prayers', dateKey, lat, lon, method, force),
    football: (dateKey, enabledLeagues, favoriteTeams, force) =>
      ipcRenderer.invoke('services:football', dateKey, enabledLeagues, favoriteTeams, force),
    surah: (num) => ipcRenderer.invoke('services:surah', num),
  },
  app: {
    openQuickNote: (payload) => ipcRenderer.invoke('app:openQuickNote', payload),
    closeQuickNote: () => ipcRenderer.invoke('app:closeQuickNote'),
    saveQuickNote: (payload) => ipcRenderer.invoke('app:saveQuickNote', payload),
    setStartup: (enabled) => ipcRenderer.invoke('app:setStartup', enabled),
    testNotification: () => ipcRenderer.invoke('app:testNotification'),
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    getRepoInfo: () => ipcRenderer.invoke('app:getRepoInfo'),
    createDesktopShortcut: () => ipcRenderer.invoke('app:createDesktopShortcut'),
    onQuickNotePayload: (cb) => {
      const listener = (_: unknown, payload: any) => cb(payload);
      ipcRenderer.on('quicknote:payload', listener);
      return () => ipcRenderer.removeListener('quicknote:payload', listener);
    },
  },
};

contextBridge.exposeInMainWorld('daylight', api);
