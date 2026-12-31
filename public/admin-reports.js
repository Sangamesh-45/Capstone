'use strict';
let reportRange={},reportPeriod='daily',reportData=null;
function reportTable(headers,rows){return rows.length?table(headers,rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')):empty('No records','There are no records for this selection.');}
function reportChart(data){
 const series=data.series[reportPeriod]||[],max=Math.max(1,...series.map(x=>x.revenue));
 return series.length?'<div class="chart report-chart">'+series.map(x=>'<div class="chart-col"><b>'+esc(money(x.revenue))+'</b><i style="height:'+Math.max(2,140*x.revenue/max)+'px"></i><span>'+esc(x.period)+'</span></div>').join('')+'</div>':empty('No revenue data','Choose a different date range.');
}
function reportSection(title,body){return '<section class="panel report-section"><h2>'+esc(title)+'</h2>'+body+'</section>';}
views.reports=async()=>{
 const d=await api('/api/admin/insights?'+new URLSearchParams(reportRange));reportData=d;
 let activity;try{activity=await api('/api/admin/activity?limit=25');}catch{activity={items:[]};}
 const metrics=[['Verified revenue',money(d.revenue)],['Bookings',d.bookings],['Customers with bookings',d.customers],['Cancellations',d.cancellations],['Occupied rooms today',d.occupancy.occupied+' / '+d.occupancy.rooms]];
 const filters='<form id="reportFilters" class="table-tools list-filters"><label>From<input class="control" type="date" name="from" value="'+esc(d.from)+'" required></label><label>Through<input class="control" type="date" name="to" value="'+esc(d.to)+'" required></label><button class="primary">Apply range</button></form>';
 const period='<label>Group by <select class="control" id="reportPeriod">'+['daily','weekly','monthly','yearly'].map(x=>'<option '+(x===reportPeriod?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
 return pageHead('Reports & activity','Booking-date analytics. Occupancy and alerts reflect today.', '<button class="secondary" id="exportInsights">Export CSV</button><button class="secondary" id="printInsights">Print / save PDF</button>')+
 filters+'<div class="metric-grid">'+metrics.map(([k,v])=>'<article class="metric-card"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></article>').join('')+'</div>'+
 reportSection('Revenue trends',period+'<div id="reportChart">'+reportChart(d)+'</div>')+
 reportSection('Hotel performance',reportTable(['Hotel','Bookings','Verified revenue'],d.hotels.map(h=>[h.name,h.bookings,money(h.revenue)])))+
 reportSection('Booking and payment status',reportTable(['Booking status','Count'],Object.entries(d.statuses))+reportTable(['Payment status','Count'],Object.entries(d.payments)))+
 reportSection('Room categories',reportTable(['Category','Rooms booked'],Object.entries(d.categories).sort((a,b)=>b[1]-a[1])))+
 reportSection('Availability alerts',d.alerts.length?d.alerts.map(a=>'<p class="stat-line">'+esc(a.message)+'</p>').join(''):empty('No low-availability alerts','No active hotel is below the current threshold.'))+
 reportSection('Recent booking events',reportTable(['Type','Booking','Created'],d.events.map(x=>[x.type,x.message,x.date])))+
 reportSection('Recent administrator activity',reportTable(['Date','Administrator','Action','Record'],activity.items.map(a=>[a.created_at,a.email,a.action,a.entity+' · '+(a.entity_id||'')])));
};
document.addEventListener('submit',e=>{
 if(e.target.id!=='reportFilters')return;e.preventDefault();
 const f=Object.fromEntries(new FormData(e.target));if(f.from>f.to){error('The end date must follow the start date.');return;}
 reportRange=f;loadPage('reports');
});
document.addEventListener('change',e=>{if(e.target.id==='reportPeriod'&&reportData){reportPeriod=e.target.value;$('#reportChart').innerHTML=reportChart(reportData);}});
document.addEventListener('click',e=>{
 if(e.target.id==='printInsights'){window.print();return;}
 if(e.target.id==='exportInsights'&&reportData){
  const rows=[['Period','Bookings','Verified revenue'],...reportData.series[reportPeriod].map(x=>[x.period,x.bookings,x.revenue])];
  const csv=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='stayease-revenue-'+reportPeriod+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
});

listFilters.reviews={};listPage.reviews=1;
listTitles.reviews=['Reviews','Browse and moderate guest feedback.'];
listOptions.reviews=[['status','Visibility',['visible','hidden']],['rating','Rating',['1','2','3','4','5']]];
const priorControls=listControls;
listControls=function(name,filters){
 const html=priorControls(name,filters);
 if(name!=='reviews')return html;
 const select='<label>Hotel<select class="control" name="hotelId"><option value="">All hotels</option>'+state.hotels.map(h=>'<option value="'+esc(h.id)+'" '+(filters.hotelId===h.id?'selected':'')+'>'+esc(h.name)+'</option>').join('')+'</select></label>';
 return html.replace('<button class="primary">',select+'<button class="primary">');
};
const priorRows=listRows;
listRows=function(name,items){
 if(name==='reviews')return {headers:['Guest','Hotel','Rating','Review','Visibility','Action'],rows:items.map(r=>'<tr><td>'+esc(r.customer_name)+'</td><td>'+esc(state.hotels.find(h=>h.id===r.hotel_id)?.name||r.hotel_id)+'</td><td>'+esc(r.rating)+' / 5</td><td>'+esc(r.comment)+'</td><td>'+statusPill(r.status)+'</td><td>'+button(r.status==='hidden'?'Restore':'Hide','toggle-review','data-id="'+esc(r.id)+'" data-status="'+esc(r.status)+'"')+'</td></tr>').join('')};
 const result=priorRows(name,items);
 if(name==='bookings'){result.headers.push('Details');let i=0;result.rows=result.rows.replace(/<\/tr>/g,()=>'<td><button type="button" data-booking-detail="'+esc(items[i++].id)+'">View</button></td></tr>');}
 return result;
};
views.reviews=()=>renderOperationsList('reviews');
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-booking-detail]');if(!b)return;
 const booking=(listCache.bookings||[]).find(x=>x.id===b.dataset.bookingDetail);if(!booking)return;
 const fields=[['Booking',booking.id],['Guest',booking.name],['Email',booking.email],['Hotel',booking.hotelName||booking.hotelId],['Check-in',booking.checkIn],['Check-out',booking.checkOut],['Rooms',booking.rooms],['Guests',booking.guests],['Booking status',booking.status],['Payment status',booking.paymentStatus||'pending'],['Payment reference',booking.paymentId||'—'],['Total',money(booking.total)]];
 modal('<p class="eyebrow">RESERVATION</p><h2>Booking details</h2>'+fields.map(([k,v])=>'<div class="stat-line"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>').join('')+'<button type="button" class="primary" id="printBooking">Print booking invoice</button>');
 document.querySelector('#printBooking').onclick=()=>{
  const frame=document.createElement('iframe');frame.className='invoice-frame';document.body.append(frame);
  const doc=frame.contentDocument;doc.open();doc.write('<!doctype html><html><head><title>StayEase booking invoice</title></head><body><h1>StayEase · Booking invoice</h1>'+fields.map(([k,v])=>'<p><strong>'+esc(k)+'</strong> '+esc(v)+'</p>').join('')+'</body></html>');doc.close();frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),60000);
 };
});

