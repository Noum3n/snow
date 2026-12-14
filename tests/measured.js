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
const L=[['Jasna Low Tatras','SK',48.9512,19.58948,1473,'x','https://www.jasna.sk/','Zjazdowe',null,1],
 ['Chopok • Niżne Tatry','SK',48.9447,19.5902,1900,'x','https://www.laviny.sk/','Skitury','SK-05',1],
 ['Alpalouka','CZ',49.15618,13.23178,918,'x','https://openskimap.org/?obj=1','Zjazdowe',null,1]];
let k=placeLinks(L,1).map(l=>l.k).join();
if(k!=='near,cams'||placeLinks(L,1)[0].url!=='https://www.jasna.sk/')throw Error('tour gets nearest resort '+k);
if(placeLinks(L,0).map(l=>l.k).join()!=='site,cams')throw Error('resort site');
if(placeLinks(L,2).map(l=>l.k).join()!=='map,search,cams')throw Error('openskimap only');
