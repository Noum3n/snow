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
// Ranking rules 18.12.2026: weights and limits that multiply the whole score.
function full(tour,{fresh=20,depth=120,gust=0,vis=10000,temperature=-4}={}){
 h.snowfall.fill(0); h.snowfall[33]=fresh; h.snow_depth[33]=depth/100;
 h.temperature_2m[33]=temperature; h.wind_gusts_10m.fill(gust);
 h.wind_speed_10m.fill(40); h.visibility.fill(vis);
 return metrics({hourly:h},date,tour);
}
const near=(a,b)=>Math.abs(a-b)<1e-9;
if(!near(full(true).score,100)||!near(full(false).score,100))throw Error('max');
if(full(true).weights.join()!=='40,30,10,10,10'||full(false).weights.join()!=='15,20,20,20,25')throw Error('weights');
if(!near(full(true,{fresh:0}).score,60)||!near(full(false,{fresh:0}).score,85))throw Error('fresh weight');
if(!near(full(true,{depth:29}).score,0.6*(70+30*29/120)))throw Error('tour below 30');
if(!near(full(true,{depth:14}).score,0.2*(70+30*14/120)))throw Error('tour below 15');
if(!near(full(true,{depth:30}).score,70+30*30/120))throw Error('tour at 30');
// Resorts 19.12.2026: limit from ×0.2 at 0 cm to ×1 at 20 cm.
if(!near(full(false,{depth:0}).score,0.2*80))throw Error('resort no snow');
if(!near(full(false,{depth:10}).score,0.6*(80+20*10/120))||!full(false,{depth:19}).lowSnow||full(false,{depth:20}).lowSnow)throw Error('resort low snow');
if(!near(full(false,{depth:20}).score,80+20*20/120))throw Error('resort at 20');
{const g=full(false,{fresh:0,vis:10000,gust:0,depth:0});if(g.score>20)throw Error('no snow above 20');}
if(full(true,{depth:5}).lowSnow)throw Error('low snow note only for resorts');
if(!near(full(true,{gust:61}).score,0.6*(90+10*(1-61/90))))throw Error('gust 60');
if(!near(full(true,{gust:81}).score,0.2*(90+10*(1-81/90))))throw Error('gust 80');
if(!near(full(false,{temperature:4}).score,0.7*(75+25*(1-8/14)))||!near(full(true,{temperature:4}).score,90+10*(1-8/14)))throw Error('warm');
const both=full(false,{depth:5,gust:85,temperature:5});
if(!near(both.factor,0.4*0.2*0.7)||both.caps.length!==3)throw Error('limits multiply');
