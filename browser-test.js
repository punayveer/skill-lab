// Optional browser smoke test. Run from the project root and visit the displayed loopback URL.
const {server}=require('./server')
const fs=require('node:fs')
const http=require('node:http')
const html=fs.readFileSync('public/index.html','utf8').replace('</head>','<script defer src="/smoke.js"></script></head>')
const harness=http.createServer((req,res)=>{
  if(req.url==='/mobile'){
    res.setHeader('Content-Type','text/html')
    return res.end('<body style="margin:0"><iframe width="390" height="4800" frameborder="0" src="/view"></iframe></body>')
  }
  if(req.url==='/view'){res.setHeader('Content-Type','text/html');return res.end(fs.readFileSync('public/index.html'))}
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(html)}
  if(req.url==='/smoke.js'){
    res.setHeader('Content-Type','text/javascript')
    return res.end('('+smoke.toString()+')()')
  }
  server.emit('request',req,res)
})
harness.listen(3011,'127.0.0.1',()=>console.log('Visit http://127.0.0.1:3011 for the smoke test.'))
async function smoke(){
  const el=id=>document.getElementById(id)
  const result=document.createElement('output')
  document.body.prepend(result)
  const check=(ok,msg)=>{if(!ok)throw Error(msg);result.textContent+=' | '+msg}
  const wait=async(fn,msg)=>{
    for(let i=0;i<150;i++){
      if(fn()){check(true,msg);return}
      await new Promise(done=>setTimeout(done,30))
    }
    throw Error(msg+' '+el('notice').textContent+el('error').textContent)
  }
  try{
    await wait(()=>el('causes').textContent.includes('No healthy backend replicas'),'default outage')
    check(el('graph').querySelectorAll('.edge').length===3,'service graph')
    document.querySelector('.edge button').click()
    check(el('matches').textContent.includes('360 events'),'service drilldown')
    document.querySelector('.burst').click()
    check(el('matches').textContent.includes('90 events'),'burst drilldown')
    el('sample').value='replica'
    await el('sample').onchange()
    el('compare').value='0'
    el('compare').onchange()
    check(el('delta').textContent.includes('errors +153'),'incident comparison')
    check(el('causes').textContent.includes('Disk capacity exhausted'),'disk report')
    check(document.documentElement.scrollWidth<=innerWidth,'responsive layout')
    el('theme').click()
    el('theme').click()
    check(document.querySelectorAll('#severity circle').length===4,'severity donut')
    document.querySelector('#frequency .hit').dispatchEvent(new MouseEvent('click'))
    check(el('matches').textContent.includes('interval'),'time selection')
    document.querySelector('.key').click()
    check(el('matches').textContent.startsWith('1 event in'),'severity filter')
    document.querySelector('.bar').click()
    check(el('groups').querySelector('details').open,'pattern drilldown')
    el('reset').click()
    el('search').value='WAL flush'
    el('search').oninput()
    check(el('matches').textContent.includes('302 events'),'search')
    document.querySelector('#suggestions button').click()
    await wait(()=>el('chat').textContent.includes('Disk capacity exhausted'),'local assistant')
    el('sample').value='python'
    await el('sample').onchange()
    check(el('events').textContent.includes('KeyError'),'Python trace')
    const transfer=new DataTransfer()
    transfer.items.add(new File(['ERROR password=privatevalue <script>alert(1)</script>'],'test.log'))
    window.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,cancelable:true}))
    await wait(()=>el('logs').value.includes('privatevalue'),'file drop')
    el('run').click()
    await wait(()=>el('context').textContent.includes('[hidden]'),'redacted report')
    check(!el('output').textContent.includes('privatevalue')&&!el('output').querySelector('script'),'safe rendering')
    let blob
    const original=URL.createObjectURL
    URL.createObjectURL=b=>{blob=b;return original(b)}
    const click=HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click=()=>{}
    el('json').click()
    HTMLAnchorElement.prototype.click=click
    URL.createObjectURL=original
    const exported=JSON.parse(await blob.text())
    check(!exported.records&&!JSON.stringify(exported).includes('privatevalue'),'JSON export')
    let printed=false
    window.print=()=>{printed=true}
    el('print').click()
    check(printed,'print control')
    el('upload').click()
    el('run').click()
    await wait(()=>el('error').textContent.includes('non-empty'),'invalid input')
    result.textContent+=' | PASS'
  }catch(e){result.textContent+=' | FAIL '+e.message}
}
