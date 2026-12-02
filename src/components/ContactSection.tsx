import React, { useState } from 'react';
import { Check, Clock, Copy, Globe, Mail, MapPin, Phone, Send, UserCheck } from 'lucide-react';
import { VALIDATION_LIMITS } from '../types/electrical';

const BRANCH_MANAGER_NAME = 'Bradley';
const BRANCH_MANAGER_PHONE = '0765788123';
const BRANCH_MANAGER_TEL = 'tel:+27765788123';
const OFFICIAL_DOMAIN_URL = 'https://www.nasaelectricalsa.com';
const LIVE_APP_HTTP_URL = 'https://ais-pre-3edhxrxsxrwnahi62f775r-341942783603.europe-west2.run.app';

export const ContactSection: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(BRANCH_MANAGER_PHONE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const activeWebsiteUrl =
    typeof window !== 'undefined' &&
    window.location.hostname.includes('nasaelectricalsa.com')
      ? window.location.origin
      : LIVE_APP_HTTP_URL;

  const handleCopyWebsite = async () => {
    try {
      await navigator.clipboard.writeText(activeWebsiteUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setTicketRef(null);

    if (name.trim().length < 2 || phone.trim().length < 6 || message.trim().length < 8) {
      setErrorMsg('Please enter your name, South African contact number, and message.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = (await resp.json()) as { ticketRef?: string; error?: string };
      if (!resp.ok || !data.ticketRef) {
        setErrorMsg(data.error || 'Unable to send your inquiry right now.');
        return;
      }

      setTicketRef(data.ticketRef);
      setName('');
      setPhone('');
      setCity('');
      setSubject('');
      setMessage('');
    } catch {
      setErrorMsg('Network error sending message. Please call Bradley directly on 0765788123.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-12 border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <p className="text-xs font-medium text-amber-700 mb-1.5">
            Direct Branch Support &amp; Trade Quotes
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
            Contact Us
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Need bulk cable pricing, urgent same-day site delivery, or stock confirmation? Speak directly with our Branch Manager or send a callback request below.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Direct Branch Manager Card */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-lg p-6 border border-slate-800 space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-400">
                <UserCheck className="w-4 h-4" />
                <span>Branch Management · NasaElectricalSA.com</span>
              </div>
              <h3 className="text-xl font-bold mt-2">
                Contact Branch Manager: {BRANCH_MANAGER_NAME}
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Direct line for contractor trade accounts, bulk switchgear &amp; cable quotes, urgent local dispatch, and supplier branch inquiries.
              </p>
            </div>

            <div className="p-4 rounded-md bg-slate-800/80 border border-slate-700 space-y-3">
              <div className="text-xs text-slate-400">Direct Mobile / WhatsApp &amp; Voice</div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <a
                  href={BRANCH_MANAGER_TEL}
                  className="font-mono tabular-nums text-2xl font-bold text-white hover:text-amber-400 transition-colors"
                >
                  {BRANCH_MANAGER_PHONE}
                </a>
                <div className="flex items-center gap-2">
                  <a
                    href={BRANCH_MANAGER_TEL}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded hover:bg-amber-700 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Now
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyPhone()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-700 text-slate-100 rounded hover:bg-slate-600 transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-800 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-white">Website Address</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <a
                      href={activeWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-amber-300 hover:text-amber-200 underline underline-offset-2 break-all"
                    >
                      {activeWebsiteUrl}
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyWebsite()}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-slate-800 text-slate-200 border border-slate-700 rounded hover:bg-slate-700"
                    >
                      {copiedUrl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedUrl ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                    Domain: {OFFICIAL_DOMAIN_URL}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">Trade &amp; Orders Desk</div>
                  <a
                    href="mailto:orders@nasaelectricalsa.com"
                    className="text-slate-300 hover:text-white underline underline-offset-2"
                  >
                    orders@nasaelectricalsa.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">Branch Trading Hours</div>
                  <div>Mon–Fri 07:00–17:00 · Sat 07:30–13:00 SAST</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">Delivery Coverage</div>
                  <div>Gauteng, KwaZulu-Natal, Western Cape, Eastern Cape &amp; Free State</div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Callback / Inquiry Form */}
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-lg p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Send a Message or Request a Callback from {BRANCH_MANAGER_NAME}
            </h3>
            <p className="text-xs text-slate-600 mt-1 mb-5">
              Leave your bill of materials, site suburb, or question and we will respond promptly during trade hours.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Your Name / Company
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sipho Nkosi (SparkTech)"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={VALIDATION_LIMITS.PHONE_MAX}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 082 555 0194"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Site Suburb / City
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.CITY_MAX}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Pinetown, Sandton, Bellville"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Inquiry Subject
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.REVIEW_TITLE_MAX}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Bulk SWA Cable Quote / Delivery ETA"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Items Required or Message
                </label>
                <textarea
                  required
                  minLength={8}
                  maxLength={VALIDATION_LIMITS.REVIEW_COMMENT_MAX}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="List required SKUs, cable lengths, breaker ratings, or delivery instructions..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md resize-y"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">
                  {errorMsg}
                </p>
              )}

              {ticketRef && (
                <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded p-3">
                  Inquiry <span className="font-mono font-semibold">{ticketRef}</span> received for Branch Manager{' '}
                  <strong>{BRANCH_MANAGER_NAME}</strong>. For urgent dispatch, call{' '}
                  <a href={BRANCH_MANAGER_TEL} className="font-mono font-semibold underline">
                    {BRANCH_MANAGER_PHONE}
                  </a>.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending Inquiry...' : `Send Message to ${BRANCH_MANAGER_NAME}`}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
