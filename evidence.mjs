import assert from 'node:assert/strict'
import {join} from 'node:path'
import {load,save,command} from './host.mjs'
export const label=q=>q.lang?q.id+'-'+(q.lang==='query'?'en':'zh'):q.id
export const stable=q=>({key:label(q),query:q.query,objectId:q.objectId??null})
// Even a correctly replayed query may be irrelevant, partial or empty.
export function bind(bundle,q) {
  const r=bundle.receipt, hits=r.queryResult.hits
  const terms=r.queryResult.plan.textQuery.terms
  assert.equal(bundle.type,'openclaw-knolo-query-v1')
  assert.equal(bundle.redacted.caller,true)
  assert(!('caller' in r)); assert(!('recordDigest' in r))
  assert.equal(r.query,q.query,'Question mismatch')
  assert.equal(r.imageId,'skills')
  if(!q.objectId){
    assert.equal(r.match,'none')
    assert.deepEqual(hits,[])
    if(q.id==='short')assert.equal(terms.length,0,'Filtered terms')
    else assert(terms.length>0,'Search must run')
    return false
  }
  assert.equal(r.match,'all')
  assert.equal(hits.length,1)
  assert(terms.length>0)
  if(q.lang==='zh')assert(terms.every(t=>t.phrase))
  assert.equal(hits[0].objectId,q.objectId,'Source mismatch')
  return true
}
export function checkOne({home,pack},dir,q,write=false) {
  const stem=join(dir,label(q)), file=stem+'.receipt.json'
  const bundle=load(file)
  const cli=verb=>JSON.parse(command(home,'cli',['receipt',verb,file,'--pack',pack]))
  const v=cli('verify'),c=cli('cite')
  assert.equal(v.ok,true);assert.equal(v.decision,'allow')
  assert.equal(v.integrity,'record-and-replay');assert.equal(v.redactedCaller,true)
  assert.equal(c.version,'knolo-verified-answer-v1')
  assert.deepEqual(c.pack,bundle.pack)
  assert.equal(v.byteSha256,c.pack.byteSha256);assert.equal(v.stateRoot,c.pack.stateRoot)
  assert.equal(v.receiptId,bundle.receipt.receiptId)
  const supportsCard=bind(bundle,q)
  for(const [verb,obj] of [['verify',v],['cite',c]]){
    const path=stem+'.'+verb+'.json'
    if(write)save(path,obj);else assert.deepEqual(load(path),obj)
  }
  return {...stable(q),supportsCard,terms:bundle.receipt.queryResult.plan.textQuery.terms.length,hits:bundle.receipt.hitCount}
}
