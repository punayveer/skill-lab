const stamp = /\d{4}[-/]\d\d[-/]\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?|\d\d\/[A-Za-z]{3}\/\d{4}:\d\d:\d\d:\d\d(?: [+-]\d{4})?/
function timestamp(s){
  if(!s) return null
  const iso=s.includes('/') && s[2]==='/' ? s.replace(/^(\d+)\/(\w+)\/(\d+):/,'$1 $2 $3 ') :
    s.replaceAll('/','-').replace(' ','T').replace(',','.')
  const ms=Date.parse(iso+(/Z$|[+-]\d\d:?\d\d$/.test(iso)?'':'Z'))
  return Number.isFinite(ms)?new Date(ms).toISOString():null
}
function redact(s){
  return s.replace(/(?:authorization|cookie)["']?\s*[:=].*/ig,'[private header]')
    .replace(/(\/\/)[^\s/@]+:[^\s/@]*@/g,'$1[hidden]@')
    .replace(/((?:password|passwd|pwd|secret|api[ _-]?key|token|session[_-]?id|access[_-]?key)["']?\s*[:=]\s*)(?:(?:Bearer|Basic)\s+\S+|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|[^\s,;&]+)/ig,'$1[hidden]')
    .replace(/\b(?:Bearer|Basic)\s+\S+|sk-[\w-]+|gh[pousr]_\w+|github_pat_\w+|AKIA[A-Z0-9]{16}|eyJ[\w-]+\.[\w-]+\.[\w-]+|[\w.+-]{1,254}@[\w.-]+|\b(?:\d{1,3}\.){3}\d{1,3}\b/ig,'[hidden]')
}
function severity(text){
  const code=Number(text.match(/(?:HTTP(?:\/[\d.]+)?["']?|status(?:_code)?|response|checkout)(?:\s*[:=]\s*|\s+)([45]\d\d)\b/i)?.[1])
  if(/\b(fatal|critical|panic|emerg|oomkilled|out of memory|no space left)\b/i.test(text))return 'critical'
  if(code>=500||/\b(error|err|exception|failed|timeout|refused|ECONNREFUSED|traceback|timed out|disk full)\b|\w+(Error|Exception):/i.test(text))return 'error'
  if(code>=400||/\b(warn(?:ing)?|retry|pool exhausted|too many connections)\b/i.test(text))return 'warning'
  return 'info'
}
function normalize(s){
  return s.replace(/\*\d+/g,'*#').replace(/\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/ig,'#')
    .replace(/\b((?:request|trace|user)[_-]?id)[=:]\s*[\w-]+/ig,'$1=#')
    .replace(/\b\d+\b/g,n=>/^[1-5]\d\d$/.test(n)?n:'#').replace(/\s+/g,' ').trim()
}
function condense(raw,top=10){
  if(typeof raw!=='string'||!raw.trim()||raw.includes('\0')||Buffer.byteLength(raw)>1048576) throw Error('Use non-empty text up to 1 MiB.')
  if(/-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(raw))throw Error('Remove private key blocks before analysis.')
  if(!Number.isInteger(top)||top<1||top>30) throw Error('Choose 1–30 patterns.')
  const lines=raw.split(/\r?\n/)
  if(lines.length>50000) throw Error('Maximum 50,000 lines.')
  const groups=new Map(), records=[]
  const levels={critical:0,error:0,warning:0,info:0}
  let events=0, errors=0, current
  function flush(){
    if(!current) return
    const {time,msg,trace}=current
    const text=msg+' '+trace
    const level=severity(text)
    levels[level]++
    events++
    if(['critical','error'].includes(level)) errors++
    const key=level+normalize(text)
    let g=groups.get(key)
    if(!g){
      g={id:groups.size+1,level,message:msg.slice(0,240),count:0,first:time,last:time}
      if(trace) g.trace=trace.slice(-450)
      groups.set(key,g)
    }
    g.count++
    records.push({id:g.id,time,level,text:text.trim()})
    if(time && (!g.first||time<g.first)) g.first=time
    if(time && (!g.last||time>g.last)) g.last=time
  }
  for(const line of lines){
    if(line.length>8192) throw Error('Maximum 8192 characters per line.')
    if(!line.trim()) continue
    const match=line.match(stamp)?.[0]
    if(current&&!match&&(/^\s+|^Caused by:/.test(line)||(/^Traceback/.test(line)&&!current.trace&&/error|failed/i.test(current.msg))||
       (/^\w+(Error|Exception):/.test(line)&&/Traceback/.test(current.msg+current.trace)))){
      current.trace=(current.trace+'\n'+redact(line)).slice(-2048)
      continue
    }
    flush()
    current={time:timestamp(match),msg:redact(line).replace(match||'', '').replace(/\[\]/,'').trim()||'(empty event)',trace:''}
  }
  flush()
  const patterns=[...groups.values()].sort((a,b)=>b.count-a.count).slice(0,top)
  const tokens=s=>Math.ceil(s.length/4)
  const rawTokens=tokens(raw), compact=tokens(JSON.stringify(patterns))
  return {lines:lines.length,events,errors,levels,records,unique:groups.size,patterns,raw:rawTokens,compact,
    ratio:rawTokens/compact,savings:100*(1-compact/rawTokens)}
}
const rules=[
 [/pool.*(exhaust|limit|full)|too many connections/i,'Database connection pool exhausted','Compare active connections with the pool limit and check for unreleased sessions.'],
 [/KeyError:/i,'Missing dictionary key','Compare the failing field with the incoming payload and schema.'],
 [/connection refused|ECONNREFUSED/i,'Upstream connection refused','Verify the upstream process is listening on the configured host and port.'],
 [/no space left|disk full/i,'Disk capacity exhausted','Check free disk space and inode usage.'],
 [/out of memory|oomkill/i,'Memory exhaustion','Compare peak memory with container limits.'],
 [/(db|database|sql).*(timeout|timed out)/i,'Database latency or contention','Inspect slow queries and lock waits during the timeout window.','medium'],
 [/upstream timed out|\b504\b/i,'Upstream latency','Compare upstream response times with gateway timeout settings.','medium'],
 [/\b50[23]\b/i,'Backend unavailable','Review backend health checks and proxy routing.','medium'],
 [/\b500\b/i,'Application request failure','Correlate failed requests with application exceptions.','medium']
]
const confidenceGuide={
  high:'A specific failure signature directly supports this mechanism. Its underlying trigger still needs investigation.',
  medium:'A symptom fits this explanation, but multiple causes could produce it.',
  low:'The available evidence is insufficient to isolate a cause.'
}
function local(patterns){
  const timeline=patterns.map(g=>({id:g.id,event:g.message}))
  const hypotheses=[],steps=[]
  for(const [re,cause,step,confidence='high'] of rules){
    const g=patterns.find(p=>p.level!=='info'&&re.test(normalize(p.message+' '+(p.trace||''))))
    if(g){
      hypotheses.push({id:g.id,cause,confidence})
      steps.push(step)
    }
    if(steps.length===3) break
  }
  const suspect=patterns.find(p=>p.level!=='info')
  if(!steps.length&&suspect) hypotheses.push({id:suspect.id,cause:'Cause unclear from available evidence',confidence:'low'})
  steps.push('Compare the first affected event with recent deployments and service metrics.')
  return {timeline,hypotheses,steps}
}
function explain(report,patterns){
  const evidence=x=>patterns.find(g=>g.id===x.id)
  report.timeline.sort((a,b)=>(evidence(a).first||'z').localeCompare(evidence(b).first||'z'))
  report.hypotheses=report.hypotheses.map(h=>{
    const g=evidence(h)
    return {...h,severity:g.level,evidence:g.trace?.trim().split('\n').pop()||g.message,
      rationale:confidenceGuide[h.confidence]}
  })
  return report
}
function lookup(question,patterns){
  const {hypotheses,steps}=local(patterns)
  const cite=g=>'P'+g.id+' · '+g.count+'× '+g.message
  if(/next|check|debug|fix|steps/i.test(question))return steps.join('\n')
  if(/when|first|start|time\b/i.test(question)){
    const g=patterns.filter(g=>g.first&&g.level!=='info').sort((a,b)=>a.first.localeCompare(b.first))[0]
    return g?'First selected warning or failure at '+g.first+' — '+cite(g):'No dated warning or failure in the selected groups.'
  }
  if(/cause|why|wrong/i.test(question))return hypotheses.map(h=>h.cause+' ('+h.confidence+') — '+cite(patterns.find(g=>g.id===h.id))).join('\n')||'No failure signature detected.'
  if(/frequent|common|repeat|most/i.test(question))return cite(patterns[0])
  const words=question.toLowerCase().split(/\W+/).filter(w=>w.length>=3&&!['the','and','what','which','show','are','how'].includes(w))
  const hits=patterns.filter(g=>words.some(w=>(g.message+' '+(g.trace||'')).toLowerCase().includes(w)))
  return hits.slice(0,4).map(cite).join('\n')||'No keyword match. Local lookup supports cause, first failure, frequent pattern and next steps.'
}
module.exports={condense,local,redact,lookup,explain,confidenceGuide}
