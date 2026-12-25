import React, { useEffect, useRef, useState } from 'react';

export type TouchActionKind =
  | 'shoot'
  | 'finesse'
  | 'chip'
  | 'power_shot'
  | 'driven_shot'
  | 'fake_shot'
  | 'pass'
  | 'lob_pass'
  | 'driven_pass'
  | 'pass_and_go'
  | 'through'
  | 'lob_through'
  | 'trigger_run'
  | 'sprint_hold'
  | 'sprint_boost'
  | 'skill'
  | 'skill_rainbow'
  | 'skill_lane'
  | 'skill_left'
  | 'skill_right'
  | 'press_hold'
  | 'tackle'
  | 'second_def'
  | 'gk_rush';

interface MobileControlsProps {
  isPractice: boolean;
  hasBall: boolean;
  isDefending?: boolean;
  ballLocked?: boolean;
  penaltySavePhase?: boolean;
  shotCharge?: number;
  shotType?: 'normal' | 'finesse' | 'chip' | 'power' | 'driven' | 'pass' | 'through' | 'lob';
  equippedSkillLabel?: string;
  sprintBoostActive?: boolean;
  secondDefActive?: boolean;
  gkRushActive?: boolean;
  onJoystickMove: (nx: number, ny: number) => void;
  onAction: (action: TouchActionKind, phase: 'start' | 'end') => void;
  onSwitchStar: () => void;
  onResetDrill: () => void;
}

type DragDir = 'center' | 'up' | 'down' | 'left' | 'right';

interface SlotDragState {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  dir: DragDir;
  modeAtStart: 'attack' | 'defense' | 'save';
}

const SWIPE_THRESHOLD = 16;

