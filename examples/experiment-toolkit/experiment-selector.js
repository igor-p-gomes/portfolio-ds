(function(){
'use strict';
const presets={
 signup:{unit:'individual',random:'yes',carry:'short',compare:'yes',copy:[
 ['A shorter sign-up flow might help new users make their first purchase. Each user can receive a stable experience.','Main metric: first purchase in 7 days. Guardrail: refund rate in 14 days.'],
 ['Um cadastro mais curto pode facilitar a primeira compra. Cada usuário pode manter a mesma versão do fluxo.','Métrica: primeira compra em 7 dias. Limite de segurança: taxa de reembolso em 14 dias.']]},
 stores:{unit:'cluster',random:'yes',carry:'lasting',compare:'yes',copy:[
 ['A new replenishment rule changes orders and inventory within a store. Assume pilot stores do not share inventory or customers materially.','Main metric: stockout rate. Guardrail: write-offs per store.'],
 ['Uma nova regra de reposição muda pedidos e estoque dentro da loja. O exemplo assume que as lojas do piloto quase não compartilham estoque nem clientes.','Métrica: taxa de ruptura. Limite de segurança: perdas por loja.']]},
 dispatch:{unit:'shared',random:'yes',carry:'short',compare:'no',copy:[
 ['A dispatch rule changes which couriers are available for everyone in the market. Splitting customers alone mixes the effects.','Main metric: late-delivery rate. Guardrail: courier earnings per active hour.'],
 ['Uma regra de despacho muda quais entregadores ficam disponíveis para todo o mercado. Dividir só os clientes mistura os efeitos.','Métrica: taxa de atrasos. Limite de segurança: ganho por hora ativa dos entregadores.']]}
};
function chooseDesign({unit,random,carry,compare}){
 if(random==='no') return compare==='yes' && unit!=='shared'?'quasi':'stop';
 if(unit==='shared')return carry==='short'?'switchback':'stop';
 if(unit==='cluster')return 'cluster';
 return 'user';
}
const C={
 user:[
 ['User-level A/B','Randomize eligible users once and keep assignment stable across visits. This estimates the effect of offering the feature to an eligible user when exposure does not spill over.','Analyze by original assignment (intention to treat). Size the test from baseline, minimum worthwhile effect, guardrails and outcome maturity.','If the exposure leaks across arms or the assignment log fails its ratio check, diagnose before interpreting.'],
 ['A/B por usuário','Sorteie os usuários elegíveis uma vez e mantenha a alocação entre visitas. Isso estima o efeito de oferecer o recurso a um usuário elegível quando a exposição não vaza entre braços.','Analise pela alocação original (intenção de tratar). Use taxa inicial, efeito mínimo de interesse, métricas de segurança e maturação dos resultados para planejar a amostra.','Se a exposição vazar entre braços ou o log indicar desequilíbrio de alocação, investigue antes de interpretar.']],
 cluster:[
 ['Cluster randomized trial','Assign whole independent groups, such as stores, to keep treatment and control apart. Decide up front whether the target is the average store or the average customer; unequal store sizes make those different questions.','Stratify on baseline volume or performance. Plan for the number of independent clusters, unequal sizes and within-cluster correlation. Use inference consistent with cluster assignment.','If stock or customers routinely move between arms, redefine the clusters. With few clusters, use design-based inference and check whether precision is still usable.'],
 ['Randomização por conglomerado','Sorteie grupos independentes, como lojas inteiras, para separar tratamento e controle. Defina se o alvo é o efeito na loja média ou no cliente médio: lojas de tamanhos diferentes tornam essas perguntas distintas.','Estratifique por volume ou desempenho inicial. Planeje pelo número de grupos independentes, pela diferença de tamanho e pela correlação interna. Respeite a alocação por grupo na inferência.','Se estoque ou clientes circularem entre braços, redefina os grupos. Com poucos grupos, use inferência baseada no sorteio e cheque se a precisão ainda serve para decidir.']],
 switchback:[
 ['Switchback experiment','Randomize the whole market by time block. The comparison is between system policies under shared capacity, not between customers exposed at the same time.','Balance comparable periods (for example, hour and weekday). Prespecify washout and simulate power with time dependence. Analyze at the level of the randomized blocks, respecting the schedule.','If the effect persists after the washout, do not treat windows as clean controls. Use longer blocks if feasible or look for isolated markets.'],
 ['Experimento switchback','Sorteie a política do mercado inteiro por bloco de tempo. A comparação é entre políticas sob capacidade compartilhada, não entre clientes expostos ao mesmo tempo.','Balanceie períodos comparáveis (por exemplo, hora e dia da semana). Defina a janela de transição antes do teste e simule poder com dependência temporal. Analise no nível dos blocos sorteados, respeitando o calendário.','Se o efeito persistir após a transição, as janelas não são controles limpos. Use blocos mais longos se for viável ou procure mercados isolados.']],
 quasi:[
 ['Difference-in-differences candidate','With rollout fixed, compare changes against a credible untreated group. This is a quasi-experiment; the identifying assumption is parallel counterfactual trends, not random assignment.','Check pre-trends, anticipation, spillovers and concurrent changes. With staggered adoption, estimate cohort-time effects against eligible controls; avoid a naive two-way fixed-effects average.','If comparison units are exposed, plausible trends differ or a concurrent change affects only one group, do not interpret the contrast as causal.'],
 ['Candidato a diferenças em diferenças','Com a implantação definida, compare mudanças com um grupo que ficou sem a intervenção. É um quase-experimento: a identificação depende de tendências contrafactuais paralelas, não de sorteio.','Cheque tendências prévias, antecipação, vazamentos e mudanças simultâneas. Com adoção em ondas, estime efeitos por coorte e período com controles elegíveis; evite a média ingênua de efeitos fixos em duas dimensões.','Se o comparador também for exposto, se as tendências plausíveis divergirem ou se outra mudança afetar só um grupo, não interprete o contraste como causal.']],
 stop:[
 ['No credible design yet','There is no defensible comparison under these constraints. An ordinary before/after chart may describe a change, but cannot attribute it to the treatment.','Find isolated markets, validate that the effect dissipates before attempting a switchback, or establish an untreated comparison and justify its assumptions.','Do not promise a causal result. Decide what evidence would make a pilot interpretable before committing to one.'],
 ['Ainda não há um desenho confiável','Com essas restrições, não há comparação defensável. Um gráfico antes/depois descreve a mudança, mas não permite atribuí-la ao tratamento.','Procure mercados isolados, valide que o efeito desaparece antes de um switchback ou encontre um grupo não exposto e justifique as premissas da comparação.','Não prometa uma resposta causal. Defina que evidência tornaria o piloto interpretável antes de executar.']]
};
function assignmentCheck(control,treatment){
 if(![control,treatment].every(Number.isSafeInteger)||control<0||treatment<0||control+treatment===0) return null;
 const n=control+treatment, chi2=(control-treatment)**2/n;
 return {chi2,flag:chi2>10.827566};
}
if(typeof module!=='undefined'&&module.exports)module.exports={chooseDesign,assignmentCheck,presets};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
const fields=['unit','random','carry','compare'];
let preset='signup';
const lang=()=>document.documentElement.lang.startsWith('pt')?1:0;
const labels=[
 {A:'A · Control',B:'B · Treatment',W:'W · Washout',week:'Week',block:'Block',user:'User',store:'Store',market:'Market',roll:'Rollout',treated:'Treated',comparison:'Comparison',no:'No credible comparison to diagram.'},
 {A:'A · Controle',B:'B · Tratamento',W:'W · Transição',week:'Semana',block:'Bloco',user:'Usuário',store:'Loja',market:'Mercado',roll:'Implantação',treated:'Tratado',comparison:'Comparador',no:'Ainda não há comparação confiável para representar.'}
];
function matrix(mode,l){
 const t=labels[l], $id=$('xd-matrix');
 const weeks=[1,2,3,4].map(i=>t.week+' '+i);
 const units=(type,sets)=>sets.map((a,i)=>[type+' '+(i+1),a]);
 const options={
  user:[weeks,units(t.user,['AAAA','BBBB','BBBB','AAAA'])],
  cluster:[weeks,units(t.store,['BBBB','AAAA','AAAA','BBBB'])],
  switchback:[[1,2,3,4,5].map(i=>t.block+' '+i),[[t.market,'BWAWB']]],
  quasi:[weeks,[[t.treated,'AABB'],[t.comparison,'AAAA']]]
 };
 $('xd-legend').replaceChildren();$id.replaceChildren();
 if(!options[mode]){const p=document.createElement('p');p.className='xd-viz-note';p.textContent=t.no;$id.append(p);return;}
 const [cols,rows]=options[mode], table=document.createElement('table');
 table.setAttribute('aria-labelledby','xd-viz-name');
 const head=table.createTHead().insertRow();
 function th(row,scope,text){const h=document.createElement('th');h.scope=scope;h.textContent=text;row.append(h);}
 th(head,'col',l?'Unidade':'Unit');cols.forEach(c=>th(head,'col',c));
 const tbody=table.createTBody();
 const used=new Set();
 rows.forEach(([label,seq])=>{const row=tbody.insertRow();th(row,'row',label);[...seq].forEach(arm=>{const td=row.insertCell();td.textContent=arm;td.dataset.arm=arm;td.setAttribute('aria-label',t[arm]);used.add(arm);});});
 $id.append(table);
 [...used].sort().forEach(k=>{const span=document.createElement('span'),b=document.createElement('b');b.className='arm-'+k;b.textContent=k;span.append(b,t[k].slice(4));$('xd-legend').append(span);});
}
function render(){
 const l=lang(), vals=Object.fromEntries(fields.map(k=>[k,$('xd-'+k).value]));
 const mode=chooseDesign(vals), [name,why,analysis,stop]=C[mode][l];
 const [story,metric]=presets[preset].copy[l];
 $('xd-story').textContent=story;$('xd-metric').textContent=metric;
 $('xd-carry-group').hidden=vals.unit!=='shared'||vals.random!=='yes';
 $('xd-compare-group').hidden=vals.random!=='no'||vals.unit==='shared';
 const status=l?(mode==='stop'?'RESTRIÇÕES IMPEDITIVAS':mode==='quasi'?'DESENHO A VALIDAR':'DESENHO RECOMENDADO'):(mode==='stop'?'CONSTRAINTS BLOCK IDENTIFICATION':mode==='quasi'?'DESIGN TO VALIDATE':'RECOMMENDED DESIGN');
 $('xd-rec').closest('.xd-result').dataset.mode=mode;
 const title=l?'Quem recebe A ou B?':'Who gets A or B?';
 for(const [id,value] of Object.entries({status,name,why,'viz-name':title,analysis,stop})) $('xd-'+id).textContent=value;
 $('xd-plan-link').hidden=mode!=='user';
 const inputs=fields.filter(k=>!$('xd-'+k).parentElement.hidden).map(k=>'- '+$('xd-'+k).previousElementSibling.textContent+' '+$('xd-'+k).selectedOptions[0].textContent);
 const download=['# '+name,story,metric,inputs.join('\n'),why,'## '+(l?'Como analisar':'How to analyze'),analysis,'## '+(l?'Quando parar':'When to stop'),stop].join('\n\n');
 $('xd-download').onclick=()=>{const url=URL.createObjectURL(new Blob([download],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='experiment-'+mode+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);};
 matrix(mode,l);
}
document.querySelectorAll('[data-xd-preset]').forEach(button=>button.addEventListener('click',()=>{
 preset=button.dataset.xdPreset;fields.forEach(k=>$('xd-'+k).value=presets[preset][k]);
 document.querySelectorAll('[data-xd-preset]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 render();
}));
fields.forEach(k=>$('xd-'+k).addEventListener('change',render));
document.addEventListener('portfolio-language',render);
window.portfolioExperimentAssignment=assignmentCheck;
render();
})();
