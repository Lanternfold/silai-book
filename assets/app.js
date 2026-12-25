'use strict';
const CATS=['Fabric','Tailoring','Embroidery','Trims & accessories','Dyeing & printing','Transport','Rent','Salaries','Marketing','Other'];
const MODES=['UPI','Cash','Bank transfer','Card','Cheque'];
const blank=()=>({version:1,expenses:[],invoices:[],next:1,settings:{name:'My Boutique',phone:'',address:'',gstin:'',upi:'',prefix:'INV-',notes:'Thank you for your business.'}});

// Money is kept as whole paise so totals never drift.
const paise=v=>Math.round((parseFloat(String(v).replace(/,/g,''))||0)*100);
const money=p=>(p<0?'-':'')+'₹'+(Math.abs(p)/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const rupees=p=>p?String(p/100):'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const nice=d=>d?d.split('-').reverse().join('/'):'';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);

function totals(i){
  const sub=sum(i.items,x=>Math.round(x.qty*x.rate));
  const disc=Math.min(i.discount||0,sub);
  const gst=Math.round((sub-disc)*(i.gst||0)/100);
  const total=sub-disc+gst, paid=sum(i.payments,p=>p.amount);
  return{sub,disc,gst,total,paid,due:total-paid};
}
function status(i){
  const t=totals(i);
  if(t.due<=0)return'Paid';
  if(i.due&&i.due<today())return'Overdue';
  return t.paid>0?'Part paid':'Unpaid';
}
const invoiceCost=id=>sum(data.expenses.filter(e=>e.invoice===id),e=>e.amount);

let broken=false;
function parseData(text){
  const d=JSON.parse(text);
  if(!d||!Array.isArray(d.expenses)||!Array.isArray(d.invoices))throw new Error('not a backup');
  return Object.assign(blank(),d,{settings:Object.assign(blank().settings,d.settings)});
}
function load(){
  const text=window.Android?Android.load():(localStorage.getItem('silaibook')||'');
  if(!text)return blank();
  try{return parseData(text)}catch(e){broken=true;return blank()}
}
let data=load();
function save(){
  if(broken){alert('Saved data could not be read, so nothing will be overwritten. Restore a backup first.');return false}
  const s=JSON.stringify(data);
  if(window.Android){if(!Android.save(s)){alert('Could not save. Check phone storage.');return false}}
  else localStorage.setItem('silaibook',s);
  return true;
}

let tab='home',form=null,month=today().slice(0,7),cat='',draft=null;
const $=id=>document.getElementById(id);
const val=id=>$(id).value.trim();
const opts=(list,sel)=>list.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(t)}</option>`}).join('');
const field=(id,label,v='',type='text',extra='')=>`<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}" ${extra}>`;
const num='inputmode="decimal"';
const btn=(text,action,cls='')=>`<button class="btn ${cls}" onclick="${action}">${text}</button>`;
const list=(rows,empty)=>`<div class="list">${rows.join('')||`<div class="empty">${empty}</div>`}</div>`;
const card=(label,v,cls='')=>`<div class="card"><small>${label}</small><b class="${cls}">${v}</b></div>`;

function render(){
  $('title').textContent=form?form.title:data.settings.name;
  $('nav').innerHTML=[['home','Home'],['expenses','Expenses'],['invoices','Invoices'],['more','Settings']]
    .map(([k,t])=>`<button class="${tab===k?'on':''}" onclick="go('${k}')">${t}</button>`).join('');
  $('main').innerHTML=form?form.html():VIEWS[tab]();
}
function go(t){tab=t;form=null;render();scrollTo(0,0)}
function open_(title,html){form={title,html};render();scrollTo(0,0)}
function close_(){form=null;render()}
function back(){if(form){close_();return true}if(tab!=='home'){go('home');return true}return false}

const expenseRow=e=>`<div class="row" onclick="editExpense('${e.id}')"><div>${esc(e.category)}<br><small>${nice(e.date)}${e.vendor?' · '+esc(e.vendor):''}${e.note?' · '+esc(e.note):''}</small></div><div>${money(e.amount)}<br><small class="${e.paid?'':'bad'}">${e.paid?esc(e.mode):'To pay'}</small></div></div>`;
const invoiceRow=i=>{const t=totals(i),s=status(i);return`<div class="row" onclick="viewInvoice('${i.id}')"><div>${esc(i.client)}<br><small>${esc(i.number)} · ${nice(i.date)}</small></div><div>${money(t.total)}<br><small class="${s==='Paid'?'good':'bad'}">${s}${t.due>0?' · '+money(t.due)+' due':''}</small></div></div>`};
const newest=a=>[...a].sort((x,y)=>y.date.localeCompare(x.date)||y.id.localeCompare(x.id));
const monthFilter=()=>`<input type="month" value="${month}" onchange="month=this.value;render()" aria-label="Month">`;
const inMonth=d=>!month||d.startsWith(month);

