'use strict'
const $=id=>document.getElementById(id)
const format=n=>n.toLocaleString('en-US')
const time=t=>t?t.slice(0,19).replace('T',' '):'No timestamp'
const clock=t=>t?t.slice(11,19):'—'
const pct=n=>n.toFixed(1)+'%'
const editor=$('editor'), logs=$('logs'), sample=$('sample')
let report,submitted,selected,revision=0,groupLimit=20
const session=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
function add(parent,tag,text='',cls=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=cls
  parent.append(el)
  return el
}
function svg(parent,tag,attrs,text=''){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
  el.textContent=text
  parent.append(el)
  return el
}
function empty(id){
  const el=$(id)
  el.replaceChildren()
  return el
}
function interactive(el,label,click,hover){
  el.setAttribute('tabindex',0)
  el.setAttribute('role','button')
  el.setAttribute('aria-label',label)
  svg(el,'title',{},label)
  el.onclick=click
  el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();click()}}
  el.onfocus=el.onmouseenter=hover||null
}
function theme(dark){
  document.documentElement.classList.toggle('dark',dark)
  $('theme').textContent=dark?'☀':'☾'
}
theme(localStorage.getItem('theme')==='dark')
$('theme').onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark')
  theme(dark)
  localStorage.setItem('theme',dark?'dark':'light')
}
function metric(label,value,note,path){
  const card=add($('metrics'),'div','','metric')
  add(card,'span',label,'meta')
  const icon=svg(card,'svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})
  svg(icon,'path',{d:path})
  add(card,'b',value)
  add(card,'div',note,'meta')
}
function drawMetrics(r){
  empty('metrics')
  metric('Total events',format(r.events),format(r.lines)+' input lines','M3 12h5l3-9 4 18 3-9h3')
  metric('Errors & critical',format(r.errors),pct(100*r.errors/r.events)+' of events','M12 3 2 21h20L12 3zm0 6v5m0 3v.2')
  metric('Unique patterns',format(r.unique),r.patterns.length+' in report','M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5')
  metric('Est. token savings',pct(r.savings),format(r.raw)+' → '+format(r.compact)+' · '+r.ratio.toFixed(2)+'×','M4 4l6 6M4 10h6V4M20 20l-6-6m0 6v-6h6')
}
function filter({level='',id,bucket,service=''}={}){
  selected={id,bucket}
  $('service').value=service
  $('traces').checked=false
  $('level').value=level
  $('search').value=''
  groupLimit=20
  explore()
}
function jump(options){
  filter(options)
  $('evidence').scrollIntoView()
  $('groups').querySelector('details')?.setAttribute('open','')
}
function severity(r){
  const parent=empty('severity')
  const ring=svg(parent,'svg',{viewBox:'0 0 140 140','aria-label':'Severity distribution'})
  const keys=add(parent,'div','','keys')
  let offset=0
  for(const [level,count] of Object.entries(r.levels)){
    const key=add(keys,'button','','key')
    add(key,'i','','dot '+level)
    add(key,'span',level)
    add(key,'b',format(count))
    key.onclick=()=>jump({level})
    key.title=pct(count/r.events*100)+' · Filter '+level
    if(!count)continue
    const size=100*count/r.events
    const arc=svg(ring,'circle',{cx:70,cy:70,r:58,fill:'none',stroke:'var(--'+level+')','stroke-width':12,
      transform:'rotate(-90 70 70)',pathLength:100,'stroke-dasharray':size+' '+(100-size),'stroke-dashoffset':-offset})
    interactive(arc,level+' · '+count+' · '+pct(size),key.onclick)
    offset+=size
  }
  svg(ring,'text',{x:70,y:73,'text-anchor':'middle','font-size':22,'font-weight':650,fill:'var(--ink)'},format(r.events))
  svg(ring,'text',{x:70,y:89,'text-anchor':'middle','font-size':10,fill:'var(--sub)'},'events')
}
function frequency(r){
  const parent=empty('frequency')
  const dates=r.records.filter(x=>x.time).map(x=>Date.parse(x.time))
  const missed=r.records.filter(x=>!x.time&&['critical','error'].includes(x.level)).length
  $('bucket').textContent=''
  $('range').textContent=''
  $('readout').textContent=''
  if(!dates.length){add(parent,'p','No recognized timestamps. Use ISO or Nginx dates to chart frequency.');return}
  const lo=Math.min(...dates),hi=Math.max(...dates)
  const iso=n=>new Date(n).toISOString()
  $('range').textContent=time(iso(lo))+' – '+(iso(lo).slice(0,10)===iso(hi).slice(0,10)?clock:time)(iso(hi))+' UTC'
  const width=Math.max(1,Math.ceil((hi-lo+1)/24000))*1000
  const bins=Array.from({length:1+Math.floor((hi-lo)/width)},(_,i)=>({start:lo+i*width,end:lo+(i+1)*width,count:0}))
  for(const rec of r.records)if(rec.time&&['critical','error'].includes(rec.level))bins[Math.floor((Date.parse(rec.time)-lo)/width)].count++
  $('bucket').textContent='Errors + critical / '+format(width/1000)+'s'
  const chart=svg(parent,'svg',{viewBox:'0 0 600 180',preserveAspectRatio:'none','aria-label':'Error frequency in UTC'})
  const max=Math.max(3,Math.ceil(Math.max(...bins.map(b=>b.count))/3)*3)
  const dx=552/bins.length
  const x=i=>32+(i+.5)*dx
  const y=v=>146-132*v/max
  for(let i=0;i<=3;i++){
    const v=max*i/3
    svg(chart,'line',{x1:30,x2:590,y1:y(v),y2:y(v)})
    svg(chart,'text',{x:25,y:y(v)+4,'text-anchor':'end'},v)
  }
  const gradient=svg(svg(chart,'defs',{}),'linearGradient',{id:'shade',x1:'0%',y1:'0%',x2:'0%',y2:'100%'})
  for(const [offset,a] of [[0,.25],[1,.02]])svg(gradient,'stop',{offset,'stop-color':'var(--accent)','stop-opacity':a})
  const line=bins.map((b,i)=>(i?'L':'M')+x(i)+' '+y(b.count)).join(' ')
  for(const burst of r.anomalies){
    const left=Math.max(32,32+(burst.start-lo)*dx/width)
    const right=Math.min(584,32+(burst.end-lo)*dx/width)
    svg(chart,'rect',{x:left,y:8,width:right-left,height:138,fill:'var(--warning)',opacity:0.16})
  }
  svg(chart,'path',{d:line+' V146 H'+x(0)+' Z',fill:'url(#shade)'})
  svg(chart,'path',{d:line,stroke:'var(--accent)','stroke-width':2.6,'stroke-linejoin':'round',fill:'none'})
  bins.forEach((b,i)=>{
    if(i%Math.ceil(bins.length/5)===0)svg(chart,'text',{x:Math.min(562,Math.max(35,x(i))),y:171,'text-anchor':'middle'},hi-lo>=86400000?iso(b.start).slice(5,16):clock(iso(b.start)))
    svg(chart,'circle',{cx:x(i),cy:y(b.count),r:3.3,fill:'var(--accent)',stroke:'var(--panel)'})
    const hit=svg(chart,'rect',{class:'hit',x:x(i)-dx/2,y:0,width:dx,height:151})
    const label=time(iso(b.start))+' UTC · '+b.count+' errors in '+width/1000+'s'
    interactive(hit,label,()=>jump({bucket:b}),()=>$('readout').textContent=label)
  })
  const hint=(r.anomalies.length?'Amber marks unusual windows. ':'')+'Select an interval to inspect errors.'+(missed?' '+missed+' undated errors excluded.':'')
  $('readout').textContent=hint
  chart.onmouseleave=()=>$('readout').textContent=hint
}
function insights(r){
  const causes=empty('causes')
  if(!r.hypotheses.length)add(causes,'p','No likely cause identified in these patterns.')
  r.hypotheses.forEach((h,i)=>{
    const card=add(causes,'article','','cause')
    const row=add(card,'div','','row')
    add(row,'span',h.confidence+' confidence','tag')
    add(row,'span',h.severity,h.severity)
    add(card,'h3',(i+1)+'. '+h.cause)
    add(card,'p',h.rationale)
    const btn=add(card,'button','','link')
    add(btn,'pre','P'+h.id+' · '+h.evidence)
    btn.onclick=()=>jump({id:h.id})
  })
  const steps=empty('steps')
  for(const [index,text] of r.steps.entries()){
    const label=add(steps,'label','','step')
    add(label,'input').type='checkbox'
    add(label,'span',(index+1)+'. '+text)
  }
  const events=empty('events')
  for(const e of r.timeline){
    const g=r.patterns.find(p=>p.id===e.id)
    const event=add(events,'div','','event '+g.level)
    add(event,'div',time(g.first)+' · '+g.level+' · ×'+g.count)
    add(event,'button','P'+g.id+' · '+e.event).onclick=()=>jump({id:g.id})
    add(event,'div','Last seen '+time(g.last),'meta')
    if(g.trace){
      const detail=add(event,'details')
      add(detail,'summary','View trace')
      add(detail,'pre',g.trace)
    }
  }
  const bars=empty('bars')
  $('coverage').textContent='Repeated groups in the top '+r.patterns.length+' · select to inspect'
  for(const g of r.patterns.filter(g=>g.count>1)){
    const btn=add(bars,'button','','bar')
    const row=add(btn,'div','','item')
    add(row,'span','P'+g.id+' · '+g.message)
    add(row,'b','×'+format(g.count))
    const bar=add(btn,'progress')
    bar.max=r.patterns[0].count
    bar.value=g.count
    btn.onclick=()=>jump({id:g.id})
  }
  if(!bars.children.length)add(bars,'p','No repeated events in this selection.')
}

function diagnostics(r){
  const service=empty('service')
  add(service,'option','All services').value=''
  for(const name of r.services)add(service,'option',name)
  $('impact').textContent='Observed · '+r.errors+' error or critical events'+(r.impact.count?' across '+r.impact.count+' named service'+(r.impact.count===1?'':'s'):'')+
    (r.rescued.length?' · Protected '+r.rescued.map(id=>'P'+id).join(', '):'')
  const graph=empty('graph')
  if(!r.links.length)add(graph,'p','No linked services found. Try the Checkout service outage sample to inspect a traced request.')
  for(const edge of r.links){
    const row=add(graph,'div','','edge '+edge.kind)
    for(const name of [edge.from,edge.to]){
      if(name===edge.to){
        const arrow=add(row,'button',edge.kind+' ×'+edge.count,'arrow')
        arrow.title='Inspect supporting group P'+edge.ids.at(-1)
        arrow.onclick=()=>jump({id:edge.ids.at(-1)})
      }
      const btn=add(row,'button',name)
      btn.disabled=!r.services.includes(name)
      btn.onclick=()=>jump({service:name})
    }
  }
  if(r.links.length)add(graph,'p','Select a service to filter logs or an arrow for evidence. Shared traces suggest a sequence. Confirm dependencies with tracing.')
  const bursts=empty('bursts')
  if(!r.anomalies.length)add(bursts,'p','No qualifying spike. Detection needs at least 200 seconds of dated observations and a rise above the baseline.')
  for(const b of r.anomalies){
    const btn=add(bursts,'button','','burst')
    const at=ms=>new Date(ms).toISOString()
    add(btn,'b',time(at(b.start))+' – '+clock(at(b.end)))
    add(btn,'div',b.count+' errors · baseline '+b.mean.toFixed(1)+' · threshold '+b.limit.toFixed(1))
    const bar=add(btn,'progress')
    bar.max=r.anomalies[0].count
    bar.value=b.count
    btn.onclick=()=>jump({bucket:b})
  }
  if(r.anomalies.length)add(bursts,'p','Threshold uses six prior windows and three standard deviations with a minimum noise floor. Select a burst to inspect the contributing events.')
  const compare=empty('compare')
  add(compare,'option',r.previous.length?'Compare with previous…':'Analyze another incident to compare').value=''
  compare.disabled=!r.previous.length
  empty('delta')
  r.previous.forEach((s,i)=>add(compare,'option',time(s.generated)+' UTC · '+s.events+' events').value=i)
  compare.onchange=()=>{
    const p=r.previous[compare.value]
    const target=empty('delta')
    if(!p)return
    const change=(a,b)=>((a>b?'+':'')+(a-b))
    target.textContent='Current minus selected · events '+change(r.events,p.events)+' · errors '+change(r.errors,p.errors)+' · critical '+change(r.levels.critical,p.critical)+' · patterns '+change(r.unique,p.groups_count)+' · bursts '+change(r.anomalies.length,p.bursts)
  }
}
function explore(){
  if(!report)return
  const {bucket,id}=selected
  const level=$('level').value,term=$('search').value.toLowerCase().trim()
  const words=term.split(/\s+/).slice(0,12)
  const groups=new Map()
  let total=0
  for(const item of report.records){
    if($('service').value&&item.service!==$('service').value)continue
    if($('traces').checked&&!item.text.includes('\n'))continue
    if(id&&id!==item.id||level&&level!==item.level)continue
    if(bucket&&(!['critical','error'].includes(item.level)||!item.time||Date.parse(item.time)<bucket.start||Date.parse(item.time)>=bucket.end))continue
    if(term){
      const value=('p'+item.id+' '+item.time+' '+item.text).toLowerCase()
      if(!words.every(w=>w.startsWith('-')?!value.includes(w.slice(1)):value.includes(w)))continue
    }
    if(!groups.has(item.id))groups.set(item.id,[])
    groups.get(item.id).push(item)
    total++
  }
  $('matches').textContent=(id?'P'+id+' · ':'')+(bucket?'Error interval from '+time(new Date(bucket.start).toISOString())+' UTC · ':'')+format(total)+(total===1?' event in ':' events in ')+format(groups.size)+(groups.size===1?' group':' groups')+' · masked text'
  const body=empty('groups')
  if(!total)add(body,'p','No matching logs. Reset filters or try a different search.')
  for(const list of [...groups.values()].sort((a,b)=>b.length-a.length).slice(0,groupLimit)){
    const g=list[0],detail=add(body,'details','','group')
    const head=add(detail,'summary')
    add(head,'span','P'+g.id,'tag')
    add(head,'span',g.level,g.level)
    add(head,'span',g.text.split('\n')[0].slice(0,140))
    add(head,'b','×'+format(list.length))
    let limit=0
    function page(){
      const end=Math.min(limit+50,list.length)
      for(;limit<end;limit++){
        const rec=list[limit]
        add(detail,'pre',time(rec.time)+'  '+rec.text)
      }
      if(end<list.length){
        const btn=add(detail,'button','Load more events')
        btn.onclick=()=>{btn.remove();page()}
      }
    }
    detail.ontoggle=()=>{if(detail.open&&!limit)page()}
  }
  $('more').hidden=groups.size<=groupLimit
}
$('more').onclick=()=>{groupLimit+=20;explore()}
$('search').oninput=$('level').onchange=$('service').onchange=$('traces').onchange=()=>{groupLimit=20;explore()}
$('reset').onclick=()=>filter()
function draw(r,name){
  report=r
  $('mode').textContent=r.mode
  $('source').textContent=name+' · '+r.processingMs.toFixed(2)+' ms server time'
  $('engine').textContent=submitted.ai?$('provider').textContent+' requested · fallback available':'Local lookup'
  diagnostics(r)
  drawMetrics(r)
  severity(r)
  frequency(r)
  insights(r)
  filter()
  $('context').textContent=JSON.stringify(r.patterns,null,2)
  $('payload').open=false
  $('foot').textContent='Generated '+time(r.generated)+' UTC · '+format(Math.round(r.eventsPerSecond))+' events/s · process RSS '+(r.rssBytes/1048576).toFixed(1)+' MiB · heap change '+(r.heapDeltaBytes/1048576).toFixed(2)+' MiB. Token estimates use 4 characters per token, excluding prompts and answers. Confidence is qualitative. Verify findings against the logs.'
  empty('chat')
  $('question').value=''
  $('send').disabled=false
  $('send').textContent='Ask →'
  $('output').hidden=false
  $('empty').hidden=true
}
$('json').onclick=()=>{
  const {records,previous,...safe}=report
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(safe,null,2)],{type:'application/json'}))
  link.download='signal-'+report.generated.slice(0,10)+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
