'use strict'
const fs=require('node:fs')
const {condense,local}=require('./analysis')
const {correlate}=require('./signals')
const expected={database:'pool exhausted',nginx:'connection refused',python:'dictionary key',worker:'dictionary key',
  gateway:'Upstream latency',replica:'Disk capacity',auth:'Expired authentication',outage:'No healthy backend'}
const fixtures=[]
let raw=0,compact=0
for(const [name,answer] of Object.entries(expected)){
  const input=fs.readFileSync('samples/'+name+'.log','utf8')
  const s=condense(input)
  const full=local(s.records.map(r=>({id:r.id,level:r.level,message:r.text}))).hypotheses[0]?.cause
  const grouped=local(s.patterns).hypotheses[0]?.cause
  fixtures.push({name,events:s.events,patterns:s.unique,raw:s.raw,compact:s.compact,full,grouped,
    fullMatch:!!full?.includes(answer),groupedMatch:!!grouped?.includes(answer)})
  raw+=s.raw
  compact+=s.compact
}
const performanceRuns=[]
const base=fs.readFileSync('samples/outage.log','utf8').split('\n')
for(const n of [100,1000,10000,40000]){
  const input=Array.from({length:n},(_,i)=>base[i%base.length]).join('\n')
  const elapsed=[]
  for(let trial=0;trial<6;trial++){
    const start=performance.now()
    const s=condense(input,10,true)
    correlate(s.records)
    local(s.patterns)
    if(trial)elapsed.push(performance.now()-start)
  }
  elapsed.sort((a,b)=>a-b)
  performanceRuns.push({events:n,bytes:Buffer.byteLength(input),medianMs:+elapsed[2].toFixed(2),
    eventsPerSecond:Math.round(n*1000/elapsed[2]),processRSSMiB:+(process.memoryUsage().rss/1048576).toFixed(1)})
}
const report={node:process.version,platform:process.platform,rawEstimate:raw,compactEstimate:compact,
  estimatedReduction:+(100*(1-compact/raw)).toFixed(2),fixtures,performanceRuns}
fs.writeFileSync('docs/benchmark.json',JSON.stringify(report,null,2)+'\n')
console.table(fixtures)
console.table(performanceRuns)
console.log(raw,compact,report.estimatedReduction)
