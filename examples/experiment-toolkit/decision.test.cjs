const assert=require('node:assert/strict');
const {test}=require('node:test');
const {presets,chooseDesign,assignmentCheck}=require('./experiment-selector');
const {evaluateLook,snapshots}=require('./experiment-monitoring');
const {evaluate,scenarios}=require('./experiment');
const {planExperiment}=require('./experiment-design');
test('synthetic cases select the appropriate randomization unit',()=>{
 assert.equal(chooseDesign(presets.signup),'user');
 assert.equal(chooseDesign(presets.stores),'cluster');
 assert.equal(chooseDesign(presets.dispatch),'switchback');
});
test('carryover and lack of an untreated comparison block strong causal claims',()=>{
 assert.equal(chooseDesign({...presets.dispatch,carry:'lasting'}),'stop');
 assert.equal(chooseDesign({...presets.stores,random:'no'}),'quasi');
 assert.equal(chooseDesign({...presets.stores,random:'no',compare:'no'}),'stop');
 assert.equal(chooseDesign({...presets.dispatch,random:'no',compare:'yes'}),'stop');
});
test('assignment check sees 60/40 imbalance; invalid counts are not tests',()=>{
 assert.deepEqual(assignmentCheck(25000,25000),{chi2:0,flag:false});
 assert.deepEqual(assignmentCheck(30000,20000),{chi2:2000,flag:true});
 assert.equal(assignmentCheck(0,0),null);
 assert.equal(assignmentCheck(-1,5),null);
});
test('transient lift: peeking crosses, but planned looks and final test do not',()=>{
 const first=evaluateLook('spike',1,'weak');
 assert.equal(first.peek,true);
 assert.equal(first.fixed,false);
 assert.equal(first.planned,false);
 assert.ok(Math.abs(first.p-.03914725)<1e-6);
 for(let i=1;i<=4;i++)assert.equal(evaluateLook('spike',i,'weak').planned,false);
 assert.equal(evaluateLook('spike',4,'weak').fixed,false);
});
test('the same early data cross the weak posterior rule but not the historical prior rule',()=>{
 assert.equal(evaluateLook('spike',1,'weak').bayes,true);
 assert.equal(evaluateLook('spike',1,'historical').bayes,false);
});
test('persistent lift clears the planned interim rule and the final rule',()=>{
 assert.equal(evaluateLook('steady',1,'weak').planned,true);
 assert.equal(evaluateLook('steady',4,'weak').fixed,true);
 for(const counts of Object.values(snapshots)) counts.forEach((v,i)=>assert.ok(v-(counts[i-1]??0)>0 && v-(counts[i-1]??0)<=1000));
});
test('original result presets preserve the expected recommendations',()=>{
 for(const key of Object.keys(scenarios))assert.equal(evaluate(scenarios[key]).action,key);
});
test('original power calculator gives more time for more power',()=>{
 const x={traffic:4000,p0:.10,pLift:.012,r0:.03,rLift:0};
 assert.ok(planExperiment({...x,power:.9}).duration>planExperiment({...x,power:.8}).duration);
});
test('anytime e-process accumulates evidence without needing a planned look count',()=>{
 const {eValue,pairMultipliers}=require('./experiment-monitoring');
 assert.equal(eValue('spike',0),1);
 assert.ok(eValue('spike',1)<20);
 assert.ok(eValue('steady',4)>20);
 for (const run of Object.keys(snapshots)) for(let i=1;i<=4;i++)assert.equal(pairMultipliers(run,i).reduce((x,y)=>x+y),1000);
});
