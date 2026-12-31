'use strict';
const defaults={appName:'StayEase',logoUrl:'',currency:'INR',timezone:'Asia/Kolkata',maxRooms:4,maxGuests:8,cancellationHours:0,bookingNotifications:true,paymentNotifications:true,hotelNotifications:true,lowAvailabilityAlerts:true,guestEmailDefault:true,emailNotifications:false};
function businessSettings(raw={}){
 const num=(key,min,max)=>{const n=Number(raw[key]??defaults[key]);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.trunc(n))):defaults[key];};
 let timezone=String(raw.timezone||defaults.timezone);
 try{new Intl.DateTimeFormat('en',{timeZone:timezone}).format();}catch{timezone=defaults.timezone;}
 return {...defaults,appName:String(raw.appName||defaults.appName).slice(0,60),logoUrl:String(raw.logoUrl||'').slice(0,1000),timezone,
  maxRooms:num('maxRooms',1,4),maxGuests:num('maxGuests',1,8),cancellationHours:num('cancellationHours',0,720),
  ...Object.fromEntries(['bookingNotifications','paymentNotifications','hotelNotifications','lowAvailabilityAlerts','guestEmailDefault','emailNotifications'].map(k=>[k,typeof raw[k]==='boolean'?raw[k]:defaults[k]]))};
}
function bookingEvents(before,after){
 const old=new Map(before.map(b=>[b.id,b])),emails=new Set(before.map(b=>String(b.email||'').toLowerCase()).filter(Boolean)),events=[];
 for(const b of after){
  const prior=old.get(b.id),email=String(b.email||'').toLowerCase();
  if(!prior){events.push({type:'booking',message:'New booking '+b.id,record:b.id});if(email&&!emails.has(email)){events.push({type:'customer',message:'First booking from '+(b.name||'guest'),record:b.id});emails.add(email);}}
  if(prior&&prior.status!==b.status)events.push({type:'booking',message:'Booking '+b.id+' is now '+b.status,record:b.id});
  if(b.paymentStatus&&b.paymentStatus!==(prior?.paymentStatus||'')&&b.paymentStatus!=='demo')events.push({type:'payment',message:'Payment for '+b.id+' is '+b.paymentStatus,record:b.id});
 }
 return events;
}
function cancellationAllowed(booking,hours,now=Date.now()){
 if(!hours)return true;
 const checkIn=Date.parse(booking.checkIn+'T00:00:00Z');
 return Number.isFinite(checkIn)&&checkIn-now>=hours*3600000;
}
function bookingSizeError(input,settings){
 const rooms=Number(input.rooms??1),guests=Number(input.guests??1);
 if(!Number.isInteger(rooms)||rooms<1||rooms>settings.maxRooms||!Number.isInteger(guests)||guests<1||guests>settings.maxGuests)return 'Choose up to '+settings.maxRooms+' rooms and '+settings.maxGuests+' guests.';
 return null;
}
function localDate(value,timezone='Asia/Kolkata'){
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const part=k=>parts.find(x=>x.type===k)?.value||'';
 return part('year')+'-'+part('month')+'-'+part('day');
}
module.exports={businessSettings,bookingEvents,cancellationAllowed,bookingSizeError,localDate};




