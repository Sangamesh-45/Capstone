const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHmac, timingSafeEqual } = require('node:crypto');
const nodemailer = require('nodemailer');
const { createAdminSystem } = require('./admin-system');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'bookings.json');
const WAITLIST_FILE = path.join(DATA_DIR, 'waitlist.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'site-settings.json');
const HOTEL_CONTACTS_FILE = path.join(DATA_DIR, 'hotel-contacts.json');
const RAZORPAY_ORDERS_FILE = path.join(DATA_DIR, 'razorpay-orders.json');
const PORT = Number(process.env.PORT || 3000);
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '[]', 'utf8');
if (!fs.existsSync(WAITLIST_FILE)) fs.writeFileSync(WAITLIST_FILE, '[]', 'utf8');
if (!fs.existsSync(SETTINGS_FILE)) fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ supportEmail: 'hello@stayease.example', supportPhone: '+91 90000 00000' }, null, 2), 'utf8');
if (!fs.existsSync(HOTEL_CONTACTS_FILE)) fs.writeFileSync(HOTEL_CONTACTS_FILE, '{}', 'utf8');
if (!fs.existsSync(RAZORPAY_ORDERS_FILE)) fs.writeFileSync(RAZORPAY_ORDERS_FILE, '[]', 'utf8');

