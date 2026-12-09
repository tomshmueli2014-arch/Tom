/**
 * Zero-GC Generic Object Pool & Fixed-Slot UI Popup Pool.
 * Pre-allocates reusable instances upfront so mid-match particle, popup,
 * and audio effects never trigger garbage collection spikes.
 */
export class ObjectPool<T> {
  private readonly items: T[];
  private readonly freeStack: number[];
  private readonly inUse: Uint8Array;
  private readonly resetFn: (item: T) => void;

  constructor(capacity: number, factory: () => T, reset: (item: T) => void) {
    this.items = new Array<T>(capacity);
    this.freeStack = new Array<number>(capacity);
    this.inUse = new Uint8Array(capacity);
    this.resetFn = reset;

    for (let i = 0; i < capacity; i++) {
      this.items[i] = factory();
      this.freeStack[i] = capacity - 1 - i;
    }
  }

  public get capacity(): number {
    return this.items.length;
  }

  public get activeCount(): number {
    return this.items.length - this.freeStack.length;
  }

  public acquire(): { index: number; item: T } | null {
    if (this.freeStack.length === 0) return null;
    const index = this.freeStack.pop()!;
    this.inUse[index] = 1;
    const item = this.items[index];
    this.resetFn(item);
    return { index, item };
  }

  public release(index: number): void {
    if (index < 0 || index >= this.items.length || this.inUse[index] === 0) return;
    this.inUse[index] = 0;
    this.resetFn(this.items[index]);
    this.freeStack.push(index);
  }

  public releaseAll(): void {
    this.freeStack.length = 0;
    for (let i = 0; i < this.items.length; i++) {
      this.inUse[i] = 0;
      this.resetFn(this.items[i]);
      this.freeStack.push(this.items.length - 1 - i);
    }
  }

  public forEachActive(cb: (item: T, index: number) => void): void {
    for (let i = 0; i < this.items.length; i++) {
      if (this.inUse[i] === 1) {
        cb(this.items[i], i);
      }
    }
  }
}

export type PooledPopupTone = 'neutral' | 'gold' | 'yellow' | 'red' | 'save';

export interface PooledPopupSlot {
  id: number;
  active: boolean;
  text: string;
  subtext: string;
  tone: PooledPopupTone;
  ttl: number;
  maxTtl: number;
}

/**
 * Fixed-capacity pre-allocated HUD popup queue (zero array/object churn per frame).
 */
export class PopupPool {
  private readonly slots: PooledPopupSlot[];
  private nextId = 1;

  constructor(capacity = 6) {
    this.slots = new Array<PooledPopupSlot>(capacity);
    for (let i = 0; i < capacity; i++) {
      this.slots[i] = {
        id: 0,
        active: false,
        text: '',
        subtext: '',
        tone: 'neutral',
        ttl: 0,
        maxTtl: 1,
      };
    }
  }

  public spawn(text: string, subtext = '', tone: PooledPopupTone = 'neutral', duration = 2.2): void {
    let target = this.slots[0];
    let lowestTtl = Infinity;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) {
        target = s;
        break;
      }
      if (s.ttl < lowestTtl) {
        lowestTtl = s.ttl;
        target = s;
      }
    }
    target.id = this.nextId++;
    target.active = true;
    target.text = text;
    target.subtext = subtext;
    target.tone = tone;
    target.ttl = duration;
    target.maxTtl = Math.max(0.1, duration);
  }

  public tick(dt: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.ttl -= dt;
      if (s.ttl <= 0) {
        s.active = false;
        s.ttl = 0;
      }
    }
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.slots[i].ttl = 0;
    }
  }

  public getLatestActive(): PooledPopupSlot | null {
    let best: PooledPopupSlot | null = null;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && (!best || s.id > best.id)) {
        best = s;
      }
    }
    return best;
  }
}
