import { Check, MessageSquare, X } from 'lucide-react';
import type { Booking } from '../types';
import { WHATSAPP_GROUP_URL } from '../storage';

interface SmsConfirmationModalProps {
  booking: Booking | null;
  smsSent: boolean;
  onClose: () => void;
}

export function SmsConfirmationModal({ booking, smsSent, onClose }: SmsConfirmationModalProps) {
  if (!booking) return null;

  const smsText = `FREEDOM GROUPS TRANSPORTS E-TICKET\nTicket No: ${booking.ticketNumber}\nAmount Paid: GHS ${booking.amountPaid.toFixed(2)}\nPickup: ${booking.pickup}\nDestination: ${booking.destination}\nLuggages: ${booking.luggages}\nUnique Code: ${booking.uniqueCode}`;
    2,
  )} confirmed! Ticket: ${booking.ticketNumber} | Code: ${booking.uniqueCode} | Luggages: ${
    booking.luggages
  } | Pickup: Oldsite Shuttle Terminal (23rd, 10:00 AM) to Nsawam Station. Join WhatsApp: ${WHATSAPP_GROUP_URL}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sms-modal-title"
      className="fixed inset-0 z-50 bg-[#0A1628]/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden border border-slate-200 shadow-2xl">
        <div className="bg-emerald-700 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
              <Check className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="sms-modal-title" className="font-display font-extrabold text-lg">
                {smsSent ? 'Booking Confirmed & SMS Sent' : 'Booking Confirmed — SMS Pending'}
              </h3>
              <p className="text-xs text-emerald-100">
                {smsSent ? 'Your QR ticket link has been sent by SMS.' : 'Your ticket is ready below. SMS delivery still needs attention.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation"
            className="text-white/80 hover:text-white p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-slate-100 rounded-2xl p-4 border border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
              <span className="font-bold text-[#0A1628] inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                {smsSent ? 'SMS sent to' : 'SMS not sent to'} {booking.phone}
              </span>
              <span>{smsSent ? 'Submitted' : 'Pending'}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-800 font-mono bg-white p-3.5 rounded-xl border border-slate-200 leading-relaxed break-words">
              {smsSent ? smsText : 'Payment was verified, but the SMS provider did not accept the message. Please save your ticket and contact the transport coordinator.'}
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-emerald-950">
                Next Step: Join the Trip WhatsApp Group
              </h4>
              <p className="text-xs text-emerald-800">
                Stay updated on boarding at Oldsite Shuttle Terminal.
              </p>
            </div>
            <a
              href={WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-3 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Join WhatsApp Group
            </a>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 rounded-xl bg-[#0A1628] hover:bg-[#132440] text-white font-bold text-sm transition-colors cursor-pointer"
          >
            View & Download My QR Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
