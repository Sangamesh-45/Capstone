const test=require('node:test'),assert=require('node:assert/strict');
const {businessSettings,bookingEvents,cancellationAllowed,bookingSizeError}=require('../business-operations');
test('settings apply defaults and bounds',()=>{
 const s=businessSettings({maxRooms:99,maxGuests:2,timezone:'Invalid/Zone',guestEmailDefault:false});
 assert.equal(s.maxRooms,4);assert.equal(s.maxGuests,2);assert.equal(s.timezone,'Asia/Kolkata');assert.equal(s.guestEmailDefault,false);
});
test('booking events track new guests, status and payment changes',()=>{
 const old=[{id:'1',email:'a@example.com',status:'confirmed',paymentStatus:'pending'}];
 const next=[{...old[0],status:'cancelled',paymentStatus:'refunded'},{id:'2',email:'b@example.com',name:'B',status:'confirmed',paymentStatus:'paid'}];
 assert.deepEqual(bookingEvents(old,next).map(e=>e.type),['booking','payment','booking','customer','payment']);
 assert.deepEqual(bookingEvents(next,next),[]);
});
test('cancellation cutoff and booking limits',()=>{
 assert.equal(cancellationAllowed({checkIn:'2026-01-02'},24,Date.parse('2026-01-01T12:00:00Z')),false);
 assert.equal(cancellationAllowed({checkIn:'2026-01-02'},0),true);
 assert.ok(bookingSizeError({rooms:3,guests:2},{maxRooms:2,maxGuests:4}));
 assert.equal(bookingSizeError({rooms:2,guests:4},{maxRooms:2,maxGuests:4}),null);
});
