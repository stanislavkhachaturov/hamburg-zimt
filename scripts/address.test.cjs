const test = require("node:test");
const assert = require("node:assert/strict");
const {addresses,contains,suggest,cleanQuery} = require("../functions/order/address");
const ring = [[42,43],[44,43],[44,45],[42,45],[42,43]];
const hole = [[42.2,43.2],[42.4,43.2],[42.4,43.4],[42.2,43.4],[42.2,43.2]];
const zone = {type:"Polygon",coordinates:[ring,hole]};
test("inside, outside, holes and disjoint areas",()=>{
  assert(contains(zone,43,44));
  assert(!contains(zone,42.3,43.3));
  assert(!contains(zone,45,43));
  assert(contains({type:"MultiPolygon",coordinates:[zone.coordinates]},43,44));
});
test("no requests without consent or for phone numbers",async()=>{
  assert.equal((await suggest({query:"Пятигорск"},"local",0))[0],400);
  assert.equal(cleanQuery("Пятигорск, Ленина 1, кв. 6"),"Пятигорск, Ленина 1");
  assert.equal(cleanQuery("89991234567"),"");
});
test("only addresses with coordinates inside the zone",async()=>{
  const base = {city:"Пятигорск",street_with_type:"ул Ленина",house:"1",qc_geo:"0",geo_lat:"44"};
  const request = async (url, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(body.to_bound.value,"house");
    return {ok:true,json:async()=>({suggestions:body.count===1 ?
      [{data:{...base,geo_lon:"43"}}] :
      [{data:base,value:"Пятигорск, ул Ленина, 1"},
       {data:{...base,geo_lon:"55",house:"2"}},
       {data:{...base,geo_lon:"43",house:"3",qc_geo:"4"}}]})};
  };
  assert.deepEqual(await addresses("Пятигорск, Ленина","test",zone,request),["Пятигорск, ул Ленина, д 1"]);
});
test("provider failure has no unfiltered fallback",async()=>{
  await assert.rejects(addresses("Винсады","test",zone,async()=>({ok:false})));
});
