const test=require('node:test')
const assert=require('node:assert/strict')
const {condense,local,redact,lookup,explain}=require('./analysis')
const {server,validate,model}=require('./server')
const fs=require('node:fs')
for(const [file,cause,count] of [['database','pool exhausted',81],['nginx','connection refused',80],['python','dictionary key',90]]){
  test(file,()=>{
    const s=condense(fs.readFileSync('samples/'+file+'.log','utf8'))
    const report=validate(local(s.patterns),s.patterns)
    assert.ok(report.hypotheses[0].cause.toLowerCase().includes(cause))
    assert.equal(s.events,120)
    assert.equal(s.patterns[0].count,count)
    if(file==='python')assert.match(s.patterns[0].trace,/KeyError/)
    assert.ok(s.compact<s.raw)
    console.log(file,s.raw,s.compact,s.unique)
  })
}
test('timestamps, redaction and top N',()=>{
  const s=condense('2026-12-02 10:00:00 ERROR token=abc request_id=1\nINFO ok\n2026-12-02 09:00:00 ERROR token=abc request_id=2',1)
  assert.equal(s.patterns.length,1)
  assert.equal(s.patterns[0].first,'2026-12-02T09:00:00.000Z')
  assert.equal(s.patterns[0].last,'2026-12-02T10:00:00.000Z')
  assert.ok(!JSON.stringify(s).includes('abc'))
})
test('invalid input and healthy logs',()=>{
  for(const logs of [' ',null,'a'.repeat(1048577)])assert.throws(()=>condense(logs))
  assert.throws(()=>condense('ok',31))
  assert.equal(local(condense('INFO ready').patterns).hypotheses.length,0)
})
test('mock model receives grouped input and validates citations',async t=>{
  const p=condense('ERROR timeout\nERROR timeout').patterns
  const result=local(p)
  t.mock.method(global,'fetch',async(url,opts)=>{
    assert.deepEqual(JSON.parse(JSON.parse(opts.body).messages[1].content),p)
    return Response.json({choices:[{message:{content:JSON.stringify(result)}}]})
  })
  assert.deepEqual(await model(p),result)
  result.timeline[0].id=55
  assert.throws(()=>validate(result,p))
})
test('HTTP routes and validation',async t=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  assert.equal((await fetch(url+'/.env')).status,404)
  const post=logs=>fetch(url+'/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({logs})})
  assert.equal((await post('')).status,400)
  assert.equal((await (await post('ERROR timeout')).json()).errors,1)
})

