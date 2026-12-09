import { QRCodeSVG } from 'qrcode.react';
import { Bus, Copy, Printer, QrCode, Share2 } from 'lucide-react';
import type { Booking } from '../types';
import { WHATSAPP_GROUP_URL } from '../storage';
import { ResilientImage } from './ResilientImage';

interface TicketCardProps {
  ticket: Booking;
  isOfficial: boolean;
  masterBanner: string | null;
  onCopyCode: () => void;
  onToast: (title: string, message: string) => void;
}

export function TicketCard({
  ticket,
  isOfficial,
  masterBanner,
  onCopyCode,
  onToast,
}: TicketCardProps) {
  const handleShareWhatsApp = () => {
    const text =
      `*FREEDOM GROUPS TRANSPORTS - E-TICKET*\n` +
      `----------------------------------\n` +
      `*Ticket No:* ${ticket.ticketNumber}\n` +
      `*Name:* ${ticket.name}\n` +
      `*Phone:* ${ticket.phone}\n` +
      `*Route:* ${ticket.pickup} -> ${ticket.destination}\n` +
      `*Departure:* 23rd at 10:00 AM\n` +
      `*Luggages:* ${ticket.luggages}\n` +
      `*Amount Paid:* GH₵ ${Number(ticket.amountPaid).toFixed(2)}\n` +
      `*Unique QR Code:* ${ticket.uniqueCode}\n` +
      `----------------------------------\n` +
      `Join Passengers WhatsApp Group: ${WHATSAPP_GROUP_URL}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    onToast('Opening WhatsApp', 'Sharing boarding pass details to WhatsApp.');
  };

  return (
    <div
      id="ticket-output-wrapper"
      className="bg-white rounded-3xl border border-slate-200 overflow-hidden"
    >
      {/* Top Status Header */}
      <div className="bg-[#0A1628] px-6 py-4 flex items-center justify-between text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <QrCode className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="font-display font-bold text-sm sm:text-base truncate">
            {isOfficial ? 'Official Paid E-Ticket' : 'Sample E-Ticket Preview'}
          </span>
        </div>
        <span
          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
            isOfficial ? 'text-emerald-400' : 'text-amber-300'
          }`}
        >
          {isOfficial ? 'Paid · Verified' : 'Preview Mode'}
        </span>
      </div>

      {/* Printable Boarding Pass Area */}
      <div id="printable-ticket-area" className="p-6 bg-white">
        {masterBanner && (
          <div className="mb-5 rounded-2xl overflow-hidden border border-slate-200">
            <ResilientImage
              src={masterBanner}
              alt="Freedom Groups Transports Official Ticket Banner"
              className="w-full h-36 object-cover"
              fallbackTitle="Freedom Groups Pass"
            />
            <div className="bg-[#0A1628] text-white px-3.5 py-2 text-xs flex justify-between items-center">
              <span>Official Freedom Groups Transports Pass</span>
              <span className="text-amber-400 font-semibold">Verified</span>
            </div>
          </div>
        )}

        {/* Ticket Header */}
        <div className="flex items-start justify-between gap-4 border-b border-dashed border-slate-300 pb-4">
          <div>
            <p className="text-xs font-semibold text-amber-700">Freedom Groups Transports</p>
            <h4 className="font-display font-extrabold text-lg text-[#0A1628] mt-0.5">
              Boarding Pass · Nsawam
            </h4>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[11px] text-slate-500 block">Ticket Number</span>
            <span className="font-mono tabular-nums font-bold text-sm text-[#0A1628]">
              {ticket.ticketNumber}
            </span>
          </div>
        </div>

        {/* Route Corridor */}
        <div className="my-4 bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] text-slate-500 block">From (Pickup)</span>
            <span className="font-bold text-sm text-[#0A1628] block truncate">
              {ticket.pickup.replace(', Cape Coast', '')}
            </span>
          </div>
          <Bus className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
          <div className="text-right min-w-0">
            <span className="text-[11px] text-slate-500 block">To (Destination)</span>
            <span className="font-bold text-sm text-emerald-700 block truncate">
              {ticket.destination.replace(' (Straight Car)', '')}
            </span>
          </div>
        </div>

        {/* Passenger & Payment Grid */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Passenger Name</span>
            <strong className="text-[#0A1628] font-bold block truncate">{ticket.name}</strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Telephone Number</span>
            <strong className="text-[#0A1628] font-bold font-mono tabular-nums block truncate">
              {ticket.phone}
            </strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Luggages Holding</span>
            <strong className="text-[#0A1628] font-bold tabular-nums">
              {ticket.luggages} Luggage(s)
            </strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Amount Paid</span>
            <strong className="text-emerald-700 font-extrabold font-mono tabular-nums">
              GH₵ {Number(ticket.amountPaid).toFixed(2)}
            </strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Departure</span>
            <strong className="text-[#0A1628] font-bold">23rd · 10:00 AM</strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl">
            <span className="text-xs text-slate-500 block">Coordinator</span>
            <strong className="text-[#0A1628] font-bold">Enoch · 0532701693</strong>
          </div>
        </div>

        {/* QR Code & Verification Code */}
        <div className="mt-5 pt-5 border-t border-dashed border-slate-300 flex flex-col sm:flex-row items-center gap-4">
          <div className="p-2.5 bg-white border-2 border-[#0A1628] rounded-2xl shrink-0">
            <QRCodeSVG
              value={ticket.uniqueCode}
              size={108}
              bgColor="#ffffff"
              fgColor="#0A1628"
              level="M"
            />
          </div>
          <div className="flex-1 text-center sm:text-left min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 block">
              Unique Passenger Verification Code
            </span>
            <div className="font-mono text-xs font-bold text-[#0A1628] bg-slate-100 px-3 py-2 rounded-lg mt-1.5 break-all border border-slate-200">
              {ticket.uniqueCode}
            </div>
            <p className="text-xs text-slate-500 mt-1.5 leading-snug">
              Scan QR at Oldsite Shuttle Terminal to verify Name, Fare Paid & Destination.
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="no-print bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-[#0A1628] hover:bg-[#132440] text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>Print / Save PDF</span>
        </button>
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>Send to WhatsApp</span>
        </button>
        <button
          type="button"
          onClick={onCopyCode}
          aria-label="Copy unique verification code"
          title="Copy Unique Code"
          className="inline-flex items-center justify-center bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-sm font-bold px-3.5 py-3 rounded-xl transition-colors shrink-0 cursor-pointer"
        >
          <Copy className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
