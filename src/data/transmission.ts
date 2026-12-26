export type TransmissionProfileId =
  | 'github'
  | 'linkedin'
  | 'instagram'
  | 'telegram';

export interface TransmissionProfile {
  id: TransmissionProfileId;
  label: string;
  /** Fill with your real profile URL to enable click navigation */
  href: string | null;
}

export const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';

/**
 * Fallback email displayed on form error (set to your real email when ready).
 */
export const TRANSMISSION_CONTACT_EMAIL: string | null = null;

/**
 * Zero-gravity floating contact icons.
 * Replace `null` with your real URLs so clicking takes visitors straight to your profiles.
 */
export const TRANSMISSION_PROFILES: TransmissionProfile[] = [
  {
    id: 'github',
    label: 'GitHub',
    href: 'https://github.com/dev-ayush-17',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    href: null,
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: null,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    href: null,
  },
];
