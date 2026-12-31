'use strict';
const settingFlags=[['bookingNotifications','Booking changes'],['paymentNotifications','Payment updates'],['hotelNotifications','Hotel status changes'],['lowAvailabilityAlerts','Low room availability'],['guestEmailDefault','Preselect guest booking emails'],['emailNotifications','Email operations alerts to support address']];
const settingFields=[['appName','Application name','text'],['logoUrl','Logo image URL','url'],['timezone','Timezone','text'],['maxRooms','Maximum rooms per booking','number'],['maxGuests','Maximum guests per booking','number'],['cancellationHours','Online cancellation cutoff in hours before UTC check-in date','number']];
const priorSettingsView=views.settings;
views.settings=async()=>{
 const d=await api('/api/admin/settings'),a={appName:'StayEase',logoUrl:'',timezone:'Asia/Kolkata',maxRooms:4,maxGuests:8,cancellationHours:0,bookingNotifications:true,paymentNotifications:true,hotelNotifications:true,lowAvailabilityAlerts:true,guestEmailDefault:true,emailNotifications:false,...d.application};
 const ranges={maxRooms:[1,4],maxGuests:[1,8],cancellationHours:[0,720]};
 const fields=settingFields.map(([k,l,t])=>'<label>'+esc(l)+'<input class="control" name="'+k+'" type="'+t+'" value="'+esc(a[k])+'" '+(ranges[k]?'min="'+ranges[k][0]+'" max="'+ranges[k][1]+'"':'')+' '+(k==='appName'||k==='timezone'?'required':'')+'></label>').join('');
 return pageHead('System settings','Manage branding, booking rules and notification preferences.')+
 '<section class="panel"><form id="businessSettingsForm" class="form-grid"><label>Support email<input class="control" type="email" name="supportEmail" required value="'+esc(d.public.supportEmail)+'"></label><label>Support phone<input class="control" name="supportPhone" required value="'+esc(d.public.supportPhone)+'"></label>'+fields+
 '<label>Currency<input class="control" value="INR" readonly><small>Current booking and payment currency</small></label><div class="full"><h3>Notifications</h3>'+settingFlags.map(([k,l])=>'<label class="checkbox-row"><input type="checkbox" name="'+k+'" '+(a[k]?'checked':'')+'> '+esc(l)+'</label>').join('')+'<p class="muted">'+(d.emailReady?'Email delivery is configured.':'Email delivery requires Gmail SMTP configuration.')+'</p></div><div class="full"><button class="primary">Save settings</button></div></form></section>';
};
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='businessSettingsForm')return;e.preventDefault();
 const data=Object.fromEntries(new FormData(f)),application={currency:'INR'};
 for(const [k] of settingFields)application[k]=data[k];
 for(const [k] of settingFlags)application[k]=f.elements[k].checked;
 try{
  new Intl.DateTimeFormat('en',{timeZone:application.timezone}).format();
  await api('/api/admin/settings',{method:'POST',body:JSON.stringify({public:{supportEmail:data.supportEmail,supportPhone:data.supportPhone},application})});notify('Settings saved.');
 }catch(err){error(err.message);}
});
async function fillNotifications(){
 const panel=document.querySelector('#operationsNotifications');if(!panel)return;
 try{
  const d=await api('/api/admin/notifications');
  const rows=[...d.alerts,...d.items];
  const date=v=>{try{return new Date(v).toLocaleString(undefined,{timeZone:d.timezone||"Asia/Kolkata"});}catch{return v;}};
  panel.innerHTML='<div class="notification-head"><h2>Operations notifications</h2><button class="secondary" id="readNotifications">Mark history as read</button></div>'+
   (rows.length?rows.map(n=>'<div class="stat-line"><span>'+esc(n.type)+' · '+esc(n.message)+'</span><small>'+esc(date(n.created_at))+(n.id&&!n.read_at?' · New':'')+'</small></div>').join(''):empty('No notifications','New booking and payment updates will appear here.'));
 }catch(err){panel.innerHTML='<p>'+esc(err.message)+'</p>';}
}
const dashboardWithFilters=views.dashboard;
views.dashboard=async()=>await dashboardWithFilters()+'<section class="panel report-section" id="operationsNotifications"><p>Loading notifications…</p></section>';
const originalLoadPage=loadPage;
loadPage=async function(name){await originalLoadPage(name);if(name==='dashboard')await fillNotifications();};
document.addEventListener('click',async e=>{
 if(e.target.id!=='readNotifications')return;
 try{await api('/api/admin/notifications/read',{method:'POST'});await fillNotifications();notify('Notification history marked as read.');}catch(err){error(err.message);}
});
setInterval(()=>{if(state.page==='dashboard'&&state.admin)fillNotifications();},60000);
const originalServiceForm=serviceForm;
serviceForm=function(s={}){
 const extra='<label class="full">Service image URL<input class="control" name="image_url" value="'+esc(s.image_url||'')+'"></label><label class="full">Upload image<input type="file" id="serviceImageFile" accept="image/png,image/jpeg,image/webp"></label><img class="image-preview '+(s.image_url?'':'hidden')+'" id="serviceImagePreview" '+(s.image_url?'src="'+esc(s.image_url)+'"':'')+' alt="Service image preview">';
 return originalServiceForm(s).replace('<div class="full"><button class="primary">',extra+'<div class="full"><button class="primary">');
};
document.addEventListener('change',async e=>{
 if(e.target.id!=='serviceImageFile'||!e.target.files[0])return;
 const file=e.target.files[0];
 try{
  const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
  const saved=await api('/api/admin/uploads',{method:'POST',body:JSON.stringify({data})});
  const input=document.querySelector('#editContent [name=image_url]'),preview=document.querySelector('#serviceImagePreview');
  input.value=saved.url;preview.src=saved.url;preview.classList.remove('hidden');notify('Image uploaded.');
 }catch(err){error(err.message||'Could not upload image.');}
});

