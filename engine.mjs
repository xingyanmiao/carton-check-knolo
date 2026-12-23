// Carton Check • all amounts in integer fen. Pure functions also run in review.html.
function ensure(ok, reason) {
  if (!ok) throw new Error(reason)
}
function count(n, name, zero = false) {
  ensure(Number.isSafeInteger(n) && n >= (zero ? 0 : 1) && n <= 1000000, name)
  return n
}
function shape(row, fields) {
  ensure(row && Object.keys(row).sort().join('|') === fields.split(' ').sort().join('|'), 'Unexpected or missing inputs')
}
export function readCard(text) {
  const lines = text.split(/\r?\n/).filter(l => l.startsWith('CC1 '))
  ensure(lines.length === 1, 'Expected one CC1 record')
  return JSON.parse(lines[0].slice(4))
}
export function catalog(rows) {
  const map = new Map(rows.map(x => [x.id, x]))
  ensure(map.size === rows.length && [...map.keys()].sort().join(',') === 'A,B,F,J,P,U,W', 'Card set')
  function check(id, fields) {
    const r = map.get(id)
    shape(r, ['id', ...Object.keys(fields)].join(' '))
    for (const [key, value] of Object.entries(fields)) ensure(r[key] === value, 'Unsupported policy ' + id)
  }
  check('U',{type:'units',ctn:'CTN',each:'EA',currency:'CNY',sku:'P7',to:'D1',tax:'included'})
  check('B',{type:'capacity',split:false,allowPartial:false,capInclusive:true})
  check('W',{type:'waiver',threshold:'inclusive',setup:'per-order',cost:'total'})
  check('F',{type:'unpriced',minFee:0,holdOnTie:true})
  const offers = ['J','P','A'].map(k => map.get(k))
  offers.forEach(v => validate(v, map.get('U')))
  return offers
}
function validate(v, scope) {
  shape(v, 'id vendor sku currency tax to unit basis trays pieces min setup freight waiveAt')
  ensure(typeof v.vendor === 'string' && /^[A-Za-z]{1,28}$/.test(v.vendor), 'Vendor label')
  for (const k of ['sku','currency','to','tax']) ensure(v[k] === scope[k], 'Check ' + k)
  ensure([scope.ctn,scope.each].includes(v.basis), 'Billing unit')
  for (const k of ['unit','trays','pieces','min']) count(v[k],k)
  count(v.setup,'setup',true)
  if (v.waiveAt !== null) {
    count(v.waiveAt,'waiveAt')
    ensure(v.freight !== null, 'Unpriced fee must be flat')
  }
  if (v.freight !== null) count(v.freight,'freight',true)
}
const scope = {sku:'P7',currency:'CNY',tax:'included',to:'D1',ctn:'CTN',each:'EA'}
// Between price discontinuities the cost strictly increases with the carton count.
export function plan(v, need, cap) {
  validate(v, scope)
  count(need,'demand'); count(cap,'capacity')
  ensure(cap >= need, 'Demand exceeds capacity')
  const size = v.trays * v.pieces
  const first = Math.max(v.min, Math.ceil(need / size))
  const last = Math.floor(cap / size)
  const base = {id:v.id, vendor:v.vendor, first, last, size}
  if (first > last) return {...base, unavailable:true, choices:[]}
  const counts = [first]
  if (v.waiveAt !== null && first < v.waiveAt && v.waiveAt <= last) counts.push(v.waiveAt)
  const choices = counts.map(n => {
    const qty = n * size, goods = v.unit * (v.basis === 'EA' ? qty : n)
    const delivery = v.waiveAt !== null && n >= v.waiveAt ? 0 : v.freight
    const subtotal = goods + v.setup, floor = subtotal + (delivery ?? 0)
    return {cartons:n, qty, spare:qty - need, goods, setup:v.setup, delivery, floor,
      total: delivery === null ? null : floor}
  })
  const best = choices.reduce((a,b) => b.floor < a.floor ? b : a)
  return {...base, choices, best}
}
export function decide(offers, need, cap) {
  ensure(Array.isArray(offers) && offers.length > 0, 'No quotes')
  ensure(new Set(offers.map(v => v.id)).size === offers.length, 'Duplicate quote')
  const plans = offers.map(v => plan(v,need,cap))
  const usable = plans.filter(p => p.best)
  const known = usable.filter(p => p.best.total !== null)
  const lead = known.length ? Math.min(...known.map(p => p.best.total)) : null
  const confirmed = known.filter(p => p.best.total === lead).map(p => p.id).sort()
  const questions = usable.filter(p => p.best.total === null && (lead === null || p.best.floor <= lead))
    .map(p => ({id:p.id, breakEven:lead === null ? null : lead - p.best.floor}))
    .sort((a,b) => a.id.localeCompare(b.id))
  const status = !usable.length ? 'NO_FIT' : questions.length ? 'ASK' : confirmed.length > 1 ? 'TIE' : 'PICK'
  return {need, cap, status, lead, confirmed, questions, winners:questions.length ? [] : confirmed, plans}
}
export function runCase(rows, need=241, cap=288, amber='skip') {
  const offers = catalog(rows)
  if (amber === 'skip') offers.pop()
  else if (amber !== null) offers[2] = {...offers[2], freight:count(amber,'confirmed fee',true)}
  return decide(offers, need, cap)
}
export const scenarios = [
  {name:'narrow', need:241, cap:264, amber:'skip', outcome:['PICK','P',57000]},
  {name:'one-short',need:241, cap:287, amber:'skip', outcome:['PICK','P',57000]},
  {name:'room', need:241, cap:288, amber:'skip', outcome:['PICK','J',56400]},
  {name:'pending',need:241, cap:288, amber:null, outcome:['ASK','',56400]},
  {name:'below', need:241, cap:288, amber:2319, outcome:['PICK','A',56399]},
  {name:'match', need:241, cap:288, amber:2320, outcome:['TIE','A,J',56400]},
  {name:'above', need:241, cap:288, amber:2321, outcome:['PICK','J',56400]},
  {name:'no-fit',need:241,cap:249,amber:null,outcome:['NO_FIT','',null]},
  {name:'no-need-to-ask',need:281,cap:300,amber:null,outcome:['PICK','J',56400]},
]
export function summarize(rows) {
  return scenarios.map(({name,need,cap,amber,outcome}) => {
    const r=runCase(rows,need,cap,amber)
    const actual=[r.status,r.winners.join(','),r.lead]
    ensure(JSON.stringify(actual)===JSON.stringify(outcome),'Unexpected result in '+name)
    return {name,need,cap,amber,status:r.status,winners:r.winners,confirmedBestFen:r.lead,ask:r.questions}
  })
}
