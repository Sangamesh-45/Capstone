'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {Readable}=require('node:stream');
const {createAdminSystem}=require('../admin-system');

function response(){return {status:0,headers:{},body:'',writeHead(status,headers){this.status=status;this.headers=headers;},end(body=''){this.body=String(body);}};}
async function call(system,{method='GET',route,body,headers={}}){const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);req.method=method;req.headers=headers;req.socket={remoteAddress:'127.0.0.1'};const res=response();await system.handle(req,res,new URL(`http://localhost${route}`));return {status:res.status,headers:res.headers,body:res.body?JSON.parse(res.body):null};}

test('admin authentication, CSRF, RBAC, and protected hotel creation',async t=>{
  const dir=fs.mkdtempSync(path.join(__dirname,'..','data','stayease-admin-test-'));
  const oldEmail=process.env.ADMIN_BOOTSTRAP_EMAIL,oldPassword=process.env.ADMIN_BOOTSTRAP_PASSWORD;
  process.env.ADMIN_BOOTSTRAP_EMAIL='owner@stayease.test';process.env.ADMIN_BOOTSTRAP_PASSWORD='test-only-super-admin-password';
  const hotels=[{id:'h1',name:'Test Stay',city:'Kochi',area:'Fort Kochi',price:5000,rating:4.5,type:'Boutique',services:['Wi-Fi'],features:['Wi-Fi'],image:'',description:'Test hotel'}];
  let bookings=[];
  const system=createAdminSystem({dataDir:dir,hotels,readBookings:()=>bookings,writeBookings:x=>{bookings=x;},loadSettings:()=>({supportEmail:'stay@example.test',supportPhone:'+91 90000 00000'}),saveSettings:()=>{},port:3000});
  t.after(()=>{system.close();fs.rmSync(dir,{recursive:true,force:true});if(oldEmail===undefined)delete process.env.ADMIN_BOOTSTRAP_EMAIL;else process.env.ADMIN_BOOTSTRAP_EMAIL=oldEmail;if(oldPassword===undefined)delete process.env.ADMIN_BOOTSTRAP_PASSWORD;else process.env.ADMIN_BOOTSTRAP_PASSWORD=oldPassword;});
  const unauthorized=await call(system,{route:'/api/admin/rooms'});assert.equal(unauthorized.status,401);
  const failed=await call(system,{method:'POST',route:'/api/admin/auth/login',body:{email:'owner@stayease.test',password:'wrong-password'}});assert.equal(failed.status,401);
  const login=await call(system,{method:'POST',route:'/api/admin/auth/login',body:{email:'owner@stayease.test',password:'test-only-super-admin-password'}});assert.equal(login.status,200);assert.ok(login.headers['Set-Cookie']);
  const cookie=login.headers['Set-Cookie'].split(';')[0];const headers={cookie,'x-admin-csrf':login.body.csrf};
  const dashboard=await call(system,{route:'/api/admin/summary',headers});assert.equal(dashboard.status,200);assert.equal(dashboard.body.hotels.total,1);assert.equal(dashboard.body.rooms.total,10);
  const csrfBlocked=await call(system,{method:'POST',route:'/api/admin/settings',headers:{cookie},body:{application:{appName:'blocked'}}});assert.equal(csrfBlocked.status,403);
  const created=await call(system,{method:'POST',route:'/api/admin/hotels',headers,body:{name:'New Stay',city:'Mysuru',area:'City Centre',phone:'+91 90000 00001',contactEmail:'hotel@example.test',type:'Boutique',rating:4.2,price:4200,roomCount:3,features:['Wi-Fi'],services:['Breakfast']}});assert.equal(created.status,201);assert.equal(created.body.name,'New Stay');
  const rooms=await call(system,{route:'/api/admin/rooms?hotelId='+created.body.id,headers});assert.equal(rooms.body.total,3);
  const coupon=await call(system,{method:'POST',route:'/api/admin/promotions',headers,body:{code:'STAY10',kind:'percent',value:10,minAmount:1000,maxUses:2,perCustomer:1}});assert.equal(coupon.status,201);
  const validated=await call(system,{method:'POST',route:'/api/coupons/validate',body:{code:'stay10',email:'guest@example.test',amount:5000}});assert.equal(validated.status,200);assert.equal(validated.body.discount,500);assert.equal(validated.body.total,4500);
  const staff=await call(system,{method:'POST',route:'/api/admin/administrators',headers,body:{email:'staff@stayease.test',password:'test-only-admin-password',role:'admin',permissions:{dashboard:{view:true}}}});assert.equal(staff.status,201);
  const staffLogin=await call(system,{method:'POST',route:'/api/admin/auth/login',body:{email:'staff@stayease.test',password:'test-only-admin-password'}});assert.equal(staffLogin.status,200);
  const denied=await call(system,{route:'/api/admin/hotels',headers:{cookie:staffLogin.headers['Set-Cookie'].split(';')[0]}});assert.equal(denied.status,403);
});
