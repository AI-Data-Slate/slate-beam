// Picture data travels as one base64 string holding a small JSON header and raw arrays. tools/beamfile.py writes it.
const TYPES = { i1: Int8Array, i2: Int16Array, u2: Uint16Array, f4: Float32Array, i4: Int32Array };

export function unpack(b64) {
  const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  const n = new DataView(u.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), out = { meta: head.meta };
  for (const [k, [type, at, count]] of Object.entries(head.arrays)) out[k] = new TYPES[type](u.buffer, 4 + n + at, count);
  return out;
}
