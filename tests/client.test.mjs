import assert from 'node:assert/strict';import {inventory,report,debtRows,validateGraph,legacyCalc} from '../web/model.js';
const x=(kind,id,value)=>({kind,id,value:{id,...value}});const items=[
 x('product','p',{name:'Berus',price:10}),x('stock','s',{productId:'p',date:'2027-01-01',qty:6,cost:5,extra:0,method:'tunai'}),
 x('stock','t',{productId:'p',date:'2027-01-02',qty:4,cost:8,extra:4,method:'paylater'}),x('sale','a',{productId:'p',date:'2027-01-03',qty:7,price:15,fee:2}),
 x('capital','c',{date:'2027-01-01',name:'Modal',direction:'masuk',amount:100}),x('debt','d',{date:'2027-01-01',name:'Hutang',mode:'tunai',principal:100,total:110,monthly:10}),x('payment','m',{date:'2027-01-04',debtId:'d',amount:10}),x('affiliate','f',{date:'2027-01-04',amount:5}),x('expense','e',{date:'2027-01-04',amount:3})];
const i=inventory(items);assert.equal(i.products[0].qty,3);assert.equal(i.cogs.a,39);assert.equal(i.products[0].cost,27);assert.equal(i.margin.a,64);
const r=report(items,'2027-01-01','2027-01-31');assert.equal(r.revenue,105);assert.equal(r.profit,66);assert.equal(r.cashIn,310);assert.equal(r.cashOut,45);assert.equal(r.cashNet,265);assert.equal(r.stockCredit,36);assert.equal(debtRows(items)[0].remaining,100);
assert.equal(validateGraph(items),'');assert.ok(validateGraph(items.map(a=>a.id==='a'?{...a,value:{...a.value,qty:11}}:a)));assert.ok(validateGraph(items.filter(x=>x.id!=='d')));
const legacy=legacyCalc({qty:6,sold:6,cost:5,price:10,shipping:0,fees:0,affiliate:0});assert.equal(legacy.surplus,30);
console.log('PASS: FIFO, expense and commission, credit vs cash, capital and debt excluded from profit, payment balance, legacy formula');
