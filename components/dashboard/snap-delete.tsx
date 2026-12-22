"use client";

/**
 * Thanos-snap delete animation (#22).
 *
 * Sequence (matches the user's spec):
 *   1. the note card zooms out a little and blurs
 *   2. the card dissolves into dust-like particles (canvas, colours sampled
 *      from the card itself so the dust looks like the note)
 *   3. a trash can pops up from the bottom of the screen
 *   4. the dust is sucked into the open can
 *   5. the lid closes
 *   6. the can slides back down
 *
 * The actual soft-delete fires right at the start, so the Undo snackbar is
 * already on screen "meanwhile".
 */

export interface SnapDeleteOptions {
  /** Viewport rect of the card at click time. */
  rect: DOMRect;
  /** The card element, cloned for the dissolve frame. */
  source?: HTMLElement | null;
  /** Card colour fallback when computed styles cannot be read. */
  fallbackColor?: string;
  /** Runs the store delete (called once, immediately). */
  onDeleted: () => void;
}

const LAYER_ID = "moonship-snap-layer";

/** Mounted once in the root layout; the animation appends into this layer. */
export function SnapLayer() {
  return (
    <div
      id={LAYER_ID}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
    />
  );
}

const T = {
  cloneDur: 640,
  spawnEnd: 440,
  canEnter: 230,
  canEnterDur: 560,
  suckStart: 600,
  suckEnd: 1850,
  gulpAt: 1800,
  gulpDur: 260,
  closeAt: 1850,
  closeDur: 310,
  canExitAt: 2500,
  canExitDur: 500,
  end: 3120,
};

interface Particle {
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  delay: number;
  suckAt: number;
  suckDur: number;
  /** Bezier control point for a curved path into the can. */
  cx: number;
  cy: number;
  wobble: number;
  phase: number;
}

