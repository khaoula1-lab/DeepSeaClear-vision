// Memes traitements que demo/app.py : CLAHE, degradation simulee, normalisation.
// Les images sont des tableaux RGB (3 valeurs par pixel).
(function (root) {
  const toLin = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const toSrgb = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fInv = v => (v > 0.206893 ? v * v * v : (v - 16 / 116) / 7.787);
  const u8 = v => Math.max(0, Math.min(255, Math.round(v)));
  const XN = 0.950456, ZN = 1.088754;

  // miroir sans repeter le bord (BORDER_REFLECT_101 d'OpenCV)
  function miroir(i, n) {
    while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i;
    return i;
  }

  function claheL(L, w, h, clip = 2.0, n = 8) {
    let pw = w, ph = h;
    if (w % n || h % n) { pw = w + n - (w % n); ph = h + n - (h % n); }
    const tw = pw / n, th = ph / n, aire = tw * th;
    const limite = Math.max(1, Math.floor(clip * aire / 256));
    const lut = new Uint8Array(n * n * 256), hist = new Int32Array(256);
    for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
      hist.fill(0);
      for (let y = ty * th; y < (ty + 1) * th; y++)
        for (let x = tx * tw; x < (tx + 1) * tw; x++) hist[L[miroir(y, h) * w + miroir(x, w)]]++;
      let exces = 0;
      for (let i = 0; i < 256; i++) if (hist[i] > limite) { exces += hist[i] - limite; hist[i] = limite; }
      const lot = Math.floor(exces / 256);
      let reste = exces - lot * 256;
      for (let i = 0; i < 256; i++) hist[i] += lot;
      if (reste > 0) {
        const pas = Math.max(Math.floor(256 / reste), 1);
        for (let i = 0; i < 256 && reste > 0; i += pas, reste--) hist[i]++;
      }
      let somme = 0;
      for (let i = 0; i < 256; i++) { somme += hist[i]; lut[(ty * n + tx) * 256 + i] = u8(somme * 255 / aire); }
    }
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = y / th - 0.5, y0 = Math.floor(fy), a = fy - y0;
      const t1 = Math.max(y0, 0), t2 = Math.min(y0 + 1, n - 1);
      for (let x = 0; x < w; x++) {
        const fx = x / tw - 0.5, x0 = Math.floor(fx), b = fx - x0;
        const s1 = Math.max(x0, 0), s2 = Math.min(x0 + 1, n - 1), v = L[y * w + x];
        out[y * w + x] = u8(
          (lut[(t1 * n + s1) * 256 + v] * (1 - b) + lut[(t1 * n + s2) * 256 + v] * b) * (1 - a) +
          (lut[(t2 * n + s1) * 256 + v] * (1 - b) + lut[(t2 * n + s2) * 256 + v] * b) * a);
      }
    }
    return out;
  }

  function clahe(rgb, w, h) {
    const N = w * h, L = new Uint8Array(N), A = new Uint8Array(N), B = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const r = toLin(rgb[3 * i] / 255), g = toLin(rgb[3 * i + 1] / 255), b = toLin(rgb[3 * i + 2] / 255);
      const X = (0.412453 * r + 0.357580 * g + 0.180423 * b) / XN;
      const Y = 0.212671 * r + 0.715160 * g + 0.072169 * b;
      const Z = (0.019334 * r + 0.119193 * g + 0.950227 * b) / ZN;
      const fy = f(Y), l = Y > 0.008856 ? 116 * fy - 16 : 903.3 * Y;
      L[i] = u8(l * 255 / 100);
      A[i] = u8(500 * (f(X) - fy) + 128);
      B[i] = u8(200 * (fy - f(Z)) + 128);
    }
    const L2 = claheL(L, w, h), out = new Uint8Array(3 * N);
    for (let i = 0; i < N; i++) {
      const l = L2[i] * 100 / 255, a = A[i] - 128, b = B[i] - 128;
      let Y, fy;
      if (l <= 8) { Y = l / 903.3; fy = 7.787 * Y + 16 / 116; }
      else { fy = (l + 16) / 116; Y = fy * fy * fy; }
      const X = fInv(fy + a / 500) * XN, Z = fInv(fy - b / 200) * ZN;
      const lin = [3.240479 * X - 1.53715 * Y - 0.498535 * Z,
                   -0.969256 * X + 1.875991 * Y + 0.041556 * Z,
                   0.055648 * X - 0.204043 * Y + 1.057311 * Z];
      for (let c = 0; c < 3; c++) out[3 * i + c] = u8(255 * toSrgb(Math.max(0, Math.min(1, lin[c]))));
    }
    return out;
  }

  // d = profondeur simulee, brume = intensite du voile
  function degrader(rgb, w, h, d, brume) {
    const N = w * h, abs = [0.70, 0.22, 0.08], voile = [150, 205, 200];
    const x = new Float32Array(3 * N);
    for (let i = 0; i < 3 * N; i++) x[i] = rgb[i] * Math.exp(-abs[i % 3] * d);
    const s = 0.5 + 0.9 * d, r = Math.floor(3 * s), k = [];
    for (let i = -r; i <= r; i++) k.push(Math.exp(-(i * i) / (2 * s * s)));
    const tot = k.reduce((p, q) => p + q, 0);
    const passe = (src, horizontal) => {
      const dst = new Float32Array(3 * N);
      for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) for (let c = 0; c < 3; c++) {
        let v = 0;
        for (let j = -r; j <= r; j++) {
          const q = horizontal ? y * w + miroir(px + j, w) : miroir(y + j, h) * w + px;
          v += k[j + r] * src[3 * q + c];
        }
        dst[3 * (y * w + px) + c] = v / tot;
      }
      return dst;
    };
    const flou = passe(passe(x, true), false);
    let mu = 0;
    for (let i = 0; i < 3 * N; i++) mu += flou[i];
    mu /= 3 * N;
    const t = Math.exp(-brume), out = new Uint8Array(3 * N);
    for (let i = 0; i < 3 * N; i++) {
      const v = ((flou[i] - mu) * (1 - 0.10 * d) + mu) * t + voile[i % 3] * (1 - t);
      out[i] = Math.max(0, Math.min(255, Math.trunc(v)));
    }
    return out;
  }

  // RGB w x h -> tenseur 1 x 3 x 288 x 512, image centree sur fond noir
  function tenseur(rgb, w, h, W = 512, H = 288) {
    const out = new Float32Array(3 * W * H), x0 = (W - w) >> 1, y0 = (H - h) >> 1;
    const moy = [0.485, 0.456, 0.406], ecart = [0.229, 0.224, 0.225];
    for (let c = 0; c < 3; c++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dedans = x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
      const v = dedans ? rgb[3 * ((y - y0) * w + (x - x0)) + c] / 255 : 0;
      out[c * W * H + y * W + x] = (v - moy[c]) / ecart[c];
    }
    return { data: out, x0, y0 };
  }

  const api = { clahe, degrader, tenseur };
  if (typeof module !== "undefined") module.exports = api; else root.Pipeline = api;
})(this);
