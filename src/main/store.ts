import fs from 'node:fs';
import path from 'node:path';
import type { SnapshotMeta, VaultData } from '../shared/types';
import { createDefaultVault, todayKey } from '../shared/defaults';
import {
  atomicWriteJson,
  type EncryptedBlob,
  SecurityManager,
  sha256Hex,
} from './security';

interface SnapshotEnvelope {
  meta: SnapshotMeta;
  blob: EncryptedBlob;
}

const MAX_SNAPSHOTS = 40;

function computeCounts(v: VaultData): SnapshotMeta['counts'] {
  return {
    tasks: v.tasks.length,
    habits: v.habits.length,
    courses: v.courses.length,
    exams: v.exams.length,
    notes: v.notes.length,
    supplements: v.supplements.length,
    workouts: v.workoutSessions.length,
    hifzItems: v.quran.hifzItems.length,
  };
}

export class VaultStore {
  private readonly vaultPath: string;
  private readonly snapshotsDir: string;
  private readonly indexPath: string;
  private readonly cacheDir: string;
  private cache: VaultData | null = null;
  private lastDailySnapshotDate = '';

  constructor(
    private readonly dataDir: string,
    private readonly security: SecurityManager
  ) {
    this.vaultPath = path.join(dataDir, 'vault.enc');
    this.snapshotsDir = path.join(dataDir, 'snapshots');
    this.indexPath = path.join(this.snapshotsDir, 'index.json');
    this.cacheDir = path.join(dataDir, 'cache');
    fs.mkdirSync(this.snapshotsDir, { recursive: true });
    fs.mkdirSync(this.cacheDir, { recursive: true });
  }

  getCacheDir(): string {
    return this.cacheDir;
  }

  initializeNewVault(name: string, cityInfo?: {
    city: string;
    country: string;
    lat: number;
    lon: number;
    method: number;
  }): VaultData {
    const initial = createDefaultVault(name, cityInfo);
    this.cache = initial;
    this.persist(initial);
    this.createSnapshot('Initial Setup', 'setup', initial);
    this.lastDailySnapshotDate = todayKey();
    return initial;
  }

  load(): VaultData {
    if (this.cache) return this.cache;
    if (!fs.existsSync(this.vaultPath)) {
      const initial = createDefaultVault();
      this.cache = initial;
      this.persist(initial);
      return initial;
    }
    const raw = JSON.parse(fs.readFileSync(this.vaultPath, 'utf8')) as EncryptedBlob;
    const data = this.security.decryptJson<VaultData>(raw);
    this.cache = data;
    this.maybeDailySnapshot(data);
    return data;
  }

  unload(): void {
    this.cache = null;
  }

  getCached(): VaultData | null {
    return this.cache;
  }

  save(data: VaultData): VaultData {
    const next: VaultData = { ...data, updatedAt: Date.now() };
    this.persist(next);
    this.cache = next;
    this.maybeDailySnapshot(next);
    return next;
  }

  private persist(data: VaultData): void {
    const blob = this.security.encryptJson(data);
    atomicWriteJson(this.vaultPath, blob);
  }

  private readIndex(): SnapshotMeta[] {
    if (!fs.existsSync(this.indexPath)) return [];
    try {
      const raw = JSON.parse(fs.readFileSync(this.indexPath, 'utf8')) as SnapshotMeta[];
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  private writeIndex(list: SnapshotMeta[]): void {
    atomicWriteJson(this.indexPath, list);
  }

  private maybeDailySnapshot(data: VaultData): void {
    const today = todayKey();
    if (this.lastDailySnapshotDate === today) return;
    const index = this.readIndex();
    const alreadyHasToday = index.some(
      (s) => s.reason === 'auto-daily' && todayKey(new Date(s.createdAt)) === today
    );
    this.lastDailySnapshotDate = today;
    if (!alreadyHasToday) {
      try {
        this.createSnapshot(`Daily backup (${today})`, 'auto-daily', data);
      } catch {
        // Non-fatal
      }
    }
  }

  listSnapshots(): SnapshotMeta[] {
    return this.readIndex().sort((a, b) => b.createdAt - a.createdAt);
  }

  createSnapshot(
    label: string,
    reason: SnapshotMeta['reason'] = 'manual',
    overrideData?: VaultData
  ): SnapshotMeta {
    const data = overrideData ?? this.load();
    const blob = this.security.encryptJson(data);
    const serialized = JSON.stringify(blob);
    const buf = Buffer.from(serialized, 'utf8');
    const id = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const meta: SnapshotMeta = {
      id,
      label: label.trim() || `Snapshot ${new Date().toLocaleString()}`,
      reason,
      createdAt: Date.now(),
      sizeBytes: buf.byteLength,
      checksum: sha256Hex(buf).slice(0, 16),
      counts: computeCounts(data),
    };
    const envelope: SnapshotEnvelope = { meta, blob };
    atomicWriteJson(path.join(this.snapshotsDir, `${id}.enc`), envelope);

    let index = this.readIndex();
    index.unshift(meta);
    if (index.length > MAX_SNAPSHOTS) {
      // Keep manual & setup snapshots preferentially when pruning old auto-daily ones
      const removed = index.splice(MAX_SNAPSHOTS);
      for (const old of removed) {
        const oldPath = path.join(this.snapshotsDir, `${old.id}.enc`);
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch { /* ignore */ }
        }
      }
    }
    this.writeIndex(index);
    return meta;
  }

  restoreSnapshot(id: string): VaultData {
    if (!/^snap_[a-zA-Z0-9_]+$/.test(id)) {
      throw new Error('Invalid snapshot id.');
    }
    const snapPath = path.join(this.snapshotsDir, `${id}.enc`);
    if (!fs.existsSync(snapPath)) {
      throw new Error('Snapshot file not found.');
    }
    const current = this.load();
    this.createSnapshot('Auto safety backup before restore', 'pre-restore', current);

    const envelope = JSON.parse(fs.readFileSync(snapPath, 'utf8')) as SnapshotEnvelope;
    const restored = this.security.decryptJson<VaultData>(envelope.blob);
    this.persist({ ...restored, updatedAt: Date.now() });
    this.cache = restored;
    return restored;
  }

  deleteSnapshot(id: string): void {
    if (!/^snap_[a-zA-Z0-9_]+$/.test(id)) {
      throw new Error('Invalid snapshot id.');
    }
    const snapPath = path.join(this.snapshotsDir, `${id}.enc`);
    if (fs.existsSync(snapPath)) {
      fs.unlinkSync(snapPath);
    }
    const next = this.readIndex().filter((s) => s.id !== id);
    this.writeIndex(next);
  }
}
