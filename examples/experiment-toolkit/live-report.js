(function(){
  'use strict';
  const base='https://gbfs.lyft.com/gbfs/2.3/bkn/en/';
  const isOn=x=>x===true||x===1;
  const countOk=x=>Number.isSafeInteger(x)&&x>=0;
  function normalize(payload){
    const ts=payload?.last_updated;
    const rows=payload?.data?.stations;
    if(!Number.isSafeInteger(ts)||ts<946684800||!Array.isArray(rows)||!rows.length)
      throw Error('Invalid GBFS station status feed');
    const ids=new Map();
    for(const row of rows){
      const id=row?.station_id;
      if(typeof id==='string'&&id) ids.set(id,(ids.get(id)||0)+1);
    }
    const clean=[];
    let inactive=0,excluded=0;
    for(const row of rows){
      const id=row?.station_id;
      if(!id||ids.get(id)!==1){excluded++;continue;}
      if(!isOn(row.is_installed)||!isOn(row.is_renting)||!isOn(row.is_returning)){inactive++;continue;}
      const age = ts-row.last_reported;
      if(!countOk(row.num_bikes_available)||!countOk(row.num_docks_available)||
          !Number.isSafeInteger(row.last_reported)||age<-60||age>900){excluded++;continue;}
      clean.push({id,bikes:row.num_bikes_available,docks:row.num_docks_available});
    }
    return {ts,clean,inactive,excluded};
  }
  function summarize(clean,limit){
    let pickup=0,returns=0,both=0;
    for(const station of clean){
      if(station.bikes<=limit)pickup++;
      if(station.docks<=limit)returns++;
      if(station.bikes<=limit&&station.docks<=limit)both++;
    }
    return {n:clean.length,pickup,returns,both};
  }
  if(typeof module!=='undefined'&&module.exports) module.exports={normalize,summarize};
  if(typeof document==='undefined') return;
  const $=id=>document.getElementById(id);
  const control=$('live-threshold'), refresh=$('live-refresh');
  let snapshot=null,locations=new Map(),failed=false,busy=false,lastAttempt=0;
  const statusText={
    loading:['Fetching the public feed…','Consultando a fonte pública…'],
    fresh:['Feed current. This report refreshes automatically.','Fonte atualizada. O relatório se atualiza automaticamente.'],
    stale:['Source data is over 5 minutes old. Treat the results as stale.','A fonte está há mais de 5 minutos sem atualizar. Os resultados estão defasados.'],
    failed:['Refresh failed. Showing the most recent successful response.','Falha na atualização. Exibindo a última resposta disponível.'],
    unavailable:['The feed could not be loaded. No live result is shown.','Não foi possível carregar a fonte. Nenhum resultado ao vivo é exibido.'],
    empty:['No stations passed the quality filters. Rates are not shown.','Nenhuma estação passou nos filtros de qualidade. As taxas não são exibidas.'],
    future:['Source time is ahead of this browser’s clock. Freshness is unverified.','O horário da fonte está à frente do relógio do navegador. Não foi possível confirmar a atualidade.']
  };
  function render(){
    const pt=document.documentElement.lang.startsWith('pt'), locale=pt?'pt-BR':'en-US', lang=pt?1:0;
    const n=x=>x.toLocaleString(locale);
    const pc=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1});
    const limit=Number(control.value), age=snapshot?Date.now()/1000-snapshot.ts:0;
    $('live-threshold-out').textContent=n(limit);
    control.setAttribute('aria-valuetext',String(limit));
    const key=failed?(snapshot?'failed':'unavailable'):!snapshot?'loading':age < -120?'future':age>300?'stale':!snapshot.clean.length?'empty':'fresh';
    $('live-status').textContent=statusText[key][lang];
    $('live-status').dataset.flag=key==='fresh'||key==='loading'?'ok':'warning';
    $('live-panel').hidden=!snapshot;
    if(!snapshot)return;
    const result=summarize(snapshot.clean,limit);
    $('live-n').textContent=n(result.n);
    $('live-pickup').textContent=result.n?pc.format(result.pickup/result.n):'—';
    $('live-return').textContent=result.n?pc.format(result.returns/result.n):'—';
    $('live-time').textContent=new Intl.DateTimeFormat(locale,{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'medium'}).format(new Date(snapshot.ts*1000))+' (New York)';
    $('live-inactive').textContent=n(snapshot.inactive);
    $('live-excluded').textContent=n(snapshot.excluded);
    $('live-summary').textContent=!result.n?statusText.empty[lang]:pt?
      n(result.pickup)+' estações têm até '+n(limit)+' bikes disponíveis e '+n(result.returns)+' têm até '+n(limit)+' vagas. Em '+n(result.both)+(result.both===1?' estação, as duas métricas estão baixas.':' estações, as duas métricas estão baixas.'):
      n(result.pickup)+' stations have '+n(limit)+' or fewer bikes and '+n(result.returns)+' have '+n(limit)+' or fewer docks. Both metrics are low at '+n(result.both)+(result.both===1?' station.':' stations.');
    const color=['#91f5d1','#ffcb6e','#ff85a0'];
    const plot=[[],[],[]];
    let plotted=0;
    for(const s of snapshot.clean){
      const pos=locations.get(s.id);
      if(!pos)continue;
      const x=22+(pos.lon+74.1)*1050, y=18+(40.89-pos.lat)*1500;
      if(x<8||x>472||y<8||y>412)continue;
      const severity=Number(s.bikes<=limit)+Number(s.docks<=limit);
      plot[severity].push('M'+x.toFixed(1)+' '+y.toFixed(1)+'h.1');
      plotted++;
    }
    $('live-plotted').textContent=n(plotted)+' / '+n(result.n);
    $('live-map').innerHTML=plot.map((pieces,i)=>'<path d="'+pieces.join(' ')+'" fill="none" stroke="'+color[i]+'" stroke-width="'+(2.4+i*.7)+'" opacity="'+(.6+i*.18)+'" stroke-linecap="round"/>').join('');
  }
  async function fetchFeed(name){
    const response=await fetch(base+name+'.json',{cache:'no-cache',signal:AbortSignal.timeout(10000),credentials:'omit'});
    if(!response.ok)throw Error('GBFS request failed');
    return await response.json();
  }
  async function run(){
    if(busy||document.hidden)return;
    busy=true;lastAttempt=Date.now();refresh.disabled=true;
    const [status,info]=await Promise.allSettled([fetchFeed('station_status'),locations.size?Promise.resolve(null):fetchFeed('station_information')]);
    try{
      if(status.status!=='fulfilled')throw Error('GBFS unavailable');
      const next=normalize(status.value);
      if(snapshot&&next.ts<snapshot.ts)throw Error('GBFS time regressed');
      snapshot=next;failed=false;
    } catch {failed=true;}
    if(info.status==='fulfilled'&&Array.isArray(info.value?.data?.stations)){
      locations=new Map(info.value.data.stations
        .filter(row=>typeof row?.station_id==='string'&&Number.isFinite(row.lon)&&Number.isFinite(row.lat))
        .map(row=>[row.station_id,{lon:row.lon,lat:row.lat}]));
    }
    busy=false;refresh.disabled=false;render();
  }
  control.addEventListener('input',render);
  refresh.addEventListener('click',run);
  document.addEventListener('portfolio-language',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();if(Date.now()-lastAttempt>=60000)run();}});
  setInterval(run,60000);
  render();run();
})();
