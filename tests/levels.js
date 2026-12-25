// levelsFor: bottom and top of a resort for one day; no data is never zero.
const p=['x','PL',49,20,1500,'','','Zjazdowe',null,1,[1000,2000]];
const lv={days:['2026-12-25','2026-12-26'],at:{3:[[[2,40,1],null],[[8.5,40,-6],[1,40,-6]]]}};
const r=levelsFor(lv,p,3,'2026-12-25');
if(r.low.fresh!==2||r.low.elev!==1000||r.high.fresh!==8.5||r.high.elev!==2000||r.high.temp!==-6)throw Error('values');
if(levelsFor(lv,p,3,'2026-12-26')!==null)throw Error('missing bottom');
if(levelsFor(lv,p,3,'2026-12-27')!==null||levelsFor(lv,p,4,'2026-12-25')!==null)throw Error('no day or place');
if(levelsFor(undefined,p,3,'2026-12-25')!==null||levelsFor(lv,p.slice(0,10),3,'2026-12-25')!==null)throw Error('old data');
