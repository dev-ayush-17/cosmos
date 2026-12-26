export type TransmissionProfileId = 'github' | 'linkedin' | 'email' | 'resume';

export interface TransmissionProfile {
  id: TransmissionProfileId;
  label: string;
  /** Set to null to hide any bubble that is still TODO */
  href: string | null;
  external: boolean;
}

export const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';

/**
 * Fallback email displayed on form error (keep null until you set your real email).
 */
export const TRANSMISSION_CONTACT_EMAIL: string | null = null;

/**
 * Floating glass profile bubbles.
 * Per docs/TRANSMISSION.md: hide any bubble that is still TODO (href: null).
 * Replace null with your real URLs (or "mailto:you@domain.com") to show each bubble.
 */
export const TRANSMISSION_PROFILES: TransmissionProfile[] = [
  {
    id: 'github',
    label: 'GitHub',
    href: null,
    external: true,
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    href: null,
    external: true,
  },
  {
    id: 'email',
    label: 'Email',
    href: null,
    external: false,
  },
  {
    id: 'resume',
    label: 'Résumé',
    href: null,
    external: true,
  },
];

export function getActiveProfiles(): TransmissionProfile[] {
  return TRANSMISSION_PROFILES.filter(
    (p): p is TransmissionProfile & { href: string } =>
      typeof p.href === 'string' && p.href.trim().length > 0,
  );
}
