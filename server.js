import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

const PORT = Number(process.env.PORT || 3001);
const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://enochaboagyeyeboah-max.github.io';
const PUBLIC_API_URL = (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');
const DATA_DIR = process.env.DATA_DIR || './data';
const DB_FILE = path.join(DATA_DIR, 'bookings.json');
const SEAT_FARE = 150;

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = [SITE_ORIGIN, 'http://localhost:3000', 'http://localhost:5173'];
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
function luggageFee(count) {
  return count === 2 ? 10 : count === 3 ? 15 : count >= 4 ? 30 : 0;
}
function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('233') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return '233' + digits.slice(1);
  throw new Error('Enter a valid Ghanaian phone number.');
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
}
function signTicket(ticketNumber) {
  return crypto.createHmac('sha256', requiredEnv('TICKET_SIGNING_SECRET')).update(ticketNumber).digest('hex');
}
function validToken(ticketNumber, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return false;
  const expected = Buffer.from(signTicket(ticketNumber), 'hex');
  const actual = Buffer.from(token, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
async function readBookings() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try { return JSON.parse(await fs.readFile(DB_FILE, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
}
async function writeBookings(bookings) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = DB_FILE + '.tmp';
  await fs.writeFile(temp, JSON.stringify(bookings, null, 2), { mode: 0o600 });
  await fs.rename(temp, DB_FILE);
}
function ticketUrl(ticketNumber) {
  return `${PUBLIC_API_URL}/ticket/${encodeURIComponent(ticketNumber)}?token=${signTicket(ticketNumber)}`;
}
async function sendHubtelSms(to, content) {
  const clientId = requiredEnv('HUBTEL_SMS_CLIENT_ID');
  const clientSecret = requiredEnv('HUBTEL_SMS_CLIENT_SECRET');
  const sender = requiredEnv('HUBTEL_SMS_SENDER_ID');
  if (sender.length > 11) throw new Error('Hubtel sender ID must be 11 characters or fewer.');
  const response = await fetch('https://sms.hubtel.com/v1/messages/send', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ From: sender, To: to, Content: content }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || Number(result.status) !== 0) {
    throw new Error('Hubtel did not accept the SMS request.');
  }
  return result;
}

app.get('/health', (_req, res) => res.json({ ok: true }));

// Prepare an expected fare on the server before Paystack opens. The browser never decides the verified fare.
app.post('/api/bookings/prepare', async (req, res) => {
  try {
    const { ticketNumber, name, phone, email, pickup, destination, luggages, reference } = req.body || {};
    if (![ticketNumber, name, phone, email, pickup, destination, reference].every(v => typeof v === 'string' && v.trim())) {
      return res.status(400).json({ error: 'Missing booking details.' });
    }
    if (!/^FGT-[A-Z0-9-]{4,40}$/.test(ticketNumber) || !/^[A-Za-z0-9_-]{8,100}$/.test(reference)) {
      return res.status(400).json({ error: 'Invalid ticket number or payment reference.' });
    }
    const count = Number(luggages);
    if (!Number.isInteger(count) || count < 0 || count > 20) return res.status(400).json({ error: 'Invalid luggage count.' });
    const normalizedPhone = normalizePhone(phone);
    const amount = SEAT_FARE + luggageFee(count);
    const bookings = await readBookings();
    if (bookings[reference]) return res.status(409).json({ error: 'Payment reference already exists.' });
    if (Object.values(bookings).some(b => b.ticketNumber === ticketNumber)) return res.status(409).json({ error: 'Ticket number already exists.' });
    bookings[reference] = {
      ticketNumber, name: name.trim().slice(0, 100), phone: normalizedPhone,
      email: email.trim().slice(0, 200), pickup: pickup.trim().slice(0, 200),
      destination: destination.trim().slice(0, 200), luggages: count, amountPaid: amount,
      uniqueCode: `NSW|${name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '-')}|GHS${amount}|OLDSITE-TO-NSAWAM|LUG${count}|${ticketNumber}`,
      reference, status: 'pending', createdAt: new Date().toISOString(), smsSent: false,
    };
    await writeBookings(bookings);
    res.json({ ok: true, amount, currency: 'GHS' });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Could not prepare booking.' });
  }
});

// Verify payment with Paystack on the server, then issue a signed ticket link and send SMS once.
app.post('/api/payments/verify', async (req, res) => {
  try {
    const reference = String(req.body?.reference || '');
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(reference)) return res.status(400).json({ error: 'Invalid payment reference.' });
    const bookings = await readBookings();
    const booking = bookings[reference];
    if (!booking) return res.status(404).json({ error: 'No prepared booking matches this payment.' });
    if (booking.status !== 'paid') {
      const paystackResponse = await fetch('https://api.paystack.co/transaction/verify/' + encodeURIComponent(reference), {
        headers: { Authorization: 'Bearer ' + requiredEnv('PAYSTACK_SECRET_KEY') },
      });
      const result = await paystackResponse.json().catch(() => ({}));
      const payment = result.data;
      if (!paystackResponse.ok || result.status !== true || payment?.status !== 'success' ||
          payment?.reference !== reference || payment?.currency !== 'GHS' ||
          Number(payment?.amount) !== Math.round(booking.amountPaid * 100)) {
        return res.status(402).json({ error: 'Payment could not be verified for the expected amount. No ticket or SMS was issued.' });
      }
      booking.status = 'paid';
      booking.paidAt = payment.paid_at || new Date().toISOString();
      await writeBookings(bookings);
    }
    const url = ticketUrl(booking.ticketNumber);
    let smsSent = Boolean(booking.smsSent);
    let smsMessageId = booking.smsMessageId || null;
    let smsError = null;
    if (!smsSent) {
      const content = `FREEDOM GROUPS TRANSPORTS E-TICKET\nTicket No: ${booking.ticketNumber}\nAmount Paid: GHS ${booking.amountPaid.toFixed(2)}\nPickup: ${booking.pickup}\nDestination: ${booking.destination}\nLuggages: ${booking.luggages}\nUnique Code: ${booking.uniqueCode}\nFull QR Ticket: ${url}`;
      try {
        const sms = await sendHubtelSms(booking.phone, content);
        smsSent = true;
        smsMessageId = sms.messageId || null;
        booking.smsSent = true;
        booking.smsMessageId = smsMessageId;
        booking.smsAcceptedAt = new Date().toISOString();
        await writeBookings(bookings);
      } catch (error) {
        smsError = error.message || 'SMS delivery could not be requested.';
      }
    }
    res.json({ ok: true, verified: true, smsSent, smsMessageId, smsError, ticketUrl: url, booking: {
      ticketNumber: booking.ticketNumber, name: booking.name, phone: booking.phone,
      pickup: booking.pickup, destination: booking.destination, luggages: booking.luggages,
      amountPaid: booking.amountPaid, uniqueCode: booking.uniqueCode, createdAt: booking.createdAt,
    }});
  } catch (error) {
    res.status(500).json({ error: error.message || 'Payment verification service failed.' });
  }
});

app.get('/ticket/:ticketNumber', async (req, res) => {
  try {
    const ticketNumber = String(req.params.ticketNumber || '');
    if (!validToken(ticketNumber, req.query.token)) return res.status(403).send('This ticket link is invalid.');
    const bookings = await readBookings();
    const booking = Object.values(bookings).find(b => b.ticketNumber === ticketNumber && b.status === 'paid');
    if (!booking) return res.status(404).send('Ticket not found.');
    const qr = await QRCode.toDataURL(booking.uniqueCode, { width: 220, margin: 1 });
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Freedom Groups Transport Ticket</title><style>body{font:16px Arial,sans-serif;background:#f1f5f9;color:#0a1628;margin:0;padding:20px}.card{max-width:560px;margin:20px auto;background:white;border-radius:18px;padding:24px;box-shadow:0 4px 20px #0001}h1{font-size:22px}small{color:#64748b}.row{padding:10px;margin:7px 0;background:#f8fafc;border-radius:8px}img{display:block;width:220px;height:220px;margin:20px auto}.paid{color:#047857;font-weight:bold}button{padding:12px 18px;background:#0a1628;color:white;border:0;border-radius:8px}</style><div class="card"><h1>Freedom Groups Transports</h1><p class="paid">Payment verified · Official e-ticket</p><div class="row"><small>Ticket number</small><br><b>${escapeHtml(booking.ticketNumber)}</b></div><div class="row"><small>Passenger</small><br><b>${escapeHtml(booking.name)}</b></div><div class="row"><small>Route</small><br><b>${escapeHtml(booking.pickup)} → ${escapeHtml(booking.destination)}</b></div><div class="row"><small>Departure</small><br><b>23rd · 10:00 AM</b></div><div class="row"><small>Luggage</small><br><b>${booking.luggages}</b></div><div class="row"><small>Amount paid</small><br><b>GH₵ ${booking.amountPaid.toFixed(2)}</b></div><img alt="Ticket QR code" src="${qr}"><div class="row"><small>Verification code</small><br><b>${escapeHtml(booking.uniqueCode)}</b></div><button onclick="window.print()">Print / Save PDF</button><p><small>Keep this ticket ready for boarding. Contact Enoch if you need assistance.</small></p></div></html>`);
  } catch (error) {
    res.status(500).send('Ticket service unavailable.');
  }
});

app.listen(PORT, () => console.log(`Freedom Groups API listening on ${PORT}`));
