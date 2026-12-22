import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Link2, Share2, X } from 'lucide-react';

export interface ShareableWish {
  id: string;
  name: string;
  message: string;
  isAnonymous: boolean;
  createdAtMs: number;
}

type CardTheme = 'ivory' | 'plum';

interface WishShareModalProps {
  wish: ShareableWish;
  siteTitle: string;
  onClose: () => void;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          // Break extremely long unbroken strings so nothing clips off-canvas.
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines;
}

function drawCornerTicks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // Top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // Bottom-right
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // Bottom-left
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
}

function drawFaintCakeWatermark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isPlum: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Very soft, readable watermark colors matching each card theme.
  const strokeColor = isPlum ? 'rgba(232, 205, 130, 0.14)' : 'rgba(91, 35, 88, 0.085)';
  const fillTop = isPlum ? 'rgba(200, 155, 60, 0.07)' : 'rgba(91, 35, 88, 0.035)';
  const fillBottom = isPlum ? 'rgba(253, 249, 245, 0.05)' : 'rgba(200, 155, 60, 0.055)';
  const icingFill = isPlum ? 'rgba(232, 205, 130, 0.08)' : 'rgba(200, 155, 60, 0.075)';
  const flameFill = isPlum ? 'rgba(243, 214, 149, 0.18)' : 'rgba(200, 155, 60, 0.15)';
  const pearlFill = isPlum ? 'rgba(232, 205, 130, 0.16)' : 'rgba(200, 155, 60, 0.13)';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Soft radial candle halo
  const halo = ctx.createRadialGradient(0, -110, 8, 0, -110, 120);
  halo.addColorStop(0, isPlum ? 'rgba(232, 205, 130, 0.11)' : 'rgba(200, 155, 60, 0.09)');
  halo.addColorStop(1, 'rgba(200, 155, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -110, 120, 0, Math.PI * 2);
  ctx.fill();

  // Three slender birthday candles
  const candles = [
    { x: -38, top: -98, h: 48 },
    { x: 0, top: -112, h: 62 },
    { x: 38, top: -98, h: 48 },
  ];
  for (const c of candles) {
    // Candle body
    drawRoundedRect(c.x - 5, c.top, 10, c.h, 3);
    ctx.fillStyle = fillBottom;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wick
    ctx.beginPath();
    ctx.moveTo(c.x, c.top);
    ctx.lineTo(c.x, c.top - 11);
    ctx.stroke();

    // Teardrop flame
    ctx.beginPath();
    ctx.moveTo(c.x, c.top - 36);
    ctx.bezierCurveTo(c.x + 11, c.top - 23, c.x + 10, c.top - 12, c.x, c.top - 10);
    ctx.bezierCurveTo(c.x - 10, c.top - 12, c.x - 11, c.top - 23, c.x, c.top - 36);
    ctx.closePath();
    ctx.fillStyle = flameFill;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Top tier
  drawRoundedRect(-96, -50, 192, 68, 12);
  ctx.fillStyle = fillTop;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Top tier scalloped icing drip
  ctx.beginPath();
  ctx.moveTo(-96, -34);
  ctx.quadraticCurveTo(-72, -12, -48, -32);
  ctx.quadraticCurveTo(-24, -10, 0, -30);
  ctx.quadraticCurveTo(24, -10, 48, -32);
  ctx.quadraticCurveTo(72, -12, 96, -34);
  ctx.lineTo(96, -42);
  ctx.quadraticCurveTo(96, -50, 88, -50);
  ctx.lineTo(-88, -50);
  ctx.quadraticCurveTo(-96, -50, -96, -42);
  ctx.closePath();
  ctx.fillStyle = icingFill;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Delicate subtle "18" crest on top tier
  ctx.fillStyle = isPlum ? 'rgba(232, 205, 130, 0.12)' : 'rgba(91, 35, 88, 0.065)';
  ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('18', 0, -6);

  // Bottom tier
  drawRoundedRect(-142, 16, 284, 72, 13);
  ctx.fillStyle = fillBottom;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Bottom tier scalloped icing drip
  ctx.beginPath();
  ctx.moveTo(-142, 32);
  ctx.quadraticCurveTo(-110, 56, -78, 34);
  ctx.quadraticCurveTo(-40, 58, 0, 34);
  ctx.quadraticCurveTo(40, 58, 78, 34);
  ctx.quadraticCurveTo(110, 56, 142, 32);
  ctx.lineTo(142, 24);
  ctx.quadraticCurveTo(142, 16, 134, 16);
  ctx.lineTo(-134, 16);
  ctx.quadraticCurveTo(-142, 16, -142, 24);
  ctx.closePath();
  ctx.fillStyle = icingFill;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Decorative pearl dots along bottom tier
  for (let x = -112; x <= 112; x += 28) {
    ctx.beginPath();
    ctx.arc(x, 66, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = pearlFill;
    ctx.fill();
  }

  // Cake stand plate
  ctx.beginPath();
  ctx.ellipse(0, 92, 178, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = fillTop;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Pedestal base
  ctx.beginPath();
  ctx.moveTo(-46, 104);
  ctx.lineTo(46, 104);
  ctx.lineTo(62, 130);
  ctx.lineTo(-62, 130);
  ctx.closePath();
  ctx.fillStyle = fillBottom;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-84, 131);
  ctx.lineTo(84, 131);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.restore();
}

async function renderWishCardCanvas(
  wish: ShareableWish,
  siteTitle: string,
  displayUrl: string,
  theme: CardTheme
): Promise<{ dataUrl: string; blob: Blob | null }> {
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Proceed cleanly with available fonts.
  }

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  const isPlum = theme === 'plum';
  const bg = isPlum ? '#5B2358' : '#FDF9F5';
  const innerCard = isPlum ? '#4D1B4A' : '#FFFFFF';
  const headingColor = isPlum ? '#FDF9F5' : '#5B2358';
  const textColor = isPlum ? '#FDF9F5' : '#2A1E24';
  const mutedColor = isPlum ? '#E6D4E6' : '#6E5B65';
  const goldColor = '#C89B3C';
  const softGold = isPlum ? '#E8CD82' : '#C89B3C';
  const borderColor = isPlum ? 'rgba(200, 155, 60, 0.55)' : 'rgba(200, 155, 60, 0.65)';

  // Base background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(
    CARD_WIDTH / 2,
    CARD_HEIGHT * 0.42,
    40,
    CARD_WIDTH / 2,
    CARD_HEIGHT * 0.42,
    620
  );
  if (isPlum) {
    glow.addColorStop(0, 'rgba(200, 155, 60, 0.14)');
    glow.addColorStop(1, 'rgba(91, 35, 88, 0)');
  } else {
    glow.addColorStop(0, 'rgba(246, 239, 246, 0.85)');
    glow.addColorStop(1, 'rgba(253, 249, 245, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Editorial framed card area
  const pad = 74;
  const frameX = pad;
  const frameY = pad;
  const frameW = CARD_WIDTH - pad * 2;
  const frameH = CARD_HEIGHT - pad * 2;

  ctx.fillStyle = innerCard;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // Faint editorial birthday cake watermark behind the message text
  drawFaintCakeWatermark(ctx, CARD_WIDTH / 2, CARD_HEIGHT * 0.54, 1.85, isPlum);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  drawCornerTicks(ctx, frameX + 20, frameY + 20, frameW - 40, frameH - 40, 34, goldColor);

  // Top header block
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Eyebrow
  ctx.fillStyle = softGold;
  ctx.font = '500 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText("ELIZABETH'S 18TH YEAR  ·  2026", CARD_WIDTH / 2, frameY + 112);

  // Title ("Legal and Blessed '26")
  ctx.fillStyle = headingColor;
  ctx.font = '600 62px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(siteTitle || "Legal and Blessed '26", CARD_WIDTH / 2, frameY + 178);

  // Short gold divider
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CARD_WIDTH / 2 - 72, frameY + 234);
  ctx.lineTo(CARD_WIDTH / 2 + 72, frameY + 234);
  ctx.stroke();

  // Opening quotation mark ornament
  ctx.fillStyle = isPlum ? 'rgba(200, 155, 60, 0.45)' : 'rgba(200, 155, 60, 0.38)';
  ctx.font = 'italic 400 116px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('“', CARD_WIDTH / 2, frameY + 322);

  // Dynamic message fitting
  const contentTop = frameY + 365;
  const contentBottom = frameY + frameH - 255;
  const maxTextHeight = contentBottom - contentTop;
  const maxTextWidth = frameW - 156;
  const senderLabel = `— ${wish.isAnonymous ? 'Anonymous' : wish.name || 'Anonymous'}`;

  let fontSize = 54;
  let lines: string[] = [];
  let lineHeight = fontSize * 1.38;

  while (fontSize >= 26) {
    ctx.font = `500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    lines = wrapLines(ctx, wish.message, maxTextWidth);
    lineHeight = fontSize * 1.36;
    const totalHeight = lines.length * lineHeight;
    if (totalHeight <= maxTextHeight) {
      break;
    }
    fontSize -= 2;
  }

  // Softly clip/ellipsis only if an extreme text still exceeds max lines
  const maxFitLines = Math.max(1, Math.floor(maxTextHeight / lineHeight));
  if (lines.length > maxFitLines) {
    lines = lines.slice(0, maxFitLines);
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length > 3 ? `${last.slice(0, -3).trim()}...` : '...';
  }

  const blockHeight = lines.length * lineHeight;
  let cursorY = contentTop + (maxTextHeight - blockHeight) / 2 + lineHeight / 2;

  ctx.fillStyle = textColor;
  ctx.font = `500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  for (const line of lines) {
    if (line) {
      ctx.fillText(line, CARD_WIDTH / 2, cursorY);
    }
    cursorY += lineHeight;
  }

  // Sender signature
  const senderY = Math.min(contentBottom + 44, Math.max(cursorY + 34, contentBottom - 6));
  ctx.fillStyle = softGold;
  ctx.font = 'italic 500 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(senderLabel, CARD_WIDTH / 2, senderY);

  // Footer hairline
  const footerLineY = frameY + frameH - 134;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(frameX + 96, footerLineY);
  ctx.lineTo(frameX + frameW - 96, footerLineY);
  ctx.stroke();

  // Footer prompt + clean link text inside the image
  ctx.fillStyle = mutedColor;
  ctx.font = '400 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Send your birthday wish too', CARD_WIDTH / 2, footerLineY + 40);

  ctx.fillStyle = headingColor;
  ctx.font = '500 23px "Plus Jakarta Sans", -apple-system, sans-serif';
  const cleanDisplay =
    displayUrl.length > 56 ? `${displayUrl.slice(0, 53)}...` : displayUrl;
  ctx.fillText(cleanDisplay, CARD_WIDTH / 2, footerLineY + 78);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });

  return { dataUrl, blob };
}

