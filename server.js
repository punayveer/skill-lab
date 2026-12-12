const http=require('node:http')
const fs=require('node:fs')
const {timingSafeEqual,createHash}=require('node:crypto')
const {condense,local,lookup,explain}=require('./analysis')
const {model,validate,valid,provider}=require('./provider')
const {correlate}=require('./signals')
const {history}=require('./history')
const files={'/':'public/index.html','/app.js':'public/app.js','/style.css':'public/style.css'}
for(const name of ['database','python','nginx','replica','worker','gateway','auth','outage']) files['/'+name]='samples/'+name+'.log'
const digest=s=>createHash('sha256').update(s).digest()
// Render terminates TLS before forwarding to Node. Only trust deployment settings.
function publicOrigin(){
  return (process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||'').replace(/\/+$/,'')
}
function authorize(req){
  const origin=publicOrigin()
  const secret=process.env.AI_ACCESS_TOKEN
  const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
  const local=loopback&&!origin&&(!process.env.HOST||process.env.HOST==='127.0.0.1')&&
    ['127.0.0.1','localhost','[::1]'].includes(req.headers.host?.replace(/:\d+$/,''))
  const locked=!!secret||!local
  const enabled=provider().ready&&(!locked||secret?.length>=24)
  return {enabled,locked,allowed:enabled&&(!locked||timingSafeEqual(digest(secret),digest(req.headers['x-signal-token']||'')))}
}
let windowStart=0,requests=0,calls=0,active=0
const clients=new Map()
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  function json(status,data){
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify(data))
  }
  const fail=(code,error)=>json(code,{error,status:code,code:http.STATUS_CODES[code].toUpperCase().replaceAll(' ','_')})
  if(req.method==='GET'&&Object.hasOwn(files,req.url)){
    const file=files[req.url]
    res.setHeader('Content-Type',({'js':'text/javascript','css':'text/css','html':'text/html'}[file.split('.').pop()]||'text/plain')+'; charset=utf-8')
    return fs.createReadStream(file).on('error',()=>fail(404,'Asset unavailable')).pipe(res)
  }
  const auth=authorize(req)
  if(req.method==='GET'&&req.url==='/health')return json(200,{status:'ok',version:'2.0'})
  if(req.method==='GET'&&req.url==='/status')return json(200,{enabled:auth.enabled,locked:auth.locked,provider:provider().name})
  const ask=req.url==='/ask'
  if(req.method!=='POST'||(!ask&&req.url!=='/analyze'))return fail(404,'Unknown route')
  const origin=publicOrigin()||'http://'+req.headers.host
  if(req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!==origin))return fail(403,'Invalid origin or content type.')
  if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;calls=0;clients.clear()}
  const address=req.socket.remoteAddress
  if(++requests>120||(clients.get(address)||0)>=60){
    res.setHeader('Retry-After','60')
    return fail(429,'Server busy. Retry in one minute.')
  }
  clients.set(address,(clients.get(address)||0)+1)
  if(active>=3)return fail(503,'Analysis capacity reached. Retry shortly.')
  active++
  try{
  let size=0,chunks=[],data
  try{
    for await(const chunk of req){
      size+=chunk.length
      if(size>18*1048576)return fail(413,'Request too large.')
      chunks.push(chunk)
    }
    data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))
  }catch{return fail(400,'Invalid UTF-8 JSON request.')}
  if(!data||typeof data.logs!=='string'||(ask&&!valid(data.question,500))||
    (data.large!==undefined&&typeof data.large!=='boolean')||
    (data.ai!==undefined&&typeof data.ai!=='boolean'))return fail(400,'Supply text logs and a question of 1–500 characters for assistant requests.')
  if(data.ai&&auth.enabled&&!auth.allowed)return fail(403,'Enter a valid Signal access token.')
  const start=performance.now(),heapStart=process.memoryUsage().heapUsed
  let stats
  try{stats=condense(data.logs,data.top,data.large===true)}catch(e){return fail(400,e.message)}
  const {patterns}=stats
  let mode=ask?'Local lookup':'Local rules',result
  if(data.ai){
    try{
      if(!auth.allowed)throw Error()
      if(++calls>12)throw Error('rate limited')
      result=await model(patterns,ask?data.question:undefined)
      mode='Live '+provider().name
    }catch(e){mode='AI unavailable · '+mode+(e.message==='rate limited'?' (rate limited)':e.name==='TimeoutError'?' (timeout)':'')}
  }
  if(ask)return json(200,{mode,...(result||{answer:lookup(data.question,patterns),ids:[]})})
  const report=explain(result||local(patterns),patterns)
  const analysis={...stats,...report,...correlate(stats.records),mode,generated:new Date().toISOString()}
  const previous=history(req.headers['x-signal-session'],analysis)
  const processingMs=performance.now()-start
  const memory=process.memoryUsage()
  json(200,{...analysis,previous,processingMs,eventsPerSecond:stats.events*1000/Math.max(processingMs,0.001),
    heapDeltaBytes:memory.heapUsed-heapStart,rssBytes:memory.rss})
  }catch{if(!res.headersSent)fail(500,'Analysis failed. Retry with a smaller input.')}
  finally{active--}
})
if(require.main===module)server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('Signal ready on port',server.address().port))
module.exports={server,validate,model}
