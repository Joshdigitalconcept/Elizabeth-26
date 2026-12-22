import { useState } from 'react';
import { Check, Copy, Gift } from 'lucide-react';
import type { SiteConfigData } from '../shared/validation';

interface GiftSectionProps {
  config: SiteConfigData;
  onCopied?: () => void;
}

export function GiftSection({ config, onCopied }: GiftSectionProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const handleCopyAccount = async () => {
    setCopyError(false);
    const value = config.accountNumber.trim();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = value;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <section
      id="gift"
      className="scroll-mt-16 border-t border-[#E6DCE6] bg-[#F6EFF6]/65 py-10 sm:py-14"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8">
        <div className="text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C89B3C] font-medium">
            Send a Gift
          </p>
          <h2
            className="mt-2 font-editorial font-semibold text-[#5B2358] leading-[1.08] tracking-[-0.015em]"
            style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.1rem)', textWrap: 'balance' }}
          >
            A Token of Celebration
          </h2>
          <p className="mt-2.5 text-[15px] text-[#2A1E24]/85 leading-[1.7] max-w-xl mx-auto">
            {config.appreciationNote}
          </p>
        </div>

        <div className="mt-7 relative border border-[#C89B3C] bg-[#FFFFFF] p-6 sm:p-9 shadow-[0_14px_40px_rgba(91,35,88,0.07)]">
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

          <div className="flex justify-center mb-5">
            <div className="inline-flex items-center justify-center w-11 h-11 border border-[#C89B3C] bg-[#F6EFF6] text-[#C89B3C]">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-center sm:text-left pb-5 border-b border-[#E6DCE6]">
            <div className="bg-[#F6EFF6] border border-[#E6DCE6] p-4">
              <dt className="text-xs tracking-[0.14em] uppercase text-[#6E5B65]">Bank Name</dt>
              <dd className="mt-1 font-editorial text-2xl font-semibold text-[#5B2358]">
                {config.bankName}
              </dd>
            </div>

            <div className="bg-[#F6EFF6] border border-[#E6DCE6] p-4">
              <dt className="text-xs tracking-[0.14em] uppercase text-[#6E5B65]">Account Name</dt>
              <dd className="mt-1 font-editorial text-2xl font-semibold text-[#5B2358]">
                {config.accountName}
              </dd>
            </div>
          </dl>

          <div className="pt-5 text-center">
            <p className="text-xs tracking-[0.16em] uppercase text-[#6E5B65]">Account Number</p>
            <p className="mt-1.5 font-mono-tabular text-3xl sm:text-4xl font-medium tracking-[0.08em] text-[#2A1E24]">
              {config.accountNumber}
            </p>

            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={handleCopyAccount}
                className={`inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                  copied
                    ? 'bg-[#5B2358] text-[#FDF9F5] border border-[#5B2358]'
                    : 'bg-[#FFFFFF] text-[#5B2358] border border-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#F3D695]" aria-hidden="true" />
                    <span>Account Number Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#C89B3C]" aria-hidden="true" />
                    <span>Copy Account Number</span>
                  </>
                )}
              </button>
            </div>

            {copyError && (
              <p role="alert" className="mt-3 text-xs text-[#7C2D12]">
                Could not copy automatically. Please highlight and copy the account number.
              </p>
            )}
          </div>

          <p className="mt-5 pt-4 border-t border-[#E6DCE6] text-center text-xs text-[#6E5B65] leading-relaxed">
            This website displays bank details only and does not process online payments or ask for
            card details or OTPs.
          </p>
        </div>
      </div>
    </section>
  );
}