function makeSafeFilename(sender: string): string {
  const slug = sender
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `elizabeth-wish-${slug || 'anonymous'}.png`;
}

export function WishShareModal({ wish, siteTitle, onClose }: WishShareModalProps) {
  const [theme, setTheme] = useState<CardTheme>('ivory');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState<boolean>(true);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/#wishes`;
  }, []);

  const displayUrl = useMemo(() => {
    return shareUrl.replace(/^https?:\/\//i, '');
  }, [shareUrl]);

  const senderName = wish.isAnonymous ? 'Anonymous' : wish.name || 'Anonymous';
  const fileName = makeSafeFilename(senderName);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    void renderWishCardCanvas(wish, siteTitle, displayUrl, theme).then(({ dataUrl, blob }) => {
      if (!cancelled) {
        setImageDataUrl(dataUrl);
        setImageBlob(blob);
        setRendering(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [wish, siteTitle, displayUrl, theme]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const copyText = async (value: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement('textarea');
        el.value = value;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setShareFeedback('Link copied — paste it below the image when sharing.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else {
      setShareFeedback('Could not copy automatically. Please copy the link text above.');
    }
  };

  const handleDownload = () => {
    if (!imageDataUrl) return;
    const link = document.createElement('a');
    link.href = imageDataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShareFeedback('Image saved! You can now post it with the link below.');
  };

  const handleShare = async () => {
    setShareFeedback(null);
    const caption = `Celebrating Elizabeth's 18th year in 2026! Leave a wish too:\n${shareUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share && imageBlob) {
      try {
        const file = new File([imageBlob], fileName, { type: 'image/png' });
        const navWithCanShare = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
        };
        if (navWithCanShare.canShare && navWithCanShare.canShare({ files: [file] })) {
          await navigator.share({
            title: siteTitle,
            text: caption,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: siteTitle,
          text: caption,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
      }
    }

    // Graceful fallback when native image sharing isn't available (e.g. desktop browsers).
    handleDownload();
    const copied = await copyText(caption);
    if (copied) {
      setShareFeedback('Image downloaded and link caption copied — ready to paste anywhere.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Shareable wish card from ${senderName}`}
      className="fixed inset-0 z-50 bg-[#2A1E24]/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#FDF9F5] border border-[#C89B3C]/65 p-5 sm:p-6 shadow-[0_24px_64px_rgba(42,30,36,0.35)] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E6DCE6]">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#C89B3C] font-medium">
              Shareable Wish Card
            </p>
            <p className="text-xs text-[#6E5B65] mt-0.5">
              From <span className="font-medium text-[#2A1E24]">{senderName}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Simple Ivory / Plum style toggle */}
            <div className="inline-flex items-center gap-1.5 mr-1" role="group" aria-label="Card color">
              <button
                type="button"
                onClick={() => setTheme('ivory')}
                aria-label="Warm ivory card style"
                aria-pressed={theme === 'ivory'}
                className={`w-6 h-6 rounded-full bg-[#FDF9F5] border-2 cursor-pointer transition-transform ${
                  theme === 'ivory' ? 'border-[#C89B3C] scale-110' : 'border-[#E6DCE6]'
                }`}
              />
              <button
                type="button"
                onClick={() => setTheme('plum')}
                aria-label="Deep plum card style"
                aria-pressed={theme === 'plum'}
                className={`w-6 h-6 rounded-full bg-[#5B2358] border-2 cursor-pointer transition-transform ${
                  theme === 'plum' ? 'border-[#C89B3C] scale-110' : 'border-[#E6DCE6]'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close wish card"
              className="inline-flex items-center justify-center w-9 h-9 text-[#6E5B65] hover:text-[#2A1E24] hover:bg-[#F6EFF6] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Rendered PNG image preview */}
        <div className="mt-4 flex justify-center">
          <div className="w-full max-w-[320px] aspect-[4/5] bg-[#F6EFF6] border border-[#E6DCE6] overflow-hidden shadow-[0_10px_28px_rgba(91,35,88,0.12)]">
            {rendering || !imageDataUrl ? (
              <div className="w-full h-full blur-placeholder-surface blur-placeholder-sheen" />
            ) : (
              <img
                src={imageDataUrl}
                alt={`Birthday wish from ${senderName}: ${wish.message}`}
                className="w-full h-full object-contain block"
              />
            )}
          </div>
        </div>

        {/* Clean link text directly below the image */}
        <div className="mt-4 bg-[#FFFFFF] border border-[#E6DCE6] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" aria-hidden="true" />
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#5B2358] hover:underline underline-offset-2 truncate"
              title={shareUrl}
            >
              {displayUrl}
            </a>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#C89B3C]/65 text-[#5B2358] hover:bg-[#F6EFF6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3 h-3 text-[#5B2358]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-[#C89B3C]" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>

        {/* Share & Download actions */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={rendering || !imageDataUrl}
            onClick={() => void handleShare()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-55 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#F3D695]" aria-hidden="true" />
            <span>Share</span>
          </button>

          <button
            type="button"
            disabled={rendering || !imageDataUrl}
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#5B2358] bg-[#FFFFFF] text-[#5B2358] hover:bg-[#F6EFF6] disabled:opacity-55 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </button>
        </div>

        {shareFeedback && (
          <p role="status" className="mt-3 text-center text-xs text-[#5B2358]">
            {shareFeedback}
          </p>
        )}
      </div>
    </div>
  );
}
