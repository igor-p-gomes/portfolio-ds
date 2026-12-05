(function(){
  'use strict';
  const month='2025-03', factorVersion='synthetic-v1';
  const units=Object.freeze({kWh:.001,MWh:1,GWh:1000});
  const factors=Object.freeze({'GRID-N':.32,'GRID-C':.44,'GRID-S':.26});
  const clean=[
    {facility:'North',meter:'M01',amount:120,unit:'MWh',factor:'GRID-N'},
    {facility:'North',meter:'M02',amount:80,unit:'MWh',factor:'GRID-N'},
    {facility:'Central',meter:'M03',amount:160,unit:'MWh',factor:'GRID-C'},
    {facility:'South',meter:'M04',amount:130,unit:'MWh',factor:'GRID-S'},
    {facility:'South',meter:'M05',amount:70,unit:'MWh',factor:'GRID-S'}
  ].map(row=>({...row,month}));
  const mixed=clean.map((row,i)=>i===0?{...row,amount:120000,unit:'kWh'}:i===2?{...row,amount:.160,unit:'GWh'}:row);
  const blocked=[...mixed.slice(0,4),{...mixed[4],factor:'GRID-X'},{...mixed[1]}];
  const scenarios={clean,mixed,blocked};
  const keyOf=row=>JSON.stringify([row.month,row.facility,row.meter]);
  function processBatch(rows){
    if(!Array.isArray(rows)||!rows.length)return {issues:[{code:'empty',line:-1}],normalized:0,converted:0,facilities:[],ok:false};
    const issues=[], counts=new Map(), aggregate=new Map();
    for(const row of rows){const key=keyOf(row);counts.set(key,(counts.get(key)||0)+1);}
    let normalized=0,converted=0;
    rows.forEach((row,i)=>{
      const prior=issues.length;
      const add=code=>issues.push({code,line:i,meter:row.meter,value:row.factor});
      const validKey=row.month===month&&/^[A-Za-z0-9][A-Za-z0-9 -]*$/.test(row.facility||'')&&/^[A-Za-z0-9-]+$/.test(row.meter||'');
      if(!validKey)add('key');
      const duplicate=counts.get(keyOf(row))>1;
      if(duplicate)add('duplicate');
      const goodUnit=Object.hasOwn(units,row.unit)&&Number.isFinite(row.amount)&&row.amount>=0&&Number.isFinite(units[row.unit]*row.amount);
      if(!goodUnit)add('quantity');
      else{normalized++;if(row.unit!=='MWh')converted++;}
      if(!Object.hasOwn(factors,row.factor))add('factor');
      if(issues.length!==prior)return;
      const mwh=row.amount*units[row.unit], co2=mwh*factors[row.factor];
      const facility=aggregate.get(row.facility)||{facility:row.facility,mwh:0,co2:0};
      facility.mwh+=mwh;facility.co2+=co2;aggregate.set(row.facility,facility);
    });
    const ok=issues.length===0;
    return {ok,issues,normalized,converted,facilities:ok?[...aggregate.values()]:[]};
  }
  function toCsv(out){
    if(!out.ok)throw Error('Release blocked');
    const euroSafe=n=>n.toFixed(2);
    return 'month,facility,energy_mwh,electricity_tco2e,factor_version\n'+
      out.facilities.map(a=>[month,a.facility,euroSafe(a.mwh),euroSafe(a.co2),factorVersion].join(',')).join('\n')+'\n';
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={scenarios,processBatch,toCsv};
  if(typeof document==='undefined')return;
  const $=id=>document.getElementById(id);
  const select=$('rp-scenario'),download=$('rp-download');
  let result=processBatch(scenarios[select.value]);
  const labels={North:['North','Norte'],Central:['Central','Central'],South:['South','Sul']};
  function el(tag,value){
    const node=document.createElement(tag);node.textContent=value;return node;
  }
  function render(){
    const pt=document.documentElement.lang.startsWith('pt'),lang=pt?1:0, locale=pt?'pt-BR':'en';
    const f=(v,d=0)=>new Intl.NumberFormat(locale,{maximumFractionDigits:d,minimumFractionDigits:d}).format(v);
    const rows=scenarios[select.value], bad=new Set((result?.issues||[]).map(issue=>issue.line));
    const input=rows.map((row,i)=>{
      const tr=document.createElement('tr');tr.dataset.invalid=bad.has(i);
      tr.append(el('td',labels[row.facility][lang]),el('td',row.meter),el('td',new Intl.NumberFormat(locale,{maximumFractionDigits:4}).format(row.amount)+' '+row.unit),el('td',row.factor));
      return tr;
    });
    $('rp-input').replaceChildren(...input);
    $('rp-status').closest('.rp-run').dataset.outcome=!result?'pending':result.ok?'passed':'failed';
    $('rp-status').textContent=!result?(pt?'Lote pronto':'Batch ready'):result.ok?(pt?'Relatório liberado':'Report released'):(pt?'Publicação bloqueada':'Publication blocked');
    $('rp-status-detail').textContent=!result?(pt?'Execute para validar o lote selecionado.':'Run the pipeline to validate the selected batch.'):result.ok?
      (pt?'O CSV está pronto para exportação.':'The CSV is ready for export.'):
      (pt?'Nenhum total ou CSV é publicado enquanto houver erros.':'No totals or CSV are published while errors remain.');
    const stages=[
      [pt?'Receber leituras':'Ingest readings',rows.length+' '+(pt?'linhas':'rows')],
      [pt?'Normalizar energia':'Normalize energy',!result?'…':result.converted+' '+(pt?'convertidas':'converted')+' · '+result.normalized+'/'+rows.length+' MWh'],
      [pt?'Validar chaves e fatores':'Validate keys and factors',!result?'…':result.ok?(pt?'OK':'Pass'):(pt?'Falhou':'Failed')],
      [pt?'Publicar relatório':'Release report',!result?'…':result.ok?(pt?'Liberado':'Released'):(pt?'Bloqueado':'Blocked')]
    ];
    $('rp-steps').replaceChildren(...stages.map(([label,value])=>{
      const li=document.createElement('li'),badge=el('span',value);badge.className='rp-badge';li.append(el('span',label),badge);return li;
    }));
    $('rp-issues').hidden=!result||result.ok;
    $('rp-issues').replaceChildren(...(result?.issues||[]).map(issue=>{
      const d={duplicate:[`Duplicate key for meter ${issue.meter} (row ${issue.line+1}).`,`Chave duplicada no medidor ${issue.meter} (linha ${issue.line+1}).`],
        factor:[`No configured factor for ${issue.value} (row ${issue.line+1}).`,`Fator ${issue.value} não cadastrado (linha ${issue.line+1}).`],
        key:[`Invalid key at row ${issue.line+1}.`,`Chave inválida na linha ${issue.line+1}.`],
        quantity:[`Invalid usage or unit at row ${issue.line+1}.`,`Consumo ou unidade inválida na linha ${issue.line+1}.`],
        empty:['Empty batch.','Lote vazio.']};
      return el('li',d[issue.code][lang]);
    }));
    download.disabled=!result?.ok;
    $('rp-output').hidden=!result?.ok;
    if(!result?.ok)return;
    $('rp-total').textContent=f(result.facilities.reduce((sum,row)=>sum+row.co2,0),2);
    const max=Math.max(1,...result.facilities.map(row=>row.co2));
    $('rp-bars').replaceChildren(...result.facilities.map(row=>{
      const container=document.createElement('div');container.className='rp-bar';
      const label=document.createElement('div');label.className='rp-bar-label';label.append(el('strong',labels[row.facility][lang]),el('span',f(row.mwh)+' MWh · '+f(row.co2,2)+' tCO₂e'));
      const track=document.createElement('span');track.className='rp-bar-track';track.setAttribute('aria-hidden','true');
      const bar=document.createElement('i');bar.style.width=(row.co2/max*100)+'%';track.append(bar);container.append(label,track);return container;
    }));
  }
  select.addEventListener('change',()=>{result=null;render();});
  $('rp-run').addEventListener('click',()=>{result=processBatch(scenarios[select.value]);render();});
  download.addEventListener('click',()=>{
    if(!result?.ok)return;
    const url=URL.createObjectURL(new Blob([toCsv(result)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='reporting-lab-2025-03.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
  document.addEventListener('portfolio-language',render);
  render();
})();