const VIEWS={
  home(){
    const ex=data.expenses.filter(e=>inMonth(e.date));
    const spent=sum(ex,e=>e.amount);
    const received=sum(data.invoices.flatMap(i=>i.payments).filter(p=>inMonth(p.date)),p=>p.amount);
    const paidOut=sum(data.expenses.filter(e=>e.paid&&inMonth(e.paidOn||e.date)),e=>e.amount);
    const owed=data.invoices.filter(i=>totals(i).due>0);
    const by={};ex.forEach(e=>by[e.category]=(by[e.category]||0)+e.amount);
    return`<div class="filters">${monthFilter()}</div><div class="cards">
    ${card('Money received',money(received),'good')}${card('Money paid out',money(paidOut))}
    ${card('Net cash',money(received-paidOut),received<paidOut?'bad':'good')}${card('Total expenses',money(spent))}
    ${card('Clients owe you (all time)',money(sum(owed,i=>totals(i).due)),'bad')}${card('You owe vendors (all time)',money(sum(data.expenses.filter(e=>!e.paid),e=>e.amount)),'bad')}</div>
    <h3>Where the money went</h3>${list(Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="row"><div>${esc(k)}</div><div>${money(v)}</div></div>`),'No expenses this month')}
    <h3>Pending from clients</h3>${list(newest(owed).map(invoiceRow),'Nothing pending')}
    ${btn('+ Add expense','editExpense()')}${btn('+ New invoice','editInvoice()','alt')}`;
  },
  expenses(){
    const rows=newest(data.expenses.filter(e=>inMonth(e.date)&&(!cat||e.category===cat)));
    return`<div class="filters">${monthFilter()}<select onchange="cat=this.value;render()" aria-label="Category">${opts([['','All categories'],...CATS],cat)}</select></div>
    <p><b>${money(sum(rows,e=>e.amount))}</b> <small>${rows.length} entries</small></p>${list(rows.map(expenseRow),'No expenses yet')}
    <button class="btn fab" onclick="editExpense()">+ Expense</button>`;
  },
  invoices(){
    return list(newest(data.invoices).map(invoiceRow),'No invoices yet')+'<button class="btn fab" onclick="editInvoice()">+ Invoice</button>';
  },
  more(){
    const s=data.settings;
    return`<h3>Your business (printed on invoices)</h3>${field('sname','Business name',s.name)}${field('sphone','Phone',s.phone,'tel')}
    ${field('saddr','Address',s.address)}${field('sgstin','GSTIN (optional)',s.gstin)}${field('supi','UPI ID (optional)',s.upi)}
    ${field('sprefix','Invoice number prefix',s.prefix)}${field('snotes','Footer note on invoices',s.notes)}${btn('Save','saveSettings()')}
    <h3>Your data</h3><p class="mute">Everything stays on this phone. Send a backup to Drive or email regularly.</p>
    ${btn('Back up all data','backup()','alt')}${btn('Restore from backup','pickRestore()','alt')}
    ${btn('Export expenses (Excel/CSV)','exportExpenses()','alt')}${btn('Export invoices (Excel/CSV)','exportInvoices()','alt')}`;
  }
};

function editExpense(id){
  const e=data.expenses.find(x=>x.id===id)||{date:today(),category:cat||'Fabric',amount:0,paid:true,mode:'UPI'};
  const invs=[['','None'],...newest(data.invoices).map(i=>[i.id,i.number+' · '+i.client])];
  open_(id?'Edit expense':'New expense',()=>`${field('eamt','Amount (₹)',rupees(e.amount),'text',num)}
  <label for="ecat">Category</label><select id="ecat">${opts(CATS,e.category)}</select>
  ${field('edate','Date',e.date,'date')}${field('evendor','Paid to (vendor / karigar)',e.vendor||'')}${field('enote','Note',e.note||'')}
  <label for="epaid">Status</label><select id="epaid">${opts([['1','Paid'],['0','To pay later']],e.paid?'1':'0')}</select>
  <label for="emode">Payment mode</label><select id="emode">${opts(MODES,e.mode)}</select>
  <label for="einv">For client order (to see profit)</label><select id="einv">${opts(invs,e.invoice||'')}</select>
  ${btn('Save',`saveExpense('${id||''}')`)}${id?btn('Delete',`removeItem('expenses','${id}')`,'del'):''}`);
}
function saveExpense(id){
  const amount=paise(val('eamt'));
  if(amount<=0)return alert('Enter an amount');
  const old=data.expenses.find(x=>x.id===id);
  const paid=val('epaid')==='1',date=val('edate')||today();
  // Date the money actually left: later of the bill date and "marked paid" for credit purchases.
  const paidOn=!paid?'':old?(old.paid?(old.paidOn===old.date?date:old.paidOn):today()):date;
  const e={id:id||uid(),amount,category:val('ecat'),date,vendor:val('evendor'),note:val('enote'),paid,paidOn,mode:val('emode'),invoice:val('einv')};
  if(old)Object.assign(old,e);else data.expenses.push(e);
  if(save())close_();
}
function removeItem(kind,id){
  if(!confirm('Delete this permanently?'))return;
  data[kind]=data[kind].filter(x=>x.id!==id);
  if(kind==='invoices')data.expenses.forEach(e=>{if(e.invoice===id)e.invoice=''});
  if(save())close_();
}

function editInvoice(id){
  const i=data.invoices.find(x=>x.id===id);
  draft=i?JSON.parse(JSON.stringify(i)):{client:'',phone:'',date:today(),due:'',gst:0,discount:0,items:[{name:'',qty:1,rate:0}],payments:[]};
  draft.advance='';
  open_(i?'Edit '+i.number:'New invoice',()=>`${field('iclient','Client name',draft.client)}${field('iphone','Client phone',draft.phone,'tel')}
  ${field('idate','Invoice date',draft.date,'date')}${field('idue','Due date (optional)',draft.due,'date')}
  <h3>Items</h3>${draft.items.map((x,n)=>`<div class="item"><input id="n${n}" placeholder="Item, e.g. Lehenga stitching" value="${esc(x.name)}"><input id="q${n}" ${num} placeholder="Qty" aria-label="Quantity" value="${x.qty||''}"><input id="r${n}" ${num} placeholder="Rate ₹" aria-label="Rate" value="${rupees(x.rate)}"><button onclick="dropItem(${n})" aria-label="Remove item">×</button></div>`).join('')}
  ${btn('+ Add item','addItem()','alt')}${field('idisc','Discount (₹)',rupees(draft.discount),'text',num)}${field('igst','GST % (leave empty if none)',draft.gst||'','text',num)}
  ${id?'':field('iadv','Advance received (₹)',draft.advance,'text',num)}
  ${btn('Save invoice',`saveInvoice('${id||''}')`)}`);
}
function readDraft(){
  Object.assign(draft,{client:val('iclient'),phone:val('iphone'),date:val('idate')||today(),due:val('idue'),discount:Math.max(0,paise(val('idisc'))),gst:Math.max(0,parseFloat(val('igst'))||0)});
  draft.items=draft.items.map((x,n)=>({name:val('n'+n),qty:parseFloat(val('q'+n))||0,rate:paise(val('r'+n))}));
  if($('iadv'))draft.advance=val('iadv');
}
function addItem(){readDraft();draft.items.push({name:'',qty:1,rate:0});render()}
function dropItem(n){readDraft();if(draft.items.length>1)draft.items.splice(n,1);render()}
function saveInvoice(id){
  readDraft();
  const items=draft.items.filter(x=>x.name&&x.qty>0&&x.rate>0);
  if(!draft.client)return alert('Enter the client name');
  if(!items.length||items.length!==draft.items.filter(x=>x.name||x.rate).length)return alert('Each item needs a name, quantity and rate');
  const{advance,...inv}=draft;inv.items=items;
  const t=totals(inv),adv=paise(advance);
  if(adv<0||(!id&&adv>t.total))return alert('Advance must be between 0 and the total');
  if(id&&t.paid>t.total)return alert('Total is less than what is already received');
  if(!id){
    inv.id=uid();inv.number=data.settings.prefix+String(data.next++).padStart(3,'0');
    if(adv)inv.payments.push({date:inv.date,amount:adv,mode:'UPI'});
    data.invoices.push(inv);
  }else Object.assign(data.invoices.find(x=>x.id===id),inv);
  if(save())viewInvoice(inv.id);
}
function viewInvoice(id){
  const i=data.invoices.find(x=>x.id===id);
  if(!i)return close_();
  tab='invoices';
  open_(i.number,()=>{const t=totals(i),cost=invoiceCost(id);return`<div class="cards">${card('Total',money(t.total))}${card('Balance due',money(t.due),t.due>0?'bad':'good')}
  ${card('Order expenses',money(cost))}${card('Profit (before GST)',money(t.total-t.gst-cost),t.total-t.gst<cost?'bad':'good')}</div>
  <h3>${esc(i.client)} · ${status(i)}</h3>${list(i.items.map(x=>`<div class="row"><div>${esc(x.name)}<br><small>${x.qty} × ${money(x.rate)}</small></div><div>${money(Math.round(x.qty*x.rate))}</div></div>`),'')}
  <h3>Payments received</h3>${list(i.payments.map((p,n)=>`<div class="row" onclick="removePayment('${id}',${n})"><div>${nice(p.date)}<br><small>${esc(p.mode)} · tap to remove</small></div><div class="good">${money(p.amount)}</div></div>`),'No payments yet')}
  ${t.due>0?`${field('pamt','Payment received (₹)',rupees(t.due),'text',num)}${field('pdate','Date',today(),'date')}<label for="pmode">Mode</label><select id="pmode">${opts(MODES,'UPI')}</select>${btn('Record payment',`addPayment('${id}')`)}`:''}
  ${btn('Share PDF invoice',`sharePdf('${id}')`)}${t.due>0?btn('Send payment reminder',`remind('${id}')`,'alt'):''}
  ${btn('Edit invoice',`editInvoice('${id}')`,'alt')}${btn('Delete invoice',`removeItem('invoices','${id}')`,'del')}`});
}
function addPayment(id){
  const i=data.invoices.find(x=>x.id===id),amount=paise(val('pamt'));
  if(amount<=0||amount>totals(i).due)return alert('Enter an amount up to the balance due');
  i.payments.push({date:val('pdate')||today(),amount,mode:val('pmode')});
  if(save())render();
}
function removePayment(id,n){
  if(!confirm('Remove this payment?'))return;
  data.invoices.find(x=>x.id===id).payments.splice(n,1);
  if(save())render();
}
function message(i){
  const t=totals(i),s=data.settings;
  return`Hi ${i.client}, ${t.due>0?`a balance of ${money(t.due)} is pending on invoice ${i.number}`:`thank you, invoice ${i.number} is paid in full`}.${t.due>0&&s.upi?` UPI: ${s.upi}`:''}\n– ${s.name}`;
}
function remind(id){const m=message(data.invoices.find(x=>x.id===id));window.Android?Android.shareText(m):alert(m)}
function pdfData(i){
  const t=totals(i),s=data.settings;
  const rows=[['Subtotal',money(t.sub)]];
  if(t.disc)rows.push(['Discount','-'+money(t.disc)]);
  if(t.gst)rows.push([`GST ${i.gst}%`,money(t.gst)]);
  rows.push(['Total',money(t.total)],['Received',money(t.paid)],['Balance due',money(t.due)]);
  return{file:i.number+'.pdf',number:i.number,date:nice(i.date),due:nice(i.due),business:s.name,
    businessInfo:[s.address,s.phone,s.gstin&&'GSTIN: '+s.gstin].filter(Boolean).join('\n'),
    client:[i.client,i.phone].filter(Boolean).join('\n'),
    items:i.items.map(x=>[x.name,String(x.qty),money(x.rate),money(Math.round(x.qty*x.rate))]),totals:rows,
    notes:[s.upi&&t.due>0?'Pay by UPI: '+s.upi:'',s.notes].filter(Boolean).join('\n'),message:message(i)};
}
function sharePdf(id){const d=pdfData(data.invoices.find(x=>x.id===id));window.Android?Android.sharePdf(JSON.stringify(d)):console.log(d)}

function saveSettings(){
  Object.assign(data.settings,{name:val('sname')||'My Boutique',phone:val('sphone'),address:val('saddr'),gstin:val('sgstin'),upi:val('supi'),prefix:val('sprefix'),notes:val('snotes')});
  if(save()){render();alert('Saved')}
}
function exportFile(name,mime,text){window.Android?Android.shareFileText(name,mime,text):console.log(text)}
function backup(){exportFile(`silaibook-backup-${today()}.json`,'application/json',JSON.stringify(data))}
function pickRestore(){window.Android&&Android.pickBackup()}
function restore(text){
  let d;try{d=parseData(text)}catch(e){return alert('That is not a backup from this app')}
  if(!confirm(`Replace everything on this phone with this backup (${d.expenses.length} expenses, ${d.invoices.length} invoices)?`))return;
  data=d;broken=false;if(save())go('home');
}
// Quote every cell; neutralise text that a spreadsheet would run as a formula.
const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
const csv=rows=>'\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
function exportExpenses(){exportFile('expenses.csv','text/csv',csv([['Date','Category','Vendor','Note','Amount','Status','Mode','Invoice'],...newest(data.expenses).map(e=>[e.date,e.category,e.vendor,e.note,e.amount/100,e.paid?'Paid':'To pay',e.mode,data.invoices.find(i=>i.id===e.invoice)?.number||''])]))}
function exportInvoices(){exportFile('invoices.csv','text/csv',csv([['Number','Date','Client','Phone','Total','GST','Received','Due','Status'],...newest(data.invoices).map(i=>{const t=totals(i);return[i.number,i.date,i.client,i.phone,t.total/100,t.gst/100,t.paid/100,t.due/100,status(i)]})]))}

render();
if(broken)alert('Saved data could not be read. Restore a backup from Settings.');
