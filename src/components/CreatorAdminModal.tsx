import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageSquare,
  QrCode,
  Settings,
  Shield,
  Users,
  X,
  AlertTriangle,
} from 'lucide-react';
import type { Booking, FeedbackItem, GatewaySettings, ToastType } from '../types';
import { ENOCH_ADMIN_PIN } from '../storage';

type AdminTab = 'bookings' | 'upload' | 'verify' | 'feedback' | 'settings';

interface CreatorAdminModalProps {
  isOpen: boolean;
  bookings: Booking[];
  feedbacks: FeedbackItem[];
  settings: GatewaySettings;
  masterBanner: string | null;
  onClose: () => void;
  onSaveMasterBanner: (dataUrl: string) => void;
  onClearMasterBanner: () => void;
  onAttachPassengerFile: (ticketNumber: string, fileName: string, dataUrl: string) => void;
  onSaveSettings: (next: GatewaySettings) => void;
  onToast: (title: string, message: string, type?: ToastType) => void;
}

export function CreatorAdminModal({
  isOpen,
  bookings,
  feedbacks,
  settings,
  masterBanner,
  onClose,
  onSaveMasterBanner,
  onClearMasterBanner,
  onAttachPassengerFile,
  onSaveSettings,
  onToast,
}: CreatorAdminModalProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');

  // Upload tab state
  const [targetTicketNo, setTargetTicketNo] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Verify tab state
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyMatch, setVerifyMatch] = useState<Booking | null | 'not_found'>(null);

  // Settings tab state
  const [paystackKeyInput, setPaystackKeyInput] = useState(settings.paystackKey);
  const [smsSenderInput, setSmsSenderInput] = useState(settings.smsSenderId);

  if (!isOpen) return null;

  const totalLuggages = bookings.reduce((sum, b) => sum + Number(b.luggages || 0), 0);
  const totalRevenue = bookings.reduce((sum, b) => sum + Number(b.amountPaid || 0), 0);

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ENOCH_ADMIN_PIN) {
      setIsUnlocked(true);
      setPinInput('');
      setPaystackKeyInput(settings.paystackKey);
      setSmsSenderInput(settings.smsSenderId);
      onToast('Welcome Back, Enoch', 'Admin portal unlocked.', 'success');
    } else {
      onToast('Invalid Admin PIN', 'The PIN entered does not match Enoch’s admin code.', 'error');
    }
  };

  const handleMasterUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const result = evt.target?.result;
      if (typeof result === 'string') {
        onSaveMasterBanner(result);
        onToast(
          'Master Ticket Design Saved',
          'Your uploaded banner now appears on generated passenger tickets.',
          'success',
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAttachToPassenger = () => {
    if (!targetTicketNo) {
      onToast('Select Passenger', 'Choose a booked passenger from the list first.', 'warning');
      return;
    }
    if (!selectedFile) {
      onToast('Select File', 'Choose an image or PDF ticket file to upload.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const result = evt.target?.result;
      if (typeof result === 'string') {
        onAttachPassengerFile(targetTicketNo, selectedFile.name, result);
        setSelectedFile(null);
        onToast(
          'Ticket Uploaded & Linked',
          `Attached ${selectedFile.name} to booking ${targetTicketNo}.`,
          'success',
        );
      }
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleVerifyTicket = () => {
    const query = verifyInput.trim().toLowerCase();
    if (!query) return;
    const found = bookings.find(
      (b) =>
        b.ticketNumber.toLowerCase() === query ||
        b.uniqueCode.toLowerCase() === query ||
        query.includes(b.ticketNumber.toLowerCase()),
    );
    setVerifyMatch(found || 'not_found');
  };

  const handleExportCSV = () => {
    const headers = [
      'TicketNumber',
      'Name',
      'Phone',
      'Pickup',
      'Destination',
      'Luggages',
      'AmountPaidGHS',
      'UniqueCode',
      'BookedAt',
    ];
    const rows = bookings.map((b) =>
      [
        b.ticketNumber,
        `"${b.name.replace(/"/g, '""')}"`,
        `"${b.phone}"`,
        `"${b.pickup}"`,
        `"${b.destination}"`,
        b.luggages,
        b.amountPaid,
        `"${b.uniqueCode}"`,
        `"${b.createdAt}"`,
      ].join(','),
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'Freedom_Groups_Nsawam_Manifest_23rd.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast('Manifest Exported', 'Passenger CSV downloaded.', 'success');
  };

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      paystackKey: paystackKeyInput.trim(),
      smsSenderId: smsSenderInput.trim() || 'FREEDOMGRP',
    });
    onToast('Settings Saved', 'Paystack and SMS gateway configuration updated.', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-modal-title"
      className="fixed inset-0 z-50 bg-[#0A1628]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl max-w-5xl w-full overflow-hidden border border-slate-200 shadow-2xl my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#0A1628] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#0A1628] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="creator-modal-title" className="font-display font-extrabold text-base sm:text-lg truncate">
                Enoch&apos;s Creator &amp; Ticket Admin Portal
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Manage passengers, upload tickets, verify QR codes &amp; review feedback
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isUnlocked && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-white/15 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lock</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin portal"
              className="text-slate-300 hover:text-white p-1.5 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* PIN Gate */}
        {!isUnlocked ? (
          <div className="p-8 text-center max-w-md mx-auto my-8">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-4">
              <Lock className="w-6 h-6" aria-hidden="true" />
            </div>
            <h4 className="font-display font-extrabold text-xl text-[#0A1628]">
              Creator Verification
            </h4>
            <p className="text-sm text-slate-600 mt-1.5">
              Enter Enoch&apos;s 4-digit Admin PIN to access bookings, ticket uploads, and passenger feedback.
            </p>
            <form onSubmit={handlePinSubmit} className="mt-5 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                aria-label="Enoch Admin PIN"
                required
                className="w-full text-center tracking-widest font-mono text-lg px-4 py-3 rounded-2xl border border-slate-300 focus:border-[#0A1628] outline-none"
              />
              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#0A1628] hover:bg-[#132440] text-white font-bold text-sm transition-colors cursor-pointer"
              >
                Unlock Admin Dashboard
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Top Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-xs text-slate-500 block">Booked Seats</span>
                <strong className="font-display text-2xl font-extrabold text-[#0A1628] tabular-nums">
                  {bookings.length}
                </strong>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-xs text-slate-500 block">Total Luggages</span>
                <strong className="font-display text-2xl font-extrabold text-amber-600 tabular-nums">
                  {totalLuggages}
                </strong>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-xs text-slate-500 block">Total Revenue (GHS)</span>
                <strong className="font-display text-2xl font-extrabold text-emerald-700 font-mono tabular-nums">
                  GH₵ {totalRevenue.toFixed(2)}
                </strong>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-xs text-slate-500 block">Feedback Messages</span>
                <strong className="font-display text-2xl font-extrabold text-sky-700 tabular-nums">
                  {feedbacks.length}
                </strong>
              </div>
            </div>

            {/* Tab Controls */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {[
                { id: 'bookings' as const, label: 'Passenger Manifest', Icon: Users },
                { id: 'upload' as const, label: 'Upload Ticket Files', Icon: FileUp },
                { id: 'verify' as const, label: 'Verify Ticket Code', Icon: QrCode },
                { id: 'feedback' as const, label: 'Passenger Feedback', Icon: MessageSquare },
                { id: 'settings' as const, label: 'Paystack & SMS API', Icon: Settings },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === id
                      ? 'bg-[#0A1628] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Tab 1: Manifest */}
            {activeTab === 'bookings' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-[#0A1628]">Booked Passengers List</h4>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                    <span>Export CSV Manifest</span>
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-100 text-slate-700 font-bold text-xs">
                      <tr>
                        <th className="p-3">Ticket No.</th>
                        <th className="p-3">Passenger Name</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">Luggages</th>
                        <th className="p-3">Paid</th>
                        <th className="p-3">Unique Code</th>
                        <th className="p-3">Ticket File</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {bookings.map((b) => (
                        <tr key={b.ticketNumber} className="hover:bg-slate-50">
                          <td className="p-3 font-mono tabular-nums font-bold text-[#0A1628] whitespace-nowrap">
                            {b.ticketNumber}
                          </td>
                          <td className="p-3 font-semibold">{b.name}</td>
                          <td className="p-3 font-mono tabular-nums whitespace-nowrap">{b.phone}</td>
                          <td className="p-3 tabular-nums whitespace-nowrap">{b.luggages} bag(s)</td>
                          <td className="p-3 font-bold font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                            GH₵ {Number(b.amountPaid).toFixed(2)}
                          </td>
                          <td
                            className="p-3 font-mono text-xs text-slate-600 max-w-[180px] truncate"
                            title={b.uniqueCode}
                          >
                            {b.uniqueCode}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            {b.customUploadedFile ? (
                              <span className="text-emerald-700 font-semibold text-xs">Uploaded</span>
                            ) : (
                              <span className="text-slate-500 text-xs">Auto QR</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 2: Upload Ticket Files */}
            {activeTab === 'upload' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                  <h4 className="font-bold text-[#0A1628] text-base flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>1. Upload Master Ticket Banner</span>
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Upload your custom flyer or ticket header. Every generated passenger ticket will display this banner alongside their unique QR code and fare details.
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleMasterUpload}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0A1628] file:text-white hover:file:bg-[#132440] cursor-pointer"
                  />
                  {masterBanner && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearMasterBanner();
                        onToast('Master Banner Removed', 'Reverted to standard digital ticket header.', 'warning');
                      }}
                      className="text-xs text-red-600 font-semibold hover:underline cursor-pointer"
                    >
                      Remove Master Banner
                    </button>
                  )}
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                  <h4 className="font-bold text-[#0A1628] text-base flex items-center gap-2">
                    <FileUp className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>2. Upload Ticket File for Passenger</span>
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Select a booked passenger and attach a custom ticket image or PDF so they can download it from Ticket Lookup.
                  </p>
                  <select
                    value={targetTicketNo}
                    onChange={(e) => setTargetTicketNo(e.target.value)}
                    aria-label="Select booked passenger"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    <option value="">-- Select Booked Passenger --</option>
                    {bookings.map((b) => (
                      <option key={b.ticketNumber} value={b.ticketNumber}>
                        {b.name} ({b.ticketNumber} · {b.phone})
                      </option>
                    ))}
                  </select>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={handleAttachToPassenger}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    Attach Ticket to Passenger
                  </button>
                </div>
              </div>
            )}

            {/* Tab 3: Verify QR Code */}
            {activeTab === 'verify' && (
              <div className="max-w-xl bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-[#0A1628] text-base flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span>Boarding Gate Ticket Validator</span>
                </h4>
                <p className="text-xs text-slate-600">
                  Paste a passenger&apos;s Ticket Number or scanned QR text to verify payment and luggage count at Oldsite Shuttle Terminal.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="Paste Ticket No. or Scanned QR Text..."
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyTicket}
                    className="bg-[#0A1628] hover:bg-[#132440] text-white font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer"
                  >
                    Verify
                  </button>
                </div>

                {verifyMatch && verifyMatch !== 'not_found' && (
                  <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-950 text-sm space-y-1.5">
                    <div className="font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>Valid Passenger Ticket</span>
                    </div>
                    <p className="text-xs">
                      <strong>Name:</strong> {verifyMatch.name} · <strong>Ticket:</strong>{' '}
                      <span className="font-mono">{verifyMatch.ticketNumber}</span>
                    </p>
                    <p className="text-xs">
                      <strong>Amount Paid:</strong> GH₵ {Number(verifyMatch.amountPaid).toFixed(2)} ·{' '}
                      <strong>Luggages:</strong> {verifyMatch.luggages} bag(s)
                    </p>
                    <p className="text-xs">
                      <strong>Route:</strong> {verifyMatch.pickup} to {verifyMatch.destination}
                    </p>
                  </div>
                )}

                {verifyMatch === 'not_found' && (
                  <div className="p-4 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                    <span>Ticket Not Recognized: No paid passenger found matching that code.</span>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Feedback */}
            {activeTab === 'feedback' && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#0A1628]">Passenger Feedback &amp; Inquiries</h4>
                {feedbacks.length === 0 ? (
                  <p className="text-sm text-slate-500">No feedback messages yet.</p>
                ) : (
                  <div className="space-y-3">
                    {feedbacks.map((f) => (
                      <div
                        key={f.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <strong className="text-sm text-[#0A1628]">{f.name}</strong>
                            <span>·</span>
                            <span className="font-mono tabular-nums">{f.phone}</span>
                            <span>·</span>
                            <span>{f.date}</span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 mt-1">{f.message}</p>
                        </div>
                        <a
                          href={`https://wa.me/233${f.phone.replace(/^0/, '')}?text=${encodeURIComponent(
                            `Hello ${f.name}, this is Enoch from Freedom Groups Transports regarding your message:`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl shrink-0 whitespace-nowrap"
                        >
                          Reply on WhatsApp
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Paystack & SMS Settings */}
            {activeTab === 'settings' && (
              <form
                onSubmit={handleSaveSettings}
                className="max-w-xl p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-4"
              >
                <h4 className="font-bold text-[#0A1628]">Paystack &amp; SMS Gateway Configuration</h4>
                <div>
                  <label htmlFor="setting-paystack-key" className="block text-xs font-bold text-slate-700 mb-1">
                    Paystack Public Key (Live or Test)
                  </label>
                  <input
                    id="setting-paystack-key"
                    type="text"
                    value={paystackKeyInput}
                    onChange={(e) => setPaystackKeyInput(e.target.value)}
                    placeholder="pk_live_xxxxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="setting-sms-sender" className="block text-xs font-bold text-slate-700 mb-1">
                    SMS Sender ID (Arkesel / Hubtel)
                  </label>
                  <input
                    id="setting-sms-sender"
                    type="text"
                    maxLength={11}
                    value={smsSenderInput}
                    onChange={(e) => setSmsSenderInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#0A1628] hover:bg-[#132440] text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Save API Settings
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
