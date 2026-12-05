const assert=require('node:assert/strict');
const test=require('node:test');
const {scenarios,processBatch,toCsv}=require('./reporting');
test('mixed units produce the same report as standardized readings',()=>{
  const clean=processBatch(scenarios.clean), mixed=processBatch(scenarios.mixed);
  assert.equal(mixed.converted,2);
  assert.equal(toCsv(clean),toCsv(mixed));
  assert.equal(mixed.facilities.reduce((sum,row)=>sum+row.mwh,0),560);
  assert.equal(mixed.facilities.reduce((sum,row)=>sum+row.co2,0),186.4);
});
test('release blocks duplicates and missing factors atomically',()=>{
  const out=processBatch(scenarios.blocked);
  assert.equal(out.ok,false);
  assert.equal(out.facilities.length,0);
  assert.deepEqual(new Set(out.issues.map(r=>r.code)),new Set(['duplicate','factor']));
  assert.throws(()=>toCsv(out),/blocked/);
});
test('invalid inputs do not yield a report',()=>{
  const base=scenarios.clean[0];
  for(const override of [{amount:-1},{unit:'kW'},{month:'2025-02'},{facility:'-1'}])
    assert.equal(processBatch([{...base,...override}]).ok,false);
  assert.equal(processBatch([]).ok,false);
});
