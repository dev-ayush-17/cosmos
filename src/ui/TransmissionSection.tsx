import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Github,
  Instagram,
  Linkedin,
  Loader2,
  Send,
} from 'lucide-react';
import {
  TRANSMISSION_CONTACT_EMAIL,
  TRANSMISSION_PROFILES,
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

function SocialLucideIcon({ id }: { id: TransmissionProfileId }) {
  if (id === 'github') return <Github className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />;
  if (id === 'linkedin') return <Linkedin className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />;
  if (id === 'instagram') return <Instagram className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />;
  return <Send className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />;
}

/** Organic zero-gravity positions and drift timings for the 4 social icons */
const ZERO_G_SLOTS: Record<
  TransmissionProfileId,
  { posClass: string; driftClass: string; duration: string; delay: string }
> = {
  github: {
    posClass: 'top-[6%] left-[12%] lg:left-[24%]',
    driftClass: 'zero-g-a',
    duration: '8.4s',
    delay: '0s',
  },
  linkedin: {
    posClass: 'top-[18%] right-[6%] lg:right-[2%]',
    driftClass: 'zero-g-b',
    duration: '9.8s',
    delay: '-2.2s',
  },
  instagram: {
    posClass: 'bottom-[14%] left-[22%] lg:left-[38%]',
    driftClass: 'zero-g-c',
    duration: '10.6s',
    delay: '-4.1s',
  },
  telegram: {
    posClass: 'bottom-[24%] right-[12%] lg:right-[8%]',
    driftClass: 'zero-g-d',
    duration: '9.1s',
    delay: '-1.5s',
  },
};

export function TransmissionSection() {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [status, setStatus] = useState<TransmissionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [botcheck, setBotcheck] = useState(false);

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
        'You appear to be offline. Your message is still here — try again when connected.',
      );
      setStatus('failed');
      return;
    }

    if (!accessKey) {
      setErrorMessage(
        'Add VITE_WEB3FORMS_ACCESS_KEY to your .env file to enable live delivery.',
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
          subject: `Portfolio message from ${trimmedName}`,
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
          data?.message || 'Could not confirm delivery. Please try again.',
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
          : 'Could not send message. Your draft has been kept.',
      );
      setStatus('failed');
    }
  };

  return (
    <section
      id="contact"
      className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black py-24 sm:py-32"
      aria-labelledby="contact-heading"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Interactive particle message — re-forms every time you scroll into view */}
        <TransmissionParticles
          status={status}
          reducedMotion={reducedMotion}
        />

        {/* Quiet human editorial two-column layout */}
        <div className="mt-16 grid gap-16 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left column: understated, human, underline-only email form (no boxy HUD clutter) */}
          <div className="lg:col-span-5">
            <h3 className="font-display text-xl font-medium tracking-tight text-[#F0EEE9] sm:text-2xl">
              Write directly
            </h3>
            <p className="mt-2 max-w-[44ch] text-sm leading-relaxed text-[#9CA3AF]">
              Whether it’s a role, a project idea, or just saying hello, drop a
              note below and I’ll get back to you.
            </p>

            {status === 'sent' ? (
              <div className="mt-10 border-t border-[#F0EEE9]/14 pt-8">
                <p className="inline-flex items-center gap-2 text-base font-medium text-[#F0EEE9]">
                  <Check className="h-4 w-4 text-[#7DD3D8]" aria-hidden="true" />
                  Transmission received
                </p>
                <p className="mt-2 max-w-[42ch] text-sm text-[#9CA3AF]">
                  Thanks for reaching out — your message is in my inbox.
                </p>
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="mt-6 cursor-pointer border-b border-[#F0EEE9]/35 pb-0.5 text-sm text-[#F0EEE9] transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-9 space-y-7" noValidate>
                {/* Hidden honeypot field against spam */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="tx-botcheck">Leave blank</label>
                  <input
                    id="tx-botcheck"
                    type="checkbox"
                    tabIndex={-1}
                    autoComplete="off"
                    checked={botcheck}
                    onChange={(e) => setBotcheck(e.target.checked)}
                  />
                </div>

                <div className="grid gap-7 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="tx-name"
                      className="block text-xs font-medium text-[#B5BAC4]"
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
                      className="mt-2 w-full border-0 border-b border-[#F0EEE9]/22 bg-transparent px-0 py-2 text-sm text-[#F0EEE9] placeholder-[#525866] transition-colors focus:border-[#F0EEE9] focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tx-email"
                      className="block text-xs font-medium text-[#B5BAC4]"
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
                      placeholder="you@domain.com"
                      className="mt-2 w-full border-0 border-b border-[#F0EEE9]/22 bg-transparent px-0 py-2 text-sm text-[#F0EEE9] placeholder-[#525866] transition-colors focus:border-[#F0EEE9] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <label
                      htmlFor="tx-message"
                      className="block text-xs font-medium text-[#B5BAC4]"
                    >
                      Message
                    </label>
                    <span className="text-[11px] tabular-nums text-[#6B7280]">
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
                    placeholder="What are you working on?"
                    className="mt-2 w-full resize-y border-0 border-b border-[#F0EEE9]/22 bg-transparent px-0 py-2 text-sm leading-relaxed text-[#F0EEE9] placeholder-[#525866] transition-colors focus:border-[#F0EEE9] focus:outline-none disabled:opacity-50"
                  />
                </div>

                {status === 'failed' && errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 text-xs leading-relaxed text-[#FCA5A5]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p>{errorMessage}</p>
                      {TRANSMISSION_CONTACT_EMAIL && (
                        <p className="mt-1 text-[#B5BAC4]">
                          Or email{' '}
                          <a
                            href={`mailto:${TRANSMISSION_CONTACT_EMAIL}`}
                            className="underline hover:text-[#F0EEE9]"
                          >
                            {TRANSMISSION_CONTACT_EMAIL}
                          </a>
                          .
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-6 pt-2">
                  <button
                    type="submit"
                    disabled={status === 'sending'}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#F0EEE9] px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-[#7DD3D8] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {status === 'sending' ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        Sending…
                      </>
                    ) : (
                      'Transmit'
                    )}
                  </button>

                  <p className="text-xs text-[#6B7280]">
                    Delivered via Web3Forms.
                  </p>
                </div>
              </form>
            )}
          </div>

          {/* Right column: zero-gravity floating Lucide icons filling the right side of the section */}
          <div className="lg:col-span-7 lg:pl-8">
            <nav
              aria-label="Social profiles"
              className="relative h-[260px] w-full sm:h-[320px] lg:h-[340px]"
            >
              {TRANSMISSION_PROFILES.map((profile) => {
                const slot = ZERO_G_SLOTS[profile.id];
                const style = {
                  animationDuration: slot.duration,
                  animationDelay: slot.delay,
                };

                const iconClasses =
                  'group relative flex h-16 w-16 flex-col items-center justify-center rounded-full border border-[#F0EEE9]/16 bg-[#07090E]/70 text-[#D4D8E0] backdrop-blur-md transition-all duration-300 hover:scale-110 hover:border-[#7DD3D8]/65 hover:text-[#F0EEE9] hover:[animation-play-state:paused] focus-visible:border-[#7DD3D8] focus-visible:text-[#F0EEE9] focus-visible:[animation-play-state:paused] sm:h-[4.5rem] sm:w-[4.5rem]';

                if (profile.href) {
                  return (
                    <a
                      key={profile.id}
                      href={profile.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={profile.label}
                      title={profile.label}
                      style={style}
                      className={`absolute ${slot.posClass} ${slot.driftClass} ${iconClasses}`}
                    >
                      <SocialLucideIcon id={profile.id} />
                      <span className="sr-only">{profile.label}</span>
                    </a>
                  );
                }

                return (
                  <button
                    key={profile.id}
                    type="button"
                    disabled
                    aria-label={`${profile.label} (link pending)`}
                    title={`${profile.label} — add URL in src/data/transmission.ts`}
                    style={style}
                    className={`absolute cursor-default opacity-80 ${slot.posClass} ${slot.driftClass} ${iconClasses}`}
                  >
                    <SocialLucideIcon id={profile.id} />
                    <span className="pointer-events-none absolute -bottom-6 text-[11px] font-medium text-[#7C8494] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      {profile.label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
