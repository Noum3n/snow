const date='2026-12-19';
const hours=Array.from({length:48},(_,i)=>new Date(Date.UTC(2026,11,18,i)).toISOString().slice(0,16));
const h={time:hours};
for(const key of ['snowfall','snow_depth','temperature_2m','wind_speed_10m','visibility','wind_gusts_10m']) h[key]=hours.map(()=>0);
const run=()=>metrics({hourly:h},date,true);
if(run().depth!==0)throw Error('zero');
h.snow_depth[33]=0.56; h.snowfall.fill(1); h.wind_gusts_10m[39]=72;
const m=run();
if(Math.round(m.depth)!==56||m.fresh!==24||m.gust!==72)throw Error('units');
h.snowfall[10]=null;
if(run()!==null)throw Error('missing');
if(metrics({hourly:h},'2026-12-20',false)!==null)throw Error('date');
h.snowfall.fill(0);
if(run().score>=m.score)throw Error('score');
function sample(fresh,depth,gust,temperature=-3){
 h.snowfall.fill(0); h.snowfall[33]=fresh; h.snow_depth[33]=depth/100;
 h.temperature_2m[33]=temperature; h.wind_gusts_10m.fill(gust);
 h.wind_speed_10m.fill(15); h.visibility.fill(8000);
 return metrics({hourly:h},date,false).score;
}
if(sample(8.3,37,25)<=sample(1.1,15,78))throw Error('resort ordering');
if(sample(8.3,37,25)<=sample(8.3,37,78))throw Error('gusts');
if(sample(100,300,0)>100)throw Error('normalization');