const SwipeDirectionLines: React.FC<{ activeDir: DragDir | null }> = ({ activeDir }) => {
  const dirs: { key: Exclude<DragDir, 'center'>; posClass: string; edgeAuraClass: string }[] = [
    {
      key: 'up',
      posClass: 'top-[4px] left-1/2 -translate-x-1/2 w-[18px] h-[2.5px]',
      edgeAuraClass: 'top-0 inset-x-3 h-4 bg-gradient-to-b from-[#FF2E4C]/55 to-transparent',
    },
    {
      key: 'right',
      posClass: 'right-[4px] top-1/2 -translate-y-1/2 w-[2.5px] h-[18px]',
      edgeAuraClass: 'right-0 inset-y-3 w-4 bg-gradient-to-l from-[#FF2E4C]/55 to-transparent',
    },
    {
      key: 'down',
      posClass: 'bottom-[4px] left-1/2 -translate-x-1/2 w-[18px] h-[2.5px]',
      edgeAuraClass: 'bottom-0 inset-x-3 h-4 bg-gradient-to-t from-[#FF2E4C]/55 to-transparent',
    },
    {
      key: 'left',
      posClass: 'left-[4px] top-1/2 -translate-y-1/2 w-[2.5px] h-[18px]',
      edgeAuraClass: 'left-0 inset-y-3 w-4 bg-gradient-to-r from-[#FF2E4C]/55 to-transparent',
    },
  ];

  return (
    <span className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
      {dirs.map(({ key, posClass, edgeAuraClass }) => {
        const active = activeDir === key;
        return (
          <React.Fragment key={key}>
            {active && <span className={`absolute pointer-events-none ${edgeAuraClass}`} />}
            <span
              className={`absolute rounded-full transition-all duration-75 pointer-events-none ${posClass} ${
                active
                  ? 'bg-[#FF2E4C] scale-125 shadow-[0_0_10px_2px_rgba(255,46,76,0.98),0_0_18px_4px_rgba(255,46,76,0.72)]'
                  : 'bg-white/85'
              }`}
            />
          </React.Fragment>
        );
      })}
    </span>
  );
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  isPractice,
  hasBall,
  isDefending = false,
  ballLocked = false,
  penaltySavePhase = false,
  shotCharge = 0,
  shotType = 'normal',
  equippedSkillLabel = 'SKILL',
  sprintBoostActive = false,
  secondDefActive = false,
  gkRushActive = false,
  onJoystickMove,
  onAction,
  onSwitchStar,
  onResetDrill,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const anchorClientRef = useRef<{ x: number; y: number } | null>(null);
  const [padOffset, setPadOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickSprinting, setStickSprinting] = useState(false);

  // Per-button gesture drag tracking across the 4 curved FC Mobile arc buttons
  const primaryDragRef = useRef<SlotDragState | null>(null);
  const passDragRef = useRef<SlotDragState | null>(null);
  const throughDragRef = useRef<SlotDragState | null>(null);
  const skillDragRef = useRef<SlotDragState | null>(null);
  const lastSkillTapAtRef = useRef<number>(0);
  const skillDoubleTapFiredRef = useRef<boolean>(false);

  const [primaryDir, setPrimaryDir] = useState<DragDir | null>(null);
  const [passDir, setPassDir] = useState<DragDir | null>(null);
  const [throughDir, setThroughDir] = useState<DragDir | null>(null);
  const [skillDir, setSkillDir] = useState<DragDir | null>(null);

  useEffect(() => {
    return () => {
      onJoystickMove(0, 0);
      onAction('sprint_hold', 'end');
      onAction('press_hold', 'end');
      onAction('second_def', 'end');
      onAction('gk_rush', 'end');
    };
  }, [onJoystickMove, onAction]);

  const MAX_RADIUS = 44;

  const updateStickFromAnchor = (clientX: number, clientY: number) => {
    const anchor = anchorClientRef.current;
    if (!anchor) return;
    let dx = clientX - anchor.x;
    let dy = clientY - anchor.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    setStickSprinting(dist / MAX_RADIUS > 0.78);
    onJoystickMove(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (ballLocked) return;
    const zone = zoneRef.current;
    if (!zone) return;
    e.preventDefault();
    e.stopPropagation();

    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    const rect = zone.getBoundingClientRect();
    const restX = rect.left + Math.min(rect.width * 0.36, 78);
    const restY = rect.top + Math.max(rect.height * 0.64, rect.height - 76);

    const deltaFromRestX = e.clientX - restX;
    const deltaFromRestY = e.clientY - restY;
    const distFromRest = Math.hypot(deltaFromRestX, deltaFromRestY);

    if (distFromRest <= 54) {
      anchorClientRef.current = { x: restX, y: restY };
      setPadOffset({ x: 0, y: 0 });
      updateStickFromAnchor(e.clientX, e.clientY);
    } else {
      const clampedX = Math.max(rect.left + 38, Math.min(rect.right - 38, e.clientX));
      const clampedY = Math.max(rect.top + 38, Math.min(rect.bottom - 38, e.clientY));
      anchorClientRef.current = { x: clampedX, y: clampedY };
      setPadOffset({ x: clampedX - restX, y: clampedY - restY });
      setKnob({ x: 0, y: 0 });
      setStickSprinting(false);
      onJoystickMove(0, 0);
    }
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (ballLocked || activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromAnchor(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    anchorClientRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    setPadOffset({ x: 0, y: 0 });
    setKnob({ x: 0, y: 0 });
    setStickSprinting(false);
    onJoystickMove(0, 0);
  };

  const classifySwipe = (
    dx: number,
    dy: number,
    allowUp: boolean,
    allowDown: boolean,
    allowLeft: boolean,
    allowRight: boolean,
  ): DragDir => {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absY >= absX) {
      if (allowUp && dy < -SWIPE_THRESHOLD) return 'up';
      if (allowDown && dy > SWIPE_THRESHOLD) return 'down';
    } else {
      if (allowLeft && dx < -SWIPE_THRESHOLD) return 'left';
      if (allowRight && dx > SWIPE_THRESHOLD) return 'right';
    }
    return 'center';
  };

  const showDefenseArc = isDefending && !ballLocked && !penaltySavePhase && !hasBall;
  const currentMode: 'attack' | 'defense' | 'save' = penaltySavePhase
    ? 'save'
    : showDefenseArc
    ? 'defense'
    : 'attack';

  // Primary Slot: SHOOT (Attack) / SPRINT & TACKLE (Defense) / DIVE -> (Penalty Save)
  const primaryHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      primaryDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        dir: 'center',
        modeAtStart: currentMode,
      };
      setPrimaryDir('center');
      if (currentMode === 'defense') {
        onAction('press_hold', 'start');
      } else {
        onAction('shoot', 'start');
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = primaryDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (drag.modeAtStart === 'attack' || drag.modeAtStart === 'defense') {
        const nextDir = classifySwipe(
          e.clientX - drag.startX,
          e.clientY - drag.startY,
          true,
          true,
          true,
          true,
        );
        if (nextDir !== drag.dir) {
          drag.dir = nextDir;
          setPrimaryDir(nextDir);
        }
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = primaryDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      primaryDragRef.current = null;
      setPrimaryDir(null);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (drag.modeAtStart === 'defense') {
        onAction('press_hold', 'end');
        const heldMs = performance.now() - drag.startTime;
        const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
        if (heldMs < 380 || moved > 16) {
          onAction('tackle', 'start');
        }
      } else if (drag.modeAtStart === 'save') {
        onAction('shoot', 'end');
      } else {
        const action: TouchActionKind =
          drag.dir === 'up'
            ? 'chip'
            : drag.dir === 'right'
            ? 'power_shot'
            : drag.dir === 'left'
            ? 'finesse'
            : drag.dir === 'down'
            ? 'driven_shot'
            : 'shoot';
        onAction(action, 'end');
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = primaryDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      primaryDragRef.current = null;
      setPrimaryDir(null);
      if (drag.modeAtStart === 'defense') onAction('press_hold', 'end');
      else onAction('shoot', 'end');
    },
  };

  // Bottom-Inner Slot: PASS (+Lob/1-2) / SWITCH (or RESET in Practice) / DIVE <-
  const passHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (currentMode === 'defense') {
        setPassDir('center');
        if (isPractice) onResetDrill();
        else onSwitchStar();
        return;
      }
      if (currentMode === 'save') {
        setPassDir('center');
        onAction('pass', 'start');
        return;
      }
      passDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        dir: 'center',
        modeAtStart: currentMode,
      };
      setPassDir('center');
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = passDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const nextDir = classifySwipe(
        e.clientX - drag.startX,
        e.clientY - drag.startY,
        true,
        true,
        true,
        true,
      );
      if (nextDir !== drag.dir) {
        drag.dir = nextDir;
        setPassDir(nextDir);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      setPassDir(null);
      const drag = passDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      passDragRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      const action: TouchActionKind =
        drag.dir === 'up'
          ? 'lob_pass'
          : drag.dir === 'right'
          ? 'driven_pass'
          : drag.dir === 'down'
          ? 'pass_and_go'
          : 'pass';
      onAction(action, 'start');
    },
    onPointerCancel: () => {
      passDragRef.current = null;
      setPassDir(null);
    },
  };

  // Upper-Inner Slot: THROUGH (+Lob) / 2ND DEF (+GK Rush swipe down) / MID ->
  const throughHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      throughDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: performance.now(),
        dir: 'center',
        modeAtStart: currentMode,
      };
      setThroughDir('center');
      if (currentMode === 'defense') {
        onAction('second_def', 'start');
      } else if (currentMode === 'save') {
        onAction('through', 'start');
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = throughDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      if (drag.modeAtStart === 'defense') {
        const nextDir = classifySwipe(
          e.clientX - drag.startX,
          e.clientY - drag.startY,
          true,
          true,
          true,
          true,
        );
        if (nextDir !== drag.dir) {
          drag.dir = nextDir;
          setThroughDir(nextDir);
          if (nextDir === 'down') {
            onAction('gk_rush', 'start');
          } else {
            onAction('gk_rush', 'end');
          }
        }
      } else if (drag.modeAtStart === 'attack') {
        const nextDir = classifySwipe(
          e.clientX - drag.startX,
          e.clientY - drag.startY,
          true,
          true,
          true,
          true,
        );
        if (nextDir !== drag.dir) {
          drag.dir = nextDir;
          setThroughDir(nextDir);
        }
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = throughDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      throughDragRef.current = null;
      setThroughDir(null);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (drag.modeAtStart === 'defense') {
        onAction('second_def', 'end');
        onAction('gk_rush', 'end');
      } else if (drag.modeAtStart === 'attack') {
        const action: TouchActionKind =
          drag.dir === 'up' ? 'lob_through' : drag.dir === 'down' ? 'trigger_run' : 'through';
        onAction(action, 'start');
      }
    },
    onPointerCancel: () => {
      const drag = throughDragRef.current;
      throughDragRef.current = null;
      setThroughDir(null);
      if (drag?.modeAtStart === 'defense') {
        onAction('second_def', 'end');
        onAction('gk_rush', 'end');
      }
    },
  };

  // Top-Outer Slot: SPRINT & SKILL (Double-Tap Sprint Boost / Swipe=Equipped / Up=Rainbow / L-R=Cut)
  const skillHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const now = performance.now();
      const isDoubleTap = currentMode === 'attack' && now - lastSkillTapAtRef.current < 320;
      lastSkillTapAtRef.current = now;
      skillDoubleTapFiredRef.current = isDoubleTap;
      if (isDoubleTap) {
        onAction('sprint_boost', 'start');
      }
      skillDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: now,
        dir: 'center',
        modeAtStart: currentMode,
      };
      setSkillDir('center');
      if (currentMode === 'defense') {
        onAction('tackle', 'start');
      } else if (currentMode === 'save') {
        onAction('skill', 'start');
      } else {
        onAction('sprint_hold', 'start');
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = skillDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || drag.modeAtStart === 'save') return;
      const nextDir = classifySwipe(
        e.clientX - drag.startX,
        e.clientY - drag.startY,
        true,
        true,
        true,
        true,
      );
      if (nextDir !== drag.dir) {
        drag.dir = nextDir;
        setSkillDir(nextDir);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = skillDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      skillDragRef.current = null;
      setSkillDir(null);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (drag.modeAtStart === 'attack') {
        onAction('sprint_hold', 'end');
        const heldMs = performance.now() - drag.startTime;
        if (drag.dir === 'up') {
          onAction('skill_rainbow', 'start');
        } else if (drag.dir === 'left') {
          onAction('skill_left', 'start');
        } else if (drag.dir === 'right') {
          onAction('skill_right', 'start');
        } else if (drag.dir === 'down') {
          onAction('skill', 'start');
        } else if (!skillDoubleTapFiredRef.current && heldMs < 260) {
          onAction('skill', 'start');
        }
      }
    },
    onPointerCancel: () => {
      const drag = skillDragRef.current;
      skillDragRef.current = null;
      setSkillDir(null);
      if (drag?.modeAtStart === 'attack') {
        onAction('sprint_hold', 'end');
      }
    },
  };

  // Live SVG power gauge ring around primary Shoot button
  const ringRadius = 37;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const chargeClamped = Math.max(0, Math.min(1, shotCharge));
  const ringOffset = ringCircumference * (1 - chargeClamped);
  const chargeStroke =
    primaryDir === 'left' || shotType === 'finesse'
      ? '#F5B82E'
      : primaryDir === 'up' || shotType === 'chip'
      ? '#38BDF8'
      : primaryDir === 'right' || shotType === 'power'
      ? '#EF4444'
      : primaryDir === 'down' || shotType === 'driven'
      ? '#38BDF8'
      : chargeClamped > 0.78
      ? '#EF4444'
      : '#C8FF29';

  const primaryLabel = penaltySavePhase
    ? 'DIVE →'
    : showDefenseArc
    ? 'SPRINT & TACKLE'
    : primaryDir === 'up'
    ? 'CHIP ↑'
    : primaryDir === 'right'
    ? 'POWER →'
    : primaryDir === 'left'
    ? '← FINESSE'
    : primaryDir === 'down'
    ? 'DRIVEN ↓'
    : 'SHOOT';

  const passLabel = penaltySavePhase
    ? '← DIVE'
    : showDefenseArc
    ? isPractice
      ? 'RESET'
      : 'SWITCH'
    : passDir === 'up'
    ? 'LOB ↑'
    : passDir === 'down'
    ? '1-2 ↓'
    : passDir === 'left'
    ? '← PASS'
    : passDir === 'right'
    ? 'DRIVEN →'
    : 'PASS';

  const throughLabel = penaltySavePhase
    ? 'MID →'
    : showDefenseArc
    ? throughDir === 'down' || gkRushActive
      ? 'GK RUSH'
      : '2ND DEF'
    : throughDir === 'up'
    ? 'LOB ↑'
    : throughDir === 'left'
    ? '← THRU'
    : throughDir === 'right'
    ? 'THRU →'
    : throughDir === 'down'
    ? 'RUN ↓'
    : 'THROUGH';

  const skillLabel = penaltySavePhase
    ? 'HIGH →'
    : showDefenseArc
    ? 'SLIDE'
    : skillDir === 'up'
    ? 'FLICK ↑'
    : skillDir === 'left'
    ? '← CUT'
    : skillDir === 'right'
    ? 'CUT →'
    : skillDir === 'down'
    ? `${equippedSkillLabel} ↓`
    : sprintBoostActive
    ? 'BOOST ON'
    : 'SPRINT & SKILL';

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex items-end justify-between px-[0.65rem] pb-[0.55rem] sm:px-[1.2rem] sm:pb-[0.85rem]"
      style={{ touchAction: 'none' }}
    >
      {/* Left Thumb Hit Area: Floating FC Mobile 26 Translucent Analog Stick */}
      <div
        ref={zoneRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{ touchAction: 'none' }}
        className={`relative shrink-0 w-[14.5rem] h-[12rem] sm:w-[17rem] sm:h-[14rem] flex items-end justify-start pl-[1rem] pb-[0.55rem] select-none ${
          ballLocked ? 'pointer-events-none opacity-40' : 'pointer-events-auto'
        }`}
      >
        <div
          style={{
            transform: `translate(${padOffset.x}px, ${padOffset.y}px)`,
          }}
          className={`relative w-[7.85rem] h-[7.85rem] sm:w-[8.6rem] sm:h-[8.6rem] rounded-full bg-[#040B10]/46 border-[1.5px] flex items-center justify-center pointer-events-none transition-colors duration-100 ${
            ballLocked
              ? 'border-[#1DF59C]/40'
              : stickSprinting
              ? 'border-[#1DF59C] shadow-[0_0_20px_rgba(29,245,156,0.28)]'
              : 'border-white/40'
          }`}
        >
          {/* Subtle inner ring & cardinal direction ticks */}
          <div className="w-[5.15rem] h-[5.15rem] sm:w-[5.7rem] sm:h-[5.7rem] rounded-full border border-white/18 pointer-events-none" />
          <span className="absolute top-1.5 w-1 h-1.5 rounded-full bg-white/45 pointer-events-none" />
          <span className="absolute bottom-1.5 w-1 h-1.5 rounded-full bg-white/45 pointer-events-none" />
          <span className="absolute left-1.5 w-1.5 h-1 rounded-full bg-white/45 pointer-events-none" />
          <span className="absolute right-1.5 w-1.5 h-1 rounded-full bg-white/45 pointer-events-none" />

          {/* Responsive translucent thumb puck */}
          <div
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
            className={`absolute w-[2.95rem] h-[2.95rem] sm:w-[3.35rem] sm:h-[3.35rem] rounded-full border-2 shadow-lg pointer-events-none transition-colors duration-100 ${
              stickSprinting
                ? 'bg-[#1DF59C] border-[#03120B] shadow-[0_0_16px_rgba(29,245,156,0.65)]'
                : 'bg-white/90 border-white'
            }`}
          />

          {(penaltySavePhase || ballLocked) && (
            <span className="absolute -top-[1.3rem] text-[0.62rem] font-mono-tabular font-bold uppercase tracking-wider text-[#1DF59C] pointer-events-none whitespace-nowrap">
              {penaltySavePhase ? 'SWIPE TO DIVE' : 'SWIPE BALL TO KICK'}
            </span>
          )}
        </div>
      </div>

      {/* Right Thumb Zone: Authentic EA SPORTS FC Mobile 26 Curved 4-Button Arc */}
      <div
        className="pointer-events-auto relative shrink-0 w-[12.25rem] h-[11.5rem] sm:w-[13.6rem] sm:h-[12.6rem] select-none"
        style={{ touchAction: 'none' }}
      >
        {/* Practice quick Reset / Match quick Switch mini button */}
        {!showDefenseArc && !penaltySavePhase && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (isPractice) onResetDrill();
              else onSwitchStar();
            }}
            className="absolute right-[9.3rem] sm:right-[10.4rem] bottom-[5.8rem] sm:bottom-[6.35rem] w-[2.55rem] h-[2.55rem] rounded-full bg-[#040B10]/72 border border-white/35 text-white font-display text-[0.62rem] font-black italic uppercase flex items-center justify-center leading-none active:scale-95 cursor-pointer"
          >
            {isPractice ? 'RST' : 'SW'}
          </button>
        )}

        {/* Slot 1 (Top-Right of Arc): SPRINT & SKILL / SLIDE */}
        <button
          type="button"
          {...skillHandlers}
          className={`absolute right-[0.35rem] bottom-[5.85rem] sm:right-[0.45rem] sm:bottom-[6.4rem] w-[4.2rem] h-[4.2rem] sm:w-[4.6rem] sm:h-[4.6rem] rounded-full flex flex-col items-center justify-center leading-none cursor-pointer transition-transform duration-75 ${
            sprintBoostActive
              ? 'scale-95 bg-[#1F1704]/92 border-2 border-[#F5D27A] text-[#FFE28A] shadow-lg'
              : skillDir && skillDir !== 'center'
              ? 'scale-95 bg-[#1D0B12]/92 border-2 border-[#FF2E4C] text-[#FF8FA3]'
              : skillDir
              ? 'scale-95 bg-[#071C19]/90 border-2 border-[#1DF59C] text-[#1DF59C]'
              : showDefenseArc
              ? 'bg-[#040B10]/68 border-2 border-[#FF2E4C]/85 text-white hover:border-[#FF2E4C]'
              : 'bg-[#040B10]/68 border-2 border-white/70 text-white hover:border-[#F5D27A]'
          }`}
        >
          <SwipeDirectionLines activeDir={skillDir} />
          {skillDir && skillDir !== 'center' && (
            <span className="relative z-10 text-[0.52rem] font-mono-tabular font-black text-[#FF8FA3] mb-0.5 pointer-events-none">
              {skillDir === 'up' ? 'RAINBOW' : skillDir === 'down' ? 'EQUIP' : 'CUT'}
            </span>
          )}
          <span className="relative z-10 font-display text-[0.68rem] sm:text-[0.76rem] font-black italic uppercase tracking-tight text-center px-1 pointer-events-none">
            {skillLabel}
          </span>
        </button>

        {/* Slot 2 (Upper-Inner of Arc): THROUGH / 2ND DEF */}
        <button
          type="button"
          {...throughHandlers}
          className={`absolute right-[5.2rem] bottom-[5.05rem] sm:right-[5.75rem] sm:bottom-[5.55rem] w-[4.15rem] h-[4.15rem] sm:w-[4.55rem] sm:h-[4.55rem] rounded-full flex flex-col items-center justify-center leading-none cursor-pointer transition-transform duration-75 ${
            throughDir && throughDir !== 'center'
              ? 'scale-95 bg-[#1D0B12]/92 border-2 border-[#FF2E4C] text-[#FF8FA3]'
              : gkRushActive
              ? 'scale-95 bg-[#072133]/92 border-2 border-[#38BDF8] text-[#7DD3FC]'
              : throughDir || secondDefActive
              ? 'scale-95 bg-[#072133]/90 border-2 border-[#38BDF8] text-white'
              : showDefenseArc
              ? 'bg-[#040B10]/68 border-2 border-[#38BDF8]/85 text-white'
              : 'bg-[#040B10]/68 border-2 border-white/70 text-white'
          }`}
        >
          <SwipeDirectionLines activeDir={throughDir} />
          {throughDir && throughDir !== 'center' && (
            <span className="relative z-10 text-[0.52rem] font-mono-tabular font-black text-[#FF8FA3] mb-0.5 pointer-events-none">
              {showDefenseArc && throughDir === 'down' ? 'GK RUSH' : throughDir === 'up' ? 'LOB' : 'THRU'}
            </span>
          )}
          <span className="relative z-10 font-display text-[0.68rem] sm:text-[0.76rem] font-black italic uppercase tracking-tight text-center px-1 pointer-events-none">
            {throughLabel}
          </span>
        </button>

        {/* Slot 3 (Bottom-Inner of Arc): PASS / SWITCH */}
        <button
          type="button"
          {...passHandlers}
          className={`absolute right-[5.85rem] bottom-[0.35rem] sm:right-[6.45rem] sm:bottom-[0.45rem] w-[4.25rem] h-[4.25rem] sm:w-[4.65rem] sm:h-[4.65rem] rounded-full flex flex-col items-center justify-center leading-none cursor-pointer transition-transform duration-75 ${
            passDir && passDir !== 'center'
              ? 'scale-95 bg-[#1D0B12]/92 border-2 border-[#FF2E4C] text-[#FF8FA3]'
              : passDir
              ? 'scale-95 bg-[#072133]/92 border-2 border-[#38BDF8] text-[#7DD3FC]'
              : showDefenseArc
              ? 'bg-[#040B10]/68 border-2 border-white/75 text-white'
              : 'bg-[#040B10]/68 border-2 border-white/80 text-white'
          }`}
        >
          <SwipeDirectionLines activeDir={passDir} />
          {passDir && passDir !== 'center' && (
            <span className="relative z-10 text-[0.52rem] font-mono-tabular font-black text-[#FF8FA3] mb-0.5 pointer-events-none">
              {passDir === 'up' ? 'LOB' : passDir === 'down' ? '1-2' : 'PASS'}
            </span>
          )}
          <span className="relative z-10 font-display text-[0.76rem] sm:text-[0.86rem] font-black italic uppercase tracking-tight text-center pointer-events-none">
            {passLabel}
          </span>
        </button>

        {/* Slot 4 (Primary Bottom-Right Anchor): SHOOT / SPRINT & TACKLE */}
        <button
          type="button"
          {...primaryHandlers}
          className={`absolute right-[0.2rem] bottom-[0.2rem] sm:right-[0.25rem] sm:bottom-[0.25rem] w-[5.05rem] h-[5.05rem] sm:w-[5.55rem] sm:h-[5.55rem] rounded-full flex flex-col items-center justify-center leading-none cursor-pointer transition-transform duration-75 ${
            primaryDir && primaryDir !== 'center'
              ? 'scale-95 bg-[#1D0B12]/94 border-2 border-[#FF2E4C] text-white'
              : primaryDir
              ? 'scale-95 bg-[#061F17]/92 border-2 border-[#1DF59C] text-white'
              : showDefenseArc
              ? 'bg-[#061826]/78 border-2 border-[#38BDF8] text-white shadow-lg'
              : 'bg-[#051410]/78 border-2 border-[#1DF59C]/90 text-white shadow-[0_0_24px_rgba(29,245,156,0.2)]'
          }`}
        >
          <SwipeDirectionLines activeDir={primaryDir} />
          {/* Live SVG radial shot-power gauge ring */}
          {!showDefenseArc && chargeClamped > 0.02 && (
            <svg
              viewBox="0 0 84 84"
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
            >
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke={chargeStroke}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
          )}
          {primaryDir && primaryDir !== 'center' && (
            <span className="relative z-10 text-[0.52rem] font-mono-tabular font-black text-[#FF8FA3] mb-0.5 pointer-events-none">
              {showDefenseArc
                ? 'TACKLE'
                : primaryDir === 'up'
                ? 'CHIP'
                : primaryDir === 'right'
                ? 'POWER'
                : primaryDir === 'left'
                ? 'CURVE'
                : 'DRIVEN'}
            </span>
          )}
          <span
            className={`relative z-10 font-display font-black italic uppercase tracking-tight text-center px-1 pointer-events-none ${
              primaryDir && primaryDir !== 'center'
                ? 'text-[0.84rem] sm:text-[0.94rem] text-[#FF8FA3]'
                : showDefenseArc
                ? 'text-[0.72rem] sm:text-[0.8rem] text-[#7DD3FC]'
                : 'text-[0.94rem] sm:text-[1.06rem] text-[#1DF59C]'
            }`}
          >
            {primaryLabel}
          </span>
        </button>
      </div>
    </div>
  );
};
