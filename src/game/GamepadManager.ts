export type GamepadFamily = 'xbox' | 'playstation' | 'nintendo' | 'generic';

export interface GamepadSnapshot {
  connected: boolean;
  name: string;
  family: GamepadFamily;
  moveX: number;
  moveY: number;
  aimX: number;
  sprint: boolean;
  finesseMod: boolean;
  shootHeld: boolean;
  finesseHeld: boolean;
  shootJustPressed: boolean;
  shootJustReleased: boolean;
  finesseJustPressed: boolean;
  finesseJustReleased: boolean;
  passJustPressed: boolean;
  throughJustPressed: boolean;
  skillJustPressed: boolean;
  switchJustPressed: boolean;
  cameraJustPressed: boolean;
  pauseJustPressed: boolean;
  resetDrillJustPressed: boolean;
  skipReplayJustPressed: boolean;
}

const MAX_BTNS = 20;
const STICK_DEADZONE = 0.05;
const AIM_DEADZONE = 0.12;
const BTN_THRESHOLD = 0.025;

export function detectGamepadFamily(id: string): GamepadFamily {
  const lower = id.toLowerCase();
  if (
    lower.includes('playstation') ||
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('wireless controller') ||
    lower.includes('054c')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('nintendo') ||
    lower.includes('switch') ||
    lower.includes('joy-con') ||
    lower.includes('pro controller') ||
    lower.includes('057e')
  ) {
    return 'nintendo';
  }
  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('045e') ||
    lower.includes('backbone') ||
    lower.includes('kishi')
  ) {
    return 'xbox';
  }
  return 'generic';
}

export function formatGamepadName(id: string): string {
  const clean = id
    .replace(/\s*\(standard gamepad[^)]*\)/gi, '')
    .replace(/\s*\(vendor:[^)]+\)/gi, '')
    .trim();
  if (!clean) return 'Controller';
  return clean.length > 28 ? clean.slice(0, 27).trimEnd() + '…' : clean;
}

export function getFirstConnectedGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return null;
  }
  const pads = navigator.getGamepads();
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (pad && pad.connected) return pad;
  }
  return null;
}

export function isGamepadButtonPressed(gp: Gamepad, idx: number, threshold = BTN_THRESHOLD): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return b.pressed || b.value > threshold;
}

/**
 * Zero-allocation, ultra-low-latency Gamepad poller tuned for SL 27 Switch/Console layout.
 * - Left Stick / D-Pad: Move & Aim
 * - Hold R / RB / R1 (5): Sprint
 * - B / South (0): Ground Pass (or Tackle off-ball)
 * - A / East  (1): Power Shoot (hold to charge, release to strike; ZL/ZR+A = Finesse Curve)
 * - Right Stick Flick Up (axis 3 < -0.55) OR Y (2) OR R3 (11): SKILL (Rainbow Flick)
 * - X / North (3): Through Ball / Lob Pass
 * - L / LB / L1 (4): Switch Player
 */
export class GamepadManager {
  private readonly prevBtns = new Uint8Array(MAX_BTNS);
  private readonly currBtns = new Uint8Array(MAX_BTNS);
  private activePadIndex: number | null = null;
  private rightStickUpLatched = false;

  public readonly state: GamepadSnapshot = {
    connected: false,
    name: '',
    family: 'generic',
    moveX: 0,
    moveY: 0,
    aimX: 0,
    sprint: false,
    finesseMod: false,
    shootHeld: false,
    finesseHeld: false,
    shootJustPressed: false,
    shootJustReleased: false,
    finesseJustPressed: false,
    finesseJustReleased: false,
    passJustPressed: false,
    throughJustPressed: false,
    skillJustPressed: false,
    switchJustPressed: false,
    cameraJustPressed: false,
    pauseJustPressed: false,
    resetDrillJustPressed: false,
    skipReplayJustPressed: false,
  };

  public clearEdges(): void {
    this.prevBtns.fill(0);
    this.currBtns.fill(0);
    this.rightStickUpLatched = false;
    this.state.shootJustPressed = false;
    this.state.shootJustReleased = false;
    this.state.finesseJustPressed = false;
    this.state.finesseJustReleased = false;
    this.state.passJustPressed = false;
    this.state.throughJustPressed = false;
    this.state.skillJustPressed = false;
    this.state.switchJustPressed = false;
    this.state.cameraJustPressed = false;
    this.state.pauseJustPressed = false;
    this.state.resetDrillJustPressed = false;
    this.state.skipReplayJustPressed = false;
  }

