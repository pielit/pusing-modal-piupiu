export const kinds=['product','stock','sale','capital','debt','payment','affiliate','expense','record','plan'];
export const labels={product:'Produk',stock:'Stok masuk',sale:'Jualan',capital:'Modal',debt:'Hutang',payment:'Ansuran',affiliate:'Affiliate',expense:'Perbelanjaan',record:'Pusingan lama',plan:'Sasaran bulanan'};
export const money=v=>Math.round((Number(v)||0)*100)/100;
export const sum=(arr,fn)=>money(arr.reduce((n,x)=>n+fn(x),0));
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuching',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const sameMonth=(date,month)=>date?.slice(0,7)===month;
export const defaultPlan=month=>({limit:0,otherDebt:0,target:0,extra:0,living:0,paid:0,due:month+'-18'});
export function byKind(items,kind){return items.filter(x=>x.kind===kind).map(x=>x.value)}
export function inventory(items){
 const products=byKind(items,'product');const slots=new Map(products.map(p=>[p.id,{...p,qty:0,lots:[],cost:0,sold:0}]));
 const movements=items.filter(x=>x.kind==='stock'||x.kind==='sale').sort((a,b)=>a.value.date.localeCompare(b.value.date)||(a.kind===b.kind?String(a.value.created||a.id).localeCompare(String(b.value.created||b.id)):a.kind==='stock'?-1:1));
 let errors=[],cogs={},margin={};
 for(const x of movements){const m=x.value,p=slots.get(m.productId);if(!p){errors.push('Produk bagi transaksi tidak dijumpai.');continue}if(x.kind==='stock'){p.qty+=m.qty;p.lots.push({qty:m.qty,cost:(m.qty*m.cost+(m.extra||0))/m.qty});continue}
 let needed=m.qty,cost=0;if(needed>p.qty){errors.push(p.name+': stok tidak mencukupi pada '+m.date+'.');continue}while(needed>0){const lot=p.lots[0],take=Math.min(needed,lot.qty);cost+=take*lot.cost;lot.qty-=take;needed-=take;if(!lot.qty)p.lots.shift()}p.qty-=m.qty;p.sold+=m.qty;cogs[m.id]=money(cost);margin[m.id]=money(m.qty*m.price-cost-m.fee);
 }
 for(const p of slots.values())p.cost=money(p.lots.reduce((n,l)=>n+l.qty*l.cost,0));
 return {products:[...slots.values()],cogs,margin,errors};
}
export function legacyCalc(r){const q=r.qty||0,s=Math.min(q,r.sold||0),capital=money(q*r.cost),cost=money(capital+r.shipping+r.fees),sales=money(s*r.price),revenue=money(sales+r.affiliate);return {capital,cost,sales,revenue,profit:money(revenue-s*r.cost-r.shipping-r.fees),surplus:money(revenue-cost),stock:q-s}}
export function debtRows(items){const payments=byKind(items,'payment');return byKind(items,'debt').map(d=>({...d,paid:sum(payments.filter(p=>p.debtId===d.id),p=>p.amount),remaining:money(d.total-sum(payments.filter(p=>p.debtId===d.id),p=>p.amount))}))}
export function validateGraph(items){const inv=inventory(items);if(inv.errors.length)return inv.errors[0];const debts=debtRows(items);for(const d of debts)if(d.remaining<-.001)return 'Bayaran melebihi jumlah hutang '+d.name;for(const p of byKind(items,'payment'))if(!debts.some(d=>d.id===p.debtId&&d.date<=p.date))return 'Ansuran memerlukan hutang yang wujud pada tarikh bayaran.';return ''}
export function report(items,from,to){
 const inRange=x=>x.date>=from&&x.date<=to, get=k=>byKind(items,k).filter(inRange),inv=inventory(items),sales=get('sale'),stocks=get('stock'),caps=get('capital'),debts=get('debt'),pays=get('payment'),aff=get('affiliate'),exp=get('expense');
 const revenue=sum(sales,s=>s.qty*s.price), fee=sum(sales,s=>s.fee),cogs=sum(sales,s=>inv.cogs[s.id]||0),commission=sum(aff,a=>a.amount),expenses=sum(exp,e=>e.amount),capitalIn=sum(caps.filter(c=>c.direction==='masuk'),a=>a.amount),capitalOut=sum(caps.filter(c=>c.direction==='keluar'),a=>a.amount),borrowed=sum(debts.filter(d=>d.mode==='tunai'),d=>d.principal),stockCash=sum(stocks.filter(s=>s.method==='tunai'),s=>s.qty*s.cost+s.extra),stockCredit=sum(stocks.filter(s=>s.method==='paylater'),s=>s.qty*s.cost+s.extra),payment=sum(pays,p=>p.amount);
 const cashIn=money(revenue+commission+capitalIn+borrowed),cashOut=money(fee+expenses+capitalOut+stockCash+payment),profit=money(revenue-cogs-fee+commission-expenses);
 const legacy=byKind(items,'record').filter(r=>r.month>=from.slice(0,7)&&r.month<=to.slice(0,7));return {revenue,cogs,fee,commission,expenses,capitalIn,capitalOut,borrowed,stockCash,stockCredit,payment,cashIn,cashOut,cashNet:money(cashIn-cashOut),profit,legacyRevenue:sum(legacy,r=>legacyCalc(r).revenue),legacyProfit:sum(legacy,r=>legacyCalc(r).profit),legacySurplus:sum(legacy,r=>legacyCalc(r).surplus),salesCount:sales.length};
}
