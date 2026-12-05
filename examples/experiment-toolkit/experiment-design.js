(function(){
  'use strict';
  const limit=.003, refundWindow=14;
  function sizeForGate(base, lift, gap, cutoff, zPower){
    const variance=(a,b)=>a*(1-a)+b*(1-b);
    const nullSD=Math.sqrt(variance(base,base+limit));
    const altSD=Math.sqrt(variance(base,base+lift));
    return Math.ceil(((cutoff*nullSD+zPower*altSD)/gap)**2);
  }
  function planExperiment({traffic,power,p0,pLift,r0,rLift}){
    if(!Number.isInteger(traffic)||traffic<1||traffic>10000000) return {error:'traffic'};
    if(![.8,.9].includes(power)) return {error:'power'};
    if(![p0,p0+pLift,r0,r0+rLift].every(x=>Number.isFinite(x)&&x>0&&x<1))
      return {error:'rates'};
    if(pLift<=limit+1e-12||rLift>=limit-1e-12) return {error:'gate'};
    // Allocate half of the acceptable miss probability to each gate.
    // 80% joint target -> >=90% each; 90% joint target -> >=95% each.
    const zPower=power===.8?1.281552:1.644854;
    const purchase=sizeForGate(p0,pLift,pLift-limit,1.959964,zPower);
    const refunds=sizeForGate(r0,rLift,limit-rLift,1.644854,zPower);
    const n=Math.max(purchase,refunds), enroll=Math.ceil(2*n/traffic);
    return {purchase,refunds,n,total:2*n,enroll,followup:refundWindow,duration:enroll+refundWindow,
      limiting:purchase===refunds?'tie':purchase>refunds?'purchase':'refund'};
  }
  if(typeof module!=='undefined'&&module.exports) module.exports={planExperiment};
  if(typeof document==='undefined') return;
  const $=id=>document.getElementById(id);
  const fields=['traffic','power','p0','p1','r0','r1'];
  const els=Object.fromEntries(fields.map(k=>[k,$('plan-'+k)]));
  const warnings={
    traffic:['Enter a whole number between 1 and 10 million eligible users per day.','Informe um número inteiro entre 1 e 10 milhões de usuários elegíveis por dia.'],
    power:['Choose a supported joint power target.','Selecione uma meta de poder conjunto.'],
    rates:['The implied rates must stay strictly between 0% and 100%.','As taxas implícitas devem ficar entre 0% e 100%, sem incluir esses limites.'],
    gate:['No finite sample reaches the target power if expected lift is at or below +0.30 pp, or expected refund increase is at or above +0.30 pp.','Nenhuma amostra finita atinge o poder desejado se o ganho esperado for igual ou inferior a +0,30 pp, ou se o aumento esperado em reembolsos for igual ou superior a +0,30 pp.']
  };
  function render(){
    const pt=document.documentElement.lang.startsWith('pt'), locale=pt?'pt-BR':'en';
    const num=x=>x.toLocaleString(locale);
    for(const key of ['p0','p1','r0','r1']){
      const isLevel=key.endsWith('0'), val=Number(els[key].value);
      const formatted=new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:isLevel?'never':'exceptZero'}).format(val)+(isLevel?'%':' pp');
      $('plan-'+key+'-out').textContent=formatted;
      els[key].setAttribute('aria-valuetext',formatted);
    }
    const plan=planExperiment({traffic:Number(els.traffic.value),power:Number(els.power.value),p0:Number(els.p0.value)/100,pLift:Number(els.p1.value)/100,r0:Number(els.r0.value)/100,rLift:Number(els.r1.value)/100});
    $('plan-warning').hidden=!plan.error;
    $('plan-warning').textContent=plan.error?warnings[plan.error][pt?1:0]:'';
    $('plan-values').hidden=!!plan.error;
    els.traffic.setAttribute('aria-invalid',String(plan.error==='traffic'));
    if(plan.error) return;
    $('plan-total').textContent=num(plan.total);
    $('plan-duration').textContent=num(plan.duration);
    const enDays=num(plan.enroll), fuDays=num(plan.followup);
    $('plan-timeline').textContent=pt?enDays+' d de captação + '+fuDays+' d para maturar a última coorte.':enDays+' d enrollment + '+fuDays+' d for the last cohort to mature.';
    $('plan-p-n').textContent=num(plan.purchase);
    $('plan-r-n').textContent=num(plan.refunds);
    $('plan-p-bar').style.width=(plan.purchase/plan.n*100)+'%';
    $('plan-r-bar').style.width=(plan.refunds/plan.n*100)+'%';
    const labels={purchase:['Purchases determine the sample size.','Compras determinam o tamanho da amostra.'],refund:['Refunds determine the sample size.','Reembolsos determinam o tamanho da amostra.'],tie:['Both gates require the same sample size.','Os dois critérios exigem a mesma amostra.']};
    $('plan-bottleneck').textContent=labels[plan.limiting][pt?1:0];
  }
  Object.values(els).forEach(el=>el.addEventListener('input',render));
  document.addEventListener('portfolio-language',render);
  render();
})();
