'use strict';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function btoa(binary) {
  let encoded = '';
  for (let i = 0; i < binary.length; i += 3) {
    const a = binary.charCodeAt(i), b = binary.charCodeAt(i + 1) || 0, c = binary.charCodeAt(i + 2) || 0;
    encoded += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < binary.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '=') +
      (i + 2 < binary.length ? alphabet[c & 63] : '=');
  }
  return encoded;
}

function atob(input) {
  const s = input.replace(/=+$/, '');
  if (s.length % 4 === 1) throw new TypeError('Invalid base64 length');
  let binary = '';
  let value = 0, bits = 0;
  for (const char of s) {
    const n = alphabet.indexOf(char);
    if (n < 0) throw new TypeError('Invalid base64 character');
    value = (value << 6) | n;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      binary += String.fromCharCode((value >> bits) & 255);
    }
  }
  return binary;
}

class TextEncoder {
  encode(text) {
    // JSON.stringify already escapes isolated UTF-16 surrogates.
    const escaped = encodeURIComponent(text);
    const bytes = new Uint8Array(escaped.length);
    let size = 0;
    for (let i = 0; i < escaped.length; i++) {
      if (escaped[i] === '%') {
        bytes[size++] = parseInt(escaped.slice(i + 1, i + 3), 16);
        i += 2;
      } else bytes[size++] = escaped.charCodeAt(i);
    }
    return bytes.subarray(0, size);
  }
}

class TextDecoder {
  decode(bytes) {
    let escaped = '';
    for (const byte of bytes) escaped += '%' + byte.toString(16).padStart(2, '0');
    return decodeURIComponent(escaped).replace(/^\uFEFF/, '');
  }
}

module.exports = { btoa, atob, TextEncoder, TextDecoder };
