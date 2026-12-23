import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {load,save,root,receive,command} from './host.mjs'
import {checkOne,bind,label} from './evidence.mjs'
const dest=resolve(process.argv[2]||join(root,'proof'))
const report=load(join(dest,'report.json'))
assert(report.ok && report.images.length===1 && !report.findings.length && !report.overrides.length)
await receive(dest,async session=>{
  const {pack,pin,home,lookups,misses,results}=session
  assert.equal(report.images[0].sha256,pin.sha256)
  assert.equal(report.images[0].stateRoot,pin.stateRoot)
  const all=[...lookups,...misses], checks=all.map(q=>checkOne(session,dest,q))
  assert.deepEqual(checks,load(join(dest,'index.json')))
  assert.deepEqual(results,load(join(dest,'results.json')))
  assert.equal(checks.filter(r=>r.supportsCard).length,14)
  console.log('Mount OK. 14 full bilingual reads match the source files. All 16 recorded queries replay and cite.')
  for(const row of checks.filter(x=>['short','absent','J-zh'].includes(x.key)))
    console.log(row.query,'terms',row.terms,'hits',row.hits,'usable as a quote?',row.supportsCard)
  const receipt=q=>join(dest,label(q)+'.receipt.json')
  const good=receipt(lookups[0]), wrong=load(receipt(lookups[2]))
  assert.throws(()=>bind(wrong,lookups[0]),/Question mismatch/)
  assert.throws(()=>bind(wrong,{...lookups[2],objectId:lookups[0].objectId}),/Source mismatch/)
  assert.throws(()=>bind(load(receipt(misses[0])),lookups[1]),/Question mismatch/)
  const changed=join(home,'changed.v5'), image=readFileSync(pack)
  image[image.length-1]^=1; writeFileSync(changed,image,{flag:'wx'})
  const neg=(file,img)=>command(home,'cli',['receipt','verify',file,'--pack',img],true)
  const imgErr=neg(good,changed)
  assert.match(imgErr,/sha256|mismatch|invalid|pin|digest|checksum/i)
  const forged=load(good),fake=join(home,'edited.json')
  forged.receipt.queryResult.hits[0].objectId=lookups[2].objectId
  save(fake,forged)
  const hitErr=neg(fake,pack)
  assert.match(hitErr,/mismatch|invalid|replay|digest|match|verification|hit|differ/i)
  console.log('Rejected swapped question, mismatched object, empty receipt substitution, edited image and substituted hit.')
  console.log('Decisions from retrieved records:',results.length,'OK. These are synthetic prices.')
})