const hotels = [
  { id: 'h1', name: 'The Linden House', city: 'Bengaluru', area: 'Indiranagar', rating: 4.8, price: 6499, type: 'Boutique', image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85', features: ['Breakfast included', 'Pool', 'Free Wi-Fi'], description: 'A calm, design-forward stay close to Bengaluru’s cafés and creative neighbourhoods.' },
  { id: 'h2', name: 'Moss & Marble', city: 'Goa', area: 'Candolim', rating: 4.7, price: 8299, type: 'Resort', image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=85', features: ['Beach access', 'Pool', 'Spa'], description: 'A relaxed coastal retreat with leafy courtyards and easy access to the shore.' },
  { id: 'h3', name: 'The Monsoon Edit', city: 'Kochi', area: 'Fort Kochi', rating: 4.9, price: 5199, type: 'Heritage', image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=85', features: ['Breakfast included', 'Garden', 'Free Wi-Fi'], description: 'A restored heritage home with warm hospitality in the heart of old Fort Kochi.' },
  { id: 'h4', name: 'Northlight Stay', city: 'Jaipur', area: 'Civil Lines', rating: 4.6, price: 5799, type: 'Boutique', image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=85', features: ['Rooftop dining', 'Pool', 'Free Wi-Fi'], description: 'Thoughtful rooms, local artwork and a rooftop view across the Pink City.' },
  { id: 'h5', name: 'Stillwater House', city: 'Udaipur', area: 'Lake Pichola', rating: 4.8, price: 9999, type: 'Lakefront', image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=85', features: ['Lake view', 'Breakfast included', 'Spa'], description: 'A peaceful lakefront hideaway made for slow mornings and sunset boat rides.' },
  { id: 'h6', name: 'Fern & Found', city: 'Munnar', area: 'Old Munnar', rating: 4.7, price: 4599, type: 'Nature lodge', image: 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?auto=format&fit=crop&w=1200&q=85', features: ['Mountain view', 'Garden', 'Free Wi-Fi'], description: 'A cosy hillside lodge surrounded by tea gardens, trails and cool mountain air.' }
];
const verifiedPhones = new Map();
const paidPaymentIds = new Set();

// Expand the seeded catalogue to ten stays in each browse category.
const categorySeeds = [
  { type: 'Boutique', cities: [['Bengaluru','Jayanagar'],['Jaipur','Civil Lines'],['Mumbai','Bandra'],['Delhi','Mehrauli'],['Pune','Koregaon Park'],['Chennai','Alwarpet'],['Hyderabad','Jubilee Hills'],['Kochi','Mattancherry'],['Mysuru','Vijayanagar'],['Ahmedabad','Navrangpura']], names: ['Paper Moon House','Juniper Lane','The Sunday Room','Kindred House','Little Fig Hotel','The Woven Stay','House of Elsewhere','The Quiet Corner','Rue & Rose','The Goodland'] },
  { type: 'Resort', cities: [['Goa','Palolem'],['Kovalam','Lighthouse Beach'],['Coorg','Madikeri'],['Alibaug','Varsoli'],['Varkala','North Cliff'],['Wayanad','Vythiri'],['Pondicherry','Auroville'],['Gokarna','Om Beach'],['Andaman','Havelock'],['Lonavala','Pawna']], names: ['Saltwater Social','Cove & Canopy','The Palm Pause','Tidepool Retreat','Sunroom Sands','Blue Hour Resort','Swaying Palms','The Driftwood Club','Seabird Hideaway','Slow Coast House'] },
  { type: 'Heritage', cities: [['Kochi','Fort Kochi'],['Jaipur','Pink City'],['Mysuru','Devaraja Mohalla'],['Lucknow','Hazratganj'],['Hyderabad','Old City'],['Puducherry','White Town'],['Jodhpur','Old Blue City'],['Kolkata','North Kolkata'],['Bikaner','Old Town'],['Shimla','The Mall']], names: ['The Courtyard Archive','Old Gold Haveli','Neem & Lime House','The Verandah Rooms','Ancestral Light','The Indigo Kothi','House of Courtyards','The Old Postcard','Mango Grove Mansion','The Brick & Rose'] },
  { type: 'Lakefront', cities: [['Udaipur','Lake Pichola'],['Nainital','Mallital'],['Srinagar','Dal Lake'],['Bhopal','Upper Lake'],['Kumarakom','Vembanad Lake'],['Pangong','Lakeside'],['Lavasa','Dasve'],['Tehri','New Tehri'],['Pushkar','Pushkar Lake'],['Naukuchiatal','Lake Road']], names: ['Blueglass on the Lake','Ripple House','The Waterline','Still Morning Lodge','The Floating Fig','Lake & Lantern','The Shorebird Stay','Mirrorwater House','The Quiet Jetty','Sundown on Water'] },
  { type: 'Nature lodge', cities: [['Munnar','Old Munnar'],['Coorg','Kushalnagar'],['Ooty','Lovedale'],['Chikmagalur','Mullayanagiri'],['Manali','Naggar'],['Rishikesh','Shivpuri'],['Wayanad','Meppadi'],['Kasauli','Garkhal'],['Tirthan','Banjar'],['Darjeeling','Ghoom']], names: ['Fernlight Cabin','Mossbank Lodge','The Tea Trail House','Wildflower & Pine','Cloudline Cottage','The Forest Fold','Cedar & Stone','Hillside Almanac','The Long Weekend Lodge','Pinecone House'] }
];
const photos = ['photo-1566073771259-6a8506099945','photo-1571896349842-33c89424de2d','photo-1542314831-068cd1dbfeeb','photo-1611892440504-42a792e24d32','photo-1582719478250-c89cae4dc85b','photo-1445019980597-93fa8acb246c'];
for (const category of categorySeeds) {
  const existing = hotels.filter(h => h.type === category.type).length;
  for (let i = existing; i < 10; i++) {
    const [city, area] = category.cities[i];
    hotels.push({ id: `${category.type.toLowerCase().replace(/\W/g,'')}-${i+1}`, name: category.names[i], city, area, rating: Number((4.5 + ((i * 7 + category.type.length) % 5) / 10).toFixed(1)), reviewCount: 48 + i * 17, price: 3900 + ((i * 1379 + category.type.length * 251) % 7800), type: category.type, image: `https://images.unsplash.com/${photos[(i + category.type.length) % photos.length]}?auto=format&fit=crop&w=1200&q=85`, features: [['Breakfast included','Free Wi-Fi','Garden'],['Pool','Spa','Free Wi-Fi'],['Breakfast included','Garden','Local dining'],['Lake view','Breakfast included','Free Wi-Fi'],['Mountain view','Garden','Free Wi-Fi']][categorySeeds.indexOf(category)], description: `A thoughtfully hosted ${category.type.toLowerCase()} stay in ${area}, made for unhurried mornings and memorable local moments.` });
  }
}
for (const hotel of hotels) { hotel.reviewCount ||= 64 + Number(hotel.id.replace(/\D/g,'')) * 13; }
for (const hotel of hotels) {
  hotel.phone ||= '+91 90000 00000';
  hotel.contactEmail ||= `${hotel.id.replace(/[^a-z0-9]/gi,'').toLowerCase()}@hotel.example`;
  hotel.services ||= ['24-hour front desk', 'Room service', 'Airport transfer', 'Free Wi-Fi'];
}
try { const saved=JSON.parse(fs.readFileSync(HOTEL_CONTACTS_FILE,'utf8')); for(const hotel of hotels) if(saved[hotel.id]) Object.assign(hotel,saved[hotel.id]); } catch {}
function sendBookingUpdate(booking, hotel) {
  if(!booking.emailUpdates || !process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return Promise.resolve();
  const transport=nodemailer.createTransport({service:'gmail',auth:{user:process.env.GMAIL_USER,pass:process.env.GMAIL_APP_PASSWORD}});
  return transport.sendMail({from:`StayEase <${process.env.GMAIL_USER}>`,to:booking.email,subject:`Your StayEase booking ${booking.id} is confirmed`,text:`Hi ${booking.name},\n\nYour stay at ${hotel.name} is confirmed.\n${booking.checkIn} to ${booking.checkOut} · ${booking.nights} nights\nConfirmation: ${booking.id}\n\nHotel contact: ${hotel.phone} · ${hotel.contactEmail}\nStayEase support: ${JSON.parse(fs.readFileSync(SETTINGS_FILE,'utf8')).supportEmail}`});
}

function readBookings() { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return []; } }
function writeBookings(items) { const before=readBookings(); fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2), 'utf8'); if(typeof adminSystem!=='undefined')adminSystem.recordBookingChanges(before,items); }
function readRazorpayOrders() { try { return JSON.parse(fs.readFileSync(RAZORPAY_ORDERS_FILE, 'utf8')); } catch { return []; } }
function writeRazorpayOrders(items) { fs.writeFileSync(RAZORPAY_ORDERS_FILE, JSON.stringify(items, null, 2), 'utf8'); }
function send(res, status, body) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS' }); res.end(JSON.stringify(body)); }
function datesOverlap(aStart, aEnd, bStart, bEnd) { return aStart < bEnd && bStart < aEnd; }
function availableRooms(hotelId, checkIn, checkOut, rooms = 1, ignoreId = null) {
  const hotel = hotels.find(h => h.id === hotelId); if (!hotel) return 0;
  const capacity = adminSystem ? adminSystem.roomCapacity(hotelId) : (hotelId === 'h2' || hotelId === 'h5' ? 14 : 10);
  const overlapping = readBookings().filter(b => b.hotelId === hotelId && b.id !== ignoreId && b.status !== 'cancelled' && datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)).reduce((n, b) => n + Number(b.rooms || 1), 0);
  return Math.max(0, capacity - overlapping);
}
function parseBody(req) { return new Promise((resolve, reject) => { let data = ''; req.on('data', c => data += c); req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('Invalid JSON')); } }); }); }
function validDateRange(a, b) { return /^\d{4}-\d{2}-\d{2}$/.test(a || '') && /^\d{4}-\d{2}-\d{2}$/.test(b || '') && a < b; }
function safeStatic(urlPath) { let decoded;try{decoded=decodeURIComponent(urlPath.split('?')[0]);}catch{return null;}const requested=(decoded==='/'?'/index.html':decoded).replace(/^[/\\]+/,'');const file=path.resolve(PUBLIC,requested);const relative=path.relative(PUBLIC,file);return relative.startsWith('..')||path.isAbsolute(relative)?null:file; }

