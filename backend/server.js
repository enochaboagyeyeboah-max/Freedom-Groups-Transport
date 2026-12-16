import express from 'express';
import cors from 'cors';
import pg from 'pg';
import crypto from 'node:crypto';

const app = express();
const { Pool } = pg;
const PORT = Number(process.env.PORT || 10000);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: 5,
  connectionTimeoutMillis: 10000
});

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

const allowedOrigins = (process.env.ALLOWED_ORIGINS ||
  'https://freedom-groups-transport.netlify.app')
  .split(',').map(function (s) { return s.trim(); }).filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin || allowedOrigins.includes(origin)) return true;
  try {
    const url = new URL(origin);
    const host = url.hostname;
    // Permit this site's own Netlify branch and PR previews for safe testing.
    return url.protocol === 'https:' && (
      /^[a-z0-9-]+--freedom-groups-transport\.netlify\.app$/i.test(host)
    );
  } catch {
    return false;
  }
}

app.use(cors({
  origin: function (origin, cb) {
    if (isAllowedOrigin(origin)) return cb(null, true);
    return cb(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

function clean(value) {
  return String(value == null ? '' : value).replace(/[<>]/g, '').trim();
}
function phoneNumber(value) {
  var phone = String(value || '').trim().replace(/[()\s-]/g, '');
  if (!/^\+?[0-9]{9,15}$/.test(phone)) return null;
  if (phone.startsWith('+')) return phone;
  if (phone.startsWith('0')) return '+233' + phone.slice(1);
  return '+233' + phone;
}
function ticketNumber() {
  return 'FGT-NSW-' + String(new Date().getUTCFullYear()).slice(-2) + '-' + crypto.randomInt(100000, 999999);
}
function publicBooking(row) {
  return {
    ticketNumber: row.ticket_number,
    name: row.booking.name,
    phone: row.booking.phone,
    email: row.booking.email,
    pickup: row.booking.pickup,
    destination: row.booking.destination,
    luggages: row.booking.luggages,
    seatTier: row.booking.seatTier,
    amountPaid: Number(row.amount_pesewas) / 100,
    uniqueCode: row.unique_code,
    createdAt: row.paid_at,
    paymentReference: row.reference
  };
}
function adminOnly(req, res, next) {
  const token = process.env.ADMIN_API_TOKEN;
  if (!token) return res.status(503).json({ error: 'Admin API is not configured.' });
  const supplied = Buffer.from(req.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + token);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: 'Unauthorised.' });
  }
  next();
}
function asyncRoute(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

async function sendTicketSms(row) {
  if (!process.env.ARKESEL_API_KEY || !process.env.ARKESEL_SENDER_ID) {
    throw new Error('Arkesel API key and approved Sender ID must be configured.');
  }
  const recipient = phoneNumber(row.booking.phone);
  if (!recipient) throw new Error('Passenger phone number is not valid for SMS delivery.');
  const message = [
    'FREEDOM GROUPS TRANSPORT TICKET',
    'Ticket: ' + row.ticket_number,
    'Code: ' + row.unique_code,
    'Paid: GHS ' + (Number(row.amount_pesewas) / 100).toFixed(2),
    'From: ' + row.booking.pickup,
    'To: ' + row.booking.destination,
    'Luggage: ' + row.booking.luggages,
    'Keep this SMS for boarding.'
  ].join('\n');
  // Sender IDs are approved brand names, not numeric account identifiers.
  // The previous dashboard value entered here was numeric; use the confirmed
  // approved sender name if a numeric account ID was saved by mistake.
  const configuredSender = String(process.env.ARKESEL_SENDER_ID || '').trim();
  const sender = /^\d+$/.test(configuredSender) ? 'FG Transit' : configuredSender;
  if (!sender || sender.length > 11) {
    throw new Error('ARKESEL_SENDER_ID must be an approved sender name of 11 characters or fewer.');
  }
  const response = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
    method: 'POST',
    headers: {
      'api-key': process.env.ARKESEL_API_KEY,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      sender,
      message,
      recipients: [recipient]
    })
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw.slice(0, 200) }; }
  const providerStatus = String(data.status || data.data?.status || '').toLowerCase();
  const providerMessage = String(data.message || data.error || data.data?.message || '').toLowerCase();
  const explicitlyFailed = providerStatus === 'error' || providerStatus === 'failed' ||
    providerStatus === 'failure' || providerStatus === 'rejected' ||
    providerMessage.includes('invalid') || providerMessage.includes('insufficient') ||
    providerMessage.includes('unauthor') || providerMessage.includes('failed');
  if (!response.ok || explicitlyFailed || (!providerStatus && !data.data && !data.id && !data.message_id)) {
    console.error('Arkesel SMS request rejected:', JSON.stringify({
      httpStatus: response.status, providerStatus: providerStatus || 'missing',
      providerMessage: String(data.message || data.error || '').slice(0, 160)
    }));
    throw new Error('Arkesel did not confirm the SMS request (HTTP ' + response.status + ').');
  }
  console.log('Arkesel accepted ticket SMS request:', JSON.stringify({
    httpStatus: response.status, providerStatus: providerStatus || 'accepted',
    recipientCount: 1
  }));
}