let dashboardRange={};
const originalDashboard=views.dashboard;
views.dashboard=async()=>{
 const html=await originalDashboard();
 const controls='<form id="dashboardFilters" class="table-tools list-filters"><label>Booking date from<input class="control" name="from" type="date" value="'+esc(dashboardRange.from||'')+'"></label><label>Through<input class="control" name="to" type="date" value="'+esc(dashboardRange.to||'')+'"></label><button class="primary">Apply</button><button type="button" id="clearDashboardRange">Clear</button></form>';
 return controls+html;
};
document.addEventListener('submit',e=>{
 if(e.target.id!=='dashboardFilters')return;e.preventDefault();
 const f=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v));
 if(f.from&&f.to&&f.from>f.to){error('The end date must follow the start date.');return;}
 dashboardRange=f;loadPage('dashboard');
});
document.addEventListener('click',e=>{
 if(e.target.id==='clearDashboardRange'){dashboardRange={};loadPage('dashboard');}
 if(e.target.id==='themeToggle'){const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('stayease-admin-theme',dark?'dark':'light');}catch{}e.target.textContent=dark?'Light mode':'Dark mode';}
});
try{document.documentElement.dataset.theme=localStorage.getItem('stayease-admin-theme')||'light';}catch{}
const themeButton=document.querySelector('#themeToggle');
if(themeButton)themeButton.textContent=document.documentElement.dataset.theme==='dark'?'Light mode':'Dark mode';
document.querySelector('#sidebarToggle').addEventListener('click',()=>{
 if(window.matchMedia('(min-width: 721px)').matches)document.querySelector('#adminApp').classList.toggle('sidebar-collapsed');
});
