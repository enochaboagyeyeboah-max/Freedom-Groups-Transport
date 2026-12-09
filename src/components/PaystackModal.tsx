import { useState } from 'react';
import { CheckCircle2, CreditCard, Lock, Smartphone, X } from 'lucide-react';
import type { Booking, ToastType } from '../types';

interface PaystackModalProps {
  booking: Booking | null;
  paystackPublicKey: string;
  onClose: () => void;
  onPaymentComplete: (paymentRef: string) => void;
  onToast: (title: string, message: string, type?: ToastType) => void;
}

export function PaystackModal({
  booking,
  paystackPublicKey,
  onClose,
  onPaymentComplete,
  onToast,
}: PaystackModalProps) {
  const [channel, setChannel] = useState<'momo' | 'card'>('momo');
  const [momoNetwork, setMomoNetwork] = useState('MTN');
  const [momoNumber, setMomoNumber] = useState(booking?.phone || '');
  const [isLoadingPaystack, setIsLoadingPaystack] = useState(false);

  if (!booking) return null;

  const ensurePaystackLoaded = (): Promise<boolean> => {
    if (window.PaystackPop) return Promise.resolve(true);
    return new Promise((resolve) => {
      const existing = document.querySelector('script[data-paystack-inline="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(Boolean(window.PaystackPop)), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.async = true;
      script.setAttribute('data-paystack-inline', 'true');
      script.onload = () => resolve(Boolean(window.PaystackPop));
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const launchLivePaystack = async () => {
    if (!paystackPublicKey || !paystackPublicKey.startsWith('pk_')) {
      onToast(
        'Invalid Paystack Key',
        'Set a valid Paystack Public Key in Enoch Admin > API Settings.',
        'warning',
      );
      return;
    }

    setIsLoadingPaystack(true);
    const loaded = await ensurePaystackLoaded();
    setIsLoadingPaystack(false);

    if (!loaded || !window.PaystackPop) {
      onToast(
        'Paystack SDK Unavailable',
        'Paystack Inline script could not load in this browser frame. You can confirm booking below.',
        'warning',
      );
      return;
    }

    try {
      const handler = window.PaystackPop.setup({
        key: paystackPublicKey,
        email: booking.email,
        amount: Math.round(booking.amountPaid * 100),
        currency: 'GHS',
        ref: booking.ticketNumber,
        metadata: {
          custom_fields: [
            { display_name: 'Passenger Name', variable_name: 'passenger_name', value: booking.name },
            { display_name: 'Phone', variable_name: 'phone', value: booking.phone },
            { display_name: 'Luggages', variable_name: 'luggages', value: booking.luggages },
            { display_name: 'Unique Code', variable_name: 'unique_code', value: booking.uniqueCode },
          ],
        },
        callback: (response) => {
          onPaymentComplete(response.reference);
        },
        onClose: () => {
          onToast('Payment Cancelled', 'Paystack window was closed before completing payment.', 'warning');
        },
      });
      handler.openIframe();
    } catch {
      onToast(
        'Paystack Checkout Notice',
        'Use the direct authorization button below if popup checkout is blocked.',
        'warning',
      );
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
            <button
              type="button"
              onClick={() => onPaymentComplete(booking.ticketNumber)}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Instant Confirm & Issue Ticket (MoMo Already Paid)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
