import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  CheckCircle2,
  Download,
  Lock,
  Phone,
  Search,
  Send,
  Shield,
  Ticket,
  User,
} from 'lucide-react';
import type { Booking, FeedbackItem, GatewaySettings, ToastMessage, ToastType } from './types';
import {
  NSAWAM_IMAGES,
  SAMPLE_TICKET,
  STANDARD_SEAT_PRICE,
  WHATSAPP_GROUP_URL,
  clearMasterTemplateStorage,
  getBookings,
  getFeedbackList,
  getMasterTemplate,
  getSettings,
  saveBookings,
  saveFeedbackList,
  saveMasterTemplate,
  saveSettings,
} from './storage';
import { ResilientImage } from './components/ResilientImage';
import { TicketCard } from './components/TicketCard';
import { PaystackModal } from './components/PaystackModal';
import { SmsConfirmationModal } from './components/SmsConfirmationModal';
import { CreatorAdminModal } from './components/CreatorAdminModal';

export default function App() {
  const [bookings, setBookings] = useState<Booking[]>(() => getBookings());
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>(() => getFeedbackList());
  const [settings, setSettings] = useState<GatewaySettings>(() => getSettings());
  const [masterBanner, setMasterBanner] = useState<string | null>(() => getMasterTemplate());

  // Ticket display & modals
  const [displayedTicket, setDisplayedTicket] = useState<Booking>(SAMPLE_TICKET);
  const [isOfficialTicket, setIsOfficialTicket] = useState(false);
  const [pendingBooking, setPendingBooking] = useState<Booking | null>(null);
  const [confirmedSmsBooking, setConfirmedSmsBooking] = useState<Booking | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // Booking Form state
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [pickupLocation, setPickupLocation] = useState('Oldsite Shuttle Terminal, Cape Coast');
  const [destinationLocation, setDestinationLocation] = useState('Nsawam Station (Straight Car)');
  const [luggageCount, setLuggageCount] = useState(1);

  // Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [matchedFileBooking, setMatchedFileBooking] = useState<Booking | null>(null);

  // Feedback form state
  const [fbName, setFbName] = useState('');
  const [fbPhone, setFbPhone] = useState('');
  const [fbMessage, setFbMessage] = useState('');

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (title: string, message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const fareSummary = useMemo(() => {
    const luggageFee = luggageCount === 3 ? 15 : luggageCount >= 4 ? 30 : 0;
    const total = STANDARD_SEAT_PRICE + luggageFee;
    const seatLabel = 'Standard Straight Seat';
    const lugNote =
      luggageFee === 0
        ? `${luggageCount} Luggage(s) Included`
        : `+GH₵${luggageFee} Extra Luggage`;
    return { total, luggageFee, seatLabel, lugNote };
  }, [luggageCount]);

  const handleBookingSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanPhone = passengerPhone.trim();
    const cleanName = passengerName.trim();
    if (!cleanName || !cleanPhone) return;

    const phoneDigits = cleanPhone.replace(/\D/g, '') || '0500000000';
    const rawEmail = passengerEmail.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail);
    const safeEmail = isValidEmail ? rawEmail : `bookings.${phoneDigits}@freedomgroups.com`;

    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const ticketNumber = `FGT-NSW-23-${randomDigits}`;
    const codeName = cleanName.toUpperCase().replace(/[^A-Z0-9]/g, '-');
    const uniqueCode = `NSW|${codeName}|GHS${fareSummary.total}|OLDSITE-TO-NSAWAM|LUG${luggageCount}|${ticketNumber}`;

    const draft: Booking = {
      ticketNumber,
      name: cleanName,
      phone: cleanPhone,
      email: safeEmail,
      pickup: pickupLocation,
      destination: destinationLocation,
      luggages: luggageCount,
      seatTier: fareSummary.seatLabel,
      amountPaid: fareSummary.total,
      uniqueCode,
      createdAt: new Date().toLocaleString(),
      customUploadedFile: null,
    };

    setPendingBooking(draft);
  };

  const handlePaymentComplete = (_paymentRef: string, completedBooking: Booking, smsStatus: string = 'pending') => {
    setBookings((prev) => {
      const nextBookings = [completedBooking, ...prev];
      saveBookings(nextBookings);
      return nextBookings;
    });

    setDisplayedTicket(completedBooking);
    setIsOfficialTicket(true);
    setConfirmedSmsBooking(completedBooking);
    setPendingBooking(null);

    addToast(
      smsStatus === 'sent' ? 'Payment Verified · SMS Sent' : 'Payment Verified · SMS Pending',
      smsStatus === 'sent'
        ? `Ticket ${completedBooking.ticketNumber} verified and SMS sent to ${completedBooking.phone}.`
        : `Ticket ${completedBooking.ticketNumber} was verified. SMS has not been confirmed as sent yet.`,
      smsStatus === 'sent' ? 'success' : 'warning',
    );

    setPassengerName('');
    setPassengerPhone('');
    setPassengerEmail('');
    setLuggageCount(1);
  };


  // Paystack returns here only after checkout. The server independently verifies the reference.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('payment') !== 'return') return;

    const reference = url.searchParams.get('reference') || url.searchParams.get('trxref');
    url.searchParams.delete('payment');
    url.searchParams.delete('reference');
    url.searchParams.delete('trxref');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);

    if (!reference) {
      addToast('Payment Not Verified', 'No Paystack reference was returned. No ticket was issued.', 'error');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.status !== 'success' || !data.booking) {
          throw new Error(data.error || 'Paystack could not verify this payment.');
        }
        if (cancelled) return;
        const b = data.booking;
        const verifiedBooking: Booking = {
          ticketNumber: b.ticketNumber,
          name: b.name,
          phone: b.phone,
          email: b.email,
          pickup: b.pickup,
          destination: b.destination,
          luggages: Number(b.luggages),
          seatTier: b.seatTier,
          amountPaid: Number(b.amountPaid),
          uniqueCode: b.uniqueCode,
          createdAt: b.createdAt || new Date().toLocaleString(),
          customUploadedFile: null,
        };
        handlePaymentComplete(reference, verifiedBooking, data.smsStatus);
      } catch (error) {
        if (!cancelled) {
          addToast(
            'Payment Verification Failed',
            error instanceof Error ? error.message : 'We could not verify the payment. No ticket was issued.',
            'error',
          );
        }
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(displayedTicket.uniqueCode);
      addToast('Unique Code Copied', 'Passenger verification code copied to clipboard.', 'success');
    } catch {
      addToast('Copy Failed', 'Please select and copy the verification code manually.', 'warning');
    }
  };

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return;

    const found = bookings.find(
      (b) =>
        b.phone.toLowerCase().includes(q) ||
        b.ticketNumber.toLowerCase() === q ||
        b.name.toLowerCase().includes(q),
    );

    if (!found) {
      setMatchedFileBooking(null);
      addToast('Ticket Not Found', 'No booking matched that phone number or ticket ID.', 'warning');
      return;
    }

    setDisplayedTicket(found);
    setIsOfficialTicket(true);
    setMatchedFileBooking(found.customUploadedFile ? found : null);
    addToast('Ticket Retrieved', `Loaded boarding pass for ${found.name}.`, 'success');
    document.getElementById('ticket-output-wrapper')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleFeedbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextItem: FeedbackItem = {
      id: Date.now(),
      name: fbName.trim(),
      phone: fbPhone.trim(),
      message: fbMessage.trim(),
      date: new Date().toLocaleString(),
    };
    const nextList = [nextItem, ...feedbacks];
    setFeedbacks(nextList);
    saveFeedbackList(nextList);
    setFbName('');
    setFbPhone('');
    setFbMessage('');
    addToast('Feedback Sent to Enoch', 'Your message has been delivered to the admin dashboard.', 'success');
  };

  const handleFeedbackWhatsApp = () => {
    const sender = fbName.trim() || 'Passenger';
    const msg =
      fbMessage.trim() || 'Hello Enoch, I have an inquiry about the Nsawam straight car.';
    const waText = `Hello Enoch (Freedom Groups Transports), my name is ${sender}. Feedback/Inquiry: ${msg}`;
    window.open(
      `https://wa.me/233502013692?text=${encodeURIComponent(waText)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleAttachPassengerFile = (ticketNumber: string, fileName: string, dataUrl: string) => {
    const updated = bookings.map((b) =>
      b.ticketNumber === ticketNumber
        ? { ...b, customUploadedFile: { fileName, dataUrl } }
        : b,
    );
    setBookings(updated);
    saveBookings(updated);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed top-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl p-4 shadow-xl border flex items-start gap-3 ${
              toast.type === 'error'
                ? 'bg-red-950 border-red-700 text-white'
                : toast.type === 'warning'
                  ? 'bg-[#0A1628] border-amber-400/50 text-white'
                  : 'bg-[#0A1628] border-emerald-500/50 text-white'
            }`}
          >
            {toast.type === 'error' || toast.type === 'warning' ? (
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  toast.type === 'error' ? 'text-red-300' : 'text-amber-400'
                }`}
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="font-bold text-sm">{toast.title}</p>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">{toast.message}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-40 bg-[#0A1628]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display font-extrabold text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Freedom Groups Transports
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            <a
              href="#booking-section"
              className="hover:text-amber-400 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Book Seat
            </a>
            <a
              href="#nsawam-township"
              className="hover:text-amber-400 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Nsawam Township
            </a>
            <a
              href="#lookup-section"
              className="hover:text-amber-400 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Find Ticket
            </a>
            <a
              href="#feedback-section"
              className="hover:text-amber-400 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Feedback
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-[#0A1628] text-xs sm:text-sm font-bold px-4 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Enoch Admin</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-[#0A1628] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Copy */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-amber-300">
                <span>Direct Express Transit</span>
                <span aria-hidden="true">·</span>
                <span>No Stopovers</span>
                <span aria-hidden="true">·</span>
                <span>Coordinated by Enoch</span>
              </div>

              <h1
                className="font-display font-extrabold tracking-tight leading-[1.1] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Travel Back Home{' '}
                <span className="text-amber-400">Straight Car to Nsawam</span>
              </h1>

              <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
                Safe, comfortable, and direct executive bus service organized by{' '}
                <strong className="text-white">Freedom Groups Transports</strong> with{' '}
                <strong className="text-amber-400">Enoch</strong>. Board at Cape Coast and alight directly at Nsawam Station with your luggage secured.
              </p>

              {/* Primary CTA + Secondary WhatsApp Action */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-1">
                <a
                  href="#booking-section"
                  className="inline-flex items-center justify-center gap-2.5 bg-amber-400 hover:bg-amber-300 text-[#0A1628] font-extrabold px-7 py-4 rounded-2xl text-base transition-colors whitespace-nowrap"
                >
                  <span>Book Your Ticket Now</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold px-6 py-4 rounded-2xl text-sm sm:text-base transition-colors whitespace-nowrap"
                >
                  <span>Join Passengers WhatsApp Group</span>
                </a>
              </div>

              {/* Enquiries Contact Line */}
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300">
                <span className="font-semibold text-amber-400">Enquiries &amp; Bookings:</span>
                <a href="tel:0502013692" className="font-mono hover:text-white underline decoration-amber-400/50">
                  0502013692
                </a>
                <span aria-hidden="true">/</span>
                <a href="tel:0532701693" className="font-mono hover:text-white underline decoration-amber-400/50">
                  0532701693
                </a>
                <span className="text-slate-400">(Ask for Enoch)</span>
              </div>
            </div>

            {/* Right Nsawam Township Visual Card */}
            <div className="lg:col-span-6">
              <div className="h-full rounded-3xl overflow-hidden border border-white/15 bg-[#132440] flex flex-col">
                <div className="relative flex-1 min-h-[280px] sm:min-h-[340px]">
                  <ResilientImage
                    src={NSAWAM_IMAGES.heroTownship}
                    alt="Executive passenger bus arriving in Nsawam township with green Akuapem hills behind"
                    className="w-full h-full object-cover"
                    fallbackTitle="Nsawam Township Arrival"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/90 via-[#0A1628]/30 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs text-amber-300 font-semibold">Route Corridor</p>
                      <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                        Cape Coast → Nsawam Township
                      </h2>
                    </div>
                    <span className="text-xs font-bold text-emerald-300 whitespace-nowrap">
                      Air-Conditioned Coach
                    </span>
                  </div>
                </div>

                {/* Nsawam Station Arrival Strip */}
                <div className="p-4 sm:p-5 bg-[#132440] border-t border-white/10 flex items-center gap-4">
                  <ResilientImage
                    src={NSAWAM_IMAGES.lorryStation}
                    alt="Nsawam Main Lorry Station terminal yard"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shrink-0"
                    fallbackTitle="Nsawam Station"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-amber-300">Destination Hub</span>
                    <h3 className="font-bold text-white text-sm sm:text-base truncate mt-0.5">
                      Nsawam Main Lorry Station
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      Direct drop-off in Nsawam township with organized luggage offloading assistance.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Trip Schedule Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-white/10">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="text-xs text-amber-400 font-semibold block">Pickup Terminal</span>
              <strong className="font-display font-bold text-sm sm:text-base text-white mt-1 block">
                Oldsite Shuttle Terminal
              </strong>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="text-xs text-emerald-400 font-semibold block">Destination</span>
              <strong className="font-display font-bold text-sm sm:text-base text-white mt-1 block">
                Nsawam Station
              </strong>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="text-xs text-amber-400 font-semibold block">Departure Date</span>
              <strong className="font-display font-bold text-sm sm:text-base text-white mt-1 block tabular-nums">
                23rd (This Month)
              </strong>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="text-xs text-amber-400 font-semibold block">Departure Time</span>
              <strong className="font-display font-bold text-sm sm:text-base text-white mt-1 block tabular-nums">
                10:00 AM Prompt
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Nsawam Township & Route Showcase (Asymmetric Bento Grid) */}
      <section id="nsawam-township" className="py-12 sm:py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold text-amber-700">Destination &amp; Township Views</p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0A1628] mt-1.5">
              Arriving in Nsawam Township
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-2 leading-relaxed">
              Travel straight from Oldsite Shuttle Terminal in Cape Coast into the heart of Nsawam township—covering Adoagyiri, Densu Bridge, and Nsawam Main Lorry Station.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Wide Feature Card */}
            <article className="md:col-span-2 rounded-3xl overflow-hidden border border-slate-200 bg-slate-50">
              <div className="h-64 sm:h-72 overflow-hidden relative">
                <ResilientImage
                  src={NSAWAM_IMAGES.townCenter}
                  alt="Nsawam township Adoagyiri bridge and Densu river valley market view"
                  className="w-full h-full object-cover"
                  fallbackTitle="Nsawam Township & Adoagyiri Bridge"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <span className="text-xs font-semibold text-amber-300">Township Heart · Adoagyiri</span>
                  <h3 className="font-display font-bold text-xl mt-0.5">
                    Nsawam Town Center &amp; Adoagyiri Bridge
                  </h3>
                </div>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Scenic arrival across the Densu valley directly into Nsawam town center, giving you immediate access to Adoagyiri Junction, local markets, and onward neighborhood taxis.
                </p>
              </div>
            </article>

            {/* Secondary Station Card */}
            <article className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-50 flex flex-col">
              <div className="h-56 sm:h-72 overflow-hidden relative">
                <ResilientImage
                  src={NSAWAM_IMAGES.lorryStation}
                  alt="Nsawam Main Lorry Station bus terminal"
                  className="w-full h-full object-cover"
                  fallbackTitle="Nsawam Lorry Station"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <span className="text-xs font-semibold text-emerald-300">Central Terminal</span>
                  <h3 className="font-display font-bold text-lg mt-0.5">
                    Nsawam Main Station
                  </h3>
                </div>
              </div>
              <div className="p-5 sm:p-6 flex-1">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Dedicated straight-car drop-off right inside Nsawam Station with tagged luggage accountability.
                </p>
              </div>
            </article>

            {/* Highway & Luggage Strip */}
            <article className="md:col-span-3 rounded-3xl overflow-hidden border border-slate-200 bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 h-56 lg:h-auto overflow-hidden">
                <ResilientImage
                  src={NSAWAM_IMAGES.hillsHighway}
                  alt="Executive coach bus on highway approaching Nsawam hills"
                  className="w-full h-full object-cover"
                  fallbackTitle="Highway to Nsawam"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
                <span className="text-xs font-semibold text-amber-700">
                  Direct Highway Corridor · Tracked Luggages
                </span>
                <h3 className="font-display font-extrabold text-xl sm:text-2xl text-[#0A1628]">
                  Executive Coach Comfort &amp; Tagged Luggage Safety
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Declare how many luggages you are holding when reserving your seat. Your scannable QR boarding pass records your full name, fare paid, pickup point, and bag count so Enoch&apos;s boarding team verifies everything in seconds at Oldsite Shuttle Terminal.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Booking Form & Live QR Ticket Section */}
      <section id="booking-section" className="py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Booking Form */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-200">
                <div>
                  <span className="text-xs font-bold text-amber-700">01. Passenger Reservation</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0A1628] mt-1">
                    Reserve Your Seat
                  </h2>
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#0A1628] bg-amber-100 px-3.5 py-2 rounded-xl tabular-nums">
                  Departs 23rd · 10:00 AM
                </span>
              </div>

              <form onSubmit={handleBookingSubmit} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="passenger-name" className="block text-sm font-bold text-slate-800 mb-1.5">
                    Passenger Full Name <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="passenger-name"
                      type="text"
                      required
                      value={passengerName}
                      onChange={(e) => setPassengerName(e.target.value)}
                      placeholder="e.g. Kwame Mensah"
                      className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-300 focus:border-[#0A1628] focus:ring-2 focus:ring-amber-400 outline-none text-sm sm:text-base"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="passenger-phone" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Telephone Number (SMS &amp; Ticket) <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        id="passenger-phone"
                        type="tel"
                        required
                        pattern="[0-9+\-\s()]{9,20}"
                        title="Enter a valid phone number (e.g. 0501234567)"
                        value={passengerPhone}
                        onChange={(e) => setPassengerPhone(e.target.value)}
                        placeholder="e.g. 0501234567"
                        className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-300 focus:border-[#0A1628] focus:ring-2 focus:ring-amber-400 outline-none text-sm sm:text-base font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="passenger-email" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Email Address (Paystack Receipt)
                    </label>
                    <input
                      id="passenger-email"
                      type="email"
                      value={passengerEmail}
                      onChange={(e) => setPassengerEmail(e.target.value)}
                      placeholder="e.g. passenger@email.com"
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 focus:border-[#0A1628] focus:ring-2 focus:ring-amber-400 outline-none text-sm sm:text-base"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pickup-location" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Pickup Point
                    </label>
                    <select
                      id="pickup-location"
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50 font-semibold text-[#0A1628] focus:border-[#0A1628] outline-none text-sm"
                    >
                      <option value="Oldsite Shuttle Terminal, Cape Coast">
                        Oldsite Shuttle Terminal, Cape Coast
                      </option>
                      <option value="Science Shuttle Terminal, Cape Coast">
                        Science Shuttle Terminal, Cape Coast
                      </option>
                      <option value="UCC Main Gate, Cape Coast">UCC Main Gate, Cape Coast</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="destination-location" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Destination
                    </label>
                    <select
                      id="destination-location"
                      value={destinationLocation}
                      onChange={(e) => setDestinationLocation(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50 font-semibold text-[#0A1628] focus:border-[#0A1628] outline-none text-sm"
                    >
                      <option value="Nsawam Station (Straight Car)">Nsawam Station (Straight Car)</option>
                      <option value="Nsawam Adoagyiri Junction">Nsawam Adoagyiri Junction</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="luggage-count" className="block text-sm font-bold text-slate-800 mb-1.5">
                      Luggages Holding <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="luggage-count"
                      value={luggageCount}
                      onChange={(e) => setLuggageCount(Number(e.target.value))}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 focus:border-[#0A1628] outline-none text-sm sm:text-base font-medium"
                    >
                      <option value={0}>0 Luggages (Handbag / Backpack only)</option>
                      <option value={1}>1 Luggage (+GH₵5)</option>
                      <option value={2}>2 Luggages (+GH₵10)</option>
                      <option value={3}>3 Luggages (+GH₵15)</option>
                      <option value={4}>4 Luggages (+GH₵20)</option>
                    </select>
                  </div>

                  <div>
                    <span className="block text-sm font-bold text-slate-800 mb-1.5">
                      Seat Fare
                    </span>
                    <div className="flex items-center gap-3 px-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50 text-sm sm:text-base font-semibold text-[#0A1628]">
                      <Ticket className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                      <span>Standard Straight Seat — GH₵ {STANDARD_SEAT_PRICE}.00</span>
                    </div>
                  </div>
                </div>

                {/* Fare Summary Bar */}
                <div className="bg-[#0A1628] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs text-slate-300 block">Total Fare to Pay (Paystack)</span>
                    <div className="flex flex-wrap items-baseline gap-2 mt-1">
                      <span className="font-display text-3xl font-extrabold text-amber-400 font-mono tabular-nums">
                        GH₵ {fareSummary.total.toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-300">
                        (Seat GH₵{STANDARD_SEAT_PRICE} · {fareSummary.lugNote})
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-emerald-300 font-semibold whitespace-nowrap">
                    Instant Unique QR + SMS
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base sm:text-lg transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Lock className="w-5 h-5" aria-hidden="true" />
                  <span>Pay with Paystack &amp; Generate My Ticket</span>
                </button>

                <p className="text-center text-xs text-slate-600">
                  Secured by <strong>Paystack</strong> (MTN MoMo, Telecel Cash, AT Money, Visa/Mastercard). Need help? Call Enoch:{' '}
                  <strong className="font-mono">0502013692 / 0532701693</strong>
                </p>
              </form>
            </div>

            {/* Right Column: WhatsApp Group & Live Ticket */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-emerald-800 text-white rounded-3xl p-6 border border-emerald-700">
                <span className="text-xs font-semibold text-emerald-200">
                  Passenger Updates · Boarding Alerts
                </span>
                <h3 className="font-display font-extrabold text-lg sm:text-xl mt-1">
                  Join Nsawam Trip WhatsApp Group
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100 mt-1.5 leading-relaxed">
                  Get live bus arrival updates at Oldsite Shuttle Terminal, luggage loading coordination, and direct announcements from Enoch.
                </p>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-white text-emerald-950 hover:bg-emerald-50 font-extrabold text-sm px-5 py-3 rounded-xl transition-colors"
                >
                  <span>Join WhatsApp Group Now</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>

              <TicketCard
                ticket={displayedTicket}
                isOfficial={isOfficialTicket}
                masterBanner={masterBanner}
                onCopyCode={handleCopyCode}
                onToast={(title, msg) => addToast(title, msg, 'success')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Retrieve Ticket & Send Feedback Section */}
      <section className="py-12 bg-slate-100 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Ticket Lookup */}
          <div id="lookup-section" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200">
            <span className="text-xs font-bold text-slate-600">Already Paid?</span>
            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#0A1628] mt-1">
              Retrieve Your Digital Ticket
            </h3>
            <p className="text-sm text-slate-600 mt-1.5">
              Enter your Telephone Number, Name, or Ticket Number (e.g.,{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">FGT-NSW-23-1042</code>) to reload your QR boarding pass.
            </p>

            <form onSubmit={handleLookupSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Enter Phone Number or Ticket No."
                aria-label="Phone number or ticket number"
                className="flex-1 px-4 py-3.5 rounded-2xl border border-slate-300 focus:border-[#0A1628] outline-none text-sm"
              />
              <button
                type="submit"
                className="bg-[#0A1628] hover:bg-[#132440] text-white font-bold px-6 py-3.5 rounded-2xl text-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Find Ticket</span>
              </button>
            </form>

            {matchedFileBooking?.customUploadedFile && (
              <div className="mt-5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-emerald-900 block">
                    Uploaded Ticket Ready
                  </span>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Enoch attached {matchedFileBooking.customUploadedFile.fileName}
                  </p>
                </div>
                <a
                  href={matchedFileBooking.customUploadedFile.dataUrl}
                  download={
                    matchedFileBooking.customUploadedFile.fileName ||
                    `${matchedFileBooking.ticketNumber}.png`
                  }
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
              </div>
            )}
          </div>

          {/* Feedback Form */}
          <div id="feedback-section" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200">
            <span className="text-xs font-bold text-amber-700">Direct to Coordinator</span>
            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#0A1628] mt-1">
              Send Feedback to Enoch
            </h3>
            <p className="text-sm text-slate-600 mt-1.5">
              Questions about extra luggages, pickup timing at Oldsite Shuttle Terminal, or your booking? Message Enoch directly.
            </p>

            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={fbName}
                  onChange={(e) => setFbName(e.target.value)}
                  placeholder="Your Name"
                  aria-label="Your Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0A1628] outline-none text-sm"
                />
                <input
                  type="tel"
                  required
                  value={fbPhone}
                  onChange={(e) => setFbPhone(e.target.value)}
                  placeholder="Your Phone (e.g. 050...)"
                  aria-label="Your Phone"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0A1628] outline-none text-sm font-mono"
                />
              </div>
              <textarea
                rows={2}
                required
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder="Write your feedback, luggage inquiry, or message for Enoch..."
                aria-label="Feedback message"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0A1628] outline-none text-sm"
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  className="flex-1 bg-amber-500 hover:bg-amber-400 text-[#0A1628] font-extrabold py-3 px-5 rounded-xl text-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Submit Feedback</span>
                </button>
                <button
                  type="button"
                  onClick={handleFeedbackWhatsApp}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  WhatsApp Enoch
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0A1628] text-slate-300 py-12 border-t border-white/10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-8 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2 text-white font-display font-extrabold text-lg">
                <Bus className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <span>Freedom Groups Transports</span>
              </div>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Straight Car from Cape Coast (Oldsite Shuttle Terminal) to Nsawam Station on the 23rd at 10:00 AM.
              </p>
            </div>
            <div>
              <h4 className="text-white font-bold text-sm mb-3">Quick Contacts</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  Coordinator: <strong className="text-white">Enoch</strong>
                </li>
                <li>
                  Call / MoMo:{' '}
                  <a href="tel:0502013692" className="text-white hover:underline font-mono">
                    0502013692
                  </a>{' '}
                  /{' '}
                  <a href="tel:0532701693" className="text-white hover:underline font-mono">
                    0532701693
                  </a>
                </li>
                <li>Pickup: Oldsite Shuttle Terminal</li>
                <li>Destination: Nsawam Station</li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-bold text-sm mb-3">Passenger Community</h4>
              <p className="text-sm text-slate-400 mb-3">
                Join the official WhatsApp group for departure alerts and boarding coordination.
              </p>
              <a
                href={WHATSAPP_GROUP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-5 py-3 rounded-xl transition-colors"
              >
                <span>Join WhatsApp Group</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-3">
            <p>&copy; 2026 Freedom Groups Transports. All rights reserved.</p>
            <p>Paystack Checkout &amp; Instant QR Ticketing</p>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <PaystackModal
        booking={pendingBooking}
        onClose={() => setPendingBooking(null)}
        onToast={addToast}
      />

      <SmsConfirmationModal
        booking={confirmedSmsBooking}
        onClose={() => {
          setConfirmedSmsBooking(null);
          document.getElementById('ticket-output-wrapper')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }}
      />

      <CreatorAdminModal
        isOpen={isAdminOpen}
        bookings={bookings}
        feedbacks={feedbacks}
        settings={settings}
        masterBanner={masterBanner}
        onClose={() => setIsAdminOpen(false)}
        onSaveMasterBanner={(dataUrl) => {
          saveMasterTemplate(dataUrl);
          setMasterBanner(dataUrl);
        }}
        onClearMasterBanner={() => {
          clearMasterTemplateStorage();
          setMasterBanner(null);
        }}
        onAttachPassengerFile={handleAttachPassengerFile}
        onSaveSettings={(next) => {
          saveSettings(next);
          setSettings(next);
        }}
        onToast={addToast}
      />
    </div>
  );
}
