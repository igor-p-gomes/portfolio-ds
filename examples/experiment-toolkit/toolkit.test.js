const test=require('node:test');
const assert=require('node:assert/strict');
const {scenarios,evaluate}=require('./experiment');
const {planExperiment:plan}=require('./experiment-design');
const {normalize,summarize}=require('./live-report');
const demo={traffic:4000,power:.8,p0:.10,pLift:.012,r0:.03,rLift:0};
test('preset decisions and a custom scenario without worthwhile lift',()=>{
  for(const [key,value] of Object.entries(scenarios)) assert.equal(evaluate(value).action,key);
  assert.equal(evaluate({n:100000,purchase:[10000,9000],refund:[3000,3000]}).action,'noLift');
});
test('joint-power plan uses the larger gate and mature outcome windows',()=>{
  assert.deepEqual(plan(demo),{purchase:24021,refunds:56876,n:56876,total:113752,enroll:29,followup:14,duration:43,limiting:'refund'});
  assert.ok(plan({...demo,power:.9}).n>plan(demo).n);
  assert.ok(plan({...demo,traffic:2000}).duration>plan(demo).duration);
  assert.equal(plan({...demo,pLift:.004}).limiting,'purchase');
});
test('impossible power at a decision boundary and invalid traffic',()=>{
  assert.equal(plan({...demo,pLift:.003}).error,'gate');
  assert.equal(plan({...demo,rLift:.003}).error,'gate');
  assert.equal(plan({...demo,traffic:0}).error,'traffic');
});
test('live report filters closed, duplicate, stale and invalid station records',()=>{
  const epoch=1760000000;
  const station=(id,bikes,docks,s={})=>({station_id:id,num_bikes_available:bikes,num_docks_available:docks,is_installed:1,is_renting:1,is_returning:1,last_reported:epoch-60,...s});
  const rows=[station('a',1,5),station('b',4,0),station('c',1,1),station('closed',0,0,{is_renting:0}),
    station('stale',3,2,{last_reported:epoch-901}),station('dup',4,5),station('dup',2,5),station('bad',-1,5)];
  const out=normalize({last_updated:epoch,data:{stations:rows}});
  assert.equal(out.inactive,1);
  assert.equal(out.excluded,4);
  assert.deepEqual(summarize(out.clean,1),{n:3,pickup:2,returns:2,both:1});
  assert.deepEqual(summarize(out.clean,0),{n:3,pickup:0,returns:1,both:0});
  assert.throws(()=>normalize({}));
});
