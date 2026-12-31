'use strict';
(async()=>{
 try{
  const r=await fetch('/api/site-settings');if(!r.ok)return;
  const s=await r.json();
  for(const brand of document.querySelectorAll('.brand')){
   const mark=brand.querySelector('.brand-mark'),name=brand.querySelector('span:last-child');
   if(name&&name!==mark)name.textContent=s.appName||'StayEase';
   if(mark&&s.logoUrl){const img=document.createElement('img');img.src=s.logoUrl;img.alt='';img.className='brand-logo';mark.replaceChildren(img);}
  }
  const bookingContent=document.querySelector('#bookingContent');
  if(!bookingContent)return;
  new MutationObserver(()=>{
   const rooms=bookingContent.querySelector('#roomCount');
   if(rooms)for(const option of [...rooms.options])if(Number(option.value)>s.maxRooms)option.remove();
   const email=bookingContent.querySelector('#emailUpdates');if(email)email.checked=s.guestEmailDefault!==false;
   if(s.cancellationHours>0&&!bookingContent.querySelector('.cancellation-note')){
    const form=bookingContent.querySelector('#bookingForm');if(form){const note=document.createElement('p');note.className='fine-print cancellation-note';note.textContent='Online cancellation closes '+s.cancellationHours+' hours before the check-in date (UTC).';form.append(note);}
   }
  }).observe(bookingContent,{childList:true});
 }catch{}
})();
