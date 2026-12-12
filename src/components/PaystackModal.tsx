import { useEffect, useState } from 'react';
import { CreditCard, Lock, Smartphone, X } from 'lucide-react';
import type { Booking, ToastType } from '../types';

interface PaystackModalProps {
  booking: Booking | null;
  paystackPublicKey: string;
  onClose: () => void;
  onPaymentComplete: (paymentRef: string, completedBooking: Booking, smsSent: boolean) => void;
  onToast: (title: string, message: string, type?: ToastType) => void;
}

export function PaystackModal({
  booking,
  paystackPublicKey,
  onClose,
  onPaymentComplete,
  onToast,
}: PaystackModalProps) {
  const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://freedom-groups-transport-api.onrender.com').replace(/\\/$/, '');
  const [channel, setChannel] = useState<'momo' | 'card'>('momo');
  const [momoNetwork, setMomoNetwork] = useState('MTN');
  const [momoNumber, setMomoNumber] = useState(booking?.phone || '');
  const [isLoadingPaystack, setIsLoadingPaystack] = useState(false);

  useEffect(() => {
    if (booking?.phone) {
      setMomoNumber(booking.phone);
    }
  }, [booking]);

  if (!booking) return null;

  const ensurePaystackLoaded = (): Promise<boolean> => {
    if (window.PaystackPop) return Promise.resolve(true);

    return new Promise((resolve) => {
      const staleScript = document.querySelector('script[data-paystack-inline="true"]');
      if (staleScript) {
        staleScript.remove();
      }

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };

      const timer = window.setTimeout(() => {
        finish(Boolean(window.PaystackPop));
      }, 8000);

      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.async = true;
      script.setAttribute('data-paystack-inline', 'true');
      script.onload = () => finish(Boolean(window.PaystackPop));
      script.onerror = () => finish(false);
      document.body.appendChild(script);
    });
  };

  const launchLivePaystack = async () => {
    const activeKey = paystackPublicKey.trim();
    if (!activeKey || !activeKey.startsWith('pk_')) {
      onToast(
        'Invalid Paystack Key',
        'Set a valid Paystack Public Key in Enoch Admin > API Settings.',
        'warning',
      );
      return;
    }

    setIsLoadingPaystack(true);
    try {
      const loaded = await ensurePaystackLoaded();

      if (!loaded || !window.PaystackPop) {
        onToast(
          'Paystack Pop-up Blocked',
          'Paystack could not load. Check your internet connection, allow payment pop-ups, and try again.',
          'warning',
        );
        return;
      }

      const uniqueRef = `${booking.ticketNumber}-${Date.now()}`;
      const prepareResponse = await fetch(`${API_BASE}/api/bookings/prepare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketNumber: booking.ticketNumber,
          name: booking.name,
          phone: booking.phone,
          email: booking.email,
          pickup: booking.pickup,
          destination: booking.destination,
          luggages: booking.luggages,
          reference: uniqueRef,
        }),
      });
      const prepared = await prepareResponse.json().catch(() => ({}));
      if (!prepareResponse.ok || !prepared.ok) {
        throw new Error(prepared.error || 'Could not prepare a secure booking. Please try again.');
      }
      const amountPesewas = Math.round(Number(prepared.amount) * 100);

      const handler = window.PaystackPop.setup({
        key: activeKey,
        email: booking.email,
        amount: amountPesewas,
        currency: 'GHS',
        ref: uniqueRef,
        channels: channel === 'card' ? ['card', 'mobile_money'] : ['mobile_money', 'card'],
        metadata: {
          custom_fields: [
            { display_name: 'Passenger Name', variable_name: 'passenger_name', value: booking.name },
            { display_name: 'Phone', variable_name: 'phone', value: momoNumber || booking.phone },
            { display_name: 'Preferred Network', variable_name: 'momo_network', value: momoNetwork },
            { display_name: 'Luggages', variable_name: 'luggages', value: booking.luggages },
            { display_name: 'Ticket Number', variable_name: 'ticket_number', value: booking.ticketNumber },
          ],
        },
        callback: async (response) => {
          try {
            const reference = response.reference || uniqueRef;
            const verificationResponse = await fetch(`${API_BASE}/api/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reference }),
            });
            const verification = await verificationResponse.json().catch(() => ({}));
            if (!verificationResponse.ok || !verification.ok || !verification.verified || !verification.booking) {
              onToast(
                'Payment Not Verified',
                verification.error || 'We could not verify this payment yet. Your ticket has not been issued. Contact the transport coordinator before paying again.',
                'warning',
              );
              return;
            }
            const confirmedBooking = { ...booking, ...verification.booking };
            onPaymentComplete(reference, confirmedBooking, verification.smsSent === true);
            if (!verification.smsSent) {
              onToast(
                'Payment Verified — SMS Pending',
                'Your ticket is ready, but the SMS could not be sent. Save the ticket now and contact the coordinator.',
                'warning',
              );
            }
          } catch {
            onToast(
              'Payment Made — Verification Pending',
              'We could not reach the verification service. Do not pay again yet; contact the transport coordinator with your Paystack reference.',
              'warning',
            );
          }
        },
        onClose: () => {
          onToast(
            'Checkout Closed',
            'Paystack window was closed before completing payment. You can click Pay again anytime.',
            'warning',
          );
        },
      });
      handler.openIframe();
    } catch {
      onToast(
        'Paystack Checkout Error',
        'Could not launch Paystack checkout. Please try again. If this keeps happening, contact the transport coordinator to check the Paystack account and public key.',
        'warning',
      );
    } finally {
      setIsLoadingPaystack(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paystack-modal-title"
      className="fixed inset-0 z-50 bg-[#0A1628]/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden border border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="bg-[#011B33] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#0BA4DB] flex items-center justify-center font-extrabold text-white text-sm">
              P
            </div>
            <div>
              <h3 id="paystack-modal-title" className="font-bold text-sm leading-none">
                Paystack Checkout
              </h3>
              <span className="text-xs text-sky-300">Freedom Groups Transports</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="text-slate-300 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs text-slate-500 block truncate">
                {booking.name} ({booking.phone})
              </span>
              <strong className="text-sm text-[#0A1628] block truncate">
                {booking.pickup.split(',')[0]} → Nsawam
              </strong>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs text-slate-500 block">Total</span>
              <strong className="text-xl font-extrabold font-mono tabular-nums text-emerald-700">
                GH₵ {booking.amountPaid.toFixed(2)}
              </strong>
            </div>
          </div>

          {/* Payment Channel Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-2">
              Choose Payment Channel
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setChannel('momo')}
                className={`p-3 rounded-xl text-left transition-colors cursor-pointer ${
                  channel === 'momo'
                    ? 'border-2 border-emerald-600 bg-emerald-50'
                    : 'border border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-xs text-[#0A1628] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Mobile Money</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">MTN MoMo, Telecel, AT</div>
              </button>
              <button
                type="button"
                onClick={() => setChannel('card')}
                className={`p-3 rounded-xl text-left transition-colors cursor-pointer ${
                  channel === 'card'
                    ? 'border-2 border-sky-600 bg-sky-50'
                    : 'border border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-xs text-[#0A1628] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  <span>Bank Card</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Visa / Mastercard</div>
              </button>
            </div>
          </div>

          {channel === 'momo' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="momo-network" className="block text-xs font-bold text-slate-700 mb-1">
                  Mobile Money Network
                </label>
                <select
                  id="momo-network"
                  value={momoNetwork}
                  onChange={(e) => setMomoNetwork(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#0A1628] outline-none"
                >
                  <option value="MTN">MTN Mobile Money</option>
                  <option value="TELECEL">Telecel Cash</option>
                  <option value="AIRTELTIGO">AT Money</option>
                </select>
              </div>
              <div>
                <label htmlFor="momo-number" className="block text-xs font-bold text-slate-700 mb-1">
                  MoMo Phone Number
                </label>
                <input
                  id="momo-number"
                  type="tel"
                  value={momoNumber}
                  onChange={(e) => setMomoNumber(e.target.value)}
                  placeholder="050XXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-[#0A1628] outline-none"
                />
              </div>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              disabled={isLoadingPaystack}
              onClick={launchLivePaystack}
              className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-extrabold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>
                {isLoadingPaystack
                  ? 'Opening Paystack...'
                  : `Pay GH₵ ${booking.amountPaid.toFixed(2)} via Paystack`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
