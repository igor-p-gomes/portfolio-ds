(function () {
  'use strict';
  const scenarios = {
    small: {n:1500, purchase:[150,168], refund:[45,45]},
    ready: {n:25000, purchase:[2500,2800], refund:[750,750]},
    risk: {n:25000, purchase:[2500,2800], refund:[750,950]}
  };
  const threshold = .003;
  function difference([control,treatment],n){
    const c=control/n, t=treatment/n, effect=t-c;
    const se=Math.sqrt((c*(1-c)+t*(1-t))/n);
    return {c,t,effect,low:effect-1.959964*se,high:effect+1.959964*se,upper:effect+1.644854*se};
  }
  function evaluate({n,purchase,refund}){
    const p=difference(purchase,n), r=difference(refund,n);
    const action = r.low>threshold ? 'risk' : p.low>threshold && r.upper<=threshold ? 'ready' : p.high<=threshold ? 'noLift' : 'small';
    return {p,r,action,n};
  }
  if(typeof module!=='undefined' && module.exports) module.exports={evaluate,scenarios};
  if(typeof document==='undefined') return;
  const $ = id=>document.getElementById(id);
  const buttons = [...document.querySelectorAll('[data-scenario]')];
  const readN=$('read-n'), readP=$('read-p'), readR=$('read-r');
  let selected='ready';
  function usePreset(key){
    const {n,purchase,refund}=scenarios[key];
    readN.value=n;
    readP.value=((purchase[1]-purchase[0])/n*100).toFixed(1);
    readR.value=((refund[1]-refund[0])/n*100).toFixed(1);
    selected=key;
  }
  const copy = {
    invalid:['Do not read out','The assignment ratio does not match the design. Reconcile eligibility, assignment and exposure logs before interpreting either metric.','Não interpretar','A proporção de alocação não bate com o desenho. Reconcilie os logs de elegibilidade, alocação e exposição antes de interpretar as métricas.'],
    ready:['Roll out gradually','The plausible purchase lift clears the business minimum, and the refund upper bound stays inside tolerance. Widen exposure in stages and monitor both metrics.','Avançar em etapas','O limite inferior para compras supera o ganho mínimo e o limite superior de reembolsos fica dentro da tolerância. Amplie a exposição em etapas e monitore as duas métricas.'],
    small:['Inconclusive. Do not ship yet','At least one launch criterion remains uncertain. Do not treat uncertainty as proof of no effect or extend the test just to chase significance.','Inconclusivo. Ainda não lançar','Ainda há incerteza em pelo menos um critério de lançamento. Não confunda incerteza com ausência de efeito nem estenda o teste só para obter significância.'],
    noLift:['Do not roll out','Even the upper end of the purchase interval fails to exceed the minimum worthwhile lift. Redesign the variant before trying again.','Não lançar','Nem o limite superior do intervalo para compras supera o ganho mínimo relevante. Redesenhe a variante antes de tentar novamente.'],
    risk:['Hold the rollout','Even the lower end of the refund interval exceeds tolerance. Diagnose why refunds rose before redesigning the variant.','Segurar o lançamento','Até o limite inferior do intervalo de reembolsos supera a tolerância. Investigue por que os reembolsos aumentaram antes de redesenhar a variante.']
  };
  function render(){
    const pt=document.documentElement.lang.startsWith('pt');
    const locale=pt?'pt-BR':'en';
    const signed=v=>new Intl.NumberFormat(locale,{signDisplay:'exceptZero',minimumFractionDigits:2,maximumFractionDigits:2}).format(v*100);
    const pp=v=>signed(v)+' pp';
    const pct=v=>new Intl.NumberFormat(locale,{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
    const sample=Number(readN.value);
    const input={n:sample,purchase:[Math.round(sample*.10),Math.round(sample*(.10+Number(readP.value)/100))],
      refund:[Math.round(sample*.03),Math.round(sample*(.03+Number(readR.value)/100))]};
    const {p,r,n,action:effectAction}=evaluate(input);
    const fault=$('xd-srm')?.checked;
    const cAssigned=Math.round(n*(fault?1.2:1)),tAssigned=2*n-cAssigned;
    const srm=window.portfolioExperimentAssignment(cAssigned,tAssigned);
    const action=srm?.flag?'invalid':effectAction;
    const msg=$('xd-srm-detail');
    if(msg){
      msg.hidden=!fault;
      msg.textContent=fault?(pt?'Log de alocação: ':'Assignment log: ')+cAssigned.toLocaleString(locale)+' / '+tAssigned.toLocaleString(locale)+' · χ² = '+srm.chi2.toLocaleString(locale,{maximumFractionDigits:1})+' · p < 0.001':'';
      document.querySelector('.exp-dash').dataset.valid=String(!srm?.flag);
      document.querySelector('.exp-results').inert=!!srm?.flag;
    }
    $('read-n-out').textContent=sample.toLocaleString(locale);
    $('read-p-out').textContent=pp(Number(readP.value)/100);
    $('read-r-out').textContent=pp(Number(readR.value)/100);
    [readN,readP,readR].forEach(el=>el.setAttribute('aria-valuetext',$(el.id+'-out').textContent));
    const lo=Math.min(-2, Math.floor(100*Math.min(p.low,r.low)));
    const hi=Math.max(4, Math.ceil(100*Math.max(p.high,r.high)));
    const step=hi-lo>9?2:1;
    const axisMin=Math.floor(lo/step)*step, axisMax=Math.ceil(hi/step)*step;
    const grid=Array.from({length:1+(axisMax-axisMin)/step},(_,i)=>(axisMin+i*step)/100);
    const pc=pt?2:0;
    $('exp-sample').textContent=n.toLocaleString(locale)+(pt?' usuários por grupo':' users per arm');
    for(const [name,m,showBound] of [['purchase',p,false],['refund',r,true]]){
      const mName = name==='purchase' ? (pt?'Compra':'Purchase') : (pt?'Reembolso':'Refund');
      $('exp-'+name+'-stats').textContent=(pt?'Controle ':'Control ')+pct(m.c)+' · '+(pt?'Variante ':'Variant ')+pct(m.t)+' · '+pp(m.effect)+' ['+signed(m.low)+'; '+signed(m.high)+']';
      const x=v=>32+(v*100-axisMin)/(axisMax-axisMin)*465;
      const title=mName+': '+pp(m.effect)+' ('+(pt?'IC 95% ':'95% CI ')+pp(m.low)+', '+pp(m.high)+')';
      const line=(cls,a,b,y1,y2)=>`<line class="${cls}" x1="${x(a)}" x2="${x(b)}" y1="${y1}" y2="${y2}"/>`;
      const ticks=grid.map(v=>`${line('axis',v,v,66,72)}<text text-anchor="middle" x="${x(v)}" y="92">${v===0?'0':(v>0?'+':'')+Math.round(v*100)}</text>`).join('');
      const mark=x(threshold);
      const b=x(m.upper);
      $('exp-'+name+'-chart').innerHTML=`<title>${title}</title><rect x="32" width="465" y="24" height="36" rx="8" fill="#eff3ff"/>${line('zero',0,0,24,66)}${line('threshold',threshold,threshold,20,65)}<text text-anchor="middle" x="${mark}" y="15">${pp(threshold)}</text>${line('axis',axisMin/100,axisMax/100,66,66)}${ticks}${line('ci',m.low,m.high,42,42)}${line('ci',m.low,m.low,35,49)}${line('ci',m.high,m.high,35,49)}<circle class="point" cx="${x(m.effect)}" cy="42" r="6"/>${showBound?`<path class="bound" d="M${b},36 l6,6 l-6,6 l-6,-6 Z"/>`:''}`;
    }
    $('exp-verdict').textContent=copy[action][pc];
    $('exp-reason').textContent=copy[action][pc+1];
    $('exp-purchase-bound').textContent=srm?.flag?'—':pp(p.low);
    $('exp-refund-bound').textContent=srm?.flag?'—':pp(r.upper);
    $('exp-verdict').closest('.exp-recommend').dataset.state=action;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scenario===selected)));
  }
  buttons.forEach(b=>b.addEventListener('click',()=>{usePreset(b.dataset.scenario);render();}));
  [readN,readP,readR].forEach(el=>el.addEventListener('input',()=>{selected=null;render();}));
  $('xd-srm')?.addEventListener('change',render);
  document.addEventListener('portfolio-language',render);
  render();
})();
