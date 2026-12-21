"use client";
import { useEffect, useRef, useState } from "react";

// Leaflet dispatch map: hospitals, quartier-level donor points, animated
// wave routes to the selected appeal. Tiles OpenStreetMap, real geography.
export default function MapPanel({ appeals, donors, selected, onOpen }) {
  const host = useRef(null);
  const mapRef = useRef(null);
  const layers = useRef(null);
  const [showDonors, setShowDonors] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [ready, setReady] = useState(false);
  const lastSel = useRef(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !host.current || mapRef.current) return;
      const map = L.map(host.current, { scrollWheelZoom: false, attributionControl: true })
        .setView([33.575, -7.605], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18, attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      mapRef.current = map;
      layers.current = L.layerGroup().addTo(map);
      setReady(true);
      setTimeout(() => map.invalidateSize(), 60);
    })();
    return () => { dead = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current, group = layers.current;
      if (!map || !group) return;
      group.clearLayers();
      const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

      // Radius rings around the selected hospital: who is actually close.
      if (selected) {
        [3000, 6000].forEach((r) => L.circle([selected.lat, selected.lng], {
          radius: r, color: "#b3122e", weight: 1, dashArray: "4 6", fill: false, opacity: .55,
        }).addTo(group));
        L.circle([selected.lat, selected.lng], {
          radius: 900, color: "#b3122e", weight: 0, fillColor: "#b3122e", fillOpacity: .08,
        }).addTo(group);
      }

      // Routes first, under markers: animated dashes flow donor -> hospital.
      if (selected && showRoutes) {
        selected.ranked.filter((d) => d.state !== "waiting" || selected.nextWaveDonors?.includes(d.id)).forEach((d) => {
          const active = d.state !== "waiting";
          const line = L.polyline([[d.lat, d.lng], [selected.lat, selected.lng]], {
            color: ["accepted", "arrived", "donated"].includes(d.state) ? "#17663a" : d.state === "waiting" ? "#8a5a00" : "#b3122e",
            weight: active ? 2.4 : 1.2, opacity: active ? .9 : .35,
            className: active ? "route-flow" : "route-wait",
          }).addTo(group);
          line.bindTooltip(`${esc(d.name)} ${esc(d.bloodType)}, ${esc(d.area)}, vague ${d.wave}`);
        });
      }

      if (showDonors) {
        donors.forEach((d) => {
          const eligible = d.available && d.daysSinceLastDonation >= 56;
          const inSel = selected?.ranked.find((r) => r.id === d.id);
          const pinCls = inSel && inSel.state !== "waiting" ? "alerted" : selected?.nextWaveDonors?.includes(d.id) ? "next" : "";
          const icon = L.divIcon({
            className: "pin-wrap",
            html: `<span class="pin donor ${eligible ? "" : "off"} ${pinCls}">${esc(d.bloodType)}</span>`,
            iconSize: [34, 22], iconAnchor: [17, 11],
          });
          L.marker([d.lat, d.lng], { icon }).addTo(group)
            .bindPopup(`<b>${esc(d.name)}</b> ${esc(d.bloodType)}<br>${esc(d.area)} (quartier, pas une adresse)<br>${eligible ? "Éligible" : d.available ? "Dernier don trop récent" : "En pause"}, ${d.donations} don(s)`);
        });
      }

      appeals.forEach((a) => {
        const icon = L.divIcon({
          className: "pin-wrap",
          html: `<span class="pin hosp ${a.status} ${selected?.id === a.id ? "sel" : ""}"><i>+</i>${esc(a.bloodType)}</span>`,
          iconSize: [52, 30], iconAnchor: [26, 15],
        });
        const m = L.marker([a.lat, a.lng], { icon, zIndexOffset: 500 }).addTo(group)
          .bindPopup(`<b>${esc(a.hospital)}</b><br>${esc(a.bloodType)}, ${a.confirmed}/${a.unitsNeeded} unités, ${esc(a.service)}<br><button type="button" class="map-open" data-id="${a.id}">Ouvrir l'appel ${esc(a.code)}</button>`);
        m.on("popupopen", (e) => {
          const btn = e.popup.getElement()?.querySelector(".map-open");
          if (btn) btn.onclick = () => onOpen(a.id);
        });
      });

      if (selected && lastSel.current !== selected.id) {
        lastSel.current = selected.id;
        map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 12), { duration: .8 });
      }
    })();
  }, [ready, appeals, donors, selected, showDonors, showRoutes, onOpen]);

  return (
    <div className="mapCard">
      <div className="mapHead">
        <div>
          <h2>Casablanca, en direct</h2>
          <p className="sub">Hôpitaux et donneurs par quartier, jamais une adresse exacte. Les traits montrent les vagues vers l'appel sélectionné.</p>
        </div>
        <div className="mapToggles" role="group" aria-label="Couches de la carte">
          <button aria-pressed={showDonors} className={showDonors ? "on" : ""} onClick={() => setShowDonors(!showDonors)}>Donneurs</button>
          <button aria-pressed={showRoutes} className={showRoutes ? "on" : ""} onClick={() => setShowRoutes(!showRoutes)}>Vagues</button>
        </div>
      </div>
      <div ref={host} className="map" role="region" aria-label="Carte Leaflet des hôpitaux et donneurs de Casablanca" />
      <div className="mapLegend">
        <span><i className="lg hosp" /> Hôpital, appel actif</span>
        <span><i className="lg donor" /> Donneur éligible</span>
        <span><i className="lg off" /> En pause ou trop récent</span>
        <span><i className="lg ring" /> Rayons 3 et 6 km</span>
        <span>Traits: alertés en rouge, prochaine vague en ambre, confirmés en vert</span>
      </div>
    </div>
  );
}
