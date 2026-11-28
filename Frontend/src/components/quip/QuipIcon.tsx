"use client";

import { useEffect, useRef } from "react";
import { motion, useAnimationControls, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

export type QuipState = "idle" | "listening" | "searching" | "speaking" | "celebrating";

interface QuipIconProps {
  state?: QuipState;
  className?: string;
  title?: string;
  highFiveId?: number;
  variant?: "mark" | "character";
  followPointer?: boolean;
  openFace?: boolean;
}

const INK = "var(--quip-ink, #173238)";
const GLASS = "var(--quip-glass, #91C8B9)";
const FACE = "var(--quip-face, #FBFDFB)";
const KEYLINE = "var(--quip-keyline, transparent)";

const LEFT_BRACE = "M43 20h-4c-11 0-17 7-17 18v5c0 5-2 8-7 11 5 3 7 6 7 11v6c0 11 6 18 17 18h4V78h-4c-5 0-6-3-6-8v-5c0-5-2-8-7-11 5-3 7-6 7-11v-5c0-5 1-8 6-8h4V20Z";

export function QuipIcon({
  state = "idle",
  className,
  title,
  highFiveId = 0,
  variant = "mark",
  followPointer = false,
  openFace = false,
}: QuipIconProps) {
  const reduceMotion = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const pupilX = useMotionValue(0);
  const pupilY = useMotionValue(0);
  const smoothX = useSpring(pupilX, { stiffness: 260, damping: 26 });
  const smoothY = useSpring(pupilY, { stiffness: 260, damping: 26 });
  const character = variant === "character";
  const searching = state === "searching";
  const speaking = state === "speaking";
  const celebrating = state === "celebrating";
  const highFiveActive = celebrating;
  const armControls = useAnimationControls();
  const wristControls = useAnimationControls();
  const handControls = useAnimationControls();
  const impactControls = useAnimationControls();

  useEffect(() => {
    if (!character || reduceMotion) return;
    if (!highFiveActive) {
      armControls.stop();
      wristControls.stop();
      handControls.stop();
      impactControls.stop();
      armControls.set({ rotate: 0, y: 0 });
      wristControls.set({ rotate: 180 });
      handControls.set({ scale: 1 });
      impactControls.set({ opacity: 0, scale: 0.5 });
      return;
    }

    const transition = { duration: 1.3, times: [0, 0.09, 0.33, 0.43, 0.54, 0.7, 1], ease: "easeInOut" as const };
    void armControls.start({ rotate: [0, 7, -73, -116, -108, -108, 0], y: [0, 0, -1, -3, -3, -3, 0], transition });
    void wristControls.start({ rotate: [180, 175, 132, 113, 109, 109, 180], transition });
    void handControls.start({ scale: [1, 1, 1, 1.18, 1.08, 1.05, 1], transition });
    void impactControls.start({ opacity: [0, 0, 0, 1, 0.8, 0, 0], scale: [0.5, 0.5, 0.5, 1, 1.25, 1.45, 1.45], transition });
  }, [character, highFiveActive, highFiveId, reduceMotion, armControls, wristControls, handControls, impactControls]);

  useEffect(() => {
    if (!followPointer || reduceMotion) {
      pupilX.set(0);
      pupilY.set(0);
      return;
    }

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    function updateEyes() {
      frame = 0;
      const bounds = svgRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const eyeX = bounds.left + bounds.width * 0.5;
      const eyeY = bounds.top + bounds.height * (51 / 130);
      const dx = pointerX - eyeX;
      const dy = pointerY - eyeY;
      const distance = Math.hypot(dx, dy);
      const travel = Math.min(distance / 150, 1) * 3;
      pupilX.set(distance ? (dx / distance) * travel : 0);
      pupilY.set(distance ? (dy / distance) * travel : 0);
    }
    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!frame) frame = requestAnimationFrame(updateEyes);
    }
    function resetEyes() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pupilX.set(0);
      pupilY.set(0);
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", resetEyes);
    document.addEventListener("pointerleave", resetEyes);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", resetEyes);
      document.removeEventListener("pointerleave", resetEyes);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [followPointer, reduceMotion, pupilX, pupilY]);

  return (
    <motion.svg
      ref={svgRef}
      viewBox={character ? "-4 0 120 130" : "13 15 86 79"}
      fill="none"
      className={cn("overflow-visible", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      animate={character && highFiveActive && !reduceMotion ? { y: [0, 1.5, -2.5, -1, 0] } : { y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 1.3, times: [0, 0.09, 0.43, 0.7, 1], ease: "easeInOut" }}
    >
      {title && <title>{title}</title>}

      {character && (
        <>
          <ellipse cx="56" cy="125" rx="35" ry="3.5" fill={INK} opacity="0.12" />
          <path d="M43 84c-2 8-4 19-4 30M69 84c2 8 4 19 4 30" stroke={KEYLINE} strokeWidth="8" strokeLinecap="round" />
          <path d="M43 84c-2 8-4 19-4 30M69 84c2 8 4 19 4 30" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="38" cy="116" rx="13" ry="7.5" fill={KEYLINE} />
          <ellipse cx="74" cy="116" rx="13" ry="7.5" fill={KEYLINE} />
          <ellipse cx="38" cy="116" rx="11" ry="5.5" fill={INK} />
          <ellipse cx="74" cy="116" rx="11" ry="5.5" fill={INK} />
          <path d="M28 57c-10 1-17 7-19 17" stroke={KEYLINE} strokeWidth="7.8" strokeLinecap="round" />
          <path d="M28 57c-10 1-17 7-19 17" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M9 70c-5 0-8 4-8 9 0 5 4 8 9 8 4 0 7-2 8-6 3-1 4-3 3-6-1-3-4-4-6-1-2-3-4-4-6-4Z" fill={FACE} stroke={KEYLINE} strokeWidth="7" strokeLinejoin="round" />
          <path d="M9 70c-5 0-8 4-8 9 0 5 4 8 9 8 4 0 7-2 8-6 3-1 4-3 3-6-1-3-4-4-6-1-2-3-4-4-6-4Z" fill={FACE} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <motion.g
            style={{ transformOrigin: "84px 56px" }}
            animate={reduceMotion ? { rotate: highFiveActive ? -108 : 0, y: highFiveActive ? -3 : 0 } : armControls}
            transition={{ duration: 0 }}
          >
            <path d="M84 57c10 1 17 8 19 17" stroke={KEYLINE} strokeWidth="7.8" strokeLinecap="round" />
            <path d="M84 57c10 1 17 8 19 17" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
            <motion.g style={{ transformOrigin: "103px 79px" }} initial={{ rotate: 180 }} animate={reduceMotion ? { rotate: highFiveActive ? 102 : 180 } : wristControls} transition={{ duration: 0 }}>
              <motion.g style={{ transformOrigin: "103px 79px" }} animate={reduceMotion ? { scale: 1 } : handControls}>
                <path d="M9 70c-5 0-8 4-8 9 0 5 4 8 9 8 4 0 7-2 8-6 3-1 4-3 3-6-1-3-4-4-6-1-2-3-4-4-6-4Z" fill={FACE} stroke={KEYLINE} strokeWidth="7" strokeLinejoin="round" transform="translate(112 0) scale(-1 1)" />
                <path d="M9 70c-5 0-8 4-8 9 0 5 4 8 9 8 4 0 7-2 8-6 3-1 4-3 3-6-1-3-4-4-6-1-2-3-4-4-6-4Z" fill={FACE} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" transform="translate(112 0) scale(-1 1)" />
              </motion.g>
            </motion.g>
          </motion.g>
        </>
      )}

      <motion.g
        style={{ transformOrigin: "56px 55px" }}
        animate={reduceMotion ? undefined : searching ? { y: [0, -1.5, 0] } : { y: 0 }}
        transition={{ duration: searching ? 1.2 : 0.9, repeat: searching ? Infinity : 0, ease: "easeInOut" }}
      >
        {!openFace && <rect x="34.5" y="31.5" width="43" height="49" rx="19" fill={FACE} stroke={INK} strokeWidth="3.5" />}
        <path d={LEFT_BRACE} fill="none" stroke={KEYLINE} strokeWidth="6.5" strokeLinejoin="round" />
        <path d={LEFT_BRACE} fill="none" stroke={KEYLINE} strokeWidth="6.5" strokeLinejoin="round" transform="translate(112 0) scale(-1 1)" />
        <path d={LEFT_BRACE} fill={GLASS} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <path d={LEFT_BRACE} fill={GLASS} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" transform="translate(112 0) scale(-1 1)" />
        <path d="M26 39c0-9 4-14 13-14M86 39c0-9-4-14-13-14" stroke={FACE} strokeWidth="2" strokeLinecap="round" opacity="0.55" />

        <motion.g
          style={{ transformOrigin: "56px 51px" }}
          animate={reduceMotion ? undefined : { scaleY: [1, 1, 1, 0.12, 1] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <ellipse cx="48" cy="51" rx="6.5" ry="8.2" fill={FACE} stroke={INK} strokeWidth="2.6" />
          <ellipse cx="64" cy="51" rx="6.5" ry="8.2" fill={FACE} stroke={INK} strokeWidth="2.6" />
          <motion.g
            style={followPointer && !reduceMotion ? { x: smoothX, y: smoothY } : undefined}
            animate={!followPointer && searching && !reduceMotion ? { x: [-1.8, 1.8, -1.8] } : undefined}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          >
            <ellipse cx="49.5" cy="53" rx="3.1" ry="4.7" fill={INK} />
            <ellipse cx="65.5" cy="53" rx="3.1" ry="4.7" fill={INK} />
            <circle cx="50.5" cy="50.7" r="1.2" fill={FACE} />
            <circle cx="66.5" cy="50.7" r="1.2" fill={FACE} />
          </motion.g>
        </motion.g>

        {(!speaking || reduceMotion) && <path d="M50 67c3 5 9 5 12 0" stroke={openFace ? FACE : INK} strokeWidth="2.8" strokeLinecap="round" />}
        {speaking && !reduceMotion && (
          <motion.ellipse cx="56" cy="69" rx="3.1" ry="3.8" fill={openFace ? FACE : INK} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 0.8, repeat: Infinity }} />
        )}
      </motion.g>

      {character && (
        <motion.g
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={reduceMotion ? { opacity: highFiveActive ? 0.8 : 0, scale: 1 } : impactControls}
          transition={{ duration: 0 }}
          style={{ transformOrigin: "99px 27px" }}
        >
          <path d="M99 15V9M111 20l5-5M112 31h6" />
        </motion.g>
      )}
    </motion.svg>
  );
}
