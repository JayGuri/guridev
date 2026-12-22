'use client';

// Fig. 3: a packet the visitor can break. It has the buoy's layout (14-byte
// header, 33-byte sealed reading, 16-byte tag) and its cipher, and the browser
// really does seal and open it, so "rejected" is checked here, not claimed.
// The key and the reading are made up on the spot.

import { useEffect, useRef, useState } from 'react';
import { BUOY_PACKET } from '@/lib/content';

const FIELD_OF = BUOY_PACKET.flatMap((f, n) => Array(f.bytes).fill(n));
const HEAD = BUOY_PACKET[0].bytes, SEALED = BUOY_PACKET[1].bytes, BITS = FIELD_OF.length * 8;
const hex = (b) => b.toString(16).padStart(2, '0');

// The header is authenticated, and the 12-byte nonce comes from it, as on the buoy.
const params = (bytes) => ({ name: 'AES-GCM', iv: bytes.slice(HEAD - 12, HEAD), additionalData: bytes.slice(0, HEAD) });
async function seal() {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const head = crypto.getRandomValues(new Uint8Array(HEAD));
  const body = await crypto.subtle.encrypt(params(head), key, crypto.getRandomValues(new Uint8Array(SEALED)));
  return { key, bytes: new Uint8Array([...head, ...new Uint8Array(body)]) };
}
const accepts = (key, bytes) => crypto.subtle.decrypt(params(bytes), key, bytes.slice(HEAD)).then(() => true, () => false);
const flipped = (bytes, bit) => { const out = bytes.slice(); out[bit >> 3] ^= 128 >> (bit & 7); return out; };

export default function BreakPacket() {
  const [packet, setPacket] = useState(null);
  const [bit, setBit] = useState(null);       // the flipped bit, or null when whole
  const [ok, setOk] = useState(null);         // what the receiver said
  const [all, setAll] = useState(null);       // { tried, accepted } while trying every bit
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    // No crypto.subtle (a page served without https): the figure stays a picture.
    if (globalThis.crypto?.subtle) {
      seal().then(async (p) => { const good = await accepts(p.key, p.bytes); if (alive.current) { setPacket(p); setOk(good); } }).catch(() => {});
    }
    return () => { alive.current = false; };
  }, []);

  const busy = all != null && all.tried < BITS;
  const shown = packet && (bit == null ? packet.bytes : flipped(packet.bytes, bit));
  async function set(next) {
    if (!packet || busy) return;
    setAll(null); setBit(next);
    setOk(await accepts(packet.key, next == null ? packet.bytes : flipped(packet.bytes, next)));
  }
  const breakByte = (k) => set(k * 8 + Math.floor(Math.random() * 8));
  async function tryAll() {
    if (!packet || busy) return;
    setBit(null); setOk(true);
    let accepted = 0;
    for (let k = 0; k < FIELD_OF.length; k++) {
      setAll({ tried: k * 8, accepted });
      const eight = await Promise.all(Array.from({ length: 8 }, (_, b) => accepts(packet.key, flipped(packet.bytes, k * 8 + b))));
      accepted += eight.filter(Boolean).length;
      await new Promise((r) => setTimeout(r, 24)); // slow enough to watch
      if (!alive.current) return;
    }
    setAll({ tried: BITS, accepted });
  }

  const at = bit == null ? null : bit >> 3;
  const field = at == null ? null : BUOY_PACKET[FIELD_OF[at]];
  const verdict = all ? (busy ? 'trying' : 'rejected') : ok == null ? null : ok ? 'accepted' : 'rejected';
  return (
    <div className="bp" data-verdict={verdict ?? undefined}>
      {/* A pointer picks its own byte; the button below does it from the keyboard. */}
      <div className="bp-bytes" aria-hidden="true" onClick={(e) => { const k = e.target.dataset.k; if (k != null) breakByte(+k); }}>
        {FIELD_OF.map((n, k) => (
          <i key={k} data-k={k} data-f={n} data-hit={k === at || undefined} data-tried={(all && k * 8 < all.tried) || undefined}>
            {shown ? hex(shown[k]) : ''}
          </i>
        ))}
      </div>
      <ul className="bp-legend" role="list">
        {BUOY_PACKET.map((f, n) => <li key={f.name} data-f={n}>{f.name}, {f.bytes} bytes</li>)}
      </ul>

      <div className="bp-say">
        <p className="bp-verdict" role="status">
          {verdict === 'accepted' && 'Accepted'}
          {verdict === 'trying' && `${all.tried} tried`}
          {verdict === 'rejected' && (all ? `${all.accepted} of ${BITS} accepted` : 'Rejected')}
        </p>
        <p className="bp-note">
          {all && (busy ? 'Flipping every bit in turn, and asking the receiver each time.' : 'Every single-bit change to this packet, tried just now in your browser.')}
          {!all && field && `Bit ${(bit & 7) + 1} of byte ${at + 1} flipped. ${field.name}: ${field.text}`}
          {!all && !field && 'Click any byte to flip one bit in it, as a bad radio link or an attacker would.'}
        </p>
      </div>
      <div className="bp-actions">
        <button type="button" className="btn btn-primary" disabled={!packet || busy} onClick={() => (bit == null ? breakByte(Math.floor(Math.random() * FIELD_OF.length)) : set(null))}>
          {bit == null ? 'Flip a bit' : 'Put it back'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={!packet || busy} onClick={tryAll}>Try all {BITS}</button>
      </div>
    </div>
  );
}
