const fs = require('node:fs')
const samples = {database: [], nginx: [], python: []}
for(let i=0;i<120;i++){
  const time = new Date(Date.UTC(2026,11,2,10,14,i)).toISOString().slice(11,19)
  const t = '2026-12-02 '+time+' '
  samples.database.push(t+(i===0?'INFO payments-api ready':i===1?'WARN connection pool exhausted active=20 max=20':i%5===0?'ERROR checkout HTTP 500':i%7===0?'WARN retry payments-api':'ERROR DB timeout after 30s request_id='+i))
  samples.nginx.push(i%3===0?'192.0.2.1 - - [02/Dec/2026:'+time+' +0000] "GET /orders HTTP/1.1" '+(i?'502':'200')+' 157':t.replaceAll('-','/')+'[error] 421#0: *'+i+' connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://orders:8080"')
  samples.python.push(t+(i===0?'INFO profile-api started':i%4===0?'ERROR GET /profile HTTP 500':'ERROR profile lookup failed\nTraceback (most recent call last):\n  File "profile.py", line 42, in render\n    return user["email"]\nKeyError: \'email\''))
}
samples.replica=[]
samples.worker=[]
samples.gateway=[]
for(let i=0;i<60;i++){
  const time=new Date(Date.UTC(2026,11,8,8,30,i*10)).toISOString()
  const burst=i<6||i>=52?0:Math.ceil(14*Math.sin((i-5)*Math.PI/47)**2)+i%4
  samples.replica.push(time+' INFO postgres checkpoint complete')
  samples.worker.push(time+' INFO queue poll complete')
  samples.gateway.push(time+' INFO gateway health check OK')
  if(i===6)samples.replica.push(time+' FATAL postgres could not write WAL: No space left on device')
  for(let j=0;j<burst;j++){
    const id=i*100+j
    samples.replica.push(time+(j%4===0?' WARN replica lag increasing':' ERROR postgres WAL flush failed'))
    samples.worker.push(time+' ERROR job failed request_id='+id+'\nTraceback (most recent call last):\n  File "billing.py", line 89, in run\n    return row["amount"]\nKeyError: \'amount\'')
    samples.gateway.push(time+(j%3===2?' ERROR GET /checkout HTTP 504':' [error] upstream timed out while reading response header from upstream, request_id='+id))
  }
}
samples.auth=[]
samples.outage=[]
for(let i=0;i<360;i++){
  const time=new Date(Date.UTC(2026,11,10,11,0,i)).toISOString()
  const incident=i>=215&&i<265
  samples.auth.push(JSON.stringify({timestamp:time,service:'identity',level:incident?'ERROR':'INFO',
    message:incident?'Login rejected: token expired':'Session validated',status:incident?401:200,trace_id:'login-'+i}))
  const trace='order-'+i
  samples.outage.push(time+' service=edge upstream=checkout trace_id='+trace+(incident?' ERROR HTTP 503':' INFO HTTP 200'))
  if(incident){
    samples.outage.push(time.replace('.000Z','.100Z')+' ERROR service=checkout trace_id='+trace+' payment request failed')
    samples.outage.push(time.replace('.000Z','.250Z')+' CRITICAL service=payments trace_id='+trace+' no healthy upstream')
  }
}
for(const [name,lines] of Object.entries(samples)) fs.writeFileSync('samples/'+name+'.log',lines.join('\n'))