app.get(['/health', '/api/health', '/.netlify/functions/api/health'], function (_req, res) {
  res.json({ status: 'ok', service: 'freedom-groups-transport-api' });
});

app.post('/payments/initialize', asyncRoute(async function (req, res) {
  if (!process.env.PAYSTACK_SECRET_KEY) return res.status(503).json({ error: 'Paystack is not configured.' });
  const b = req.body || {};
  const name = clean(b.name);
  const phone = phoneNumber(b.phone);
  const email = String(b.email || '').trim().toLowerCase();
  const pickup = clean(b.pickup);
  const destination = clean(b.destination);
  const luggages = Number(b.luggages);
  const seatTier = clean(b.seatTier || 'Standard Straight Seat');

  if (!name || name.length > 120 || !phone ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !pickup || !destination || pickup.length > 180 || destination.length > 180 ||
      !Number.isInteger(luggages) || luggages < 0 || luggages > 10) {
    return res.status(400).json({ error: 'Please provide valid passenger and journey details.' });
  }

  const baseFare = Number(process.env.STANDARD_SEAT_PRICE_GHS || 150);
  const luggageFee = Math.max(0, luggages - 1) * 10;
  const amountGhs = Number((baseFare + luggageFee).toFixed(2));
  const amountPesewas = Math.round(amountGhs * 100);
  const reference = 'FGT-' + Date.now() + '-' + crypto.randomBytes(5).toString('hex');
  const booking = { name: name, phone: phone, email: email, pickup: pickup, destination: destination,
    luggages: luggages, seatTier: seatTier, amountPaid: amountGhs };
  const requestOrigin = req.get('origin');
  const configuredOrigin = (process.env.SITE_ORIGIN || 'https://freedom-groups-transport.netlify.app').replace(/\/$/, '');
  // Return to the same approved preview when checkout starts from a preview deployment.
  const origin = requestOrigin && isAllowedOrigin(requestOrigin) ? requestOrigin.replace(/\/$/, '') : configuredOrigin;
  const callbackUrl = process.env.PAYSTACK_CALLBACK_URL || origin + '/?payment=return';

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email, amount: amountPesewas, currency: 'GHS', reference: reference,
      callback_url: callbackUrl,
      metadata: { booking_reference: reference, passenger_name: name, passenger_phone: phone,
        pickup: pickup, destination: destination, luggages: luggages, seat_tier: seatTier }
    })
  });
  const data = await response.json().catch(function () { return {}; });
  if (!response.ok || !data.status || !data.data || !data.data.authorization_url) {
    console.error('Paystack initialization failed:', data.message || response.status);
    return res.status(502).json({ error: 'Could not start Paystack checkout. Please try again.' });
  }

  await pool.query(
    'INSERT INTO transport_bookings (reference, status, booking, amount_pesewas, currency) VALUES ($1, $2, $3, $4, $5)',
    [reference, 'pending', booking, amountPesewas, 'GHS']
  );
  res.status(201).json({ reference: reference, authorizationUrl: data.data.authorization_url,
    accessCode: data.data.access_code, amount: amountGhs, currency: 'GHS' });
}));

