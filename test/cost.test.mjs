import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cards,raw} from '../host.mjs'
import {catalog,readCard,plan,decide,runCase,summarize} from '../engine.mjs'
const rows=cards.map(c=>readCard(raw(c)))
const offers=catalog(rows)
test('nine decisions and two one-fen boundaries',()=>{
  assert.equal(summarize(rows).length,9)
  const narrow=runCase(rows,241,287)
  assert.equal(narrow.plans[0].best.total,58700)
  const broad=runCase(rows,241,288)
  assert.deepEqual(broad.plans[0].choices.map(v=>[v.qty,v.total]),[[264,58700],[288,56400]])
  const open=runCase(rows,241,288,null)
  assert.deepEqual(open.questions,[{id:'A',breakEven:2320}])
  assert.deepEqual(open.winners,[])
  assert.equal(runCase(rows,241,288,0).lead,54080)
})
test('independent enumeration of every permissible carton count',()=>{
  // Try every total from 1 through 40 cartons, based on the three raw offers.
  // No dependency on the optimization, its bounds or its packaging arithmetic.
  const schedules=[
    k=>k<8?null:[k*24,4700*k+(k<12?7000:0)],
    k=>k<20?null:[k*10,220*k*10+2000],
    k=>k<10?null:[k*20,208*k*20]
  ]
  let cases=0
  for(let i=0;i<3;i++)for(let n=1;n<=350;n++)for(let max=n;max<=375;max++){
    let expected=null
    for(let k=1;k<=40;k++){
      const row=schedules[i](k)
      if(!row||row[0]<n||row[0]>max)continue
      if(!expected||row[1]<expected[1])expected=row
    }
    const p=plan(offers[i],n,max)
    assert.deepEqual(p.best?[p.best.qty,p.best.floor]:null,expected)
    if(i===2&&p.best)assert.equal(p.best.total,null)
    cases++
  }
  assert.equal(cases,210525)
})
test('a tie inside one offer favors fewer pens',()=>{
  const res=plan({...offers[0],freight:4700},241,288)
  assert.equal(res.best.cartons,11)
})
test('pending fee, bounds and permutation invariance',()=>{
  const justAmber=decide([offers[2]],241,288)
  assert.equal(justAmber.status,'ASK')
  assert.equal(justAmber.lead,null)
  const tieAtZero=decide([offers[0],offers[1],{...offers[2],setup:2320}],241,288)
  assert.equal(tieAtZero.status,'ASK')
  assert.equal(tieAtZero.questions[0].breakEven,0)
  assert.equal(decide([offers[0],offers[1],{...offers[2],setup:2321}],241,288).status,'PICK')
  assert.deepEqual(decide(offers.toReversed(),241,288).questions,justAmber.questions.map(q=>({...q,breakEven:2320})))
  assert.equal(runCase(rows,241,288,2320).status,'TIE')
})
test('reject unsupported assumptions rather than silently billing them',()=>{
  assert.throws(()=>readCard('CC1 {}\nCC1 {}'))
  for (const change of [{sku:'P8'},{currency:'USD'},{tax:'excluded'},{to:'D2'},{basis:'tray'},
       {waiveAt:0},{freight:null},{unit:0.5},{min:-1},{setup:undefined},{pieces:0},
       {freight:-1},{discount:'10%'},{pieces:1e12}]){
    assert.throws(()=>plan({...offers[0],...change},241,288))
  }
  for(const [n,c] of [[0,260],[261,260],[0.1,280],[250,NaN],[10,Infinity],[10,1000001]]){
    assert.throws(()=>runCase(rows,n,c))
  }
  assert.throws(()=>catalog(rows.slice(0,-1)))
  assert.throws(()=>catalog(rows.concat(rows[0])))
  assert.throws(()=>catalog(rows.map(x=>x.id==='B'?{...x,split:true}:x)))
  assert.throws(()=>decide([offers[0],offers[0]],240,288))
  assert.throws(()=>runCase(rows,241,288,'2320'))
})