let expanded
window.onbeforeprint=()=>{expanded=$('timeline').open;$('timeline').open=true}
window.onafterprint=()=>{$('timeline').open=expanded}
$('print').onclick=()=>window.print()
async function post(route,input){
  const {token,sample,...body}=input
  const headers={'Content-Type':'application/json','X-Signal-Session':session}
  body.large=true
  if(body.ai&&token)headers['X-Signal-Token']=token
  const response=await fetch(route,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(35000)})
  if(!response.headers.get('Content-Type')?.includes('application/json'))throw Error('Unexpected response. Check the Signal server.')
  const data=await response.json()
  if(!response.ok)throw Error(data.error||'Request failed.')
  return data
}
function message(e){
  return e.name==='TimeoutError'?'Request timed out. Try local mode.':e.name==='TypeError'?'Cannot reach Signal. Check the server and try again.':e.message
}
$('ask').onsubmit=async e=>{
  e.preventDefault()
  const question=$('question').value.trim()
  if(!question||$('send').disabled||!report)return
  const current=report
  $('send').disabled=true
  $('send').textContent='Checking…'
  try{
    const data=await post('/ask',{...submitted,question})
    if(current!==report)return
    $('engine').textContent=data.mode
    const item=add($('chat'),'div','','answer')
    add(item,'b',data.mode)
    add(item,'div',data.answer)
    for(const id of data.ids)add(item,'button','P'+id).onclick=()=>jump({id})
    $('question').value=''
  }catch(e){if(current===report)add($('chat'),'p',message(e))}
  finally{if(current===report){$('send').disabled=false;$('send').textContent='Ask →'}}
}
for(const btn of $('suggestions').children)btn.onclick=()=>{
  $('question').value=btn.textContent
  $('ask').requestSubmit()
}
function busy(state){
  $('output').setAttribute('aria-busy',String(state))
  $('run').disabled=state
  $('run').textContent=state?'Analyzing…':'Analyze incident →'
  $('notice').textContent=state?'Processing logs…':''
}
async function analyze(input,name){
  const id=++revision
  busy(true)
  $('error').textContent=''
  try{
    const data=await post('/analyze',input)
    if(id!==revision)return
    submitted=input
    sample.value=input.sample||''
    draw(data,name)
    busy(false)
    editor.close()
  }catch(e){
    if(id!==revision)return
    busy(false)
    const where=editor.open?'error':'notice'
    $(where).textContent=message(e)+(report?' Previous report retained.':'')
    sample.value=submitted?.sample||''
    $('empty').hidden=!!report
  }
}
function edit(fresh){
  revision++
  busy(false)
  sample.value=submitted?.sample||''
  $('error').textContent=''
  logs.value=fresh?'':submitted?.logs||''
  $('top').value=submitted?.top||10
  $('ai').checked=!fresh&&!!submitted?.ai
  $('token').value=submitted?.token||''
  editor.showModal()
}
$('edit').onclick=()=>edit(false)
$('upload').onclick=()=>edit(true)
$('clear').onclick=()=>{logs.value='';logs.focus()}
logs.oninput=()=>{$('ai').checked=false}
$('close').onclick=()=>editor.close()
editor.oncancel=()=>{revision++;busy(false)}
$('close').addEventListener('click',()=>{revision++;busy(false)})
$('run').onclick=()=>{
  const top=Number($('top').value)
  if(!Number.isInteger(top)||top<1||top>30){$('error').textContent='Choose 1–30 patterns.';return}
  const same=logs.value===submitted?.logs
  const source=same?submitted.sample:''
  analyze({logs:logs.value,top,ai:$('ai').checked,token:$('token').value,sample:source},source?sample.selectedOptions[0].text:'Custom logs')
}
sample.onchange=async()=>{
  const name=sample.value
  if(!name){edit(true);sample.value=submitted?.sample||'';return}
  const id=++revision
  busy(true)
  try{
    const response=await fetch('/'+name)
    if(!response.ok)throw Error('Sample unavailable.')
    const text=await response.text()
    if(id===revision)await analyze({logs:text,top:10,ai:false,sample:name},sample.selectedOptions[0].text)
  }catch(e){
    if(id===revision){busy(false);$('notice').textContent=message(e);sample.value=submitted?.sample||''}
  }
}
async function readFile(file){
  if(!file)return
  if(!editor.open)edit(true)
  const id=++revision
  busy(false)
  try{
    if(file.size>8*1048576||!file.size)throw Error()
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(id!==revision)return
    if(text.includes('\0')||!text.trim())throw Error()
    logs.value=text
    $('ai').checked=false
    $('error').textContent=''
  }catch{if(id===revision)$('error').textContent='Choose a nonempty UTF-8 text file up to 8 MiB.'}
}
$('drop').onclick=()=>$('file').click()
$('file').onchange=e=>{readFile(e.target.files[0]);e.target.value=''}
window.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();document.body.classList.add('drag')}}
window.ondragleave=()=>document.body.classList.remove('drag')
window.ondrop=e=>{
  if(!e.dataTransfer.files.length)return
  e.preventDefault()
  document.body.classList.remove('drag')
  if(e.dataTransfer.files.length===1)readFile(e.dataTransfer.files[0])
  else{edit(true);$('error').textContent='Drop one file at a time.'}
}
fetch('/status').then(r=>r.json()).then(s=>{
  $('provider').textContent=s.provider
  $('status').textContent=s.enabled?'AI configured':'Local mode'
  $('ai').disabled=!s.enabled
  $('token').hidden=!s.enabled||!s.locked
  if(!s.enabled)$('privacy').textContent='Local rules only. Configure a model and any required hosted access token on the server to enable AI. Remove sensitive data before uploading.'
}).catch(()=>$('status').textContent='Server offline')
sample.value='outage'
sample.onchange()
