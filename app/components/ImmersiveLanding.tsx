"use client";

import { useEffect, useRef } from "react";

/* ─── Node layout ─── */
const NODES = [
  { id: "knowledge", label: "Knowledge", x: 15, y: 25, size: 180, color: "rgba(208,188,255,0.4)" },
  { id: "journal", label: "Journal", x: 85, y: 35, size: 200, color: "rgba(76,215,246,0.4)" },
  { id: "people", label: "People", x: 10, y: 75, size: 140, color: "rgba(76,215,246,0.3)" },
  { id: "ideas", label: "Ideas", x: 35, y: 15, size: 130, color: "rgba(255,215,100,0.3)" },
  { id: "tasks", label: "Tasks", x: 90, y: 80, size: 160, color: "rgba(76,215,246,0.3)" },
  { id: "finance", label: "Finance", x: 70, y: 20, size: 120, color: "rgba(0,255,127,0.3)" },
  { id: "health", label: "Health", x: 80, y: 10, size: 120, color: "rgba(255,100,150,0.3)" },
];

/* ─── Connection definitions (index pairs into nodesRef: 0 = center, 1..7 = satellites) ─── */
const CONNECTIONS: [number, number][] = [
  // center → every satellite
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
  // cross-links
  [1, 4], [5, 2],
];

/* Each connection gets multiple sparks for a richer look */
const SPARKS_PER_LINK = 3;
const SPARK_COLORS = ["#d0bcff", "#4cd7f6", "#c4b5fd"];

