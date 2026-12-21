"use client";
// shadcn/ui patterns, copied in spirit (variant-driven Button/Badge/Card/Input)
// and adapted to 9atra tokens instead of pulling Tailwind into a working app.
export function Button({ variant = "default", size = "default", className = "", ...props }) {
  const v = { default: "btn", red: "btn red", ghost: "btn ghost", outline: "btn outline" }[variant] || "btn";
  const s = size === "sm" ? " small" : size === "lg" ? " big" : "";
  return <button className={`${v}${s} ${className}`} {...props} />;
}
export function Badge({ tone = "", className = "", ...props }) {
  return <span className={`pill ${tone} ${className}`} {...props} />;
}
export function Card({ className = "", ...props }) {
  return <div className={`panel uiCard ${className}`} {...props} />;
}
export function Input({ label, id, ...props }) {
  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      <input id={id} className="uiInput" {...props} />
    </div>
  );
}
export function Avatar({ name }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return <span className="avatar" aria-hidden="true">{initials}</span>;
}