function sendOperationsNotice(notice,to){
  if(!to||!process.env.GMAIL_USER||!process.env.GMAIL_APP_PASSWORD)return;
  const transport=nodemailer.createTransport({service:'gmail',auth:{user:process.env.GMAIL_USER,pass:process.env.GMAIL_APP_PASSWORD}});
  transport.sendMail({from:'StayEase',to,subject:'StayEase operations: '+notice.type,text:notice.message}).catch(()=>console.error('Operations email delivery failed.'));
}
const adminSystem = createAdminSystem({ onNotice:sendOperationsNotice,emailReady:Boolean(process.env.GMAIL_USER&&process.env.GMAIL_APP_PASSWORD),dataDir: DATA_DIR, hotels, readBookings, writeBookings, loadSettings: () => JSON.parse(fs.readFileSync(SETTINGS_FILE,'utf8')), saveSettings: settings => fs.writeFileSync(SETTINGS_FILE,JSON.stringify(settings,null,2),'utf8'), port: PORT });

adminSystem.checkAvailabilityAlerts(); const availabilityTimer=setInterval(()=>adminSystem.checkAvailabilityAlerts(),15*60*1000); availabilityTimer.unref();
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (await adminSystem.handle(req,res,url)) return;
    if (url.pathname === '/api/integration-status' && req.method === 'GET') {
      const configured = value => Boolean(value && !/replace_me|replace_with/i.test(value));
      const otpReady = ['TWILIO_ACCOUNT_SID','TWILIO_API_KEY','TWILIO_API_SECRET','TWILIO_VERIFY_SERVICE_SID'].every(key => configured(process.env[key]));
      const stripeReady = configured(process.env.STRIPE_SECRET_KEY);
      const razorpayReady = configured(process.env.RAZORPAY_KEY_ID) && configured(process.env.RAZORPAY_KEY_SECRET);
      return send(res, 200, { otpReady, stripeReady, razorpayReady });
    }
    if (url.pathname === '/api/hotels' && req.method === 'GET') {
      const city = (url.searchParams.get('city') || '').toLowerCase(); const type = url.searchParams.get('type') || '';
      const checkIn = url.searchParams.get('checkIn'); const checkOut = url.searchParams.get('checkOut'); const guests = Number(url.searchParams.get('guests') || 1);
      const maxPrice = Number(url.searchParams.get('maxPrice') || Infinity); const minRating = Number(url.searchParams.get('minRating') || 0); const amenity = (url.searchParams.get('amenity') || '').toLowerCase(); const sort = url.searchParams.get('sort') || 'recommended';
      let result = hotels.filter(h => h.status!=='inactive' && (!city || h.city.toLowerCase().includes(city) || h.area.toLowerCase().includes(city)) && (!type || h.type === type) && h.price <= maxPrice && h.rating >= minRating && (!amenity || h.features.some(f => f.toLowerCase().includes(amenity))));
      if (validDateRange(checkIn, checkOut)) result = result.map(h => ({ ...h, available: availableRooms(h.id, checkIn, checkOut) >= guests, roomsLeft: availableRooms(h.id, checkIn, checkOut) }));
      if (sort === 'price-low') result.sort((a,b)=>a.price-b.price); else if (sort === 'price-high') result.sort((a,b)=>b.price-a.price); else if (sort === 'rating') result.sort((a,b)=>b.rating-a.rating); else result.sort((a,b)=>b.rating-a.rating || a.price-b.price);
      return send(res, 200, result);
    }
    if (url.pathname === '/api/site-settings' && req.method === 'GET') { const app=adminSystem.applicationSettings(); return send(res,200,{...JSON.parse(fs.readFileSync(SETTINGS_FILE,'utf8')),appName:app.appName,logoUrl:app.logoUrl,currency:app.currency,timezone:app.timezone,maxRooms:app.maxRooms,maxGuests:app.maxGuests,cancellationHours:app.cancellationHours,guestEmailDefault:app.guestEmailDefault}); }
    if (url.pathname === '/api/site-settings' && req.method === 'POST') return send(res,403,{error:'Support settings require administrator sign-in at /admin.html.'});
    const contactMatch=url.pathname.match(/^\/api\/admin\/hotels\/([^/]+)\/contact$/);
    if(contactMatch&&req.method==='POST'){const hotel=hotels.find(h=>h.id===contactMatch[1]);if(!hotel)return send(res,404,{error:'Hotel not found.'});const body=await parseBody(req);if(!/^\S+@\S+\.\S+$/.test(body.contactEmail||'')||!/^\+?[0-9 ()-]{7,20}$/.test(body.phone||''))return send(res,400,{error:'Enter a valid hotel email and phone number.'});hotel.contactEmail=body.contactEmail.trim();hotel.phone=body.phone.trim();hotel.services=Array.isArray(body.services)?body.services.map(x=>String(x).trim()).filter(Boolean).slice(0,10):hotel.services;const saved=JSON.parse(fs.readFileSync(HOTEL_CONTACTS_FILE,'utf8'));saved[hotel.id]={contactEmail:hotel.contactEmail,phone:hotel.phone,services:hotel.services};fs.writeFileSync(HOTEL_CONTACTS_FILE,JSON.stringify(saved,null,2));return send(res,200,{id:hotel.id,contactEmail:hotel.contactEmail,phone:hotel.phone,services:hotel.services});}
    if (url.pathname === '/api/otp/start' && req.method === 'POST') { const body=await parseBody(req); if (!/^\+[1-9][0-9]{7,14}$/.test(body.phone||'')) return send(res,400,{error:'Enter your mobile number with country code, for example +919876543210.'}); if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_API_KEY || !process.env.TWILIO_API_SECRET || !process.env.TWILIO_VERIFY_SERVICE_SID) return send(res,503,{error:'Phone verification is not active yet. Add the Twilio Verify credentials from .env.example to enable SMS OTP.'}); const auth=Buffer.from(`${process.env.TWILIO_API_KEY}:${process.env.TWILIO_API_SECRET}`).toString('base64'); const data=new URLSearchParams({To:body.phone,Channel:'sms'}); const r=await fetch(`https://verify.twilio.com/v2/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}/Verifications`,{method:'POST',headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/x-www-form-urlencoded'},body:data}); const result=await r.json(); return r.ok?send(res,200,{status:result.status,message:'Verification code sent.'}):send(res,502,{error:result.message||'Could not send verification code.'}); }
    if (url.pathname === '/api/otp/check' && req.method === 'POST') { const body=await parseBody(req); if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_API_KEY || !process.env.TWILIO_API_SECRET || !process.env.TWILIO_VERIFY_SERVICE_SID) return send(res,503,{error:'Phone verification is not active yet. Configure Twilio Verify first.'}); const auth=Buffer.from(`${process.env.TWILIO_API_KEY}:${process.env.TWILIO_API_SECRET}`).toString('base64'); const data=new URLSearchParams({To:body.phone,Code:body.code}); const r=await fetch(`https://verify.twilio.com/v2/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`,{method:'POST',headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/x-www-form-urlencoded'},body:data}); const result=await r.json(); if(r.ok&&result.status==='approved'){verifiedPhones.set(body.phone,Date.now()+15*60*1000);return send(res,200,{verified:true});} return send(res,400,{error:'That code was not approved. Check it and try again.'}); }
    if (url.pathname === '/api/payments/session' && req.method === 'POST') { const body=await parseBody(req); const sizeError=require('./business-operations').bookingSizeError(body,adminSystem.applicationSettings()); if(sizeError)return send(res,400,{error:sizeError}); const hotel=hotels.find(h=>h.id===body.hotelId); if(!hotel||!validDateRange(body.checkIn,body.checkOut)||!/^\S+@\S+\.\S+$/.test(body.email||''))return send(res,400,{error:'Choose a valid stay, dates, and email.'}); if(!process.env.STRIPE_SECRET_KEY)return send(res,503,{error:'Stripe checkout is not configured yet. Add STRIPE_SECRET_KEY to .env (start with a test key).'});  const nights=Math.round((Date.parse(body.checkOut)-Date.parse(body.checkIn))/86400000);const rooms=Math.max(1,Math.min(4,Number(body.rooms||1)));const subtotal=hotel.price*nights*rooms;const coupon=body.couponCode?adminSystem.validateCoupon(body.couponCode,body.email,subtotal):null;if(body.couponCode&&!coupon?.ok)return send(res,400,{error:coupon?.error||"Invalid coupon."});const amount=coupon?coupon.total:subtotal;const form=new URLSearchParams({'mode':'payment','success_url':`http://localhost:${PORT}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,'cancel_url':`http://localhost:${PORT}/?checkout=cancelled`,'customer_email':body.email,'allowed_payment_method_types[0]':'card','line_items[0][quantity]':'1','line_items[0][price_data][currency]':'inr','line_items[0][price_data][unit_amount]':String(amount*100),'line_items[0][price_data][product_data][name]':`${hotel.name} · ${nights} nights`,'metadata[hotelId]':hotel.id,'metadata[name]':body.name,'metadata[email]':body.email,'metadata[phone]':body.phone,'metadata[checkIn]':body.checkIn,'metadata[checkOut]':body.checkOut,'metadata[guests]':String(body.guests||1),'metadata[rooms]':String(rooms),'metadata[emailUpdates]':String(body.emailUpdates==='true'),"metadata[couponCode]":String(body.couponCode||""),"metadata[discount]":String(coupon?.discount||0)});const auth=Buffer.from(`${process.env.STRIPE_SECRET_KEY}:`).toString('base64');const r=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/x-www-form-urlencoded'},body:form});const session=await r.json();return r.ok?send(res,201,{url:session.url,sessionId:session.id}):send(res,502,{error:session.error?.message||'Could not start Stripe checkout.'}); }
    if (url.pathname === '/api/payments/upi/demo' && req.method === 'POST') {
      const input = await parseBody(req); const sizeError=require('./business-operations').bookingSizeError(input,adminSystem.applicationSettings()); if(sizeError)return send(res,400,{error:sizeError});
      const hotel = hotels.find(item => item.id === input.hotelId);
      const rooms = Math.max(1, Math.min(adminSystem.applicationSettings().maxRooms, Number(input.rooms || 1)));
      const guests = Math.max(1, Math.min(adminSystem.applicationSettings().maxGuests, Number(input.guests || 1)));
      const validApps = new Set(['Google Pay', 'PhonePe', 'Paytm', 'Other UPI app']);
      if (!hotel || !validDateRange(input.checkIn, input.checkOut) || !input.name?.trim() || !/^\S+@\S+\.\S+$/.test(input.email || '') || (input.phone && !/^\+[1-9][0-9]{7,14}$/.test(input.phone)) || !validApps.has(input.upiApp)) return send(res, 400, { error: 'Enter valid guest details, dates, and a demo UPI app. Phone is optional in demo mode.' });
      if (availableRooms(hotel.id, input.checkIn, input.checkOut) < rooms) return send(res, 409, { error: 'Those dates just filled up. Please choose another stay or dates.' });
      const nights = Math.round((Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86400000);
      const subtotal = hotel.price * nights * rooms;
      const coupon = input.couponCode ? adminSystem.validateCoupon(input.couponCode,input.email,subtotal) : null;
      if(input.couponCode&&!coupon?.ok)return send(res,400,{error:coupon?.error||'Coupon is invalid.'});
      const booking = { id: `SE-${randomUUID().slice(0, 8).toUpperCase()}`, hotelId: hotel.id, hotelName: hotel.name, hotelCity: hotel.city, hotelArea: hotel.area, name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone, checkIn: input.checkIn, checkOut: input.checkOut, guests, rooms, nights, total: coupon?coupon.total:subtotal, couponCode:coupon?.code||'', discount:coupon?.discount||0, paymentId: `DEMO-UPI-${randomUUID().slice(0, 10).toUpperCase()}`, paymentMethod: 'upi-demo', upiApp: input.upiApp, paymentStatus: 'demo', status: 'confirmed', createdAt: new Date().toISOString() };
      const all = readBookings();
      all.push(booking);
      writeBookings(all);
      return send(res, 201, booking);
    }
    if (url.pathname === '/api/payments/upi/order' && req.method === 'POST') {
      const body = await parseBody(req);
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret) return send(res, 503, { error: 'UPI checkout needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.' });
      const hotel = hotels.find(h => h.id === body.hotelId);
      if (!hotel || !validDateRange(body.checkIn, body.checkOut) || !body.name?.trim() || !/^\S+@\S+\.\S+$/.test(body.email || '')) return send(res, 400, { error: 'Choose a valid stay, dates, name, and email.' });
      const nights = Math.round((Date.parse(body.checkOut) - Date.parse(body.checkIn)) / 86400000);
      const rooms = Math.max(1, Math.min(adminSystem.applicationSettings().maxRooms, Number(body.rooms || 1)));
      const amount = Math.round(hotel.price * nights * rooms * 100);
      if (amount > 10000000) return send(res, 400, { error: 'UPI checkout supports totals up to ₹1,00,000. Choose fewer rooms or pay by card.' });
      if (availableRooms(hotel.id, body.checkIn, body.checkOut) < rooms) return send(res, 409, { error: 'Those dates just filled up. Choose another stay or dates.' });
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const orderResponse = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount, currency: 'INR', receipt: `SE-${randomUUID().slice(0, 12)}`, notes: { hotelId: hotel.id } }) });
      const order = await orderResponse.json();
      if (!orderResponse.ok) return send(res, 502, { error: order.error?.description || 'Could not start UPI checkout.' });
      const pending = readRazorpayOrders();
      pending.push({ orderId: order.id, hotelId: hotel.id, name: body.name.trim(), email: body.email.trim().toLowerCase(), phone: String(body.phone || '').trim(), checkIn: body.checkIn, checkOut: body.checkOut, guests: Math.max(1, Math.min(adminSystem.applicationSettings().maxGuests, Number(body.guests || 1))), rooms, amount, emailUpdates: body.emailUpdates === true, status: 'created', createdAt: new Date().toISOString() });
      writeRazorpayOrders(pending);
      return send(res, 201, { keyId, orderId: order.id, amount, currency: 'INR', hotelName: hotel.name });
    }
    if (url.pathname === '/api/payments/upi/confirm' && req.method === 'POST') {
      const body = await parseBody(req);
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keyId || !keySecret) return send(res, 503, { error: 'UPI checkout is not configured.' });
      const pending = readRazorpayOrders();
      const order = pending.find(item => item.orderId === body.razorpay_order_id);
      if (!order) return send(res, 404, { error: 'This UPI order was not found. Please start checkout again.' });
      const expected = createHmac('sha256', keySecret).update(`${order.orderId}|${body.razorpay_payment_id || ''}`).digest('hex');
      const expectedBytes = Buffer.from(expected, 'hex');
      const suppliedBytes = Buffer.from(String(body.razorpay_signature || ''), 'hex');
      if (!suppliedBytes.length || expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) return send(res, 400, { error: 'UPI payment verification failed. No booking was created.' });
      const existing = readBookings().find(item => item.paymentId === body.razorpay_payment_id);
      if (existing) return send(res, 200, existing);
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(body.razorpay_payment_id || '')}`, { headers: { Authorization: `Basic ${auth}` } });
      const payment = await paymentResponse.json();
      if (!paymentResponse.ok || payment.order_id !== order.orderId || payment.status !== 'captured' || payment.amount !== order.amount || payment.currency !== 'INR') return send(res, 402, { error: 'Razorpay has not confirmed a captured payment for this booking.' });
      const hotel = hotels.find(h => h.id === order.hotelId);
      if (!hotel || !validDateRange(order.checkIn, order.checkOut)) return send(res, 400, { error: 'Booking details are invalid. Please contact StayEase support.' });
      if (availableRooms(hotel.id, order.checkIn, order.checkOut) < order.rooms) return send(res, 409, { error: 'Payment succeeded but rooms filled before confirmation. Contact StayEase support.' });
      const nights = Math.round((Date.parse(order.checkOut) - Date.parse(order.checkIn)) / 86400000);
      const booking = { id: `SE-${randomUUID().slice(0, 8).toUpperCase()}`, hotelId: hotel.id, hotelName: hotel.name, hotelCity: hotel.city, hotelArea: hotel.area, hotelPhone: hotel.phone, hotelEmail: hotel.contactEmail, name: order.name, email: order.email, phone: order.phone, emailUpdates: order.emailUpdates, checkIn: order.checkIn, checkOut: order.checkOut, guests: order.guests, rooms: order.rooms, nights, total: order.amount / 100, currency: 'INR', paymentId: body.razorpay_payment_id, paymentMethod: payment.method || 'upi', paymentStatus: 'paid', status: 'confirmed', createdAt: new Date().toISOString() };
      const all = readBookings(); all.push(booking); writeBookings(all);
      order.status = 'paid'; order.paymentId = body.razorpay_payment_id; writeRazorpayOrders(pending);
      try { await sendBookingUpdate(booking, hotel); } catch (err) { console.error('Booking email failed:', err.message); }
      return send(res, 201, booking);
    }    if (url.pathname === '/api/payments/confirm' && req.method === 'GET') { const sessionId=url.searchParams.get('session_id');if(!sessionId||!process.env.STRIPE_SECRET_KEY)return send(res,400,{error:'Stripe session is missing or payment is not configured.'});const auth=Buffer.from(`${process.env.STRIPE_SECRET_KEY}:`).toString('base64');const r=await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.payment_method`,{headers:{Authorization:`Basic ${auth}`}});const session=await r.json();if(!r.ok||session.payment_status!=='paid')return send(res,402,{error:'Stripe has not confirmed this payment.'});const m=session.metadata||{};const hotel=hotels.find(h=>h.id===m.hotelId);if(!hotel||!validDateRange(m.checkIn,m.checkOut))return send(res,400,{error:'Booking details are invalid. Please contact StayEase support.'});const paymentIntent=typeof session.payment_intent==='object'?session.payment_intent:null;const paymentId=paymentIntent?.id||session.payment_intent;const existing=readBookings().find(b=>b.paymentId===paymentId);if(existing)return send(res,200,existing);const nights=Math.round((Date.parse(m.checkOut)-Date.parse(m.checkIn))/86400000);const rooms=Number(m.rooms||1);if(availableRooms(hotel.id,m.checkIn,m.checkOut)<rooms)return send(res,409,{error:'Payment succeeded but rooms filled before confirmation. Contact support for a refund.'});const paymentMethod=paymentIntent?.payment_method?.type||session.payment_method_types?.[0]||'unknown';const booking={id:`SE-${randomUUID().slice(0,8).toUpperCase()}`,hotelId:hotel.id,hotelName:hotel.name,hotelCity:hotel.city,hotelArea:hotel.area,hotelPhone:hotel.phone,hotelEmail:hotel.contactEmail,name:m.name,email:m.email,phone:m.phone,emailUpdates:m.emailUpdates==='true',checkIn:m.checkIn,checkOut:m.checkOut,guests:Number(m.guests||1),rooms,nights,total:Number(session.amount_total||hotel.price*nights*rooms*100)/100,currency:(session.currency||'inr').toUpperCase(),paymentId,paymentMethod,couponCode:m.couponCode||"",discount:Number(m.discount||0),paymentStatus:'paid',status:'confirmed',createdAt:new Date().toISOString()};if(m.couponCode)adminSystem.redeemCouponByCode(m.couponCode,m.email,booking.id);const all=readBookings();all.push(booking);writeBookings(all);try{await sendBookingUpdate(booking,hotel);}catch(err){console.error('Booking email failed:',err.message);}return send(res,201,booking); }
    if (url.pathname === '/api/waitlist' && req.method === 'POST') { const input = await parseBody(req); if (!hotels.some(h=>h.id===input.hotelId) || !validDateRange(input.checkIn,input.checkOut) || !/^\S+@\S+\.\S+$/.test(input.email||'')) return send(res,400,{error:'Please enter a valid email and date range.'}); const list=JSON.parse(fs.readFileSync(WAITLIST_FILE,'utf8')); const entry={id:`WL-${randomUUID().slice(0,8).toUpperCase()}`,hotelId:input.hotelId,email:input.email.trim().toLowerCase(),checkIn:input.checkIn,checkOut:input.checkOut,createdAt:new Date().toISOString()}; list.push(entry); fs.writeFileSync(WAITLIST_FILE,JSON.stringify(list,null,2)); return send(res,201,entry); }
    if (url.pathname === '/api/bookings' && req.method === 'GET') {
      const email = (url.searchParams.get('email') || '').toLowerCase();
      const items = readBookings().filter(b => !email || b.email.toLowerCase() === email).map(b => ({ ...b, hotel: hotels.find(h => h.id === b.hotelId) }));
      return send(res, 200, items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
    if (url.pathname === '/api/bookings' && req.method === 'POST') {
      const input = await parseBody(req); const sizeError=require('./business-operations').bookingSizeError(input,adminSystem.applicationSettings()); if(sizeError)return send(res,400,{error:sizeError});
      const hotel = hotels.find(h => h.id === input.hotelId); const rooms = Math.max(1, Math.min(adminSystem.applicationSettings().maxRooms, Number(input.rooms || 1))); const guests = Math.max(1, Math.min(adminSystem.applicationSettings().maxGuests, Number(input.guests || 1)));
      if (!hotel || !validDateRange(input.checkIn, input.checkOut) || !input.name?.trim() || !/^\S+@\S+\.\S+$/.test(input.email || '') || !/^\+[1-9][0-9]{7,14}$/.test(input.phone||'')) return send(res, 400, { error: 'Please provide valid guest details, verified mobile and dates.' });
      if((verifiedPhones.get(input.phone)||0)<Date.now())return send(res,403,{error:'Verify this mobile number with the SMS code before booking.'});
      if(process.env.STRIPE_SECRET_KEY)return send(res,400,{error:'Use Stripe checkout to complete this booking.'});
      if (availableRooms(hotel.id, input.checkIn, input.checkOut) < rooms) return send(res, 409, { error: 'Those dates just filled up. Please choose another stay or dates.' });
      const nights = Math.round((Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86400000); const booking = { id: `SE-${randomUUID().slice(0, 8).toUpperCase()}`, hotelId: hotel.id, name: input.name.trim(), email: input.email.trim().toLowerCase(), phone:input.phone, emailUpdates:input.emailUpdates===true, checkIn: input.checkIn, checkOut: input.checkOut, guests, rooms, nights, total: hotel.price * nights * rooms, paymentId:null, paymentStatus:'demo', status: 'confirmed', createdAt: new Date().toISOString() };
      const all = readBookings(); all.push(booking); writeBookings(all); verifiedPhones.delete(input.phone); paidPaymentIds.delete(input.paymentId); try{await sendBookingUpdate(booking,hotel);}catch(err){console.error('Booking email failed:',err.message);} return send(res, 201, booking);
    }
    const cancelMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
    if (cancelMatch && req.method === 'POST') { const all = readBookings(); const index = all.findIndex(b => b.id === cancelMatch[1]); if (index < 0) return send(res, 404, { error: 'Booking not found.' }); if(!require('./business-operations').cancellationAllowed(all[index],adminSystem.applicationSettings().cancellationHours))return send(res,409,{error:'This booking is past the online cancellation deadline. Contact the hotel.'}); all[index].status = 'cancelled'; all[index].cancelledAt=new Date().toISOString(); writeBookings(all); return send(res, 200, all[index]); }
    if (url.pathname === '/api/admin/summary' && req.method === 'GET') {
      const all = readBookings(); const active = all.filter(b => b.status === 'confirmed'); return send(res, 200, { hotels: hotels.map(h => ({ ...h, activeBookings: active.filter(b => b.hotelId === h.id).length })), totalHotels: hotels.length, waitlistCount: JSON.parse(fs.readFileSync(WAITLIST_FILE,'utf8')).length, totalBookings: all.length, confirmedBookings: active.length, cancelledBookings: all.length - active.length, revenue: active.filter(b=>b.paymentStatus==='paid').reduce((n, b) => n + b.total, 0) });
    }
    const file = safeStatic(url.pathname); if (file && fs.existsSync(file) && fs.statSync(file).isFile()) { const type = file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.jpg')||file.endsWith('.jpeg') ? 'image/jpeg' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.svg') ? 'image/svg+xml' : 'text/html'; res.writeHead(200, { 'Content-Type': type.startsWith('image/') ? type : `${type}; charset=utf-8` }); return fs.createReadStream(file).pipe(res); }
    return send(res, 404, { error: 'Not found.' });
  } catch (err) { console.error('Request error:', err); if (res.headersSent) { if (!res.writableEnded) res.end(); return; } return send(res, 500, { error: 'Something went wrong.', detail: err.message }); }
});
server.listen(PORT, () => console.log(`StayEase is running at http://localhost:${PORT}`));





