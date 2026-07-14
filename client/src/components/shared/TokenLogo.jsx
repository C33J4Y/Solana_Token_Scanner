import { useState } from 'react';
import { clsx } from 'clsx';

/**
 * Token logo with graceful fallbacks:
 *   stored image_url  →  DexScreener token CDN  →  colored letter avatar.
 * Memecoins are often popular for the image alone, so this is worth showing.
 */
export default function TokenLogo({ token, size = 28, className = '' }) {
  const [stage, setStage] = useState(0); // 0 = primary, 1 = cdn, 2 = letter
  const mint = token?.mint_address || token?.mintAddress;
  const cdn = mint ? `https://dd.dexscreener.com/ds-data/tokens/solana/${mint}.png?size=lg` : null;

  const src = stage === 0 ? (token?.image_url || token?.imageUrl || cdn) : stage === 1 ? cdn : null;
  const letter = (token?.symbol || '?').slice(0, 1).toUpperCase();
  const dim = { width: size, height: size };

  if (!src) {
    return (
      <div
        style={dim}
        className={clsx('rounded-full flex items-center justify-center bg-navy-lighter border border-navy-border text-text-secondary font-bold shrink-0', className)}
      >
        <span style={{ fontSize: size * 0.42 }}>{letter}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={token?.symbol || 'token'}
      style={dim}
      loading="lazy"
      onError={() => setStage((s) => s + 1)}
      className={clsx('rounded-full object-cover bg-navy-lighter border border-navy-border shrink-0', className)}
    />
  );
}
