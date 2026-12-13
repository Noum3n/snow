const row={hourly:{time:['2026-12-13T07:00','2026-12-11T07:00'],snow_depth:[0.48,0.3]}};
const meas={errors:{PL:null,SK:'URLError',CZ:null},near:[[0,0.8,9,0],null,[1,30.2,-500,1]],
 stations:[{id:'PL12650',c:'PL',name:'Kasprowy Wierch',elev:1989,depth:55,at:'2026-12-13T06:00Z'},
           {id:'CZ11787',c:'CZ',name:'Lysá hora',elev:1322,depth:39,at:'2026-12-11T06:00:00Z'}]};
let r=measuredFor(meas,0,row,'2026-12-13');
if(r.state!=='ok'||r.here!==48||r.age!==0||r.far)throw Error('near station '+JSON.stringify(r));
r=measuredFor(meas,2,row,'2026-12-13');
if(!r.far||r.age!==2||r.here!==30||r.hereDay!=='2026-12-11')throw Error('far, old, model on measurement day '+JSON.stringify(r));
r=measuredFor(meas,1,row,'2026-12-13');
if(r.state!=='none'||r.errors.SK!=='URLError')throw Error('no station');
if(measuredFor(undefined,0,row,'2026-12-13').state!=='old')throw Error('data without measurements');
if(measuredFor(meas,0,undefined,'2026-12-13').here!==null)throw Error('no model is not zero');
