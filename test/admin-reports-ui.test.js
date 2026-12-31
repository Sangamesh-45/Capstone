const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function context(){
 const d={from:'2026-01-01',to:'2026-01-31',revenue:1200,bookings:2,customers:2,cancellations:1,occupancy:{occupied:2,rooms:10},series:{daily:[{period:'2026-01-01',revenue:1200,bookings:2}],weekly:[],monthly:[],yearly:[]},hotels:[{name:'Lake Hotel',bookings:2,revenue:1200}],statuses:{confirmed:1,cancelled:1},payments:{paid:1},categories:{Deluxe:1},alerts:[],events:[]};
 const c=vm.createContext({document:{addEventListener(){},querySelector(){return {addEventListener(){}}},documentElement:{dataset:{}}},localStorage:{getItem(){return null}},window:{matchMedia(){return {matches:true}}},URLSearchParams,FormData,state:{hotels:[]},views:{dashboard:async()=>'<h1>Dashboard</h1>'},api:async url=>url.includes('activity')?{items:[]}:d,esc:x=>String(x??''),money:x=>'₹'+x,table:(h,r)=>'<table>'+r+'</table>',empty:()=>'<p>Empty</p>',pageHead:(t,s,a)=>'<h1>'+t+'</h1>'+a});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/admin-lists.js'),'utf8'),c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/admin-reports.js'),'utf8'),c);return c;
}
test('reports show actual analytics and export controls',async()=>{
 const html=await vm.runInContext('views.reports()',context());
 assert.match(html,/Lake Hotel/);assert.match(html,/1200/);assert.match(html,/exportInsights/);assert.match(html,/Availability alerts/);
});
test('dashboard offers date range controls',async()=>{
 const html=await vm.runInContext('views.dashboard()',context());assert.match(html,/dashboardFilters/);
});

