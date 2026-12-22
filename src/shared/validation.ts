export const VALIDATION_LIMITS = {
  NAME_MAX: 100,
  WISH_MESSAGE_MIN: 2,
  WISH_MESSAGE_MAX: 800,
  GIFT_AMOUNT_MAX: 60,
  GIFT_MESSAGE_MAX: 500,
  ALT_TEXT_MAX: 200,
  URL_MAX: 500,
  TITLE_MAX: 120,
  WELCOME_MAX: 500,
  BANK_NAME_MAX: 120,
  ACCOUNT_NAME_MAX: 120,
  ACCOUNT_NUMBER_MIN: 4,
  ACCOUNT_NUMBER_MAX: 40,
  APPRECIATION_MAX: 400,
} as const;

export const ALLOWED_ADMIN_EMAILS = [
  'fasinujoshua20096@gmail.com',
  'fasinujoshua0@gmail.com',
  'oluwolelizabeth2212@gmail.com',
] as const;

export const ALLOWED_ADMIN_EMAIL = ALLOWED_ADMIN_EMAILS[0];

export interface BirthdayWishInput {
  name: string;
  message: string;
  isAnonymous: boolean;
}

export interface GiftConfirmationInput {
  name: string;
  amount: string;
  message: string;
  isAnonymous: boolean;
}

export interface SiteConfigData {
  title: string;
  welcomeMessage: string;
  driveGalleryUrl: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  appreciationNote: string;
  heroImage1Url?: string;
  heroImage2Url?: string;
}

export interface GalleryItemData {
  id: string;
  imageUrl: string;
  originalUrl: string;
  altText: string;
  position: number;
  isBundled?: boolean;
}

export const DEFAULT_SITE_CONFIG: SiteConfigData = {
  title: "Legal and Blessed '26",
  welcomeMessage:
    'Celebrating Elizabeth in 2026—a new season of quiet grace, bright beginnings, and the people who make every chapter richer. Browse her portraits, leave a heartfelt note, and share in the celebration.',
  driveGalleryUrl: 'https://drive.google.com',
  bankName: 'First Bank (Placeholder — Update in Admin)',
  accountName: 'Elizabeth (Placeholder — Update in Admin)',
  accountNumber: '0123456789',
  appreciationNote:
    'Your presence, prayers, and kind words are already the greatest gift. If you would also like to send a monetary gift, these details are shared below with gratitude. This site does not process payments.',
  heroImage1Url: '',
  heroImage2Url: '',
};

export function sanitizePlainText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeHttpsDriveUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeWishInput(raw: Partial<BirthdayWishInput>): {
  ok: boolean;
  error?: string;
  data?: BirthdayWishInput;
} {
  const isAnonymous = Boolean(raw.isAnonymous);
  const message = sanitizePlainText(raw.message, VALIDATION_LIMITS.WISH_MESSAGE_MAX);
  const rawName = sanitizePlainText(raw.name, VALIDATION_LIMITS.NAME_MAX);
  const name = isAnonymous ? 'Anonymous' : rawName || 'Anonymous';

  if (message.length < VALIDATION_LIMITS.WISH_MESSAGE_MIN) {
    return { ok: false, error: 'Please write a short birthday message before sending.' };
  }

  return {
    ok: true,
    data: { name, message, isAnonymous },
  };
}

export function normalizeGiftInput(raw: Partial<GiftConfirmationInput>): {
  ok: boolean;
  error?: string;
  data?: GiftConfirmationInput;
} {
  const isAnonymous = Boolean(raw.isAnonymous);
  const rawName = sanitizePlainText(raw.name, VALIDATION_LIMITS.NAME_MAX);
  const name = isAnonymous ? 'Anonymous' : rawName || 'Anonymous';
  const amount = sanitizePlainText(raw.amount, VALIDATION_LIMITS.GIFT_AMOUNT_MAX);
  const message = sanitizePlainText(raw.message, VALIDATION_LIMITS.GIFT_MESSAGE_MAX);

  return {
    ok: true,
    data: { name, amount, message, isAnonymous },
  };
}
