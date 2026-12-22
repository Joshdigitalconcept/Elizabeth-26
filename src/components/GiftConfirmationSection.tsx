import { useState, type FormEvent } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Check, Loader2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { normalizeGiftInput, VALIDATION_LIMITS } from '../shared/validation';

const COOLDOWN_MS = 12_000;

interface GiftConfirmationSectionProps {
  onSuccess?: () => void;
}

export function GiftConfirmationSection({ onSuccess }: GiftConfirmationSectionProps) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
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
      setError('Please pause a moment before sending another confirmation.');
      return;
    }

    const normalized = normalizeGiftInput({ name, amount, message, isAnonymous });
    if (!normalized.ok || !normalized.data) {
      setError(normalized.error || 'Please check your details and try again.');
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
            type: 'gift',
            name: normalized.data.isAnonymous ? '' : normalized.data.name,
            amount: normalized.data.amount,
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
            sanitized?: { name: string; amount: string; message: string; isAnonymous: boolean };
          };

          if (!checkResp.ok || !checkJson.ok || !checkJson.sanitized) {
            setError(checkJson.error || 'Could not record your confirmation right now.');
            return;
          }
          sanitized = checkJson.sanitized;
        } else if (checkResp.status !== 404 && checkResp.status !== 405 && checkResp.status !== 501) {
          setError('Could not record your confirmation right now.');
          return;
        }
      } catch {
        // Static hosts without the Express API route rely on client normalization + Firestore rules.
      }

      try {
        await addDoc(collection(db, 'gift_confirmations'), {
          name: sanitized.isAnonymous ? 'Anonymous' : sanitized.name,
          amount: sanitized.amount,
          message: sanitized.message,
          isAnonymous: sanitized.isAnonymous,
          createdAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, 'gift_confirmations');
      }

      setLastSubmittedAt(Date.now());
      setName('');
      setAmount('');
      setMessage('');
      setIsAnonymous(false);
      setWebsite('');
      setSubmitted(true);
      onSuccess?.();
    } catch {
      setError('Unable to send your gift confirmation right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="confirm-gift"
      className="scroll-mt-16 border-t border-[#E6DCE6] bg-[#FDF9F5] py-10 sm:py-14"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8">
        <div className="text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C89B3C] font-medium">
            Gift Confirmation
          </p>
          <h2
            className="mt-2 font-editorial font-semibold text-[#5B2358] leading-[1.08] tracking-[-0.015em]"
            style={{ fontSize: 'clamp(2rem, 3.6vw, 2.9rem)', textWrap: 'balance' }}
          >
            Let Elizabeth Know You Sent a Gift
          </h2>
          <p className="mt-2 text-sm text-[#6E5B65] leading-relaxed max-w-xl mx-auto">
            Already sent a transfer? Leave a quick self-reported note below so she can appreciate
            you personally. No bank credentials, OTPs, or receipts are ever requested.
          </p>
        </div>

        <div className="mt-7 relative bg-[#F6EFF6] border border-[#C89B3C]/45 p-6 sm:p-9 shadow-[0_12px_34px_rgba(91,35,88,0.05)]">
          {submitted ? (
            <div className="py-8 text-center animate-fade-up">
              <div className="inline-flex items-center justify-center w-12 h-12 border border-[#5B2358] bg-[#FFFFFF] text-[#5B2358] mb-4">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-editorial text-3xl font-semibold text-[#5B2358]">
                Thank you so much
              </h3>
              <p className="mt-2 text-sm text-[#2A1E24]/80 max-w-md mx-auto leading-relaxed">
                Your gift note has been saved separately for Elizabeth&apos;s private review.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-6 px-6 py-2.5 text-sm font-medium border border-[#5B2358] bg-[#FFFFFF] text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer"
              >
                Submit Another Note
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="gift-website">Website</label>
                <input
                  id="gift-website"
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
                    htmlFor="gift-anonymous"
                    className="text-sm font-medium text-[#2A1E24] cursor-pointer block"
                  >
                    Confirm anonymously
                  </label>
                  <p className="text-xs text-[#6E5B65] mt-0.5">
                    {isAnonymous
                      ? 'Listed as Anonymous — your name will not be stored.'
                      : 'Share your name optionally so she can thank you personally.'}
                  </p>
                </div>
                <input
                  id="gift-anonymous"
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-5 h-5 accent-[#5B2358] cursor-pointer shrink-0"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!isAnonymous && (
                  <div>
                    <label
                      htmlFor="gift-name"
                      className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-1.5"
                    >
                      Your name (optional)
                    </label>
                    <input
                      id="gift-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={VALIDATION_LIMITS.NAME_MAX}
                      placeholder="e.g. Chidinma"
                      className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] focus:outline-none focus:border-[#5B2358] transition-colors"
                    />
                  </div>
                )}

                <div className={isAnonymous ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="gift-amount"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-1.5"
                  >
                    Amount sent (optional)
                  </label>
                  <input
                    id="gift-amount"
                    type="text"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    maxLength={VALIDATION_LIMITS.GIFT_AMOUNT_MAX}
                    placeholder="e.g. ₦50,000 or $100"
                    className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] tabular-nums focus:outline-none focus:border-[#5B2358] transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="gift-message"
                    className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65]"
                  >
                    Short note (optional)
                  </label>
                  <span className="text-xs text-[#6E5B65] tabular-nums">
                    {message.length} / {VALIDATION_LIMITS.GIFT_MESSAGE_MAX}
                  </span>
                </div>
                <textarea
                  id="gift-message"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={VALIDATION_LIMITS.GIFT_MESSAGE_MAX}
                  placeholder="Treat yourself to something lovely!"
                  className="w-full bg-[#FFFFFF] border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] leading-relaxed resize-y focus:outline-none focus:border-[#5B2358] transition-colors"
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
                  Self-reported note · Stored separately from wishes
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-60 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Record Gift Note</span>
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
