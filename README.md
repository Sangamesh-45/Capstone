# StayEase — CP-062

**Hotel Reservation and Availability Engine**

StayEase is a responsive hotel discovery and reservation web application. It includes a curated stay catalogue, date-based availability, booking creation, guest trip lookup and cancellation, and a small operations dashboard.

## Run locally

Requirements: Node.js 22.5 or later. Install dependencies with `npm install`.

Run `npm start` to launch the app. Copy `.env.example` to `.env` before the first launch, replace `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` with your private administrator credentials, and keep `.env` out of Git. On first startup only, an empty administrator database creates that Super Admin account. No public registration is provided. Use a password of at least 12 characters. Real SMS, card/UPI gateway, and email features still require their own provider credentials.

Open [http://localhost:3000](http://localhost:3000) for guests and [http://localhost:3000/admin.html](http://localhost:3000/admin.html) for administrators. Set `PORT` to use a different port.

## Features

- Search stays by destination, dates, guest count, and stay style.
- Fifty sample stays across five categories, with price, rating, amenity, and sort controls.
- Real-time room availability based on overlapping confirmed reservations.
- Create reservations with validated guest details and an automatically calculated total.
- Look up bookings using the booking email and cancel a confirmed reservation.
- Save favourite stays in the browser and join a date-specific availability waitlist.
- Collect guest mobile numbers and require Twilio Verify OTP approval before booking.
- Secure Stripe Checkout session creation and server-side payment status confirmation.
- Hotel phone, email, and service details on each stay; editable StayEase public support details.
- Booking update email through Gmail SMTP when the guest opts in.
- Separate administrator sign-in with scrypt password hashing, HttpOnly SameSite sessions, eight-hour expiration, login throttling, CSRF token checks, password change/reset, Super Admin/Admin roles, and section permissions.
- SQLite-backed hotel overrides, room inventory, services, coupons, administrator accounts, sessions, settings, and activity log in `data/stayease.sqlite`.
- Administrator dashboard, hotel CRUD, room inventory CRUD, services CRUD, booking status management, customer summaries, verified payment listing, review moderation, promotion management, CSV exports, and support settings.
- Hotel image upload for PNG/JPEG/WebP with 2 MB per-image limit; hotel stays can be activated or deactivated.
- Responsive administrator layout for mobile and desktop.
- Existing guest bookings and waitlist remain persisted in local JSON files under `data/`.

## API

- `GET /api/hotels?city=&type=&checkIn=&checkOut=&guests=` — browse and check hotel availability.
- Hotel search also accepts `maxPrice`, `minRating`, `amenity`, and `sort` (`recommended`, `rating`, `price-low`, `price-high`).
- `POST /api/waitlist` — join availability notifications. JSON fields: `hotelId`, `email`, `checkIn`, `checkOut`.
- `POST /api/otp/start` and `POST /api/otp/check` — send and verify SMS OTP through Twilio Verify.
- `POST /api/payments/session` and `GET /api/payments/confirm?session_id=` — Stripe hosted checkout and payment confirmation.
- `GET /api/site-settings` — public support contacts. Updates require an authenticated administrator through `/api/admin/settings`.
- `POST /api/bookings` — create a booking. JSON fields: `hotelId`, `name`, `email`, `checkIn`, `checkOut`, `guests`, `rooms`.
- `GET /api/bookings?email=` — find reservations for an email (omit email to list all demo bookings).
- `POST /api/bookings/:id/cancel` — cancel a reservation.
- `GET /admin.html` — administrator login and console.
- `POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`, `POST /api/admin/auth/password`, `POST /api/admin/auth/forgot`, and `POST /api/admin/auth/reset` — administrator session and password management.
- Protected `/api/admin/*` endpoints — dashboard, hotel, room, service, booking, customer, payment, review, promotion, administrator, settings, activity, upload, and CSV report operations.

## Project notes

Hotel seed catalogue and guest ratings are sample data. Guest bookings and waitlist remain in JSON, while administrator and management records use SQLite. The admin bootstrap variables only create the first Super Admin when the SQLite admin table is empty; changing `.env` later does not reset a password. Password reset email requires `GMAIL_USER` and `GMAIL_APP_PASSWORD`. Hotel email and phone seed values are fictional and should be replaced by the administrator. UPI demo bookings are simulated and never count as paid revenue. Razorpay routes verify real gateway signatures; Stripe routes confirm sessions server-side. Do not deploy publicly without TLS, a real database backup/restore plan, production SMTP, monitoring, and a review of the sample-data model.

## Administrator setup

1. Copy `.env.example` to `.env`.
2. Set `ADMIN_BOOTSTRAP_EMAIL` to the owner email and `ADMIN_BOOTSTRAP_PASSWORD` to a private password with at least 12 characters.
3. Start the server with `npm start`.
4. Open `/admin.html` and sign in with those credentials.
5. Create additional Admin accounts from **Administrators**. Only a Super Admin can create or change administrator accounts.

If the first admin has already been created, use **Forgot password?** with Gmail SMTP configured, or sign in and use **Change password**. Do not delete `data/stayease.sqlite` to reset credentials; that file also contains management records and activity history.

## Product research

Discovery filters, reviews, reservation management, and availability notifications follow common patterns visible on current booking products. OpenTable documents guest discovery and reservation management on its [booking overview](https://www.opentable.com/), and remote waitlist joining on its [waitlist product](https://www.opentable.com/restaurant-solutions/products/features/opentable-waitlist/). Stripe Checkout is based on the [Stripe Checkout Sessions docs](https://docs.stripe.com/payments/checkout); SMS verification uses [Twilio Verify](https://www.twilio.com/docs/verify/api). Gmail updates use Nodemailer’s Gmail transport. StayEase adapts these patterns to hotel reservations; the hotel catalogue and review counts are fictional demo data.
