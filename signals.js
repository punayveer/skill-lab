'use strict'
// Structured log adapters only project fields needed for diagnosis.
function parseLine(line){
  if(line.trimStart().startsWith('{')){
    try{
      const obj=JSON.parse(line)
      const field=(...keys)=>keys.map(k=>obj[k]).find(v=>typeof v==='string'||typeof v==='number')
      const date=field('timestamp','time','@timestamp','ts')
      const epoch=Number(date)
      const stamp=Number.isFinite(epoch)&&epoch>0&&epoch<1e14?
        new Date(epoch<1e11?epoch*1000:epoch).toISOString():String(date||'')
      const parts=[stamp,field('level','severity','levelname'),field('message','msg','error')]
      for(const [key,value] of Object.entries({
        service:field('service','service.name','app'),upstream:field('upstream','target','dependency'),
        status:field('status','status_code'),trace_id:field('trace_id','request_id','traceId')
      }))if(value!==undefined)parts.push(key+'='+value)
      const stack=field('stack','traceback')
      if(parts.slice(1).some(Boolean)||stack)return {line:parts.filter(Boolean).join(' ').replace(/[\r\n]/g,' '),stack}
    }catch{/* Malformed JSON remains searchable as plain text. */}
  }
  return {line}
}
function endpoints(message){
  const from=message.match(/\b(?:service|app|source)=([a-z][\w.-]{0,47})\b/i)?.[1]
  const to=message.match(/\b(?:target|upstream|dependency)[=:]\s*["']?(?:https?:\/\/)?([a-z][\w.-]{0,47})\b/i)?.[1]
  return {from:from?.toLowerCase(),to:to?.toLowerCase()}
}
function correlate(records){
  const links=new Map(), traces=new Map(), services=new Set()
  function link(from,to,id,kind,previous){
    if(!from||!to||from===to)return
    const key=[from,to,kind].join('|')
    if(!links.has(key))links.set(key,{from,to,kind,count:0,ids:[...new Set([previous,id].filter(Boolean))]})
    links.get(key).count++
  }
  const ordered=records.slice().sort((a,b)=>(a.time||'z').localeCompare(b.time||'z'))
  for(const row of ordered){
    const {from,to}=endpoints(row.text)
    if(!from)continue
    row.service=from
    services.add(from)
    if(to)link(from,to,row.id,'declared')
    const trace=row.text.match(/\b(?:trace|request)[_-]?id=([\w-]{3,80})\b/i)?.[1]
    if(!trace||!row.time)continue
    const prior=traces.get(trace)
    const ms=Date.parse(row.time)
    if(prior&&ms-prior.ms<=30000&&ms>prior.ms)link(prior.from,from,row.id,'inferred',prior.id)
    traces.set(trace,{from,ms,id:row.id})
  }
  const affected=new Set(records.filter(r=>r.service&&['critical','error'].includes(r.level)).map(r=>r.service))
  return {links:[...links.values()].sort((a,b)=>b.count-a.count).slice(0,16),
    services:[...services].slice(0,100),impact:{affected:[...affected].slice(0,20),count:affected.size},
    anomalies:detect(ordered)}
}
// Compare a trailing 30s count to six earlier non-overlapping 30s counts.
// Evaluate every ten seconds. Skip large idle intervals by visiting only occupied ticks.
function detect(ordered){
  const dated=ordered.filter(r=>r.time)
  if(!dated.length)return []
  const ticks=new Map()
  for(const r of dated){
    if(!['error','critical'].includes(r.level))continue
    const t=Math.floor(Date.parse(r.time)/10000)
    ticks.set(t,(ticks.get(t)||0)+1)
  }
  const count=t=>(ticks.get(t)||0)+(ticks.get(t-1)||0)+(ticks.get(t-2)||0)
  const start=Math.floor(Date.parse(dated[0].time)/10000)
  const found=[]
  for(const t of ticks.keys()){
    if(t-start<20)continue
    const baseline=Array.from({length:6},(_,i)=>count(t-3*(i+1)))
    const mean=baseline.reduce((a,b)=>a+b,0)/6
    const sd=Math.sqrt(baseline.reduce((a,b)=>a+(b-mean)**2,0)/6)
    const n=count(t),limit=Math.max(5,mean+3*Math.max(1,sd))
    if(n<=limit)continue
    const event={start:(t-2)*10000,end:(t+1)*10000,count:n,mean,limit}
    const prior=found.at(-1)
    if(prior&&prior.end>event.start){
      if(n>prior.count)found[found.length-1]=event
    }else found.push(event)
  }
  return found.sort((a,b)=>b.count-a.count).slice(0,12)
}
module.exports={parseLine,correlate}