const originalOperationsRows=listRows;
listRows=function(name,items){
 if(name!=='customers')return originalOperationsRows(name,items);
 return {headers:['Customer','Phone','Bookings','Confirmed','Verified spend','Latest booking','Profile status','Actions'],rows:items.map(c=>'<tr><td><b>'+esc(c.name||'Guest')+'</b><small>'+esc(c.email)+'</small></td><td>'+esc(c.phone||'—')+'</td><td>'+esc(c.bookings)+'</td><td>'+esc(c.confirmed)+'</td><td>'+money(c.totalSpent)+'</td><td>'+esc(c.lastBooking||'—')+'</td><td>'+statusPill(c.profileStatus||'active')+'</td><td><div class="row-actions"><button data-customer-history="'+esc(c.email)+'">History</button><button data-profile-edit="'+esc(c.email)+'">Edit profile</button></div></td></tr>').join('')};
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-profile-edit]');if(!b)return;
 const c=(listCache.customers||[]).find(x=>x.email===b.dataset.profileEdit);if(!c)return;
 modal('<p class="eyebrow">CUSTOMER PROFILE</p><h2>'+esc(c.name||c.email)+'</h2><form id="customerProfileForm" class="form-grid" data-email="'+esc(c.email)+'"><label>Email<input class="control" value="'+esc(c.email)+'" readonly></label><label>Profile status<select class="control" name="status"><option value="active" '+(c.profileStatus!=='inactive'?'selected':'')+'>Active</option><option value="inactive" '+(c.profileStatus==='inactive'?'selected':'')+'>Inactive</option></select></label><label class="full">Staff notes<textarea class="control" name="notes" maxlength="2000">'+esc(c.notes||'')+'</textarea></label><div class="full"><button class="primary">Save profile</button></div></form>');
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='customerProfileForm')return;e.preventDefault();
 try{await api('/api/admin/customers/profile',{method:'PATCH',body:JSON.stringify({...Object.fromEntries(new FormData(f)),email:f.dataset.email})});$('#editDialog').close();notify('Customer profile saved.');loadPage('customers');}catch(err){error(err.message);}
});


