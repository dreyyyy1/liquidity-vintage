'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default function PoolSearch() {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [going, setGoing] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const address = value.trim();
    if (!BASE58.test(address)) {
      setError('That does not look like a Solana pool address (32–44 base58 characters).');
      return;
    }
    setGoing(true);
    router.push(`/pool/${address}`);
  };
  return (
    <form className="search" onSubmit={submit}>
      <label htmlFor="pool-address">Paste a Solana PumpSwap or Meteora DAMM v2 pool address</label>
      <div className="search-row">
        <input id="pool-address" name="pool-address" type="text" value={value}
          onChange={(e) => { setValue(e.target.value); setError(''); setGoing(false); }}
          aria-describedby="pool-address-hint" aria-invalid={error ? 'true' : undefined}
          placeholder="Pool address, e.g. from Solscan" autoComplete="off" spellCheck="false" />
        <button type="submit" disabled={going}>{going ? 'Opening…' : 'Check vintage'}</button>
      </div>
      {error
        ? <p className="form-error" id="pool-address-hint" role="alert">{error}</p>
        : <p className="hint" id="pool-address-hint">Curated pools open from the cached snapshot. A pool outside the snapshot needs the server-side CoinGecko key for a live lookup, and says so plainly if there is none.</p>}
    </form>
  );
}
