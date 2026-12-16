// Regression reproducer for Chromium 521080746 / Node #66916.
const canary='{"\\r":1,"\\f":2}';
const trigger='{"\\r":3,"\\\\":4}';
const codes=o=>Object.keys(o).map(k=>k.charCodeAt(0));
const before=codes(JSON.parse(canary));
JSON.parse(trigger);
const after=codes(JSON.parse(canary));
console.log(JSON.stringify({node:process.version,v8:process.versions.v8,before,after,affected:after[1]!==12}));