for(const [fixture,cause,level] of [
  ['replica','Disk capacity exhausted','critical'],
  ['worker','Missing dictionary key','error'],
  ['gateway','Upstream latency','error']
]){
  test(fixture+' evidence and metrics',()=>{
    const s=condense(fs.readFileSync('samples/'+fixture+'.log','utf8'))
    const result=explain(local(s.patterns),s.patterns)
    const h=result.hypotheses[0]
    assert.equal(h.cause,cause)
    assert.equal(h.severity,level)
    assert.ok(h.evidence&&h.rationale)
    assert.equal(s.events,s.records.length)
    assert.equal(s.errors,s.levels.error+s.levels.critical)
    assert.equal(s.patterns.reduce((n,g)=>n+g.count,0),s.events)
    assert.equal(s.ratio,s.raw/s.compact)
    assert.equal(s.savings,100*(1-s.compact/s.raw))
    console.log(fixture,s.raw,s.compact,s.unique)
  })
}
test('credentials are masked in every returned log representation',()=>{
  const cases=['password="hiddenValue with spaces"','X-API-Key: hiddenValue','{"access_token":"hiddenValue"}',
    'Authorization: Basic hiddenValue','token=Bearer hiddenValue','Bearer hiddenValue','pwd=hiddenValue',
    'Cookie: session=hiddenValue','postgres://user:hiddenValue@host','apiKey=hiddenValue','sk-hiddenValue',
    'github_pat_hiddenValue','eyJabc.hiddenValue.sig','ERROR worker\n  secret=hiddenValue']
  for(const input of cases)assert.doesNotMatch(JSON.stringify(condense(input)),/hiddenValue/)
  assert.throws(()=>condense('-----BEGIN RSA PRIVATE KEY-----'))
  assert.doesNotMatch(redact('a@example.org 192.0.2.1'),/example|192/)
})
test('bounded parsing, UTC conversion and missing timestamps',()=>{
  assert.throws(()=>condense('a'.repeat(8193)))
  assert.throws(()=>condense('a\n'.repeat(50000)))
  assert.throws(()=>condense('binary\0'))
  const s=condense('2026-12-02T10:00:00+05:30 INFO request_id=500\n[02/Dec/2026:11:20:30 +0100] "GET / HTTP/1.1" 502 157\nunknown')
  assert.equal(s.records[0].time,'2026-12-02T04:30:00.000Z')
  assert.equal(s.records[1].time,'2026-12-02T10:20:30.000Z')
  assert.equal(s.records[2].time,null)
  assert.equal(s.errors,1)
  assert.equal(condense('ERROR request_id=500').patterns[0].count,1)
  assert.equal(local(condense('ERROR request_id=500').patterns).hypotheses[0].confidence,'low')
})
test('top N limits context while retaining all searchable records',()=>{
  const s=condense('INFO ready\nERROR request_id=22\nERROR request_id=23',1)
  assert.equal(s.patterns.length,1)
  assert.equal(s.patterns[0].count,2)
  assert.equal(s.records.length,3)
  assert.equal(s.unique,2)
})
test('local assistant stays grounded in selected patterns',()=>{
  const p=condense('2026-12-02 11:13:10 ERROR DB timeout').patterns
  assert.match(lookup('why?',p),/Database latency/)
  assert.match(lookup('when?',p),/11:13:10/)
  assert.match(lookup('next steps',p),/lock waits/)
  assert.match(lookup('kangaroo',p),/No keyword match/)
})
test('mocked assistant validates citations and masks questions',async t=>{
  const p=condense('ERROR DB timeout').patterns
  let ids=[1]
  t.mock.method(global,'fetch',async(url,options)=>{
    assert.doesNotMatch(options.body,/hiddenValue/)
    assert.equal(JSON.parse(options.body).store,false)
    return Response.json({choices:[{message:{content:JSON.stringify({answer:'Test only',ids})}}]})
  })
  assert.deepEqual(await model(p,'token=hiddenValue'),{answer:'Test only',ids:[1]})
  ids=[42]
  await assert.rejects(model(p,'why'))
})
test('HTTP security, provider fallback and protected hosted mode',async t=>{
  const env={...process.env}
  const client=global.fetch
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{
    server.close()
    for(const key of ['OPENAI_API_KEY','PUBLIC_ORIGIN','AI_ACCESS_TOKEN']){
      if(env[key]===undefined)delete process.env[key]
      else process.env[key]=env[key]
    }
  })
  const url='http://127.0.0.1:'+server.address().port
  const token='x'.repeat(32)
  process.env.PUBLIC_ORIGIN='https://example.org'
  process.env.OPENAI_API_KEY='mock-only'
  process.env.AI_ACCESS_TOKEN=token
  t.mock.method(global,'fetch',async()=>{throw Error('mocked provider outage')})
  const post=(path,data,headers={})=>client(url+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)})
  const input={logs:'ERROR DB timeout',ai:true}
  assert.equal((await post('/analyze',input)).status,403)
  assert.equal((await post('/analyze',input,{Origin:'https://wrong.example'})).status,403)
  const headers={Origin:'https://example.org','X-Signal-Token':token}
  const r=await (await post('/analyze',input,headers)).json()
  assert.match(r.mode,/unavailable.*Local rules/)
  assert.ok(r.processingMs>=0)
  assert.doesNotMatch(JSON.stringify(r),/mock-only|mocked provider/)
  const answer=await (await post('/ask',{...input,question:'why'},headers)).json()
  assert.match(answer.mode,/Local lookup/)
  assert.match(answer.answer,/Database latency/)
  assert.equal((await post('/ask',{...input,question:' '.repeat(10)},headers)).status,400)
  assert.equal((await post('/analyze',{logs:'a'.repeat(1048577)})).status,400)
  const index=await client(url)
  assert.match(index.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  await index.text()
})
