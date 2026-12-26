import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Mail,
  Send,
} from 'lucide-react';
import {
  getActiveProfiles,
  TRANSMISSION_CONTACT_EMAIL,
  WEB3FORMS_ENDPOINT,
  type TransmissionProfileId,
} from '../data/transmission';
import {
  TransmissionParticles,
  type TransmissionStatus,
} from './TransmissionParticles';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Official brand SVG icons for profile bubbles */
function ProfileIcon({ id }: { id: TransmissionProfileId }) {
  if (id === 'github') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4.5 w-4.5 fill-current"
      >
        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
      </svg>
    );
  }
  if (id === 'linkedin') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4.5 w-4.5 fill-current"
      >
        <path d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
      </svg>
    );
  }
  if (id === 'email') {
    return <Mail className="h-4 w-4" aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4" aria-hidden="true" />;
}

const STATUS_LABEL: Record<TransmissionStatus, { text: string; dot: string }> = {
  idle: { text: 'Uplink ready', dot: '#7DD3D8' },
  sending: { text: 'Transmitting…', dot: '#E8C59B' },
  sent: { text: 'Transmission received', dot: '#7DD3D8' },
  failed: { text: 'Signal failed', dot: '#F87171' },
};

export function TransmissionSection() {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [status, setStatus] = useState<TransmissionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [botcheck, setBotcheck] = useState(false);

  const activeProfiles = getActiveProfiles();
  const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as
    | string
    | undefined;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending') return;

    // Honeypot check — silently ignore automated spam submissions
    if (botcheck) {
      setStatus('sent');
      return;
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setErrorMessage('Please fill in your name, email, and message.');
      setStatus('failed');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMessage(
        'You appear to be offline. Your message has been kept — please try again once connected.',
      );
      setStatus('failed');
      return;
    }

    if (!accessKey) {
      setErrorMessage(
        'Form endpoint is not configured yet. Add VITE_WEB3FORMS_ACCESS_KEY to your .env file to enable live delivery.',
      );
      setStatus('failed');
      return;
    }

    setStatus('sending');
    setErrorMessage(null);

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: `Portfolio transmission from ${trimmedName}`,
          from_name: trimmedName,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          botcheck: false,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | { success?: boolean; message?: string }
        | null;

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.message || 'Unable to confirm delivery. Please try again.',
        );
      }

      setStatus('sent');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Transmission failed. Your message has been kept — please try again.',
      );
      setStatus('failed');
    }
  };

  const badge = STATUS_LABEL[status];

  return (
    <section
      id="contact"
      className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black py-24 sm:py-32"
      aria-labelledby="contact-heading"
    >
      {/* Subtle atmospheric glow radiating softly behind the transmission array */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-12 mx-auto h-72 max-w-4xl rounded-full opacity-18 blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(125,211,216,0.55) 0%, rgba(125,211,216,0.12) 45%, transparent 72%)',
        }}
      />

      <div className="relative mx-auto max-w-5xl px-5 sm:px-8">
        {/* Eyebrow telemetry label */}
        <p className="text-center font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#7DD3D8]">
          Transmission
        </p>

        {/* Interactive particle message: SAY HELLO! + Send a transmission to me */}
        <div className="mt-2">
          <TransmissionParticles
            status={status}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Floating glass profile bubbles with cyan rims (only rendered when configured) */}
        {activeProfiles.length > 0 && (
          <nav
            aria-label="Contact and profile links"
            className="mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-5"
          >
            {activeProfiles.map((profile, idx) => (
              <a
                key={profile.id}
                href={profile.href!}
                target={profile.external ? '_blank' : undefined}
                rel={profile.external ? 'noopener noreferrer' : undefined}
                style={{
                  animationDelay: `${idx * -1.4}s`,
                  boxShadow:
                    '0 14px 32px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.16), 0 0 24px -10px rgba(125,211,216,0.65)',
                }}
                className="transmission-drift group inline-flex items-center gap-2.5 rounded-full border border-[#7DD3D8]/45 bg-[#080F18]/78 px-5 py-2.5 text-sm font-medium text-[#F0EEE9] backdrop-blur-xl transition-all duration-200 hover:scale-105 hover:border-[#9CE3E7] hover:bg-[#0D1A28]/90 hover:[animation-play-state:paused] focus-visible:[animation-play-state:paused]"
              >
                <span className="text-[#7DD3D8] transition-colors group-hover:text-[#9CE3E7]">
                  <ProfileIcon id={profile.id} />
                </span>
                <span>{profile.label}</span>
              </a>
            ))}
          </nav>
        )}

        {/* Dossier-styled Transmission Form */}
        <div className="mx-auto mt-12 max-w-2xl">
          <div
            className="dossier-chamfer dossier-grid relative border border-[#7DD3D8]/30 bg-[#060910]/88 p-6 backdrop-blur-xl sm:p-8"
            style={{
              boxShadow:
                '0 24px 60px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.08), 0 0 40px -20px rgba(125,211,216,0.45)',
            }}
          >
            {/* Top cyan spectral accent hairline */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7DD3D8]/80 to-transparent"
            />

            {/* Telemetry header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE9]/10 pb-4">
              <p className="font-display text-lg font-medium text-[#F0EEE9]">
                Send a transmission
              </p>
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border border-[#F0EEE9]/12 bg-black/55 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#D1D5DB]"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: badge.dot,
                    boxShadow: `0 0 8px ${badge.dot}`,
                  }}
                />
                {badge.text}
              </span>
            </div>

            {status === 'sent' ? (
              <div className="py-10 text-center">
                <CheckCircle2
                  className="mx-auto h-10 w-10 text-[#7DD3D8]"
                  aria-hidden="true"
                />
                <h3 className="mt-4 font-display text-2xl font-medium text-[#F0EEE9]">
                  Transmission received
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-sm text-[#9CA3AF]">
                  Your message has been delivered. I’ll reply as soon as I can.
                </p>
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="mt-7 cursor-pointer rounded-md border border-[#7DD3D8]/45 px-5 py-2 text-xs font-medium text-[#9CE3E7] transition-colors hover:bg-[#7DD3D8]/12"
                >
                  Send another transmission
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                {/* Hidden honeypot field against automated spam */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="tx-botcheck">Leave this field blank</label>
                  <input
                    id="tx-botcheck"
                    type="checkbox"
                    tabIndex={-1}
                    autoComplete="off"
                    checked={botcheck}
                    onChange={(e) => setBotcheck(e.target.checked)}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="tx-name"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#9CA3AF]"
                    >
                      Name
                    </label>
                    <input
                      id="tx-name"
                      name="name"
                      type="text"
                      required
                      maxLength={100}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={status === 'sending'}
                      placeholder="Your name"
                      className="mt-2 w-full rounded-md border border-[#F0EEE9]/15 bg-black/65 px-3.5 py-2.5 text-sm text-[#F0EEE9] placeholder-[#6B7280] transition-colors focus:border-[#7DD3D8] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-email"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#9CA3AF]"
                    >
                      Email
                    </label>
                    <input
                      id="tx-email"
                      name="email"
                      type="email"
                      required
                      maxLength={160}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={status === 'sending'}
                      placeholder="you@example.com"
                      className="mt-2 w-full rounded-md border border-[#F0EEE9]/15 bg-black/65 px-3.5 py-2.5 text-sm text-[#F0EEE9] placeholder-[#6B7280] transition-colors focus:border-[#7DD3D8] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="tx-message"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#9CA3AF]"
                    >
                      Message
                    </label>
                    <span className="font-mono text-[10px] tabular-nums text-[#6B7280]">
                      {message.length} / 2000
                    </span>
                  </div>
                  <textarea
                    id="tx-message"
                    name="message"
                    rows={4}
                    required
                    maxLength={2000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    disabled={status === 'sending'}
                    placeholder="Share your idea, role, or collaboration…"
                    className="mt-2 w-full resize-y rounded-md border border-[#F0EEE9]/15 bg-black/65 px-3.5 py-2.5 text-sm leading-relaxed text-[#F0EEE9] placeholder-[#6B7280] transition-colors focus:border-[#7DD3D8] focus:outline-none disabled:opacity-60"
                  />
                </div>

                {status === 'failed' && errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-md border border-red-400/35 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-200"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-300"
                      aria-hidden="true"
                    />
                    <div>
                      <p>{errorMessage}</p>
                      {TRANSMISSION_CONTACT_EMAIL && (
                        <p className="mt-1">
                          You can also email directly at{' '}
                          <a
                            href={`mailto:${TRANSMISSION_CONTACT_EMAIL}`}
                            className="underline hover:text-white"
                          >
                            {TRANSMISSION_CONTACT_EMAIL}
                          </a>
                          .
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-col items-start justify-between gap-4 pt-1 sm:flex-row sm:items-center">
                  <button
                    type="submit"
                    disabled={status === 'sending'}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#F0EEE9] px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-[#7DD3D8] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {status === 'sending' ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Transmitting…
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Transmit
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-[#7C8494]">
                    Processed by a third-party form service (Web3Forms).
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
