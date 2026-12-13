// bestPairs: ranks place-and-day pairs, skips missing data and unknown travel time.
const m=s=>({score:s,fresh:0});
const list=[{i:0,unknown:false,ms:[m(40),null,m(70)]},{i:1,unknown:true,ms:[m(99),m(99),m(99)]},{i:2,unknown:false,ms:[null,m(50),null]}];
let r=bestPairs(list,[0,1,2]);
if(r.length!==3||r[0].e.i!==0||r[0].di!==2)throw Error('best pair');
if(r.some(x=>x.e.i===1))throw Error('unknown travel ranked');
if(bestPairs(list,[1]).length!==1)throw Error('single day');
if(bestPairs([{i:0,unknown:false,ms:[null]}],[0]).length!==0)throw Error('missing is not zero');
if(level(0,[0.5,2,5,10])!==0||level(5,[0.5,2,5,10])!==3||level(50,[0.5,2,5,10])!==4)throw Error('level');
if(MET.fresh.fmt(0.3)!=='0'||MET.fresh.fmt(4.44)!=='4,4'||MET.fresh.fmt(15.5)!=='16')throw Error('format');
// driveMinutes: rough estimate from Węgrzce Wielkie, used when the user has not typed a drive time.
const home={lat:50.015,lon:20.111},kuznice=driveMinutes(home,{lat:49.27,lon:19.98}),krkonose=driveMinutes(home,{lat:50.73,lon:15.6});
if(kuznice<90||kuznice>130)throw Error('drive Kuźnice '+kuznice);
if(krkonose<280||krkonose>400)throw Error('drive Krkonoše '+krkonose);
if(driveMinutes(home,home)!==15)throw Error('drive zero distance');
