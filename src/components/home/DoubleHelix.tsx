import { useEffect, useRef } from "react";

const RUNGS = 41;
const point = (index: number, phase: number, strand: number) => {
  const t = index / (RUNGS - 1);
  const angle = t * Math.PI * 4 + phase + strand * Math.PI;
  const taper = 0.6 + 0.4 * Math.sin(t * Math.PI);
  return { x: 180 + Math.sin(angle) * 112 * taper, y: 28 + t * 504, depth: (Math.cos(angle) + 1) / 2 };
};
const strandPoints = (strand: number, phase: number) =>
  Array.from({ length: (RUNGS - 1) * 4 + 1 }, (_, i) => {
    const p = point(i / 4, phase, strand);
    return `${p.x},${p.y}`;
  }).join(" ");

/** Decorative geometry only: visible before effects, static for reduced motion. */
const DoubleHelix = () => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const strands = svg.querySelectorAll("polyline");
    const rungs = svg.querySelectorAll("line");
    const dots = svg.querySelectorAll("circle");
    let frame = 0;
    let last = 0;
    let phase = 0;
    let inView = true;
    const draw = () => {
      strands.forEach((strand, index) => strand.setAttribute("points", strandPoints(index, phase)));
      rungs.forEach((rung, index) => {
        const a = point(index, phase, 0);
        const b = point(index, phase, 1);
        rung.setAttribute("x1", String(a.x));
        rung.setAttribute("x2", String(b.x));
        for (let strand = 0; strand < 2; strand++) {
          const p = strand === 0 ? a : b;
          const dot = dots[index * 2 + strand];
          dot.setAttribute("cx", String(p.x));
          dot.setAttribute("opacity", String(0.35 + p.depth * 0.65));
          dot.setAttribute("r", String(1.6 + p.depth * 1.2));
        }
      });
    };
    const tick = (time: number) => {
      if (time - last >= 32) {
        if (inView && !document.hidden) {
          phase += Math.min(time - last, 64) * Math.PI / 14000;
          draw();
        }
        last = time;
      }
      frame = requestAnimationFrame(tick);
    };
    const syncMotion = () => {
      cancelAnimationFrame(frame);
      phase = 0;
      last = 0;
      draw();
      if (!preference.matches) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; });
    observer.observe(svg);
    preference.addEventListener("change", syncMotion);
    syncMotion();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener("change", syncMotion);
    };
  }, []);

  return (
    <div className="finatix-helix pointer-events-none mx-auto w-full max-w-[360px]" aria-hidden="true">
      <svg ref={svgRef} viewBox="0 0 360 560" className="h-full w-full" focusable="false" data-testid="hero-helix">
        <g className="text-foreground" stroke="currentColor" strokeWidth="0.7" opacity="0.2">
          {Array.from({ length: RUNGS }, (_, i) => {
            const a = point(i, 0, 0);
            const b = point(i, 0, 1);
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
        </g>
        <polyline points={strandPoints(0, 0)} fill="none" className="text-primary" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
        <polyline points={strandPoints(1, 0)} fill="none" className="text-foreground" stroke="currentColor" strokeWidth="1" opacity="0.4" />
        {Array.from({ length: RUNGS }, (_, i) => [0, 1].map(strand => {
          const p = point(i, 0, strand);
          return <circle key={`${i}-${strand}`} cx={p.x} cy={p.y} r={1.6 + p.depth * 1.2} opacity={0.35 + p.depth * 0.65} className={strand === 0 ? "text-primary" : "text-foreground"} fill="currentColor" />;
        }))}
      </svg>
    </div>
  );
};

export default DoubleHelix;