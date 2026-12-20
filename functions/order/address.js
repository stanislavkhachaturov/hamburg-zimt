"use strict";

function inRing(x, y, ring) {
  let inside = false;
  for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
    const [xi,yi] = ring[i], [xj,yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside = !inside;
  }
  return inside;
}

function contains(zone, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const polygons = zone.type === "Polygon" ? [zone.coordinates] :
    zone.type === "MultiPolygon" ? zone.coordinates : [];
  return polygons.some(([outer, ...holes]) =>
    inRing(x,y,outer) && !holes.some(ring => inRing(x,y,ring)));
}

const limit = new Map();
function allowed(ip, now) {
  for (const [k,v] of limit) if (now >= v.end) limit.delete(k);
  if (!limit.has(ip)) limit.set(ip,{count:0,end:now+60000});
  return ++limit.get(ip).count <= 35;
}

// Only the address up to the house number belongs in a lookup.
function cleanQuery(value) {
  if (typeof value !== "string" || value.length > 200) return "";
  const query = value.split(/(?:^|[\s,;])(?:кв(?:артира)?|подъезд|этаж|домофон|офис|телефон)(?=[.\s\d:№]|$)/i)[0]
    .replace(/\s+/g," ").trim().replace(/[,;]+$/,"");
  if (query.length < 3 || query.length > 140 || /[^\p{L}\d .,№/-]/u.test(query) ||
      query.replace(/\D/g,"").length >= 10) return "";
  return query;
}

async function addresses(query, token, zone, request = fetch) {
  const signal = AbortSignal.timeout(4200);
  async function ask(text,count) {
    const res = await request("https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address", {
      method:"POST", signal, redirect:"error",
      headers:{Authorization:"Token "+token,"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify({query:text,count,to_bound:{value:"house"}, restrict_value:false,
        locations_geo:[{lat:44.0823,lon:42.9611,radius_meters:95000}]})
    });
    if (!res.ok) throw new Error("Address lookup unavailable");
    return (await res.json()).suggestions;
  }

  const candidates = await ask(query, 4);
  const items = await Promise.all(candidates.slice(0,4).map(async candidate => {
    const original = candidate.data;
    if (!original?.settlement && !original?.city) return null;
    // A multiple-result response normally omits coordinates.
    const d = original.geo_lat && original.geo_lon ? original :
      (await ask(candidate.unrestricted_value || candidate.value,1))[0]?.data;
    if (!d || !contains(zone,Number(d.geo_lon),Number(d.geo_lat))) return null;
    if ((original.settlement || original.city) !== (d.settlement || d.city) || original.street !== d.street) return null;
    if (original.fias_id && d.fias_id !== original.fias_id) return null;
    if (original.house && (original.house !== d.house || !["0","1"].includes(String(d.qc_geo)))) return null;
    const city = d.settlement || d.city;
    if (!city || d.flat || (d.house && !d.street_with_type)) return null;
    const label = [city, d.street_with_type, d.house && ((d.house_type || "д") + " " + d.house),
      d.block && ((d.block_type || "к") + " " + d.block)].filter(Boolean).join(", ");
    return label.length <= 195 ? label : null;
  }));
  return [...new Set(items.filter(Boolean))];
}

async function suggest(data, ip, now) {
  const { directoryQuery } = await import("./shipping.mjs");
  if (!allowed(ip,now)) return [429,{}];
  // Legacy clients explicitly enabled lookup. New clients send only directory keys.
  const query = data.optIn === true ? cleanQuery(data.query) :
    directoryQuery(data.city, data.street, data.house);
  if (!query && data.optIn !== true) return [400,{}];
  if (!query) return [200,{items:[]}];
  const token = process.env.DADATA_API_KEY;
  if (!token) return [503,{}];
  try {
    const zone = require("./zone.json");
    return [200,{items:await addresses(query,token,zone)}];
  } catch {
    return [503,{}]; // Never log a partial customer address or provider response.
  }
}

module.exports = {suggest, contains, addresses, cleanQuery};
