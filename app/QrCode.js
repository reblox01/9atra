"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

// Real QR for the public appeal link, generated locally (no third-party
// QR service, works offline once the page is loaded).
export default function QrCode({ path, size = 132, label }) {
  const [src, setSrc] = useState("");
  const url = `https://9atra.vercel.app${path}`;
  useEffect(() => {
    let dead = false;
    QRCode.toDataURL(url, { width: size * 2, margin: 1, color: { dark: "#1c1410", light: "#ffffff" } })
      .then((d) => { if (!dead) setSrc(d); })
      .catch(() => {});
    return () => { dead = true; };
  }, [url, size]);
  return (
    <figure className="qrBox">
      {src
        ? <img src={src} width={size} height={size} alt={`QR code vers le statut public ${path}`} />
        : <span className="qrFallback" style={{ width: size, height: size }}>{path}</span>}
      <figcaption>{label || "Scannez pour le statut en direct"}<span>{path}</span></figcaption>
    </figure>
  );
}
