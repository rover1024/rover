let glbPromise: Promise<ArrayBuffer> | null = null;
let hdrPromise: Promise<ArrayBuffer> | null = null;

const canDecompressGzip = typeof DecompressionStream === 'function';

async function fetchAssetBuffer(rawUrl: string, gzUrl: string): Promise<ArrayBuffer> {
  const url = canDecompressGzip ? gzUrl : rawUrl;
  const res = await fetch(url);
  if (!res.ok) {
    if (url === gzUrl) {
      const fallback = await fetch(rawUrl);
      if (!fallback.ok) throw new Error(`Failed to load ${rawUrl}: ${fallback.status}`);
      return fallback.arrayBuffer();
    }
    throw new Error(`Failed to load ${url}: ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  // Only run DecompressionStream if server did not already transparent-gunzip via Content-Encoding
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    return new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
  }
  return buf;
}

export function preloadCarAssets(): {
  glb: Promise<ArrayBuffer>;
  hdr: Promise<ArrayBuffer>;
} {
  if (!glbPromise) {
    glbPromise = fetchAssetBuffer(
      '/p7/new-moon-silver.glb',
      '/p7/new-moon-silver.glb.gz',
    ).catch((err) => {
      glbPromise = null;
      throw err;
    });
  }
  if (!hdrPromise) {
    hdrPromise = fetchAssetBuffer('/p7/studio.hdr', '/p7/studio.hdr.gz').catch(
      (err) => {
        hdrPromise = null;
        throw err;
      },
    );
  }
  return { glb: glbPromise, hdr: hdrPromise };
}
