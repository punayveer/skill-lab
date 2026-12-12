'use strict'
const {execFileSync}=require('node:child_process')
const git=(...args)=>execFileSync('git',['-c','safe.directory='+process.cwd().replaceAll('\\','/'),...args],{encoding:'utf8',maxBuffer:16*1024*1024})
const signatures={
  provider:/\b(?:sk-(?:proj-)?[\w-]{24,}|github_pat_[\w]{32,}|gh[pousr]_[\w]{28,}|AKIA[A-Z0-9]{16})\b/,
  privateKey:/^-----BEGIN (?:OPENSSH |RSA |EC )?PRIVATE KEY-----/m,
  assignment:/^[ \t]*(?:export\s+)?(?:OPENAI_API_KEY|AI_ACCESS_TOKEN|GITHUB_TOKEN|PASSWORD|AWS_SECRET_ACCESS_KEY)[ \t]*=[ \t]*["']?[^\s"'#]{6,}/im,
  url:/https?:\/\/[^/\s:@]+:[^/\s@]{8,}@/,
  jwt:/\beyJ[\w-]{15,}\.[\w-]{10,}\.[\w-]{10,}/
}
const seen=new Set(),issues=new Set()
function check(id,path){
  if(/(?:^|\/)(?:\.env(?:\..*)?|[^/]+\.(?:key|pem|pfx|sqlite)|id_rsa)$/i.test(path)&&path!=='.env.example')issues.add('sensitive filename '+path)
  if(seen.has(id))return
  seen.add(id)
  const text=git('cat-file','blob',id)
  if(text.includes('\0'))return
  for(const [rule,re] of Object.entries(signatures))if(re.test(text))issues.add(rule+' in '+path+' at '+id.slice(0,8))
}
const commits=git('rev-list','--all').trim().split('\n').filter(Boolean)
for(const entry of git('ls-files','--stage','-z').split('\0').filter(Boolean)){
  const match=entry.match(/^\d+ (\w+) \d+\t(.+)$/s)
  if(match)check(match[1],match[2])
}
for(const ref of commits){
  for(const entry of git('ls-tree','-rz',ref).split('\0').filter(Boolean)){
    const match=entry.match(/^\d+ blob (\w+)\t(.+)$/s)
    if(match)check(match[1],match[2])
  }
}
console.log(commits.length+' commits plus index, '+seen.size+' distinct blobs, '+issues.size+' flags')
for(const issue of issues)console.error(issue)
if(issues.size)process.exitCode=1