  public poll(): GamepadSnapshot {
    const s = this.state;
    const gp = getFirstConnectedGamepad();

    if (!gp) {
      if (s.connected) {
        s.connected = false;
        s.name = '';
        s.moveX = 0;
        s.moveY = 0;
        s.aimX = 0;
        s.sprint = false;
        s.finesseMod = false;
        s.shootHeld = false;
        s.finesseHeld = false;
        this.activePadIndex = null;
        this.clearEdges();
      }
      return s;
    }

    if (this.activePadIndex !== gp.index) {
      this.activePadIndex = gp.index;
      this.clearEdges();
    }

    s.connected = true;
    s.name = formatGamepadName(gp.id);
    s.family = detectGamepadFamily(gp.id);

    // Snapshot button states into pre-allocated typed arrays (zero GC, 0.025 trigger threshold)
    const count = Math.min(MAX_BTNS, gp.buttons.length);
    for (let i = 0; i < count; i++) {
      this.prevBtns[i] = this.currBtns[i];
      const b = gp.buttons[i];
      this.currBtns[i] = b && (b.pressed || b.value > BTN_THRESHOLD) ? 1 : 0;
    }
    for (let i = count; i < MAX_BTNS; i++) {
      this.prevBtns[i] = 0;
      this.currBtns[i] = 0;
    }

    // Left stick (axes 0, 1) with tight 0.05 deadzone + ultra-snappy response curve, plus D-Pad (12..15)
    const rawX = gp.axes[0] ?? 0;
    const rawY = gp.axes[1] ?? 0;
    const rawMag = Math.hypot(rawX, rawY);

    let mx = 0;
    let my = 0;
    if (rawMag > STICK_DEADZONE) {
      const norm = Math.min(1, (rawMag - STICK_DEADZONE) / (1 - STICK_DEADZONE));
      const curved = Math.pow(norm, 0.72);
      mx = (rawX / rawMag) * curved;
      my = (rawY / rawMag) * curved;
    }

    const dUp = this.currBtns[12] === 1;
    const dDown = this.currBtns[13] === 1;
    const dLeft = this.currBtns[14] === 1;
    const dRight = this.currBtns[15] === 1;
    if (dUp || dDown || dLeft || dRight) {
      const dx = (dRight ? 1 : 0) - (dLeft ? 1 : 0);
      const dy = (dDown ? 1 : 0) - (dUp ? 1 : 0);
      const dMag = Math.hypot(dx, dy);
      if (dMag > 0) {
        mx = dx / dMag;
        my = dy / dMag;
      }
    }

    s.moveX = mx;
    s.moveY = my;

    // Right stick horizontal aim (axis 2) & vertical flick-up skill (axis 3 < -0.55)
    const rawAim = gp.axes[2] ?? 0;
    s.aimX =
      Math.abs(rawAim) > AIM_DEADZONE
        ? (Math.sign(rawAim) * (Math.abs(rawAim) - AIM_DEADZONE)) / (1 - AIM_DEADZONE)
        : 0;

    const rawRsY = gp.axes[3] ?? 0;
    let rsFlickUp = false;
    if (rawRsY < -0.55) {
      if (!this.rightStickUpLatched) {
        rsFlickUp = true;
        this.rightStickUpLatched = true;
      }
    } else if (rawRsY > -0.28) {
      this.rightStickUpLatched = false;
    }

    // Triggers & Bumpers: Hold R/RB/R1 (5) = Sprint; ZL/LT (6) or ZR/RT (7) = Finesse Curve Modifier
    s.sprint = this.currBtns[5] === 1;
    s.finesseMod = this.currBtns[6] === 1 || this.currBtns[7] === 1;

    // FC 27 Switch / Console positional layout:
    // 0 (Switch B / South) = Pass (or Tackle off-ball)
    // 1 (Switch A / East)  = Shoot (Hold to charge, release to strike; R/ZL + Shoot = Finesse Curve)
    // Right Stick Flick Up OR 2 (Switch Y / West) OR 11 (R3) = SKILL (Rainbow Flick)
    // 3 (Switch X / North) = Through Ball / Lob Pass
    s.passJustPressed = this.currBtns[0] === 1 && this.prevBtns[0] === 0;
    s.shootHeld = this.currBtns[1] === 1;
    s.shootJustPressed = this.currBtns[1] === 1 && this.prevBtns[1] === 0;
    s.shootJustReleased = this.currBtns[1] === 0 && this.prevBtns[1] === 1;

    s.skillJustPressed =
      rsFlickUp ||
      (this.currBtns[2] === 1 && this.prevBtns[2] === 0) ||
      (this.currBtns[11] === 1 && this.prevBtns[11] === 0);

    s.finesseHeld = false;
    s.finesseJustPressed = false;
    s.finesseJustReleased = false;

    s.throughJustPressed = this.currBtns[3] === 1 && this.prevBtns[3] === 0;
    s.switchJustPressed = this.currBtns[4] === 1 && this.prevBtns[4] === 0; // L / LB / L1
    s.cameraJustPressed = this.currBtns[8] === 1 && this.prevBtns[8] === 0; // Minus / View
    s.pauseJustPressed = this.currBtns[9] === 1 && this.prevBtns[9] === 0; // Plus / Start
    s.resetDrillJustPressed = this.currBtns[10] === 1 && this.prevBtns[10] === 0; // L3

    s.skipReplayJustPressed =
      s.passJustPressed ||
      s.shootJustPressed ||
      s.skillJustPressed ||
      s.throughJustPressed ||
      s.pauseJustPressed;

    return s;
  }

  public rumble(strongMagnitude: number, weakMagnitude: number, durationMs: number): void {
    const gp = getFirstConnectedGamepad() as (Gamepad & {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: {
            startDelay: number;
            duration: number;
            strongMagnitude: number;
            weakMagnitude: number;
          },
        ) => Promise<void>;
      };
    }) | null;
    if (!gp?.vibrationActuator?.playEffect) return;
    try {
      void gp.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        strongMagnitude: Math.min(1, Math.max(0, strongMagnitude)),
        weakMagnitude: Math.min(1, Math.max(0, weakMagnitude)),
      });
    } catch {
      // Ignore if controller or browser blocks haptics
    }
  }
}
