(function(){
'use strict';
const snapshots={spike:[128,231,336,436],steady:[150,298,450,598]};
const priors={weak:[1,1],historical:[200,1800]};
const margin=.003, looks=4;
const bets=[.04,.10,.20,.40]; // predetermined; no tuning on observed data
function pairMultipliers(preset,look){
 // Illustrative pairs, assigned by enrollment index before observing outcomes.
 // The number with two conversions is simulated for each batch.
 const counts=snapshots[preset], end=counts[look-1],prev=counts[look-2]??0;
 const t=end-prev,c=100,both=Math.round(t*c/1000);
 return [t-both,c-both,1000-t-c+2*both]; // D=+1, D=-1 and D=0
}
function eValue(preset,look){
 const logs=bets.map(bet=>{
  let log=0;
  for(let i=1;i<=look;i++){
   const [plus,minus,ties]=pairMultipliers(preset,i);
   log+=plus*Math.log1p(bet*(1-margin))+minus*Math.log1p(bet*(-1-margin))+ties*Math.log1p(-bet*margin);
  }
  return log;
 });
 return logs.reduce((sum,x)=>sum+Math.exp(x),0)/bets.length;
}
function normalCdf(x){
 const z=Math.abs(x),t=1/(1+.2316419*z);
 const tail=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return x>=0?1-tail:tail;
}
function posterior(k,n,[a,b]){
 const s=n+a+b, mean=(k+a)/s;
 return {mean,variance:mean*(1-mean)/(s+1)};
}
function evaluateLook(preset,look,prior){
 const n=1000*look,c=n*.10,t=snapshots[preset][look-1],pC=c/n,pT=t/n,lift=pT-pC;
 const se=Math.sqrt((pC*(1-pC)+pT*(1-pT))/n);
 const p=1-normalCdf((lift-margin)/se);
 const A=posterior(c,n,priors[prior]), B=posterior(t,n,priors[prior]);
 const probability=normalCdf((B.mean-A.mean-margin)/Math.sqrt(A.variance+B.variance));
 const e=eValue(preset,look);
 return {n,c,t,lift,p,probability,e,anytime:e>=20,fixed:look===looks&&p<=.05,peek:p<=.05,planned:p<=.05/looks,bayes:probability>=.95};
}
if(typeof module!=='undefined'&&module.exports)module.exports={evaluateLook,normalCdf,posterior,snapshots,priors,eValue,pairMultipliers};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
let preset='spike';
const slider=$('xm-look');
const buttons=[...document.querySelectorAll('[data-xm-preset]')];
const timeline=[...Array(looks)].map((_,i)=>{
 const btn=document.createElement('button');btn.type='button';
 const mark=document.createElement('span'),size=document.createElement('b');
 btn.append(mark,size);btn.addEventListener('click',()=>{slider.value=i+1;render();});
 $('xm-evidence').append(btn);return {btn,mark,size};
});
function render(){
 const pt=document.documentElement.lang.startsWith('pt'),loc=pt?'pt-BR':'en';
 const l=Number(slider.value),prior=$('xm-prior').value,r=evaluateLook(preset,l,prior);
 const pct=x=>new Intl.NumberFormat(loc,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}).format(x);
 const pp=x=>new Intl.NumberFormat(loc,{minimumFractionDigits:2,maximumFractionDigits:2,signDisplay:'exceptZero'}).format(x*100)+' pp';
 const p=x=>x<.0001?(pt?'< 0,0001':'< 0.0001'):x.toLocaleString(loc,{minimumFractionDigits:4,maximumFractionDigits:4});
 $('xm-n').textContent=r.n.toLocaleString(loc);$('xm-lift').textContent=pp(r.lift);
 $('xm-look-out').textContent=l+' / '+looks;slider.setAttribute('aria-valuetext',l+' / '+looks);
 timeline.forEach(({btn,mark,size},i)=>{
   mark.textContent=(pt?'Leitura ':'Look ')+(i+1);
   size.textContent=pp(evaluateLook(preset,i+1,prior).lift);
   btn.setAttribute('aria-pressed',String(i+1===l));
 });
 const first=Array.from({length:l},(_,i)=>evaluateLook(preset,i+1,prior));
 const interim=first.findIndex(x=>x.planned)+1,bay=first.findIndex(x=>x.bayes)+1,peek=first.findIndex(x=>x.peek)+1;
 const crossed=i=>pt?'Primeiro cruzamento: leitura '+i+'.':'First crossed at look '+i+'.';
 const below=pt?'Ainda não cruzou o limite.':'Boundary not crossed yet.';
 const pText=(r.p<.0001?'p ':'p = ')+p(r.p);
 const eText='E = '+r.e.toLocaleString(loc,{maximumFractionDigits:2});
 const every=first.findIndex(x=>x.anytime)+1;
 const cards=pt?[
  ['Horizonte fixo',l<looks?'Aguardar a quarta leitura.':(r.fixed?'Confirmou o ganho relevante.':'Não confirmou ganho relevante.')+' '+pText,false,r.fixed],
  ['Olhar todo dia com p < 0,05',peek?crossed(peek)+' Parar assim infla falsos positivos.':'Sem sinal ainda. A regra não controla erro ao repetir.',true,!!peek],
  ['Quatro leituras planejadas',pText+' · α = 0,0125 por leitura. '+(interim?crossed(interim):below),false,!!interim],
  ['Monitoramento contínuo: e-processo',eText+' · limiar de 20. '+(every?crossed(every):below),false,!!every],
  ['Bayes: probabilidade de ganho relevante',pct(r.probability)+' nesta leitura · limiar de 95%. '+(bay?crossed(bay):below),false,!!bay]
 ]:[
  ['Fixed horizon',l<looks?'Wait for the fourth look.':(r.fixed?'Worthwhile lift detected.':'Worthwhile lift not detected.')+' '+pText,false,r.fixed],
  ['Peek each day with p < 0.05',peek?crossed(peek)+' Stopping this way inflates false positives.':'No signal yet. Repeating this rule does not control false positives.',true,!!peek],
  ['Four planned looks',pText+' · α = 0.0125 per look. '+(interim?crossed(interim):below),false,!!interim],
  ['Continuous monitoring: e-process',eText+' · threshold of 20. '+(every?crossed(every):below),false,!!every],
  ['Bayes: probability of worthwhile lift',pct(r.probability)+' at this look · 95% threshold. '+(bay?crossed(bay):below),false,!!bay]
 ];
 const list=cards.map(([name,detail,bad,signal])=>{
   const el=document.createElement('article');el.className='xm-policy';el.dataset.invalid=bad;el.dataset.signal=signal;
   const h=document.createElement('h3'),p=document.createElement('p');h.textContent=name;p.textContent=detail;el.append(h,p);return el;
 });
 $('xm-cards').replaceChildren(...list);
 const [c,t]=[r.c,r.t].map(x=>x.toLocaleString(loc));
 $('xm-look-note').textContent=pt?'Conversões acumuladas: '+c+' no controle, '+t+' na variante. As quatro leituras são mostradas para comparar as regras, mesmo se alguma tivesse parado antes.':'Cumulative conversions: '+c+' in control, '+t+' in treatment. All four looks are shown for comparison, even if a rule would have stopped early.';
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xmPreset===preset)));
}
buttons.forEach(b=>b.addEventListener('click',()=>{preset=b.dataset.xmPreset;slider.value=1;render();}));
slider.addEventListener('input',render);$('xm-prior').addEventListener('change',render);
document.addEventListener('portfolio-language',render);
render();
})();
