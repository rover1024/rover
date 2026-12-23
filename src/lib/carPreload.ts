let glbPromise: Promise<ArrayBuffer> | null = null;
let hdrPromise: Promise<ArrayBuffer> | null = null;

function fetchArrayBuffer(url: string): Promise<ArrayBuffer> {
  return fetch(url).then((res) => {
    if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
    return res.arrayBuffer();
  });
}

export function preloadCarAssets(): {
  glb: Promise<ArrayBuffer>;
  hdr: Promise<ArrayBuffer>;
} {
  if (!glbPromise) {
    glbPromise = fetchArrayBuffer('/p7/new-moon-silver.glb').catch((err) => {
      glbPromise = null;
      throw err;
    });
  }
  if (!hdrPromise) {
    hdrPromise = fetchArrayBuffer('/p7/studio.hdr').catch((err) => {
      hdrPromise = null;
      throw err;
    });
  }
  return { glb: glbPromise, hdr: hdrPromise };
}
