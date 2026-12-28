// Runs the pure functions from public/app.js against tests/*.js without a browser.
// Usage: node tests/run_js.js
const fs=require('fs'),path=require('path');
const app=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const pure=app.slice(app.indexOf('const LOW_SNOW='),app.indexOf('function avalancheBox('));
for(const t of ['metrics.js','avalanche.js','measured.js','levels.js','resorts.js']){
 new Function("const tz='Europe/Warsaw',T=s=>s,LOC='pl-PL',LANG='pl';"+pure+fs.readFileSync(path.join(__dirname,t),'utf8'))();
 console.log('OK',t);
}
// View helpers (ranking pairs, colour levels, number format) used by the three tabs.
const views=app.slice(app.indexOf('const PAL='),app.indexOf('function avChip('));
new Function("const T=s=>s,LANG='pl';const f1=x=>x.toFixed(1).replace('.',',');"+views+fs.readFileSync(path.join(__dirname,'views.js'),'utf8'))();
console.log('OK views.js');
