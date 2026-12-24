(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.OPT=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const dominates=(a,b)=>a.every((v,i)=>v<=b[i])&&a.some((v,i)=>v<b[i]);
  const frontier=(points)=>points.filter((p,i)=>!points.some((q,j)=>i!==j&&dominates(q.xy,p.xy)));
  const hypervolume=(pts,ref=[10,10])=>{
    const f=frontier(pts.filter(p=>p.xy.every((v,i)=>v<=ref[i]))).sort((a,b)=>a.xy[0]-b.xy[0]);
    let h=0,prev=ref[1];for(const p of f){if(p.xy[1]<prev){h+=(ref[0]-p.xy[0])*(prev-p.xy[1]);prev=p.xy[1];}}return h;
  };
  const gd=(a,b)=>a.reduce((s,p)=>s+Math.min(...b.map(q=>Math.hypot(...p.xy.map((v,i)=>v-q.xy[i])))),0)/a.length;
  const epsilon=(a,b)=>Math.max(...b.map(q=>Math.min(...a.map(p=>Math.max(...p.xy.map((v,i)=>v-q.xy[i]))))));
  const best=(pts,w)=>pts.reduce((a,b)=>!a||w*b.xy[0]+(1-w)*b.xy[1]<w*a.xy[0]+(1-w)*a.xy[1]?b:a,null);
  return {dominates,frontier,hypervolume,gd,epsilon,best};
});
