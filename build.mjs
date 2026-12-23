// Always build a new edition. The checked-in copy is never overwritten.
import {resolve,join,basename} from 'node:path'
import {mkdirSync} from 'node:fs'
import {mint,receive,command,save,root} from './host.mjs'
import {label,checkOne} from './evidence.mjs'
const dest=resolve(process.argv[2]||join(root,'fresh-proof'))
mkdirSync(dest)
const pin=mint(dest)
console.log('Building '+basename(dest),pin.sha256,pin.stateRoot)
await receive(dest,async session=>{
  const {cfg,home,lookups,misses,results}=session,summary=[]
  for(const q of [...lookups,...misses]){
    const file=join(dest,label(q)+'.receipt.json')
    command(home,'cli',['receipt','export',q.receiptId,'--config',cfg,'--redact','--out',file])
    const row=checkOne(session,dest,q,true)
    summary.push(row)
    console.log(row.key,row.query,'terms',row.terms,'hits',row.hits)
  }
  save(join(dest,'results.json'),results)
  save(join(dest,'index.json'),summary)
  console.log('Exported, replayed and cited',summary.length,'receipts.',results.length,'decisions checked.')
})
