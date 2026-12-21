"use client";
// MagicUI / 21st.dev patterns reimplemented in 9atra tokens: NumberTicker,
// Marquee, ShimmerButton, BorderBeam, SpotlightCard. Motion only where it
// communicates state; all of it collapses under prefers-reduced-motion.
import { useEffect, useRef, useState } from "react";

export function NumberTicker({ value }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current, to = value; prev.current = value;
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(to); return; }
    const start = performance.now(), dur = 550; let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setShown(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}</>;
}

export function Marquee({ items }) {
  const row = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marqueeTrack">
        {row.map((t, i) => <span key={i}><i className="mqDrop" />{t}</span>)}
      </div>
    </div>
  );
}

export function ShimmerButton({ className = "", children, ...props }) {
  return <button className={`btn red shimmer ${className}`} {...props}><span>{children}</span></button>;
}

export function BorderBeam({ children, className = "" }) {
  return <div className={`borderBeam ${className}`}>{children}</div>;
}

export function SpotlightCard({ className = "", children, ...props }) {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return <div ref={ref} onMouseMove={move} className={`spotlight ${className}`} {...props}>{children}</div>;
}
