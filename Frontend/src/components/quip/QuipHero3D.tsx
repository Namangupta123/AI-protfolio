"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { CatmullRomCurve3, Group, MathUtils, Shape, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { QuipIcon, type QuipState } from "./QuipIcon";

type Gaze = { x: number; y: number };

function makeBraceShape() {
  const shape = new Shape();
  const point = (x: number, y: number) => [(x - 56) * 0.031, (54.5 - y) * 0.031] as const;
  const move = (x: number, y: number) => shape.moveTo(...point(x, y));
  const line = (x: number, y: number) => shape.lineTo(...point(x, y));
  const curve = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) =>
    shape.bezierCurveTo(...point(x1, y1), ...point(x2, y2), ...point(x, y));

  move(43, 20);
  line(39, 20);
  curve(28, 20, 22, 27, 22, 38);
  line(22, 43);
  curve(22, 48, 20, 51, 15, 54);
  curve(20, 57, 22, 60, 22, 65);
  line(22, 71);
  curve(22, 82, 28, 89, 39, 89);
  line(43, 89);
  line(43, 78);
  line(39, 78);
  curve(34, 78, 33, 75, 33, 70);
  line(33, 65);
  curve(33, 60, 31, 57, 26, 54);
  curve(31, 51, 33, 48, 33, 43);
  line(33, 38);
  curve(33, 33, 34, 30, 39, 30);
  line(43, 30);
  shape.closePath();
  return shape;
}

const BRACE_SHAPE = makeBraceShape();
const BRACE_EXTRUSION = { depth: 0.2, bevelEnabled: true, bevelSegments: 4, steps: 1, bevelSize: 0.045, bevelThickness: 0.055, curveSegments: 10 };
const HIGH_FIVE_SECONDS = 1.3;

function poseAt(time: number, points: [number, number][]) {
  if (time <= points[0][0]) return points[0][1];
  for (let index = 1; index < points.length; index++) {
    const [end, next] = points[index];
    const [start, previous] = points[index - 1];
    if (time <= end) {
      const progress = MathUtils.clamp((time - start) / (end - start), 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      return MathUtils.lerp(previous, next, eased);
    }
  }
  return points[points.length - 1][1];
}

const ARM_POSE: [number, number][] = [[0, 0], [0.11, -0.1], [0.43, 1.64], [0.54, 1.9], [0.68, 1.76], [0.9, 1.76], [HIGH_FIVE_SECONDS, 0]];
const BODY_POSE: [number, number][] = [[0, 0], [0.11, -0.05], [0.5, 0.065], [0.7, 0.025], [0.94, 0.025], [HIGH_FIVE_SECONDS, 0]];
const HAND_REACH: [number, number][] = [[0, 0], [0.4, 0], [0.54, 0.2], [0.72, 0.1], [0.9, 0.07], [HIGH_FIVE_SECONDS, 0]];
const HAND_SCALE: [number, number][] = [[0, 1], [0.43, 1], [0.54, 1.18], [0.7, 1.07], [0.9, 1.05], [HIGH_FIVE_SECONDS, 1]];

function Curve({ points, radius, color }: { points: [number, number, number][]; radius: number; color: string }) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  return (
    <mesh>
      <tubeGeometry args={[curve, 32, radius, 10, false]} />
      <meshStandardMaterial color={color} roughness={0.56} metalness={0.02} />
    </mesh>
  );
}

