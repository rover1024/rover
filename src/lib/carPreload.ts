let glbPromise: Promise<ArrayBuffer> | null = null;
let hdrPromise: Promise<ArrayBuffer> | null = null;

const canDecompressGzip = typeof DecompressionStream === 'function';

function hasPrefix(bytes: Uint8Array, ascii: string): boolean {
  if (bytes.length < ascii.length) return false;
  for (let i = 0; i < ascii.length; i++) {
    if (bytes[i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

async function fetchRawValidated(url: string, magicAscii: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  if (!hasPrefix(new Uint8Array(buf), magicAscii)) {
    throw new Error(`Invalid magic header for ${url}`);
  }
  return buf;
}

async function fetchAssetBuffer(
  rawUrl: string,
  gzBinUrl: string,
  magicAscii: string,
): Promise<ArrayBuffer> {
  if (canDecompressGzip) {
    try {
      const res = await fetch(gzBinUrl);
      if (res.ok) {
        const compressed = await res.arrayBuffer();
        const bytes = new Uint8Array(compressed);
        let decompressed: ArrayBuffer | null = null;
        if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
          decompressed = await new Response(
            new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),
          ).arrayBuffer();
        } else if (hasPrefix(bytes, magicAscii)) {
          decompressed = compressed;
        }
        if (decompressed && hasPrefix(new Uint8Array(decompressed), magicAscii)) {
          return decompressed;
        }
      }
    } catch {
      // Fall back to uncompressed asset below
    }
  }
  return fetchRawValidated(rawUrl, magicAscii);
}

export function preloadCarAssets(): {
  glb: Promise<ArrayBuffer>;
  hdr: Promise<ArrayBuffer>;
} {
  if (!glbPromise) {
    glbPromise = fetchAssetBuffer(
      '/p7/new-moon-silver.glb?v=2',
      '/p7/new-moon-silver.bin?v=2',
      'glTF',
    ).catch((err) => {
      glbPromise = null;
      throw err;
    });
  }
  if (!hdrPromise) {
    hdrPromise = fetchAssetBuffer(
      '/p7/studio.hdr?v=2',
      '/p7/studio.hdr.bin?v=2',
      '#?',
    ).catch((err) => {
      hdrPromise = null;
      throw err;
    });
  }
  return { glb: glbPromise, hdr: hdrPromise };
}