app.post('/payments/verify', asyncRoute(async function (req, res) {
  if (!process.env.PAYSTACK_SECRET_KEY) return res.status(503).json({ error: 'Paystack is not configured.' });
  const reference = String((req.body || {}).reference || '').trim();
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(reference)) return res.status(400).json({ error: 'A valid payment reference is required.' });

  const found = await pool.query('SELECT * FROM transport_bookings WHERE reference = $1', [reference]);
  if (!found.rowCount) return res.status(404).json({ error: 'Booking reference was not found.' });
  if (found.rows[0].status === 'pending') {
    const response = await fetch('https://api.paystack.co/transaction/verify/' + encodeURIComponent(reference), {
      headers: { Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY }
    });
    const data = await response.json().catch(function () { return {}; });
    const tx = data.data;
    if (!response.ok || !data.status || !tx || tx.status !== 'success' ||
        Number(tx.amount) !== Number(found.rows[0].amount_pesewas) ||
        tx.currency !== 'GHS' || tx.reference !== reference) {
      return res.status(402).json({ error: 'Payment is not verified. No ticket has been issued.' });
    }

    const newTicket = ticketNumber();
    const newCode = 'FGT|' + crypto.randomBytes(12).toString('hex').toUpperCase();
    await pool.query(
      "UPDATE transport_bookings SET status='paid', ticket_number=$2, unique_code=$3, paystack_transaction_id=$4, paid_at=NOW() WHERE reference=$1 AND status='pending'",
      [reference, newTicket, newCode, String(tx.id)]
    );
  }

  let row = (await pool.query('SELECT * FROM transport_bookings WHERE reference=$1', [reference])).rows[0];
  if (!row.sms_sent_at) {
    try {
      await sendTicketSms(row);
      await pool.query('UPDATE transport_bookings SET sms_sent_at=NOW(), sms_error=NULL WHERE reference=$1 AND sms_sent_at IS NULL', [reference]);
    } catch (err) {
      console.error('Ticket SMS failed:', err.message);
      await pool.query('UPDATE transport_bookings SET sms_error=$2 WHERE reference=$1', [reference, String(err.message).slice(0, 300)]);
    }
  }
  row = (await pool.query('SELECT * FROM transport_bookings WHERE reference=$1', [reference])).rows[0];
  res.json({ status: 'success', booking: publicBooking(row), smsStatus: row.sms_sent_at ? 'sent' : 'pending' });
}));

app.get('/admin/bookings', adminOnly, asyncRoute(async function (_req, res) {
  const result = await pool.query("SELECT * FROM transport_bookings WHERE status='paid' ORDER BY paid_at DESC LIMIT 500");
  res.json({ bookings: result.rows.map(publicBooking) });
}));

app.post('/admin/bookings/:reference/resend-ticket', adminOnly, asyncRoute(async function (req, res) {
  const result = await pool.query("SELECT * FROM transport_bookings WHERE reference=$1 AND status='paid'", [String(req.params.reference)]);
  if (!result.rowCount) return res.status(404).json({ error: 'Paid booking not found.' });
  try {
    await sendTicketSms(result.rows[0]);
    await pool.query('UPDATE transport_bookings SET sms_sent_at=NOW(), sms_error=NULL WHERE reference=$1', [String(req.params.reference)]);
    res.json({ status: 'success', smsStatus: 'sent' });
  } catch (err) {
    await pool.query('UPDATE transport_bookings SET sms_error=$2 WHERE reference=$1', [String(req.params.reference), String(err.message).slice(0, 300)]);
    res.status(502).json({ error: 'SMS failed. Check Arkesel configuration and SMS credit.' });
  }
}));

app.use(function (err, _req, res, _next) {
  console.error('API error:', err.message);
  if (err.message === 'Origin not allowed by CORS') return res.status(403).json({ error: 'Origin not allowed.' });
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

export { app };

export async function initializeDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required.');
  }
  await pool.query('CREATE TABLE IF NOT EXISTS transport_bookings (' +
    'id BIGSERIAL PRIMARY KEY, reference TEXT NOT NULL UNIQUE, ' +
    "status TEXT NOT NULL CHECK (status IN ('pending','paid')), booking JSONB NOT NULL, " +
    "amount_pesewas INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'GHS', " +
    'ticket_number TEXT UNIQUE, unique_code TEXT UNIQUE, paystack_transaction_id TEXT, ' +
    'created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), paid_at TIMESTAMPTZ, sms_sent_at TIMESTAMPTZ, sms_error TEXT)');
}

async function start() {
  await initializeDatabase();
  app.listen(PORT, '0.0.0.0', function () { console.log('Freedom Groups Transport API listening on ' + PORT); });
}

if (!process.env.NETLIFY && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  start().catch(function (err) { console.error('Database initialisation failed:', err.message); process.exit(1); });
}