function Mitten({ side }: { side: -1 | 1 }) {
  const palm = useMemo(() => new RoundedBoxGeometry(0.27, 0.24, 0.18, 4, 0.08), []);
  const finger = useMemo(() => new RoundedBoxGeometry(0.063, 0.15, 0.14, 3, 0.03), []);
  return (
    <group>
      <mesh geometry={palm}>
        <meshStandardMaterial color="#f9fbf8" roughness={0.58} />
      </mesh>
      {[-0.09, -0.03, 0.03, 0.09].map((x, index) => (
        <mesh key={x} geometry={finger} position={[x, index === 1 || index === 2 ? 0.16 : 0.145, 0]}>
          <meshStandardMaterial color="#f9fbf8" roughness={0.58} />
        </mesh>
      ))}
      <mesh position={[-side * 0.13, -0.025, 0.055]} scale={[0.09, 0.09, 0.075]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#f9fbf8" roughness={0.58} />
      </mesh>
    </group>
  );
}

function Character({ gaze, state, celebrating, highFiveId, reducedMotion }: {
  gaze: React.RefObject<Gaze>;
  state: QuipState;
  celebrating: boolean;
  highFiveId: number;
  reducedMotion: boolean;
}) {
  const body = useRef<Group>(null);
  const leftEye = useRef<Group>(null);
  const rightEye = useRef<Group>(null);
  const leftPupil = useRef<Group>(null);
  const rightPupil = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const rightHand = useRef<Group>(null);
  const impact = useRef<Group>(null);
  const mouth = useRef<Group>(null);
  const invalidate = useThree((scene) => scene.invalidate);
  const sceneClock = useThree((scene) => scene.clock);
  const highFiveStarted = useRef(-Infinity);
  const glass = "#89c5b2";
  const ink = "#19343a";
  const frost = "#f9fbf8";

  useEffect(() => {
    if (!highFiveId) return;
    highFiveStarted.current = sceneClock.getElapsedTime();
    if (reducedMotion) {
      if (rightArm.current) rightArm.current.rotation.z = 1.76;
      if (rightHand.current) rightHand.current.rotation.z = Math.PI + 1.76 * 0.75;
      invalidate();
    }
  }, [highFiveId, reducedMotion, sceneClock, invalidate]);

  useEffect(() => {
    if (!reducedMotion || celebrating) return;
    if (rightArm.current) rightArm.current.rotation.z = 0;
    if (rightHand.current) rightHand.current.rotation.z = Math.PI;
    invalidate();
  }, [celebrating, reducedMotion, invalidate]);

  useFrame(({ clock }, delta) => {
    const time = clock.getElapsedTime();
    const gestureTime = time - highFiveStarted.current;
    const gesturing = !reducedMotion && gestureTime >= 0 && gestureTime < HIGH_FIVE_SECONDS;
    const armAngle = gesturing ? poseAt(gestureTime, ARM_POSE) : 0;
    const speed = 1 - Math.exp(-delta * 9);
    const lookX = reducedMotion ? 0 : gaze.current.x;
    const lookY = reducedMotion ? 0 : gaze.current.y;
    const blinkPhase = (time + 1.2) % 4.8;
    const blink = reducedMotion || blinkPhase > 0.16 ? 0 : 1 - Math.abs(blinkPhase - 0.08) / 0.08;
    for (const eye of [leftEye.current, rightEye.current]) {
      if (eye) eye.scale.y = 1 + (state === "listening" ? 0.06 : 0) - blink * 0.91;
    }
    for (const pupil of [leftPupil.current, rightPupil.current]) {
      if (!pupil) continue;
      pupil.position.x = MathUtils.lerp(pupil.position.x, lookX * 0.105, speed);
      pupil.position.y = MathUtils.lerp(pupil.position.y, lookY * 0.07, speed);
    }
    if (body.current) {
      body.current.rotation.y = MathUtils.lerp(body.current.rotation.y, lookX * 0.085, speed * 0.45);
      body.current.rotation.x = MathUtils.lerp(body.current.rotation.x, -lookY * 0.035, speed * 0.45);
      body.current.position.y = reducedMotion ? 0 : gesturing ? poseAt(gestureTime, BODY_POSE) : Math.sin(time * (state === "searching" ? 2.8 : 1.5)) * 0.018;
      body.current.rotation.z = gesturing ? -Math.min(armAngle / 1.9, 1) * 0.04 : 0;
    }
    if (!reducedMotion && rightArm.current) rightArm.current.rotation.z = armAngle;
    if (!reducedMotion && rightHand.current) {
      rightHand.current.rotation.z = Math.PI + armAngle * 0.75;
      rightHand.current.position.z = 0.04 + (gesturing ? poseAt(gestureTime, HAND_REACH) : 0);
      rightHand.current.scale.setScalar(gesturing ? poseAt(gestureTime, HAND_SCALE) : 1);
    }
    if (impact.current) {
      const pulse = gesturing && gestureTime >= 0.47 && gestureTime <= 0.78
        ? Math.sin(Math.PI * (gestureTime - 0.47) / 0.31)
        : 0;
      impact.current.rotation.z = -armAngle;
      impact.current.scale.setScalar(Math.max(0.001, pulse));
      impact.current.visible = pulse > 0;
    }
    if (mouth.current) mouth.current.scale.x = MathUtils.lerp(mouth.current.scale.x, celebrating ? 1.18 : 1, speed);
  });

  return (
    <group ref={body}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0, 0.1]} scale={[side === -1 ? 1 : -1, 1, 1]}>
          <extrudeGeometry args={[BRACE_SHAPE, BRACE_EXTRUSION]} />
          <meshStandardMaterial color={glass} roughness={0.48} metalness={0.02} />
        </mesh>
      ))}

      {[-0.3, 0.3].map((x, index) => (
        <group key={x} ref={index === 0 ? leftEye : rightEye} position={[x, 0.29, 0.39]}>
          <mesh position={[0, 0, -0.025]} scale={[0.237, 0.275, 0.13]}>
            <sphereGeometry args={[1, 32, 24]} />
            <meshStandardMaterial color={ink} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.005]} scale={[0.216, 0.252, 0.135]}>
            <sphereGeometry args={[1, 32, 24]} />
            <meshStandardMaterial color={frost} roughness={0.4} />
          </mesh>
          <group ref={index === 0 ? leftPupil : rightPupil}>
            <mesh position={[0.025, -0.018, 0.129]} scale={[0.11, 0.145, 0.055]}>
              <sphereGeometry args={[1, 24, 16]} />
              <meshStandardMaterial color={ink} roughness={0.34} />
            </mesh>
            <mesh position={[-0.005, 0.05, 0.174]} scale={[0.029, 0.035, 0.014]}>
              <sphereGeometry args={[1, 12, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        </group>
      ))}
      <group ref={mouth} position={[0, -0.38, 0.45]}>
        <Curve points={[[-0.23, 0.06, 0], [-0.12, -0.055, 0.02], [0, -0.09, 0.025], [0.12, -0.055, 0.02], [0.23, 0.06, 0]]} radius={0.034} color={frost} />
      </group>

      <Curve points={[[-0.89, -0.12, 0.13], [-1.23, -0.22, 0.09], [-1.37, -0.47, 0.12]]} radius={0.048} color={ink} />
      <group position={[-1.39, -0.49, 0.14]} rotation={[0, 0, Math.PI]}><Mitten side={-1} /></group>
      <group ref={rightArm} position={[0.88, -0.1, 0.13]}>
        <Curve points={[[0, 0, 0], [0.34, -0.1, 0], [0.49, -0.35, 0.04]]} radius={0.048} color={ink} />
        <group ref={rightHand} position={[0.51, -0.38, 0.04]} rotation={[0, 0, Math.PI]}><Mitten side={1} /></group>
        <group ref={impact} position={[0.51, -0.38, 0.32]} visible={false}>
          <Curve points={[[0, 0.28, 0], [0, 0.43, 0]]} radius={0.016} color={frost} />
          <Curve points={[[0.22, 0.18, 0], [0.33, 0.28, 0]]} radius={0.016} color={frost} />
          <Curve points={[[0.29, -0.03, 0], [0.44, -0.03, 0]]} radius={0.016} color={frost} />
        </group>
      </group>

      {[-0.42, 0.42].map((x) => (
        <group key={x}>
          <Curve points={[[x * 0.9, -0.96, -0.03], [x, -1.24, -0.04], [x * 1.1, -1.5, -0.04]]} radius={0.052} color={ink} />
          <mesh position={[x * 1.13, -1.52, 0.06]} scale={[0.29, 0.13, 0.19]}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshStandardMaterial color={ink} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function QuipHero3D({ state, active, onInteract }: { state: QuipState; active: boolean; onInteract?: () => void }) {
  const reducedMotion = !!useReducedMotion();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [highFiveId, setHighFiveId] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const gaze = useRef<Gaze>({ x: 0, y: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      setSupported(!!(canvas.getContext("webgl2") || canvas.getContext("webgl")));
    } catch {
      setSupported(false);
    }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, []);

  useEffect(() => {
    if (reducedMotion || !active) return;
    function onMove(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const bounds = buttonRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const travel = Math.max(bounds.width * 1.5, 190);
      gaze.current.x = MathUtils.clamp((event.clientX - (bounds.left + bounds.width / 2)) / travel, -1, 1);
      gaze.current.y = MathUtils.clamp(((bounds.top + bounds.height / 2) - event.clientY) / travel, -1, 1);
    }
    function reset() { gaze.current = { x: 0, y: 0 }; }
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", reset);
    document.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", reset);
      document.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [active, reducedMotion]);

  function highFive() {
    onInteract?.();
    if (celebrating) return;
    setHighFiveId((id) => id + 1);
    setCelebrating(true);
    timer.current = setTimeout(() => setCelebrating(false), HIGH_FIVE_SECONDS * 1000);
  }

  const showing3D = supported === true && active;

  function interact() {
    if (showing3D) {
      highFive();
      return;
    }
    onInteract?.();
    document.querySelector<HTMLTextAreaElement>("#portfolio-question-hero")?.focus();
  }

  return (
    <div className="relative flex h-28 w-24 shrink-0 flex-col items-center justify-center sm:h-40 sm:w-40">
      <div className="pointer-events-none absolute inset-4 rounded-full bg-[#A9D0C2]/10 blur-2xl" />
      <button ref={buttonRef} type="button" onClick={interact} aria-label={showing3D ? "Give the guide a high five" : "Focus the chat question field"} className="relative h-full w-full rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9D0C2]">
        {showing3D ? (
          <Canvas dpr={[1, 1.5]} frameloop={reducedMotion ? "demand" : "always"} camera={{ position: [0, 0, 6.5], fov: 42 }} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }} aria-hidden="true">
            <ambientLight intensity={1.6} />
            <directionalLight position={[-3, 4, 5]} intensity={2.2} color="#f4fff8" />
            <directionalLight position={[3, -1, 3]} intensity={0.8} color="#8bcbc4" />
            <mesh position={[0, -1.72, -0.24]} scale={[0.95, 0.075, 0.22]}>
              <sphereGeometry args={[1, 24, 12]} />
              <meshBasicMaterial color="#071b1d" transparent opacity={0.3} />
            </mesh>
            <Character gaze={gaze} state={state} celebrating={celebrating} highFiveId={highFiveId} reducedMotion={reducedMotion} />
          </Canvas>
        ) : (
          <QuipIcon state={state} variant="character" openFace followPointer={!reducedMotion} className="mx-auto h-full w-auto max-w-full drop-shadow-lg" />
        )}
      </button>
      <span aria-live="polite" className="pointer-events-none absolute -bottom-1 text-[0.65rem] font-medium tracking-wide text-[#B1C4C1]">{showing3D ? (celebrating ? "High five!" : "Tap for a high five") : "Ask me below"}</span>
    </div>
  );
}
