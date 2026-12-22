import { useState, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { normalizeWishInput, VALIDATION_LIMITS } from '../shared/validation';

const COOLDOWN_MS = 12_000;

interface WishBoxSectionProps {
  onSuccess?: () => void;
}

export function WishBoxSection({ onSuccess }: WishBoxSectionProps) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [lastSubmittedAt, setLastSubmittedAt] = useState<number>(0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);

    const now = Date.now();
    if (now - lastSubmittedAt < COOLDOWN_MS) {
      setError('Please pause a moment before sending another birthday wish.');
      return;
    }

    const normalized = normalizeWishInput({ name, message, isAnonymous });
    if (!normalized.ok || !normalized.data) {
      setError(normalized.error || 'Please check your message and try again.');
      return;
    }

    setSubmitting(true);
    try {
      // Quietly reject automated bots that fill the hidden honeypot input.
      if (website.trim().length > 0) {
        setError('Submission could not be processed.');
        return;
      }

      let sanitized = normalized.data;

      try {
        const checkResp = await fetch('/api/submissions/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'wish',
            name: normalized.data.isAnonymous ? '' : normalized.data.name,
            message: normalized.data.message,
            isAnonymous: normalized.data.isAnonymous,
            website,
          }),
        });

        const contentType = checkResp.headers.get('content-type') || '';
        const hasJsonBody = contentType.includes('application/json');

        if (hasJsonBody) {
          const checkJson = (await checkResp.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            sanitized?: { name: string; message: string; isAnonymous: boolean };
          };

          if (!checkResp.ok || !checkJson.ok || !checkJson.sanitized) {
            setError(
              checkJson.error || 'We could not submit your wish right now. Please try again.'
            );
            return;
          }
          sanitized = checkJson.sanitized;
        } else if (checkResp.status !== 404 && checkResp.status !== 405 && checkResp.status !== 501) {
          setError('We could not submit your wish right now. Please try again.');
          return;
        }
      } catch {
        // Static hosts without the Express API route rely on client normalization + Firestore rules.
      }

      try {
        await addDoc(collection(db, 'birthday_wishes'), {
          name: sanitized.isAnonymous ? 'Anonymous' : sanitized.name,
          message: sanitized.message,
          isAnonymous: sanitized.isAnonymous,
          createdAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'birthday_wishes');
      }

      setLastSubmittedAt(Date.now());
      setName('');
      setMessage('');
      setIsAnonymous(false);
      setWebsite('');
      setSubmitted(true);
      onSuccess?.();
    } catch {
      setError('Unable to save your wish right now. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="wishes"
      className="scroll-mt-16 border-t border-[#E6DCE6] bg-[#FDF9F5] py-10 sm:py-14"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8">
        <div className="text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C89B3C] font-medium">
            Birthday Wish Box
          </p>
          <h2
            className="mt-2 font-editorial font-semibold text-[#5B2358] leading-[1.08] tracking-[-0.015em]"
            style={{ fontSize: 'clamp(2.1rem, 4vw, 3.2rem)', textWrap: 'balance' }}
          >
            A Little Something for Elizabeth
          </h2>
          <p className="mt-2 font-editorial italic text-xl text-[#6E5B65] leading-relaxed">
            Leave her a message, a memory or a wish she&apos;ll love to remember.
          </p>
        </div>

        <div className="mt-7 relative bg-[#FFFFFF] border border-[#C89B3C]/60 p-6 sm:p-9 shadow-[0_14px_40px_rgba(91,35,88,0.06)]">
          <span
            aria-hidden="true"
            className="absolute top-3 left-3 w-4 h-4 border-t border-l border-[#C89B3C]"
          />
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 w-4 h-4 border-t border-r border-[#C89B3C]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-[#C89B3C]"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-[#C89B3C]"
          />

          {submitted ? (
            <div className="py-8 text-center animate-fade-up">
              <div className="inline-flex items-center justify-center w-12 h-12 border border-[#5B2358] bg-[#F6EFF6] text-[#5B2358] mb-4">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-editorial text-3xl font-semibold text-[#5B2358]">
                Your wish has been tucked away
              </h3>
              <p className="mt-2 text-sm text-[#2A1E24]/80 max-w-md mx-auto leading-relaxed">
                Thank you for celebrating Elizabeth&apos;s 18th year. Your note is safely stored
                for her to read and revisit.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 px-6 py-2.5 text-sm font-medium border border-[#5B2358] bg-[#FFFFFF] text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer"
              >
                Send Another Wish
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="wish-website">Website</label>
                <input
                  id="wish-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6DCE6]">
                <div>
                  <label
                    htmlFor="wish-anonymous"
                    className="text-sm font-medium text-[#2A1E24] cursor-pointer block"
                  >
                    Send anonymously
                  </label>
                  <p className="text-xs text-[#6E5B65] mt-0.5">
                    {isAnonymous
                      ? 'Appears as Anonymous — your name is never saved.'
                      : 'Optional — leave your name so Elizabeth knows who wrote.'}
                  </p>
                </div>
                <input
                  id="wish-anonymous"
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-5 h-5 accent-[#5B2358] cursor-pointer shrink-0"
                />
              </div>

              {!isAnonymous && (
                <div>
                  <label
                    htmlFor="wish-name"
                    className="block text-xs tracking-[0.14em] uppercase text-[#6E5B65] mb-1.5"
                  >
                    Your name (optional)
                  </label>
                  <input
                    id="wish-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    placeholder="e.g. Tunde, Ada, or Classmates"
                    className="w-full bg-[#F6EFF6]/65 border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] focus:outline-none focus:border-[#5B2358] transition-colors"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="wish-message"
                    className="block text-xs tracking-[0.14em] uppercase text-[#6E5B65]"
                  >
                    Your birthday message *
                  </label>
                  <span className="text-xs text-[#6E5B65] tabular-nums">
                    {message.length} / {VALIDATION_LIMITS.WISH_MESSAGE_MAX}
                  </span>
                </div>
                <textarea
                  id="wish-message"
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={VALIDATION_LIMITS.WISH_MESSAGE_MAX}
                  placeholder="Share a favorite memory, a prayer, or a warm wish for her 18th year..."
                  className="w-full bg-[#F6EFF6]/65 border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] leading-relaxed resize-y focus:outline-none focus:border-[#5B2358] transition-colors"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="border border-[#7C2D12]/30 bg-[#FEF2F2] text-[#7C2D12] px-4 py-3 text-sm"
                >
                  {error}
                </div>
              )}

              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span className="text-xs text-[#6E5B65]">
                  Private delivery · Only Elizabeth sees these wishes
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-60 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-[#F3D695]" aria-hidden="true" />
                      <span>Send Birthday Wish</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