/* Easing — smooth cubic in-out so sparks feel organic, not robotic */
function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export default function ImmersiveLanding({ onNavigate }: { onNavigate?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nodesRef = useRef<(HTMLDivElement | null)[]>([]);

  /* ───────────────────────────────────────────────
   * Node floating offsets — computed once, read every frame
   * ─────────────────────────────────────────────── */
  const nodeOffsetsRef = useRef(
    NODES.map(() => ({
      ox: Math.random() * 1000,
      oy: Math.random() * 1000,
      speed: 0.0005 + Math.random() * 0.001,
    }))
  );

  /* ───────────────────────────────────────────────
   * SVG element pool — created once, mutated every frame
   * ─────────────────────────────────────────────── */
  const svgPoolReady = useRef(false);
  const linesPool = useRef<SVGLineElement[]>([]);
  const sparksPool = useRef<SVGCircleElement[]>([]);
  const sparkMeta = useRef<{ duration: number; phase: number }[]>([]);

  /* Build the SVG pool once on mount */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || svgPoolReady.current) return;

    // Glow filter for sparks
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
    filter.setAttribute("id", "spark-glow");
    filter.setAttribute("x", "-50%");
    filter.setAttribute("y", "-50%");
    filter.setAttribute("width", "200%");
    filter.setAttribute("height", "200%");
    const blur = document.createElementNS("http://www.w3.org/2000/svg", "feGaussianBlur");
    blur.setAttribute("stdDeviation", "3");
    blur.setAttribute("result", "glow");
    filter.appendChild(blur);
    const merge = document.createElementNS("http://www.w3.org/2000/svg", "feMerge");
    const mn1 = document.createElementNS("http://www.w3.org/2000/svg", "feMergeNode");
    mn1.setAttribute("in", "glow");
    const mn2 = document.createElementNS("http://www.w3.org/2000/svg", "feMergeNode");
    mn2.setAttribute("in", "SourceGraphic");
    merge.appendChild(mn1);
    merge.appendChild(mn2);
    filter.appendChild(merge);
    defs.appendChild(filter);
    svg.appendChild(defs);

    CONNECTIONS.forEach(() => {
      // Line
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("stroke", "rgba(208, 188, 255, 0.12)");
      line.setAttribute("stroke-width", "1");
      svg.appendChild(line);
      linesPool.current.push(line);

      // Sparks
      for (let s = 0; s < SPARKS_PER_LINK; s++) {
        const spark = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        spark.setAttribute("r", `${1.5 + Math.random() * 1.5}`);
        spark.setAttribute("fill", SPARK_COLORS[s % SPARK_COLORS.length]);
        spark.setAttribute("filter", "url(#spark-glow)");
        svg.appendChild(spark);
        sparksPool.current.push(spark);
        sparkMeta.current.push({
          duration: 2200 + Math.random() * 1800, // 2.2 – 4s per trip
          phase: (s / SPARKS_PER_LINK) + Math.random() * 0.15, // stagger
        });
      }
    });

    svgPoolReady.current = true;
  }, []);

  /* ───────────────────────────────────────────────
   * Single rAF loop: particles + node positions + SVG
   * ─────────────────────────────────────────────── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf: number;
    let running = true;

    /* Particle state (lives outside React) */
    const particleCount = 100;
    const particles: { x: number; y: number; vx: number; vy: number; r: number; color: string }[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resize);
    resize();

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 2,
        color: Math.random() > 0.6 ? "#4cd7f6" : "#d0bcff",
      });
    }

    /* ── Frame loop ── */
    const tick = () => {
      if (!running) return;
      const now = performance.now();

      /* 1. Background particles */
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.globalAlpha = 0.3;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        // Proximity lines (only check forward to avoid duplication)
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = dx * dx + dy * dy; // skip sqrt
          if (dist < 32400) {
            // 180²
            const alpha = 0.15 * (1 - Math.sqrt(dist) / 180);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = "rgba(208,188,255,1)";
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      /* 2. Move floating nodes (direct style mutation — no React state) */
      const offsets = nodeOffsetsRef.current;
      for (let i = 0; i < NODES.length; i++) {
        const el = nodesRef.current[i + 1]; // +1 because 0 = center
        if (!el) continue;
        const o = offsets[i];
        const mx = Math.sin(o.ox + now * 0.001 * o.speed * 1000) * 15;
        const my = Math.cos(o.oy + now * 0.001 * o.speed * 1000) * 15;
        el.style.transform = `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px))`;
      }

      /* 3. Update SVG lines & sparks */
      if (svgPoolReady.current) {
        CONNECTIONS.forEach(([a, b], ci) => {
          const elA = nodesRef.current[a];
          const elB = nodesRef.current[b];
          if (!elA || !elB) return;

          const rA = elA.getBoundingClientRect();
          const rB = elB.getBoundingClientRect();
          const x1 = rA.left + rA.width / 2;
          const y1 = rA.top + rA.height / 2;
          const x2 = rB.left + rB.width / 2;
          const y2 = rB.top + rB.height / 2;

          // Update line
          const line = linesPool.current[ci];
          line.setAttribute("x1", x1 as unknown as string);
          line.setAttribute("y1", y1 as unknown as string);
          line.setAttribute("x2", x2 as unknown as string);
          line.setAttribute("y2", y2 as unknown as string);

          // Update sparks
          for (let s = 0; s < SPARKS_PER_LINK; s++) {
            const idx = ci * SPARKS_PER_LINK + s;
            const meta = sparkMeta.current[idx];
            const raw = ((now / meta.duration) + meta.phase) % 1;
            const t = easeInOutCubic(raw);
            const cx = x1 + (x2 - x1) * t;
            const cy = y1 + (y2 - y1) * t;

            // Fade in/out near endpoints for seamless looping
            const fade = Math.min(raw * 5, (1 - raw) * 5, 1);

            const spark = sparksPool.current[idx];
            spark.setAttribute("cx", cx as unknown as string);
            spark.setAttribute("cy", cy as unknown as string);
            spark.setAttribute("opacity", `${fade}`);
          }
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-[#060e20] text-[#dae2fd] overflow-hidden font-['Geist',sans-serif]">
      {/* Scan line */}
      <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-[rgba(139,92,246,0.15)] to-transparent z-50 pointer-events-none animate-[scan_12s_linear_infinite]" />

      {/* Canvas particles */}
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full z-10 pointer-events-none opacity-60"
      />

      {/* SVG connections & sparks — element pool lives here */}
      <svg
        ref={svgRef}
        className="absolute top-0 left-0 w-full h-full z-20 pointer-events-none"
      />

      {/* Floating nodes */}
      <div className="absolute top-0 left-0 w-full h-full z-30 pointer-events-none">
        {/* Center node */}
        <div
          ref={(el) => { nodesRef.current[0] = el; }}
          className="absolute floating-node"
          style={{
            left: "50%",
            top: "50%",
            width: "320px",
            height: "320px",
            transform: "translate(-50%, -50%)",
          }}
        >
          <div className="w-full h-full rounded-full bg-gradient-to-br from-violet-500/20 to-violet-600/10 backdrop-blur-md border border-violet-500/30 flex items-center justify-center">
            <div className="w-[80%] h-[80%] rounded-full bg-gradient-to-br from-violet-400/30 to-violet-500/20 animate-pulse" />
          </div>
        </div>

        {/* Satellite nodes */}
        {NODES.map((node, i) => (
          <div
            key={node.id}
            ref={(el) => { nodesRef.current[i + 1] = el; }}
            className="absolute floating-node"
            style={{
              left: `${node.x}%`,
              top: `${node.y}%`,
              width: `${node.size}px`,
              height: `${node.size}px`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <div
              className="w-full h-full rounded-full backdrop-blur-md border border-white/10 flex items-center justify-center"
              style={{
                background: "rgba(15, 23, 42, 0.4)",
                boxShadow: `0 0 ${node.size / 4}px ${node.color}`,
              }}
            >
              <div className="w-[70%] h-[70%] rounded-full bg-gradient-to-br from-white/10 to-white/5" />
            </div>
            <span className="absolute bottom-[-24px] left-1/2 -translate-x-1/2 font-['JetBrains_Mono',monospace] text-[10px] tracking-[0.1em] text-[rgba(216,226,255,0.6)] uppercase whitespace-nowrap">
              {node.label}
            </span>
          </div>
        ))}
      </div>

      {/* Hero content */}
      <main className="relative z-40 min-h-screen flex flex-col items-center justify-center px-6">
        <div className="max-w-[840px] w-full text-center space-y-8">
          <div className="flex flex-col items-center gap-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 backdrop-blur-md">
              <div className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
              <span className="font-['JetBrains_Mono',monospace] text-[11px] uppercase tracking-widest text-violet-400">
                NEURAL ENGINE v3.0 ACTIVE
              </span>
            </div>
          </div>

          <h1 className="text-5xl md:text-7xl lg:text-8xl font-light tracking-tight text-white leading-[1.1]">
            <span className="opacity-80">Think out loud.</span>
            <br />
            <span className="bg-gradient-to-r from-violet-400 to-violet-500 bg-clip-text text-transparent font-bold">
              We'll remember.
            </span>
          </h1>

          <p className="text-lg md:text-xl text-zinc-400 max-w-[540px] mx-auto leading-relaxed opacity-90">
            Speak naturally. Our engine extracts entities and relationships in real-time. Your knowledge graph evolves with every thought.
          </p>

          <div className="pt-8">
            <button
              onClick={onNavigate}
              className="px-12 py-5 rounded-full border border-white/30 text-white font-medium transition-all duration-400 hover:bg-violet-500 hover:border-violet-500 hover:shadow-[0_0_50px_rgba(208,188,255,0.4)] hover:-translate-y-0.5 backdrop-blur-md bg-violet-500/5"
            >
              Start remembering →
            </button>
          </div>
        </div>
      </main>

      {/* Corner readouts */}
      <div className="fixed top-24 left-8 z-50 p-4 rounded-xl backdrop-blur-md border border-white/8 space-y-1 font-['JetBrains_Mono',monospace] w-48 hidden md:block">
        <div className="text-[10px] text-violet-400/60 uppercase tracking-tighter">System Status</div>
        <div className="text-sm text-white flex items-center gap-2">
          <span className="text-xs text-violet-400">●</span>
          1,429 Memories
        </div>
      </div>

      <div className="fixed top-24 right-8 z-50 p-4 rounded-xl backdrop-blur-md border border-white/8 space-y-1 font-['JetBrains_Mono',monospace] w-48 hidden md:block">
        <div className="text-[10px] text-cyan-400/60 uppercase tracking-tighter">Connectivity</div>
        <div className="text-sm text-white flex items-center gap-2">
          <span className="text-xs text-cyan-400">●</span>
          Density: 98%
        </div>
      </div>

      <div className="fixed bottom-8 right-8 z-50 px-4 py-2 rounded-full backdrop-blur-md border border-white/8 font-['JetBrains_Mono',monospace] flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-[11px] text-white/80">LATENCY: 14ms</span>
        </div>
        <span className="w-px h-3 bg-white/10" />
        <span className="text-[11px] text-white/80">TOKEN RATE: 142/s</span>
      </div>

      <footer className="fixed bottom-8 left-8 z-50">
        <div className="flex flex-col gap-1">
          <div className="font-bold text-white text-sm">Relate OS</div>
          <div className="text-[10px] font-['JetBrains_Mono',monospace] text-zinc-500 flex gap-4">
            <span>V: 3.1.0</span>
            <span>ENC: AES-256</span>
          </div>
        </div>
      </footer>

      <style jsx>{`
        @keyframes scan {
          0% {
            transform: translateY(-10vh);
          }
          100% {
            transform: translateY(110vh);
          }
        }
      `}</style>
    </div>
  );
}
