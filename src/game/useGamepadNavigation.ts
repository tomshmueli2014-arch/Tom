import { useEffect, useState } from 'react';
import {
  detectGamepadFamily,
  formatGamepadName,
  GamepadFamily,
  getFirstConnectedGamepad,
  isGamepadButtonPressed,
} from './GamepadManager';

export interface ConnectedControllerInfo {
  name: string;
  family: GamepadFamily;
}

interface UseGamepadNavigationOptions {
  enabled: boolean;
  onBack?: () => void;
  onStart?: () => void;
  onTabPrev?: () => void;
  onTabNext?: () => void;
}

function getFocusableElements(): HTMLElement[] {
  // Prefer elements inside a top-level modal overlay if one is open
  const overlays = Array.from(
    document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-40, .fixed.inset-0.z-50'),
  );
  const scope: ParentNode =
    overlays.length > 0 ? overlays[overlays.length - 1] : document;

  const nodes = Array.from(
    scope.querySelectorAll<HTMLElement>(
      'button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );

  return nodes.filter((el) => {
    if (el.offsetParent === null) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function moveSpatialFocus(dx: number, dy: number): void {
  const candidates = getFocusableElements();
  if (candidates.length === 0) return;

  const active = document.activeElement as HTMLElement | null;
  if (!active || !candidates.includes(active)) {
    candidates[0].focus();
    candidates[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }

  const aRect = active.getBoundingClientRect();
  const ax = aRect.left + aRect.width / 2;
  const ay = aRect.top + aRect.height / 2;

  let bestEl: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === active) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const vx = cx - ax;
    const vy = cy - ay;

    // Must lie generally along requested direction
    if (dx !== 0 && vx * dx <= 8) continue;
    if (dy !== 0 && vy * dy <= 8) continue;

    const primaryDist = dx !== 0 ? Math.abs(vx) : Math.abs(vy);
    const orthoDist = dx !== 0 ? Math.abs(vy) : Math.abs(vx);
    const score = primaryDist + orthoDist * 2.4;

    if (score < bestScore) {
      bestScore = score;
      bestEl = el;
    }
  }

  if (bestEl) {
    bestEl.focus();
    bestEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

export function useGamepadNavigation({
  enabled,
  onBack,
  onStart,
  onTabPrev,
  onTabNext,
}: UseGamepadNavigationOptions): ConnectedControllerInfo | null {
  const [controller, setController] = useState<ConnectedControllerInfo | null>(() => {
    const gp = getFirstConnectedGamepad();
    return gp
      ? { name: formatGamepadName(gp.id), family: detectGamepadFamily(gp.id) }
      : null;
  });

  useEffect(() => {
    const syncConnected = () => {
      const gp = getFirstConnectedGamepad();
      if (gp) {
        setController({
          name: formatGamepadName(gp.id),
          family: detectGamepadFamily(gp.id),
        });
      } else {
        setController(null);
        delete document.documentElement.dataset.gamepadActive;
      }
    };

    const onMouseMove = () => {
      delete document.documentElement.dataset.gamepadActive;
    };

    window.addEventListener('gamepadconnected', syncConnected);
    window.addEventListener('gamepaddisconnected', syncConnected);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    syncConnected();

    return () => {
      window.removeEventListener('gamepadconnected', syncConnected);
      window.removeEventListener('gamepaddisconnected', syncConnected);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let lastDirAt = 0;
    let lastDirKey = '';
    const prevBtns = new Uint8Array(16);

    // Seed current buttons so entering pause/menu doesn't immediately re-trigger held buttons
    const seedPad = getFirstConnectedGamepad();
    if (seedPad) {
      for (let i = 0; i < 16; i++) {
        prevBtns[i] = isGamepadButtonPressed(seedPad, i) ? 1 : 0;
      }
    }

    const step = (now: number) => {
      const gp = getFirstConnectedGamepad();
      if (gp) {
        const up = isGamepadButtonPressed(gp, 12) || (gp.axes[1] ?? 0) < -0.58;
        const down = isGamepadButtonPressed(gp, 13) || (gp.axes[1] ?? 0) > 0.58;
        const left = isGamepadButtonPressed(gp, 14) || (gp.axes[0] ?? 0) < -0.58;
        const right = isGamepadButtonPressed(gp, 15) || (gp.axes[0] ?? 0) > 0.58;

        const dirKey = `${up ? 'U' : ''}${down ? 'D' : ''}${left ? 'L' : ''}${right ? 'R' : ''}`;
        if (dirKey) {
          document.documentElement.dataset.gamepadActive = 'true';
          const repeatDelay = dirKey === lastDirKey ? 130 : 0;
          if (now - lastDirAt >= repeatDelay) {
            lastDirAt = now;
            lastDirKey = dirKey;
            if (up) moveSpatialFocus(0, -1);
            else if (down) moveSpatialFocus(0, 1);
            else if (left) moveSpatialFocus(-1, 0);
            else if (right) moveSpatialFocus(1, 0);
          }
        } else {
          lastDirKey = '';
        }

        const isNintendo = detectGamepadFamily(gp.id) === 'nintendo';
        const confirmIdx = isNintendo ? 1 : 0; // Switch A (East) confirms, Xbox/PS Bottom confirms
        const backIdx = isNintendo ? 0 : 1; // Switch B (South) goes back, Xbox/PS East goes back

        const btnConfirm = isGamepadButtonPressed(gp, confirmIdx, 0.15);
        const btnBack = isGamepadButtonPressed(gp, backIdx, 0.15);
        const btnLB = isGamepadButtonPressed(gp, 4, 0.15);
        const btnRB = isGamepadButtonPressed(gp, 5, 0.15);
        const btnStart = isGamepadButtonPressed(gp, 9, 0.15);

        if (btnConfirm && !prevBtns[confirmIdx]) {
          document.documentElement.dataset.gamepadActive = 'true';
          const active = document.activeElement as HTMLElement | null;
          const candidates = getFocusableElements();
          if (active && candidates.includes(active)) {
            active.click();
          } else if (candidates[0]) {
            candidates[0].focus();
            candidates[0].click();
          }
        }

        if (btnBack && !prevBtns[backIdx]) {
          document.documentElement.dataset.gamepadActive = 'true';
          onBack?.();
        }

        if (btnLB && !prevBtns[4]) {
          document.documentElement.dataset.gamepadActive = 'true';
          onTabPrev?.();
        }

        if (btnRB && !prevBtns[5]) {
          document.documentElement.dataset.gamepadActive = 'true';
          onTabNext?.();
        }

        if (btnStart && !prevBtns[9]) {
          document.documentElement.dataset.gamepadActive = 'true';
          onStart?.();
        }

        prevBtns[confirmIdx] = btnConfirm ? 1 : 0;
        prevBtns[backIdx] = btnBack ? 1 : 0;
        prevBtns[4] = btnLB ? 1 : 0;
        prevBtns[5] = btnRB ? 1 : 0;
        prevBtns[9] = btnStart ? 1 : 0;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, onBack, onStart, onTabPrev, onTabNext]);

  return controller;
}
