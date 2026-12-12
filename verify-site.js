'use strict'
// Uses synthetic data only. Never opts into a paid model.
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const base=new URL(process.argv[2]||'http://127.0.0.1:3000')
const local=['127.0.0.1','localhost','[::1]'].includes(base.hostname)
if(!local&&base.protocol!=='https:')throw Error('Public verification requires HTTPS')
const session=randomUUID().replaceAll('-','')
const origin=local&&process.env.TEST_ORIGIN||base.origin
async function get(path){
  const res=await fetch(new URL(path,base),{signal:AbortSignal.timeout(90000),redirect:'error'})
  assert.equal(res.status,200,path)
  return res
}
async function post(path,input,status=200){
  const res=await fetch(new URL(path,base),{method:'POST',redirect:'error',signal:AbortSignal.timeout(35000),
    headers:{'Content-Type':'application/json','Origin':origin,'X-Signal-Session':session},body:JSON.stringify(input)})
  assert.equal(res.status,status,path)
  return res.json()
}
async function main(){
  console.log('Target',base.origin,'Origin',origin)
  assert.equal((await (await get('/health')).json()).status,'ok')
  const status=await (await get('/status')).json()
  console.log('Provider configured:',status.enabled)
  const page=await get('/')
  assert.ok(page.headers.get('content-security-policy'))
  assert.match(await page.text(),/Incident overview/)
  for(const path of ['/app.js','/style.css'])assert.ok((await (await get(path)).text()).length>1000)
  const expected={outage:'No healthy backend',auth:'Expired authentication',database:'pool exhausted',replica:'Disk capacity',
    nginx:'connection refused',gateway:'Upstream latency',python:'dictionary key',worker:'dictionary key'}
  for(const [sample,cause] of Object.entries(expected)){
    const logs=await (await get('/'+sample)).text()
    const result=await post('/analyze',{logs,ai:false})
    assert.equal(result.mode,'Local rules')
    assert.ok(result.hypotheses[0].cause.includes(cause))
    assert.equal(result.errors,result.levels.error+result.levels.critical)
    assert.equal(result.raw,Math.ceil(logs.length/4))
    assert.equal(result.compact,Math.ceil(JSON.stringify(result.patterns).length/4))
    assert.equal(result.savings,100*(1-result.compact/result.raw))
    if(sample==='outage'){
      assert.equal(result.anomalies[0].count,90)
      assert.equal(result.impact.count,3)
      assert.ok(result.links.some(edge=>edge.kind==='inferred'))
      const answer=await post('/ask',{logs,question:'What is the likely cause?'})
      assert.equal(answer.mode,'Local lookup')
      assert.match(answer.answer,/No healthy backend/)
    }else assert.ok(result.previous.length)
    console.log(sample,result.events,'events',result.hypotheses[0].cause,result.processingMs.toFixed(2),'ms')
  }
  const custom=await post('/analyze',{logs:'ERROR password=syntheticPrivate request_id=17\nERROR password=syntheticPrivate request_id=19'})
  assert.equal(custom.patterns[0].count,2)
  assert.doesNotMatch(JSON.stringify(custom),/syntheticPrivate/)
  for(const logs of ['', 'binary\0data','a'.repeat(8193)])assert.equal((await post('/analyze',{logs},400)).status,400)
  if(local){
    const large=await post('/analyze',{large:true,logs:'2026-12-12 09:00:00 ERROR DB timeout request_id=12\n'.repeat(30000)})
    assert.equal(large.events,30000)
    console.log('Large batch',large.events,'events',large.processingMs.toFixed(2),'ms')
  }
  assert.equal((await (await get('/health')).json()).status,'ok')
  console.log('PASS: assets, health, 8 fixtures, metrics, correlation, history, local copilot, custom input, validation and redaction')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
