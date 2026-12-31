'use strict';
// Operations lists use server-side filtering and pagination.
const listFilters={customers:{},bookings:{},hotels:{},rooms:{},payments:{}};
const listCache={};
const listPage={customers:1,bookings:1,hotels:1,rooms:1,payments:1};
const listOptions={
 customers:[],
 bookings:[['status','Booking status',['pending','confirmed','checked-in','checked-out','completed','cancelled']],['payment','Payment status',['pending','paid','failed','refunded']]],
 hotels:[['status','Hotel status',['active','inactive']],['rating','Minimum rating',['1','2','3','4','5']],['sort','Sort',['name','price']]],
 rooms:[['status','Room status',['available','occupied','unavailable','maintenance']]],
 payments:[['status','Payment status',['pending','paid','failed','refunded']]]
};
function filterField(key,label,values,current){
 return '<label>'+esc(label)+'<select class="control" name="'+key+'"><option value="">All</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
}
function listControls(name,filters){
 const hotelFilter=['bookings','rooms'].includes(name)?'<label>Hotel<select class="control" name="hotelId"><option value="">All hotels</option>'+state.hotels.map(h=>'<option value="'+esc(h.id)+'" '+(filters.hotelId===h.id?'selected':'')+'>'+esc(h.name)+'</option>').join('')+'</select></label>':'';
 const extras=name==='hotels'?'<label>City<input class="control" name="city" value="'+esc(filters.city||'')+'"></label>':'';
 const dates=name==='bookings'?['createdFrom','createdTo','checkInFrom','checkOutTo'].map((k,i)=>'<label>'+['Booked from','Booked through','Check-in from','Check-out through'][i]+'<input class="control" type="date" name="'+k+'" value="'+esc(filters[k]||'')+'"></label>').join(''):'';
 return '<form class="table-tools list-filters" data-list-filter="'+name+'"><label>Search<input class="control search" name="q" value="'+esc(filters.q||'')+'" placeholder="Search '+name+'"></label>'+hotelFilter+listOptions[name].map(([k,l,v])=>filterField(k,l,v,filters[k])).join('')+extras+dates+'<button class="primary">Apply</button><button type="button" data-list-reset="'+name+'">Clear</button></form>';
}
function listRows(name,items){
 if(name==='customers')return {headers:['Customer','Phone','Bookings','Confirmed','Verified spend','Latest booking',''],rows:items.map(c=>'<tr><td><b>'+esc(c.name||'Guest')+'</b><small>'+esc(c.email)+'</small></td><td>'+esc(c.phone||'—')+'</td><td>'+c.bookings+'</td><td>'+c.confirmed+'</td><td>'+money(c.totalSpent)+'</td><td>'+esc(c.lastBooking||'—')+'</td><td><button type="button" data-customer-history="'+esc(c.email)+'">View history</button></td></tr>').join('')};
 if(name==='bookings')return {headers:['Booking','Customer','Hotel','Stay','Total','Status','Update status'],rows:items.map(b=>'<tr><td><b>'+esc(b.id)+'</b><small>'+esc(b.createdAt||'')+'</small></td><td>'+esc(b.name)+'<small>'+esc(b.email)+'</small></td><td>'+esc(b.hotelName||b.hotelId)+'</td><td>'+esc(b.checkIn)+' → '+esc(b.checkOut)+'<small>'+esc(b.rooms)+' rooms · '+esc(b.guests)+' guests</small></td><td>'+money(b.total)+'</td><td>'+statusPill(b.status)+'<small>'+esc(b.paymentStatus||'pending')+'</small></td><td><select aria-label="Update booking status" class="control booking-status" data-id="'+esc(b.id)+'">'+['pending','confirmed','checked-in','checked-out','completed','cancelled'].map(s=>'<option '+(b.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></td></tr>').join('')};
 if(name==='hotels')return {headers:['Hotel','Category','Rating','Rate','Status','Actions'],rows:items.map(h=>'<tr><td><b>'+esc(h.name)+'</b><small>'+esc(h.area)+', '+esc(h.city)+'</small></td><td>'+esc(h.type)+'</td><td>'+Number(h.rating||0).toFixed(1)+'</td><td>'+money(h.price)+'</td><td>'+statusPill(h.status||'active')+'</td><td><div class="row-actions">'+button('Edit','edit-hotel','data-id="'+esc(h.id)+'"')+button(h.status==='inactive'?'Activate':'Deactivate','toggle-hotel','data-id="'+esc(h.id)+'" data-status="'+esc(h.status||'active')+'"')+button('Delete','delete-hotel','class="danger" data-id="'+esc(h.id)+'"')+'</div></td></tr>').join('')};
 if(name==='rooms')return {headers:['Room','Hotel','Category','Capacity','Rate','Status','Actions'],rows:items.map(r=>'<tr><td>'+esc(r.room_number)+'</td><td>'+esc(r.hotel_name)+'</td><td>'+esc(r.category)+'</td><td>'+esc(r.capacity)+' guests · '+esc(r.beds)+' beds</td><td>'+money(r.price)+'</td><td>'+statusPill(r.status)+'</td><td><div class="row-actions">'+button('Edit','edit-room','data-id="'+esc(r.id)+'"')+button('Delete','delete-room','class="danger" data-id="'+esc(r.id)+'"')+'</div></td></tr>').join('')};
 return {headers:['Payment','Booking','Customer','Method','Amount','Status','Date'],rows:items.map(p=>'<tr><td>'+esc(p.id)+'</td><td>'+esc(p.bookingId)+'</td><td>'+esc(p.customer)+'<small>'+esc(p.email)+'</small></td><td>'+esc(p.method)+'</td><td>'+money(p.amount)+'</td><td>'+statusPill(p.status)+'</td><td>'+esc(p.createdAt||'')+'</td><td>'+(p.status==='paid'&&p.method!=='upi-demo'?button('Refund','refund-payment','class="danger" data-id="'+esc(p.bookingId)+'"'):'')+'</td></tr>').join('')};
}
const listTitles={customers:['Customers','Booking-derived customer profiles and spending.'],bookings:['Booking management','Search and manage reservations.'],hotels:['Hotels','Manage hotel profiles and availability.'],rooms:['Room inventory','Manage rooms across hotels.'],payments:['Payments & revenue','Review recorded payment transactions.']};
async function renderOperationsList(name){
 const params=new URLSearchParams({...listFilters[name],page:String(listPage[name]),limit:'25'});
 const data=await api('/api/admin/'+name+'?'+params);
 listCache[name]=data.items;
 const [title,subtitle]=listTitles[name];
 const actions=name==='hotels'?button('+ Add hotel','add-hotel'):name==='rooms'?button('+ Add room','add-room'):name==='bookings'||name==='payments'?'<a class="secondary" href="/api/admin/reports.csv?kind='+name+'" download>Export CSV</a>':'';
 const {headers,rows}=listRows(name,data.items);
 return pageHead(title,subtitle,actions)+'<div class="table-card">'+listControls(name,listFilters[name])+(rows?table(name==='payments'?[...headers,'']:headers,rows):empty('No matching records','Change the filters or add a record where applicable.'))+'<div class="table-tools list-pages"><span>'+data.total+' records · Page '+data.page+' of '+Math.max(1,data.totalPages)+'</span><button type="button" data-list-page="'+name+'" data-step="-1" '+(data.page<=1?'disabled':'')+'>Previous</button><button type="button" data-list-page="'+name+'" data-step="1" '+(data.page>=data.totalPages?'disabled':'')+'>Next</button></div></div>';
}
for(const name of Object.keys(listTitles))views[name]=()=>renderOperationsList(name);
document.addEventListener('submit',e=>{
 const form=e.target.closest('[data-list-filter]');if(!form)return;
 e.preventDefault();const name=form.dataset.listFilter;
 listFilters[name]=Object.fromEntries([...new FormData(form)].filter(([,v])=>v!==''));
 listPage[name]=1;loadPage(name);
});
document.addEventListener('click',async e=>{
 const pager=e.target.closest('[data-list-page]'), reset=e.target.closest('[data-list-reset]'), history=e.target.closest('[data-customer-history]');
 if(pager){const name=pager.dataset.listPage;listPage[name]=Math.max(1,listPage[name]+Number(pager.dataset.step));loadPage(name);return;}
 if(reset){const name=reset.dataset.listReset;listFilters[name]={};listPage[name]=1;loadPage(name);return;}
 if(history){try{
   const email=history.dataset.customerHistory;let page=1,items=[],totalPages=1;
   do{const d=await api('/api/admin/bookings?'+new URLSearchParams({q:email,page:String(page++),limit:'100'}));items.push(...d.items.filter(b=>String(b.email||'').toLowerCase()===email.toLowerCase()));totalPages=d.totalPages;}while(page<=totalPages);
   modal('<p class="eyebrow">CUSTOMER PROFILE</p><h2>'+esc(email)+'</h2>'+(items.length?table(['Booking','Hotel','Dates','Status','Payment','Total'],items.map(b=>'<tr><td>'+esc(b.id)+'</td><td>'+esc(b.hotelName||b.hotelId)+'</td><td>'+esc(b.checkIn)+' → '+esc(b.checkOut)+'</td><td>'+statusPill(b.status)+'</td><td>'+esc(b.paymentStatus||'pending')+'</td><td>'+money(b.total)+'</td></tr>').join('')):empty('No bookings','No matching reservations.')));
 }catch(err){error(err.message);}return;}
 const action=e.target.closest('[data-action]');if(!action)return;
 if(action.dataset.action==='edit-hotel'||action.dataset.action==='toggle-hotel'){
   const h=(listCache.hotels||[]).find(x=>x.id===action.dataset.id);if(!h)return;
   e.stopImmediatePropagation();
   if(action.dataset.action==='edit-hotel'){modal(hotelForm(h));return;}
   try{await api('/api/admin/hotels/'+h.id,{method:'PATCH',body:JSON.stringify({...h,status:h.status==='inactive'?'active':'inactive'})});notify('Hotel status updated.');loadPage('hotels');}catch(err){error(err.message);}
 }
 if(action.dataset.action==='edit-room'){
   const r=(listCache.rooms||[]).find(x=>x.id===action.dataset.id);if(!r)return;
   e.stopImmediatePropagation();modal(roomForm(r));
 }
},true);


// Service and promotion inventories.
listFilters.services={};listFilters.promotions={};
listPage.services=1;listPage.promotions=1;
listTitles.services=['Hotel services','Manage services and their prices by hotel.'];
listTitles.promotions=['Promotions','Manage discount codes and usage limits.'];
listOptions.services=[['active','Availability',['enabled','disabled']]];
listOptions.promotions=[];
const originalListControls=listControls;
listControls=function(name,filters){
 if(name==='services'){
  const hotel='<label>Hotel<select class="control" name="hotelId"><option value="">All hotels</option>'+state.hotels.map(h=>'<option value="'+esc(h.id)+'" '+(filters.hotelId===h.id?'selected':'')+'>'+esc(h.name)+'</option>').join('')+'</select></label>';
  return originalListControls(name,filters).replace('<button class="primary">',hotel+'<button class="primary">');
 }
 return originalListControls(name,filters);
};
const originalListRows=listRows;
listRows=function(name,items){
 if(name==='services')return {headers:['Service','Hotel','Price','Status','Actions'],rows:items.map(s=>'<tr><td><b>'+esc(s.name)+'</b><small>'+esc(s.description)+'</small></td><td>'+esc(state.hotels.find(h=>h.id===s.hotel_id)?.name||s.hotel_id)+'</td><td>'+(s.complimentary?'Complimentary':money(s.price))+'</td><td>'+statusPill(s.active?'active':'inactive')+'</td><td><div class="row-actions"><button data-service-edit="'+esc(s.id)+'">Edit</button><button class="danger" data-service-delete="'+esc(s.id)+'">Delete</button></div></td></tr>').join('')};
 if(name==='promotions')return {headers:['Code','Discount','Minimum','Usage','Expiry','Status','Actions'],rows:items.map(c=>'<tr><td><b>'+esc(c.code)+'</b></td><td>'+esc(c.kind==='percent'?c.value+'%':money(c.value))+'</td><td>'+money(c.min_amount)+'</td><td>'+esc(c.used_count)+' / '+esc(c.max_uses||'Unlimited')+'</td><td>'+esc(c.expires_at||'No expiry')+'</td><td>'+statusPill(c.active?'active':'inactive')+'</td><td><div class="row-actions"><button data-coupon-edit="'+esc(c.id)+'">Edit</button><button class="danger" data-coupon-delete="'+esc(c.id)+'">Delete</button></div></td></tr>').join('')};
 return originalListRows(name,items);
};
const originalRenderOperationsList=renderOperationsList;
// The common list renderer also supplies the service and promotion creation controls.
for(const name of ['services','promotions'])views[name]=async()=>{
 const html=await originalRenderOperationsList(name);
 return html.replace('</div></div><div class="table-card">','</div><div class="head-actions">'+button(name==='services'?'+ Add service':'+ Create coupon',name==='services'?'add-service':'add-coupon')+'</div></div><div class="table-card">');
};
function couponEditForm(c){
 return '<p class="eyebrow">PROMOTION</p><h2>Edit '+esc(c.code)+'</h2><form id="couponEditForm" data-id="'+esc(c.id)+'" class="form-grid">'+
 [['value','Discount value',c.value,1],['minAmount','Minimum booking amount',c.min_amount,0],['maxUses','Maximum uses (0 = unlimited)',c.max_uses,0],['perCustomer','Per customer limit',c.per_customer,1]].map(([k,l,v,min])=>'<label>'+l+'<input class="control" type="number" name="'+k+'" min="'+min+'" value="'+esc(v)+'" required></label>').join('')+
 '<label>Expiry<input class="control" type="date" name="expiresAt" value="'+esc(c.expires_at||'')+'"></label><label class="checkbox-row"><input type="checkbox" name="active" '+(c.active?'checked':'')+'> Enabled</label><div class="full"><button class="primary">Save coupon</button></div></form>';
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-service-edit],[data-service-delete],[data-coupon-edit],[data-coupon-delete]');if(!b)return;
 try{
  if(b.dataset.serviceEdit){const s=(listCache.services||[]).find(x=>x.id===b.dataset.serviceEdit);if(s)modal(serviceForm(s));return;}
if(b.dataset.couponEdit){const c=(listCache.promotions||[]).find(x=>x.id===b.dataset.couponEdit);if(c)modal(couponEditForm(c));return;}
  const service=b.dataset.serviceDelete, id=service||b.dataset.couponDelete, section=service?'services':'promotions';
  if(confirm('Delete this '+(service?'service':'coupon')+'?')){await api('/api/admin/'+section+'/'+id,{method:'DELETE'});notify('Record deleted.');loadPage(section);}
 }catch(err){error(err.message);}
},true);
document.addEventListener('submit',async e=>{
 if(e.target.id!=='couponEditForm')return;e.preventDefault();
 try{const f=e.target;await api('/api/admin/promotions/'+f.dataset.id,{method:'PATCH',body:JSON.stringify(formData(f))});$('#editDialog').close();notify('Coupon updated.');loadPage('promotions');}catch(err){error(err.message);}
});

