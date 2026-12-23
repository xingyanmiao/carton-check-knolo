// Stdio transport informed by the upstream pack-share example. See NOTICE.
// No shell, remote registry, external services, or personal skill directory.
import {spawn,spawnSync} from 'node:child_process'
import {readFileSync,realpathSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,copyFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {readCard,catalog,summarize} from './engine.mjs'
export const root=dirname(fileURLToPath(import.meta.url))
export const load=p=>JSON.parse(readFileSync(p,'utf8'))
export const save=(p,d)=>writeFileSync(p,JSON.stringify(d,null,2)+'\n',{flag:'wx'})
export const quoted = phrase => phrase.trim().split(/\s+/u).map(word => JSON.stringify(word)).join(' ')
export const cards=load(join(root,'cards.json'))
export const raw=c=>readFileSync(join(root,'skills',c.slug,'SKILL.md'),'utf8').replaceAll('\r\n','\n').trim()
export const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
export const mem=()=>mkdtempSync(join(realpathSync(tmpdir()),'carton-check-'))
const binary=key=>join(root,'node_modules','@knolo',key,'bin',key==='cli'?'knolo.mjs':'knolo-'+key+'.mjs')
function options(home) {
  const env={HOME:home,USERPROFILE:home,TEMP:home,TMP:home,TMPDIR:home,LANG:'C',TZ:'UTC'}
  for(const k of ['PATH','SystemRoot','WINDIR','ComSpec'])if(process.env[k])env[k]=process.env[k]
  return {cwd:home,env,windowsHide:true}
}
export function command(home,tool,args,wantError=false) {
  const r=spawnSync(process.execPath,[binary(tool),...args],{...options(home),encoding:'utf8',timeout:30000,maxBuffer:6e6})
  if(r.error) throw r.error
  if(wantError) {
    assert.ok(r.status>0,'Unexpected success or signal')
    return (r.stderr+' '+r.stdout).trim().slice(-1000)
  }
  if(r.status!==0)throw new Error([tool,args[0],r.status,r.stderr,r.stdout].join(' ').slice(-1200))
  return r.stdout
}
export function mint(dest) {
  const home=mem()
  try{
    const cfg=join(home,'box.json'), managed=join(home,'managed'), skills=join(home,'skills')
    mkdirSync(managed);mkdirSync(skills)
    for(const c of cards){
      assert.match(c.slug,/^[a-z-]+$/)
      mkdirSync(join(skills,c.slug))
      writeFileSync(join(skills,c.slug,'SKILL.md'),raw(c)+'\n',{flag:'wx'})
    }
    command(home,'box',['init','--config',cfg,'--skills',skills,'--managed-skills',managed,'--agent','publisher'])
    const conf=load(cfg)
    for (const key of ['memory','files','transcripts']) assert.deepEqual(conf.scopes[key].roots,[])
    assert.deepEqual(conf.scopes.skills.roots,[skills,managed])
    command(home,'box',['build','--config',cfg])
    const box=conf.output
    const report=JSON.parse(command(home,'box',['export','--config',cfg,'--out',dest,'--license','Apache-2.0']))
    assert.equal(report.ok,true)
    assert.deepEqual(report.findings,[]);assert.deepEqual(report.overrides,[])
    assert.deepEqual(report.images.map(x=>x.scope),['skills'])
    assert.equal(report.images[0].chunks,cards.length)
    report.images[0].path='skills.v5'
    save(join(dest,'report.json'),report)
    // The exporter also writes an absolute path to the machine it ran on.
    // Retain only the relative-path copy in a shareable edition.
    rmSync(join(dest,'export-report.json'),{force:true})
    for(const name of ['policy.json','pins.json']) copyFileSync(join(box,name),join(dest,name))
    return load(join(dest,'pins.json')).scopes.skills
  }finally{rmSync(home,{recursive:true,force:true})}
}
async function withServer(home,cfg,fn) {
  const child=spawn(process.execPath,[binary('mcp'),'--config',cfg],{...options(home),stdio:['pipe','pipe','pipe']})
  const exited=once(child,'close')
  const reader=createInterface({input:child.stdout,crlfDelay:Infinity})
  let errorText='',id=0,slot
  child.stderr.on('data',d=>errorText=(errorText+d).slice(-1600))
  child.on('error',e=>slot?.reject(e))
  child.stdin.on('error',e=>slot?.reject(e))
  child.on('close',()=>slot?.reject(new Error('MCP closed '+errorText)))
  reader.on('line',line=>{
    try{
      const x=JSON.parse(line)
      if(x.id!==slot?.id || !slot)return
      if(x.error)slot.reject(new Error(JSON.stringify(x.error)));else slot.resolve(x.result)
    }catch(e){slot?.reject(e)}
  })
  function send(data){child.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n')}
  async function request(method,params){
    assert.equal(slot,undefined)
    let timer
    try{
      return await new Promise((resolve,reject)=>{
        slot={id:++id,resolve,reject}
        timer=setTimeout(()=>reject(new Error('MCP timeout '+method+' '+errorText)),18000)
        send({id,method,params})
      })
    }finally{clearTimeout(timer);slot=undefined}
  }
  async function call(name,args){
    const r=await request('tools/call',{name,arguments:args})
    if(r.isError)throw new Error(JSON.stringify(r).slice(0,600))
    return r.structuredContent || JSON.parse(r.content.find(x=>x.type==='text').text)
  }
  try {
    const who=await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'carton-check',version:'1.0.0'}})
    assert.equal(who.serverInfo.name,'knolo')
    send({method:'notifications/initialized'})
    const tools=(await request('tools/list',{})).tools.map(x=>x.name)
    for(const key of ['knolo_verify','knolo_search','knolo_get'])assert(tools.includes(key))
    return await fn(call)
  }finally{
    child.stdin.end(); reader.close()
    const timer=setTimeout(()=>child.kill(),1300)
    try{await exited}finally{clearTimeout(timer)}
  }
}
export async function receive(dest,after,{diagnostics=false}={}) {
  dest=resolve(dest)
  const home=mem()
  try{
    const cfg=join(home,'mount.json'),audit=join(home,'audit'),pack=join(dest,'skills.v5')
    const pin=load(join(dest,'pins.json')).scopes.skills
    assert.equal(sha(pack),pin.sha256)
    mkdirSync(audit)
    command(home,'cli',['verify',pack])
    command(home,'cli',['mount','add','sha256:'+pin.sha256,'--path',pack,'--policy',join(dest,'policy.json'),'--config',cfg,'--id','skills','--agent','receiver','--audit-dir',audit])
    return await withServer(home,cfg,async call=>{
      const check=(await call('knolo_verify',{imageId:'skills'})).results
      assert.equal(check.length,1)
      assert.equal(check[0].valid,true);assert.equal(check[0].stateRoot,pin.stateRoot)
      const rows=[],lookups=[]
      for (const c of cards){
        for(const lang of ['query','zh']){
          const query=lang==='zh'?quoted(c.zh):c.query,r=await call('knolo_search',{query,limit:3,imageIds:['skills']})
          const hit=r.hits?.[0],receiptId=r.receipts?.[0]?.receiptId
          if(diagnostics)console.log(c.id,lang,r.hits?.length,hit?.match,hit?.excerpt?.split('\n')[0])
          assert.ok(hit,'No match for '+query)
          assert.equal(hit.match,'all',query);assert.equal(hit.imageId,'skills');assert.equal(hit.stateRoot,pin.stateRoot)
          assert.match(receiptId,/^qr_[a-f0-9]+$/)
          const doc=await call('knolo_get',{imageId:'skills',objectId:hit.objectId,stateRoot:pin.stateRoot})
          const content=doc.content.replaceAll('\r\n','\n').trim()
          assert.ok(content.endsWith(raw(c)),'Content mismatch '+query+' -> '+content.slice(0,100))
          const row=readCard(content)
          assert.equal(row.id,c.id)
          if(lang==='query')rows.push(row)
          lookups.push({id:c.id,lang,query,objectId:hit.objectId,receiptId})
        }
      }
      assert.equal(new Set(lookups.map(x=>x.objectId)).size,cards.length)
      catalog(rows)
      const counter=await call('knolo_search',{query:'tangerineunicorn',limit:3,imageIds:['skills']})
      assert.equal(counter.hits.length,0)
      const short=await call('knolo_search',{query:cards[0].zh,limit:3,imageIds:['skills']})
      assert.equal(short.hits.length,0,'Recheck unquoted short terms if upgrading dependencies')
      const misses = [
        {id:'short', query:cards[0].zh, receiptId:short.receipts[0].receiptId},
        {id:'absent', query:'tangerineunicorn', receiptId:counter.receipts[0].receiptId}
      ]
      return await after({cfg,home,pin,pack,lookups,misses,rows,audit,results:summarize(rows)})
    })
  }finally{rmSync(home,{recursive:true,force:true})}
}
