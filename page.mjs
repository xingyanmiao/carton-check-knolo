import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {root,cards,load,raw} from './host.mjs'
import {readCard} from './engine.mjs'
const read=name=>readFileSync(join(root,name),'utf8')
const json=name=>load(join(root,'proof',name+'.json'))
const data={
  cards:cards.map(c=>({...c,body:raw(c)})),
  rows:cards.map(c=>readCard(raw(c))),
  pin:json('pins').scopes.skills,
  proof:json('index').map(q=>({...q,verify:json(q.key+'.verify'),cite:json(q.key+'.cite')}))
}
const html=read('review-template.html')
  .replace('/*ENGINE*/',()=>read('engine.mjs').replaceAll('export ',''))
  .replace('/*SNAPSHOTS*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
  .replace('/*APP*/',()=>read('review.js'))
if(process.argv.includes('--check')){
  if(read('review.html')!==html)throw Error('Regenerate review.html with node page.mjs')
}else writeFileSync(join(root,'review.html'),html)