function samplePalette(root: HTMLElement | null | undefined, fallback: string): string[] {
  const colors: string[] = [];
  const push = (value: string | undefined | null) => {
    if (!value) return;
    if (value === "transparent" || value === "rgba(0, 0, 0, 0)") return;
    const alpha = /rgba\([^)]*,\s*([\d.]+)\s*\)$/.exec(value);
    if (alpha && Number(alpha[1]) < 0.12) return;
    if (!colors.includes(value)) colors.push(value);
  };
  try {
    if (root) {
      push(window.getComputedStyle(root).backgroundColor);
      const nodes: HTMLElement[] = [root];
      root.querySelectorAll<HTMLElement>("*").forEach((node) => {
        if (nodes.length < 80) nodes.push(node);
      });
      for (const node of nodes) {
        const style = window.getComputedStyle(node);
        push(style.backgroundColor);
        if (node.childElementCount === 0 && node.textContent && node.textContent.trim()) {
          push(style.color);
        }
        if (colors.length >= 9) break;
      }
    }
  } catch {
    // Computed styles unavailable: fall through to the fallback palette.
  }
  push(fallback);
  push("#F5EED8");
  push("#1a1a1a");
  return colors.slice(0, 10);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildParticles(
  rect: { left: number; top: number; width: number; height: number },
  palette: string[],
  mouthX: number,
  mouthY: number,
): Particle[] {
  const area = rect.width * rect.height;
  // Many more, much smaller grains so the card reads as fine dust.
  const count = clamp(Math.round(area / 40), 260, 620);
  const particles: Particle[] = [];
  const padX = rect.width * 0.04;
  const padY = rect.height * 0.04;
  for (let i = 0; i < count; i += 1) {
    const sx = rect.left + padX + Math.random() * Math.max(1, rect.width - padX * 2);
    const sy = rect.top + padY + Math.random() * Math.max(1, rect.height - padY * 2);
    const delay = Math.random() * T.spawnEnd;
    // Spawn order also decides when a particle gets pulled in, so the cloud
    // tears apart from the edges instead of moving as one sheet.
    const edge = Math.min(
      1,
      Math.hypot(sx - (rect.left + rect.width / 2), sy - (rect.top + rect.height / 2)) /
        Math.max(1, Math.hypot(rect.width / 2, rect.height / 2)),
    );
    const suckAt = T.suckStart + edge * 120 + Math.random() * 150;
    const suckDur = 620 + Math.random() * 320;
    // Path into the can: a control point along the line to the can mouth with
    // only a small sideways bend, pulled slightly DOWN. Earlier the swirl was
    // perpendicular to the whole vector and bent upward, so dust appeared to
    // fly off toward a top corner before turning back.
    const dx = mouthX - sx;
    const dy = mouthY - sy;
    const dist = Math.hypot(dx, dy) || 1;
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const swirl = (Math.random() - 0.5) * Math.min(60, dist * 0.28);
    particles.push({
      sx,
      sy,
      vx: (Math.random() - 0.5) * 0.045,
      vy: (Math.random() - 0.5) * 0.03,
      size: 0.6 + Math.random() * 1.35,
      color: palette[Math.floor(Math.random() * palette.length)] ?? "#F5EED8",
      delay,
      suckAt,
      suckDur,
      cx: sx + dx * 0.55 + perpX * swirl,
      // Never let the bend lift the path above where the grain started: the
      // can is at the bottom, so dust must only travel down and sideways.
      cy: Math.max(sy - 1, sy + dy * 0.55 + perpY * swirl + 18),
      wobble: 1.5 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return particles;
}

function buildCan(): { can: HTMLDivElement; lid: HTMLDivElement; body: HTMLDivElement } {
  const can = document.createElement("div");
  can.style.cssText = [
    "position:fixed",
    "left:50%",
    "bottom:calc(env(safe-area-inset-bottom, 0px) + 164px)",
    "width:64px",
    "height:72px",
    "transform:translateX(-50%) translateY(190px) scale(0.75)",
    "opacity:0",
    "z-index:3",
    "will-change:transform,opacity",
  ].join(";");

  const lid = document.createElement("div");
  lid.style.cssText = [
    "position:absolute",
    "left:0",
    "top:0",
    "width:64px",
    "height:13px",
    "border-radius:999px",
    "background:linear-gradient(180deg, #3a3a40, #1d1d21)",
    "border:1.5px solid rgba(255,255,255,0.2)",
    "box-sizing:border-box",
    "box-shadow:0 3px 8px rgba(0,0,0,0.35)",
    "transform-origin:50% 80%",
    "transform:translateY(-11px) rotate(-18deg)",
    "will-change:transform",
  ].join(";");

  const handle = document.createElement("span");
  handle.style.cssText = [
    "position:absolute",
    "left:50%",
    "top:-7px",
    "width:22px",
    "height:8px",
    "margin-left:-11px",
    "border-radius:6px 6px 0 0",
    "background:#26262b",
    "border:1.5px solid rgba(255,255,255,0.2)",
    "border-bottom:none",
    "box-sizing:border-box",
  ].join(";");
  lid.appendChild(handle);

  const body = document.createElement("div");
  body.style.cssText = [
    "position:absolute",
    "left:5px",
    "top:18px",
    "width:54px",
    "height:52px",
    "border-radius:7px 7px 15px 15px",
    "background:linear-gradient(180deg, #303036 0%, #1b1b1f 70%, #141417 100%)",
    "border:1.5px solid rgba(255,255,255,0.16)",
    "box-sizing:border-box",
    "display:flex",
    "justify-content:center",
    "gap:7px",
    "padding:8px 11px",
    "box-shadow:0 10px 24px rgba(0,0,0,0.4)",
    "transform-origin:50% 100%",
    "will-change:transform",
  ].join(";");

  for (let i = 0; i < 3; i += 1) {
    const slat = document.createElement("span");
    slat.style.cssText = [
      "flex:1",
      "border-radius:3px",
      "background:rgba(245,238,216,0.2)",
    ].join(";");
    body.appendChild(slat);
  }

  can.appendChild(lid);
  can.appendChild(body);
  return { can, lid, body };
}

export function playSnapDelete({
  rect,
  source,
  fallbackColor = "#F5EED8",
  onDeleted,
}: SnapDeleteOptions): void {
  const noop = () => {
    try {
      onDeleted();
    } catch {
      // Store error is the caller's concern; never trap the tap.
    }
  };

  if (typeof window === "undefined" || typeof document === "undefined") {
    noop();
    return;
  }

  let reduce = false;
  try {
    reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  } catch {
    reduce = false;
  }

  const layer = document.getElementById(LAYER_ID);
  if (!layer || reduce || rect.width <= 0 || rect.height <= 0) {
    noop();
    return;
  }

  let cleanedUp = false;
  let committed = false;
  const timers: number[] = [];
  let raf = 0;
  let container: HTMLDivElement | null = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (raf) window.cancelAnimationFrame(raf);
    for (const timer of timers) window.clearTimeout(timer);
    container?.remove();
  };

  const commit = () => {
    if (committed) return;
    committed = true;
    noop();
  };

  try {
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    container = document.createElement("div");
    container.style.cssText =
      "position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2;";

    // 1) Clone of the card: zooms out a bit + blurs while the dust takes over.
    let clone: HTMLElement | null = null;
    if (source) {
      try {
        clone = source.cloneNode(true) as HTMLElement;
        clone.setAttribute("aria-hidden", "true");
        clone.style.cssText += [
          "position:fixed",
          `left:${rect.left}px`,
          `top:${rect.top}px`,
          `width:${rect.width}px`,
          `height:${rect.height}px`,
          "margin:0",
          "transform-origin:50% 50%",
          "pointer-events:none",
          "z-index:1",
          "transition:none",
          "animation:none",
        ].join(";");
        container.appendChild(clone);
      } catch {
        clone = null;
      }
    }

    // 2) The trash can (measured before transforms to find the mouth point).
    const { can, lid, body } = buildCan();
    container.appendChild(can);

    // 3) Canvas for the dust particles.
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewportW * dpr);
    canvas.height = Math.round(viewportH * dpr);
    canvas.style.cssText = `position:fixed;inset:0;width:${viewportW}px;height:${viewportH}px;pointer-events:none;z-index:2;`;
    container.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      clone?.remove();
      can.remove();
      canvas.remove();
      commit();
      cleanup();
      return;
    }
    ctx.scale(dpr, dpr);

    // Attach first: getBoundingClientRect() is all zeros while detached, which
    // used to send every particle to the top-left corner of the screen.
    layer.appendChild(container);

    // Measure the can's resting position (keep the horizontal centring, drop
    // the offscreen intro translate/scale) so the dust is pulled into the
    // real mouth at the bottom of the screen.
    const restingTransform = can.style.transform;
    can.style.transform = "translateX(-50%)";
    const bodyRect = body.getBoundingClientRect();
    const mouthX = bodyRect.left + bodyRect.width / 2;
    const mouthY = bodyRect.top + 6;
    can.style.transform = restingTransform;

    const palette = samplePalette(source, fallbackColor);
    const particles = buildParticles(rect, palette, mouthX, mouthY);

    // Delete now so the Undo snackbar shows while the animation plays.
    commit();

    // Clone dissolve: zoom out slightly, blur, fade as dust appears.
    if (clone) {
      try {
        clone.animate(
          [
            { transform: "scale(1)", filter: "blur(0px) saturate(1)", opacity: 1 },
            {
              transform: "scale(0.955)",
              filter: "blur(1.2px) saturate(0.92)",
              opacity: 0.92,
              offset: 0.35,
            },
            { transform: "scale(0.875)", filter: "blur(9px) saturate(0.6)", opacity: 0, offset: 1 },
          ],
          { duration: T.cloneDur, easing: "cubic-bezier(0.34, 0.02, 0.5, 1)", fill: "forwards" },
        );
      } catch {
        clone.style.opacity = "0";
      }
      timers.push(window.setTimeout(() => clone?.remove(), T.cloneDur + 60));
    }

    const start = performance.now();

    // Trash can rises from the bottom.
    timers.push(
      window.setTimeout(() => {
        try {
          can.animate(
            [
              { transform: "translateX(-50%) translateY(190px) scale(0.75)", opacity: 0 },
              {
                transform: "translateX(-50%) translateY(-10px) scale(1.07)",
                opacity: 1,
                offset: 0.72,
              },
              { transform: "translateX(-50%) translateY(0px) scale(1)", opacity: 1 },
            ],
            { duration: T.canEnterDur, easing: "cubic-bezier(0.22, 0.9, 0.3, 1.12)", fill: "forwards" },
          );
        } catch {
          can.style.transform = "translateX(-50%) translateY(0px) scale(1)";
          can.style.opacity = "1";
        }
      }, T.canEnter),
    );

    // Gulp when the dust arrives; then the lid snaps shut.
    timers.push(
      window.setTimeout(() => {
        try {
          body.animate(
            [
              { transform: "scaleY(1) scaleX(1)" },
              { transform: "scaleY(0.88) scaleX(1.07)", offset: 0.45 },
              { transform: "scaleY(1.05) scaleX(0.97)", offset: 0.75 },
              { transform: "scaleY(1) scaleX(1)" },
            ],
            { duration: T.gulpDur, easing: "ease-out", fill: "forwards" },
          );
        } catch {
          // Non-critical micro animation.
        }
      }, T.gulpAt),
    );

    timers.push(
      window.setTimeout(() => {
        try {
          lid.animate(
            [
              { transform: "translateY(-11px) rotate(-18deg)" },
              { transform: "translateY(2px) rotate(3.5deg)", offset: 0.62 },
              { transform: "translateY(0px) rotate(0deg)" },
            ],
            { duration: T.closeDur, easing: "cubic-bezier(0.3, 1.5, 0.6, 1)", fill: "forwards" },
          );
        } catch {
          lid.style.transform = "translateY(0px) rotate(0deg)";
        }
      }, T.closeAt),
    );

    // Can goes back down.
    timers.push(
      window.setTimeout(() => {
        try {
          can.animate(
            [
              { transform: "translateX(-50%) translateY(0px) scale(1)", opacity: 1 },
              {
                transform: "translateX(-50%) translateY(26px) scale(0.96)",
                opacity: 1,
                offset: 0.2,
              },
              { transform: "translateX(-50%) translateY(210px) scale(0.86)", opacity: 0 },
            ],
            { duration: T.canExitDur, easing: "cubic-bezier(0.5, 0, 0.85, 0.55)", fill: "forwards" },
          );
        } catch {
          can.style.transform = "translateX(-50%) translateY(210px) scale(0.86)";
          can.style.opacity = "0";
        }
      }, T.canExitAt),
    );

    // Dust simulation.
    const draw = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, viewportW, viewportH);

      // Warm mouth glow while the dust is being swallowed.
      if (t > T.suckStart - 120 && t < T.closeAt + 80) {
        const ramp = clamp((t - (T.suckStart - 120)) / 220, 0, 1);
        const fade = clamp(1 - (t - T.closeAt + 80) / 160, 0, 1);
        const pulse = 0.65 + 0.35 * Math.sin(t / 55);
        const glow = ctx.createRadialGradient(mouthX, mouthY, 0, mouthX, mouthY, 34);
        glow.addColorStop(0, `rgba(253, 224, 71, ${0.34 * ramp * fade * pulse})`);
        glow.addColorStop(0.5, `rgba(253, 224, 71, ${0.12 * ramp * fade * pulse})`);
        glow.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mouthX, mouthY, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const p of particles) {
        if (t < p.delay) continue;
        const age = t - p.delay;
        // Dust drift before suction.
        const driftX = p.sx + p.vx * Math.min(age, T.suckStart + 200);
        const driftY =
          p.sy +
          p.vy * Math.min(age, T.suckStart + 200) +
          Math.sin((t + p.phase * 90) / 160) * p.wobble * 0.25;
        const spawnAlpha = clamp(age / 70, 0, 1);

        if (t < p.suckAt) {
          ctx.globalAlpha = spawnAlpha * 0.92;
          ctx.fillStyle = p.color;
          const size = p.size;
          ctx.fillRect(driftX - size / 2, driftY - size / 2, size, size);
          continue;
        }

        const u = clamp((t - p.suckAt) / p.suckDur, 0, 1);
        if (u >= 1) continue;
        // Accelerating curve (dust gets yanked in).
        const e = Math.pow(u, 2.1);
        const inv = 1 - e;
        const x = inv * inv * driftX + 2 * inv * e * p.cx + e * e * mouthX;
        const y = inv * inv * driftY + 2 * inv * e * p.cy + e * e * mouthY;
        const fade = clamp(1 - (u - 0.86) / 0.14, 0, 1);
        const size = p.size * (1 - 0.55 * e);
        ctx.globalAlpha = spawnAlpha * 0.92 * fade;
        ctx.fillStyle = p.color;

        // Short motion streak at the fastest part of the pull.
        if (u > 0.55) {
          const ePrev = Math.pow(Math.max(0, u - 0.045), 2.1);
          const invPrev = 1 - ePrev;
          const xPrev = invPrev * invPrev * driftX + 2 * invPrev * ePrev * p.cx + ePrev * ePrev * mouthX;
          const yPrev = invPrev * invPrev * driftY + 2 * invPrev * ePrev * p.cy + ePrev * ePrev * mouthY;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.6, size * 0.55);
          ctx.beginPath();
          ctx.moveTo(xPrev, yPrev);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      if (t >= T.end) {
        cleanup();
        return;
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);

    timers.push(window.setTimeout(cleanup, T.end + 120));
  } catch {
    // If anything about the overlay fails, still delete the note.
    commit();
    cleanup();
  }
}
