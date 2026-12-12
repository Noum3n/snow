// Runs the pure functions from public/app.js against tests/*.js without a browser.
// Usage: node tests/run_js.js
const fs=require('fs'),path=require('path');
const app=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const pure=app.slice(app.indexOf('function metrics('),app.indexOf('function avalancheBox('));
for(const t of ['metrics.js','avalanche.js']){
 new Function("const tz='Europe/Warsaw';"+pure+fs.readFileSync(path.join(__dirname,t),'utf8'))();
 console.log('OK',t);
}
