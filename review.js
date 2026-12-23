const el=id=>document.getElementById(id), text=(id,t)=>el(id).textContent=t
let zh=location.hash==='#zh'||new URLSearchParams(location.search).get('lang')==='zh'
const T=(a,b)=>zh?b:a
const money=f=>'¥'+(f/100).toFixed(2)
const names={J:['Jade','翡翠'],P:['Pine','青松'],A:['Amber','琥珀']}
const nameFor=id=>T(...names[id])
const samples=[
 [241,287,'skip','1 · Tight fit','1 · 最多 287 支'],
 [241,288,'skip','2 · One more slot','2 · 多放一支'],
 [241,288,'unknown','3 · Unknown freight','3 · 运费待定'],
 [241,288,'2320','4 · Tie at ¥23.20','4 · 同价临界点']
]
const fees=[['skip','Leave Amber out','先看两家'],['unknown','Awaiting a price','运费待确认'],['0','¥0.00 · confirmed','¥0.00 · 已确认包邮'],['2319','¥23.19','¥23.19'],['2320','¥23.20','¥23.20'],['2321','¥23.21','¥23.21']]
const inputs=()=>[+el('n').value,+el('c').value,el('a').value]
const options=(id,rows,current)=>{el(id).replaceChildren(...rows.map(([k,v])=>new Option(v,k)));if(current!==undefined)el(id).value=current}
function setValues(n,c,a){
  el('n').value=n;el('c').min=n;el('c').value=c;el('a').value=a;draw()
}
function draw(){
  const [n,c,a]=inputs()
  text('nv',n);text('cv',c)
  const d=runCase(D.rows,n,c,a==='skip'?a:a==='unknown'?null:+a)
  ;[...el('modes').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(samples[i][0]===n&&samples[i][1]===c&&samples[i][2]===a)))
  const j=d.plans[0],p=d.plans[1],winner=d.plans.find(plan=>d.winners.includes(plan.id))
  const chosen=d.winners.map(nameFor).join(' + ')
  let label,explain
  if(d.status==='ASK'){
    label=T('Ask Amber for freight','先问琥珀的运费')
    const point=d.questions[0].breakEven
    explain=point===null?T('No complete feasible offer yet. Request a delivered total.','能装下的方案都缺少总价，需要确认含运费金额。'):
      T('The confirmed low is '+money(d.lead)+'. At '+money(point)+' in shipping, Amber ties. Below it, Amber wins.','已确认的最低总额是 '+money(d.lead)+'。琥珀的运费为 '+money(point)+' 时打平，低于该值时更便宜。')
  }else if(d.status==='TIE'){
    label=T('Tie','并列')+' · '+chosen+' · '+money(d.lead)
    explain=T('Keep both offers. A price comparison alone cannot decide.','两家总价相同，保留两个选择。')
  }else if(d.status==='NO_FIT'){
    label=T('No full cartons fit','没有整箱方案能放下')
    explain=T('Confirm more space or request different pack sizes.','请先确认可用仓位，或询问是否能换包装规格。')
  }else{
    const v=winner.best
    label=chosen+' · '+money(d.lead)
    explain=T(v.cartons+' cartons, '+v.qty+' pens, '+v.spare+' spare. ',v.cartons+' 箱，共 '+v.qty+' 支，多备 '+v.spare+' 支。')
    if(winner.id==='J'&&j.choices.length===2&&j.best===j.choices[1]){
      const amount=money(j.choices[0].total-j.best.total)
      explain+=T('Reaching the free-shipping threshold saves '+amount+' on the Jade order.','跨过包邮门槛，同一家就能省 '+amount+'。')
    }else if(j.last===11&&n<=264)explain+=T('Jade needs space for 288 pens to waive shipping.','翡翠满 12 箱才包邮，至少需要 288 支的空间。')
    if(a==='unknown'&&d.plans[2].best)explain+=T(' Amber would cost more even with free shipping.','即便琥珀包邮也更贵。')
  }
  const outcome=el('status')
  outcome.classList.toggle('ask',['ASK','NO_FIT'].includes(d.status))
  outcome.dataset.status=d.status
  outcome.replaceChildren(...[label,explain].map((v,i)=>{let h=document.createElement(i?'p':'h2');h.textContent=v;return h}))
  el('numbers').innerHTML=d.plans.map(plan=>{
    const b=plan.best,v=D.rows.find(x=>x.id===plan.id)
    const cap=T('Maximum '+plan.last+' cartons. Needs '+plan.first+'.','至多放 '+plan.last+' 箱，至少需要 '+plan.first+' 箱。')
    const tag=d.winners.includes(plan.id)?'<span class="flag">'+T('Lowest total','最低总额')+'</span>':''
    const basis=money(v.unit)+T(v.basis==='CTN'?' / carton':' / pen',v.basis==='CTN'?' / 箱':' / 支')
    const unit=T(plan.size+' per carton','每箱 '+plan.size+' 支')
    const head='<div class="row"><strong>'+nameFor(plan.id)+' '+tag+'</strong><b>'+(b?(b.total===null?'≥ ':'')+money(b.floor):T('No fit','放不下'))+'</b></div>'
    if(!b)return '<div class="plan muted">'+head+'<p>'+cap+'</p></div>'
    const boxes=Array.from({length:b.cartons},(_,i)=>'<i class="'+(i>=plan.first?'step':plan.id.toLowerCase())+'"></i>').join('')
    return '<div class="plan">'+head+'<p>'+basis+' · '+unit+' · '+T(b.cartons+' cartons',b.cartons+' 箱')+'</p><div aria-hidden="true" class="bar">'+boxes+'</div><p class="sub">'+
      T('Goods ','货款 ')+money(b.goods)+' + '+T('setup ','开版 ')+money(b.setup)+' + '+T('freight ','运费 ')+(b.delivery===null?'?':money(b.delivery))+'</p>'+
      (plan.choices.length>1?'<small class="delta">'+plan.choices.map(x=>T(x.cartons+' cartons ',x.cartons+' 箱 ')+money(x.total)).join(' → ')+'</small>':'')+'</div>'
  }).join('')
}
function showProof(){
  const row=D.proof.find(p=>p.key===el('proof').value)
  text('trace',JSON.stringify(row,null,2))
}
function showCard(){text('cardtext',D.cards.find(c=>c.id===el('source').value).body)}
function display(){
  document.documentElement.lang=zh?'zh-CN':'en'
  text('lang',T('中文','English'))
  text('labLink',T('Check the evidence ↓','核对依据 ↓'))
  text('strap',T('01  /  Order simulation','01  /  模拟订单'))
  text('title',T('Buy one more carton. Pay ¥23 less.','多买一箱，反而省了 23 元'))
  text('deck',T('You need 241 pens. Jade charges ¥70 for delivery until the twelfth carton. Switch the storage limit from 287 to 288 and see why a different supplier wins.','要买 241 支笔。翡翠每箱装 24 支，运费 70 元，满 12 箱包邮。把仓位从 287 支调到 288 支，看看哪家的总价更低。'))
  text('warn',T('Fictional quotes','报价均为虚构'))
  text('brief',T('One SKU, one destination, tax included. Whole cartons only. Pick a single supplier.','同一货号、同一地点、均含税。整箱起订，只选一家。'))
  text('nt',T('Pens needed','需求量'));text('ct',T('Storage limit','最多能放'))
  text('at',T('Amber shipping','第三家 · 琥珀运费'))
  const fee=el('a').value||'skip'
  options('a',fees.map(([v,a,b])=>[v,T(a,b)]),fee)
  el('modes').replaceChildren(...samples.map(([n,c,a,en,cn])=>{let b=document.createElement('button');b.textContent=T(en,cn);b.onclick=()=>setValues(n,c,a);return b}))
  text('stamp',T('02  /  Replayed searches','02  /  查询回放'))
  text('why',T('A verified search can miss the quote.','验证通过，也可能漏掉一份报价。'))
  text('guide',T('Same image, same Chinese words. The pinned tools drop unquoted two-character terms. Try comparing the stored receipts.','同一份资料、同样的中文词。这个版本的工具会忽略没有加引号的两个字的搜索词。下面是两次实际查询。'))
  el('compare').replaceChildren(...['short','J-zh'].map((id,i)=>{
    const item=D.proof.find(q=>q.key===id),card=document.createElement('div');card.className='ticket'+(i?'':' bad')
    const tag=document.createElement('small');tag.textContent=i?T('Quoted terms','分别加引号'):T('Raw query','直接搜')
    const code=document.createElement('code');code.textContent=item.query
    const stats=document.createElement('p');stats.textContent=T(item.terms+' terms · '+item.hits+' hits',item.terms+' 个检索词 · '+item.hits+' 条结果')
    const ok=document.createElement('p');ok.className='s'
    ok.textContent=(item.verify.ok?'✓ '+T('Replay verified','回放验证通过'):'?')+' · '+(item.supportsCard?T('Jade found','找到翡翠'):T('No quote','无报价依据'))
    const btn=document.createElement('button');btn.textContent=T('View receipt','查看回执')
    btn.onclick=()=>{el('snapshot').parentNode.open=true;el('proof').value=id;showProof();el('snapshot').scrollIntoView({block:'start'})}
    card.append(tag,code,stats,ok,btn);return card
  }))
  text('lesson',T('The receiver requires a full match and reads the correct object before doing arithmetic. A separate exhaustive test covers 210,525 supplier and capacity combinations.','计算前要求全部词命中，并核对原文和资料编号。另用逐箱枚举法独立检查了 210,525 种商家、需求量与仓位组合。'))
  text('cardsTitle',T('Read all seven bilingual source cards','阅读 7 张双语原始资料'))
  text('cardLabel',T('Source','资料'))
  options('source',D.cards.map(c=>[c.id,zh?c.zh:c.query]),el('source').value||'J');showCard()
  text('snapshot',T('Inspect the 16 saved verification and citation results','检查 16 组留存的验证与引用结果'))
  text('identity','SHA-256  '+D.pin.sha256)
  options('proof',D.proof.map(c=>[c.key,c.key+' · '+c.query]),el('proof').value||'J-zh');showProof()
  text('boundary',T('This page reads local snapshots. It runs no CLI verification. Use node verify.mjs for a fresh replay. The receipts cover retrieval only. Costs and scenarios are evaluated separately.','本页读取保存的证据。运行 node verify.mjs 可以重新回放。回执只验证查询过程，成本计算另行测试，不代表真实采购报价。'))
  text('finish',T('Offline demo · AI-assisted · No orders or payments','离线演示 · AI 辅助制作 · 无实际订单或付款'))
  draw()
}
el('n').oninput=()=>{el('c').min=el('n').value;draw()};el('c').oninput=draw;el('a').onchange=draw
el('source').onchange=showCard;el('proof').onchange=showProof
el('lang').onclick=()=>{zh=!zh;display()};display()
