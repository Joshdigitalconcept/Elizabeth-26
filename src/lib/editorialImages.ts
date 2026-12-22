export const HERO_PORTRAIT_META = {
  primary: {
    alt: 'Featured portrait of Elizabeth',
    caption: 'Portrait I',
  },
  secondary: {
    alt: 'Second featured portrait of Elizabeth',
    caption: 'Portrait II',
  },
};

export function isLegacyBundledAsset(url: string): boolean {
  return typeof url === 'string' && url.startsWith('/src/assets/images/');
}

export function getDownloadHref(url: string, altText: string): string {
  const safeSlug = altText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const filename = `${safeSlug || 'elizabeth-birthday-photo'}.jpg`;

  return `/api/download-image?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
}

export function getDownloadFilename(altText: string): string {
  const safeSlug = altText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${safeSlug || 'elizabeth-birthday-photo'}.jpg`;
}
