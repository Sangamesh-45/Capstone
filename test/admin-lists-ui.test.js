const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function createListContext(){
 const requests=[];
 const ctx=vm.createContext({
  document:{addEventListener(){}},URLSearchParams,FormData,
  state:{hotels:[]},views:{},
  esc:x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
  money:x=>'₹'+x,statusPill:x=>String(x),
  button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>',
  pageHead:(title,sub,actions)=>'<div class="page-head"><div></div><div class="head-actions">'+actions+'</div></div>',
  table:(headers,rows)=>'<table>'+rows+'</table>',empty:()=>'<p>Empty</p>',
  api:async url=>{requests.push(url);return {items:[],total:0,page:1,totalPages:0};}
 });
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/admin-lists.js'),'utf8'),ctx);
 return {ctx,requests};
}
test('operations lists forward search and pagination to the API',async()=>{
 const {ctx,requests}=createListContext();
 await vm.runInContext("listFilters.customers={q:'Asha'}; listPage.customers=2; renderOperationsList('customers')",ctx);
 const url=new URL(requests[0],'http://localhost');
 assert.equal(url.searchParams.get('q'),'Asha');
 assert.equal(url.searchParams.get('page'),'2');
});
test('booking filters and service and promotion screens render',async()=>{
 const {ctx}=createListContext();
 const booking=await vm.runInContext("renderOperationsList('bookings')",ctx);
 assert.match(booking,/checkInFrom/);
 assert.match(booking,/createdTo/);
 assert.match(await vm.runInContext('views.services()',ctx),/Add service/);
 assert.match(await vm.runInContext('views.promotions()',ctx),/Create coupon/);
});
