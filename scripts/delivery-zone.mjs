import {writeFile} from "node:fs/promises";
import address from "../functions/order/address.js";

// Public village centre, longitude first. No customer coordinates.
const origin = [42.9611,44.0823];
const res = await fetch("https://api.heigit.org/openrouteservice/v2/isochrones/driving-car",{
  method:"POST", redirect:"error", signal:AbortSignal.timeout(60000),
  headers:{Authorization:process.env.ORS_API_KEY,"Content-Type":"application/json"},
  body:JSON.stringify({locations:[origin],range_type:"time",range:[3600],location_type:"start",smoothing:0})
});
if (!res.ok) throw new Error("Isochrone unavailable: "+res.status);
const zone = (await res.json()).features?.[0]?.geometry;
if (!zone || !address.contains(zone,...origin) || address.contains(zone,37.62,55.75))
  throw new Error("Invalid delivery area");
await writeFile("functions/order/zone.json",JSON.stringify(zone));

const choices = await address.addresses("Пятигорск, проспект Кирова", process.env.DADATA_API_KEY, zone);
if (!choices.some(value=>value.startsWith("Пятигорск"))) throw new Error("No matching suggestions in Pyatigorsk");
console.log("Зона построена. Подсказки по проспекту Кирова в Пятигорске получены.");
