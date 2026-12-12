'use strict'
const {DatabaseSync}=require('node:sqlite')
const {createHash}=require('node:crypto')
// Per-process retention. Never write incident text or caller tokens to SQLite.
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE snapshots (id INTEGER PRIMARY KEY, scope TEXT, generated TEXT, events INTEGER, errors INTEGER, critical INTEGER, groups_count INTEGER, bursts INTEGER)')
const add=db.prepare('INSERT INTO snapshots VALUES(NULL,?,?,?,?,?,?,?)')
const read=db.prepare('SELECT id,generated,events,errors,critical,groups_count,bursts FROM snapshots WHERE scope=? ORDER BY id DESC LIMIT 10')
const trim=db.prepare('DELETE FROM snapshots WHERE id <= (SELECT max(id) FROM snapshots)-500')
function history(key,s){
  if(!/^[a-f0-9]{32}$/.test(key||''))return []
  const scope=createHash('sha256').update(key).digest('hex')
  const previous=read.all(scope)
  add.run(scope,s.generated,s.events,s.errors,s.levels.critical,s.unique,s.anomalies.length)
  trim.run()
  return previous
}
module.exports={history}
