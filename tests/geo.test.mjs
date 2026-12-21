import test from "node:test"; import assert from "node:assert/strict";
import { hospitalPoint, donorPoint, haversineKm } from "../lib/geo.mjs";
test("hospital points in Casablanca bounds", () => { const p = hospitalPoint("CHU Ibn Rochd"); assert.ok(p.lat > 33.4 && p.lat < 33.7 && p.lng > -7.9 && p.lng < -7.4); });
test("donor point is quartier-level and deterministic", () => { const d={id:"d1",area:"Maârif"}; assert.deepEqual(donorPoint(d), donorPoint(d)); });
test("haversine Maârif to CHU is a few km", () => { const km = haversineKm(donorPoint({id:"d1",area:"Maârif"}), hospitalPoint("CHU Ibn Rochd")); assert.ok(km > 1 && km < 6, String(km)); });
