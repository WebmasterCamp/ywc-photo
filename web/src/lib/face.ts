// Port of insightface buffalo_s preprocessing so browser embeddings match the
// ones Colab computes in Python:
//   detection   = SCRFD det_500m  (insightface/model_zoo/scrfd.py)
//   alignment   = face_align.norm_crop (similarity transform to arcface_dst)
//   recognition = ArcFace w600k_mbf (insightface/model_zoo/arcface_onnx.py)
// Runtime-agnostic: pass onnxruntime-web (browser) or onnxruntime-node (tests).

export type Tensor = { data: unknown; dims: readonly number[] };
export type OrtModule = {
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => unknown;
};
export type Session = {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, Tensor>>;
};
/** Packed RGB or RGBA pixels, row-major. */
export type Img = { data: ArrayLike<number>; width: number; height: number; channels: 3 | 4 };
export type Face = { box: [number, number, number, number]; score: number; kps: [number, number][] };

const DET_SIZE = 640;
const DET_THRESH = 0.5;
const NMS_THRESH = 0.4;
const STRIDES = [8, 16, 32];
const NUM_ANCHORS = 2;
const REC_SIZE = 112;
const ARCFACE_DST: [number, number][] = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

function px(img: Img, x: number, y: number, c: number): number {
  return img.data[(y * img.width + x) * img.channels + c] as number;
}

/** cv2.resize INTER_LINEAR (half-pixel centers, no antialias), rounded to uint8. */
function resize(img: Img, w: number, h: number): Img {
  const out = new Uint8Array(w * h * 3);
  const sx = img.width / w;
  const sy = img.height / h;
  for (let y = 0; y < h; y++) {
    let fy = (y + 0.5) * sy - 0.5;
    if (fy < 0) fy = 0;
    const y0 = Math.min(Math.floor(fy), img.height - 1);
    const y1 = Math.min(y0 + 1, img.height - 1);
    const wy = fy - y0;
    for (let x = 0; x < w; x++) {
      let fx = (x + 0.5) * sx - 0.5;
      if (fx < 0) fx = 0;
      const x0 = Math.min(Math.floor(fx), img.width - 1);
      const x1 = Math.min(x0 + 1, img.width - 1);
      const wx = fx - x0;
      for (let c = 0; c < 3; c++) {
        const top = px(img, x0, y0, c) * (1 - wx) + px(img, x1, y0, c) * wx;
        const bot = px(img, x0, y1, c) * (1 - wx) + px(img, x1, y1, c) * wx;
        out[(y * w + x) * 3 + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return { data: out, width: w, height: h, channels: 3 };
}

function nms(dets: Face[]): Face[] {
  const area = (f: Face) => (f.box[2] - f.box[0] + 1) * (f.box[3] - f.box[1] + 1);
  const keep: Face[] = [];
  let order = [...dets].sort((a, b) => b.score - a.score);
  while (order.length) {
    const [best, ...rest] = order;
    keep.push(best);
    order = rest.filter((f) => {
      const w = Math.max(0, Math.min(best.box[2], f.box[2]) - Math.max(best.box[0], f.box[0]) + 1);
      const h = Math.max(0, Math.min(best.box[3], f.box[3]) - Math.max(best.box[1], f.box[1]) + 1);
      const inter = w * h;
      return inter / (area(best) + area(f) - inter) <= NMS_THRESH;
    });
  }
  return keep;
}

export async function detectFaces(ort: OrtModule, det: Session, img: Img): Promise<Face[]> {
  const imRatio = img.height / img.width;
  const newH = imRatio > 1 ? DET_SIZE : Math.trunc(DET_SIZE * imRatio);
  const newW = imRatio > 1 ? Math.trunc(DET_SIZE / imRatio) : DET_SIZE;
  const scale = newH / img.height;
  const small = resize(img, newW, newH);

  // Letterbox top-left into 640x640, RGB, (x - 127.5) / 128, NCHW
  const plane = DET_SIZE * DET_SIZE;
  const blob = new Float32Array(3 * plane).fill(-127.5 / 128);
  for (let y = 0; y < newH; y++)
    for (let x = 0; x < newW; x++)
      for (let c = 0; c < 3; c++)
        blob[c * plane + y * DET_SIZE + x] = ((small.data[(y * newW + x) * 3 + c] as number) - 127.5) / 128;

  const out = await det.run({ [det.inputNames[0]]: new ort.Tensor("float32", blob, [1, 3, DET_SIZE, DET_SIZE]) });
  const o = det.outputNames.map((n) => out[n].data as Float32Array);

  const faces: Face[] = [];
  STRIDES.forEach((stride, i) => {
    const scores = o[i];
    const boxes = o[i + STRIDES.length];
    const kps = o[i + STRIDES.length * 2];
    const gridW = Math.floor(DET_SIZE / stride);
    for (let a = 0; a < scores.length; a++) {
      if (scores[a] < DET_THRESH) continue;
      const loc = Math.floor(a / NUM_ANCHORS);
      const cx = (loc % gridW) * stride;
      const cy = Math.floor(loc / gridW) * stride;
      faces.push({
        score: scores[a],
        box: [
          (cx - boxes[a * 4] * stride) / scale,
          (cy - boxes[a * 4 + 1] * stride) / scale,
          (cx + boxes[a * 4 + 2] * stride) / scale,
          (cy + boxes[a * 4 + 3] * stride) / scale,
        ],
        kps: Array.from({ length: 5 }, (_, k) => [
          (cx + kps[a * 10 + k * 2] * stride) / scale,
          (cy + kps[a * 10 + k * 2 + 1] * stride) / scale,
        ]),
      });
    }
  });
  return nms(faces);
}

/** skimage SimilarityTransform.estimate(kps, ARCFACE_DST) → 2x3 matrix (src → dst). */
function similarity(src: [number, number][]): number[] {
  const n = src.length;
  const mean = (pts: [number, number][], k: 0 | 1) => pts.reduce((s, p) => s + p[k], 0) / n;
  const [mx, my, dx, dy] = [mean(src, 0), mean(src, 1), mean(ARCFACE_DST, 0), mean(ARCFACE_DST, 1)];
  let a = 0, b = 0, norm = 0;
  for (let i = 0; i < n; i++) {
    const sx = src[i][0] - mx, sy = src[i][1] - my;
    const tx = ARCFACE_DST[i][0] - dx, ty = ARCFACE_DST[i][1] - dy;
    a += sx * tx + sy * ty;
    b += sx * ty - sy * tx;
    norm += sx * sx + sy * sy;
  }
  a /= norm;
  b /= norm;
  return [a, -b, dx - (a * mx - b * my), b, a, dy - (b * mx + a * my)];
}

/** cv2.warpAffine(img, M, (112, 112), borderValue=0) with bilinear sampling. */
function alignedCrop(img: Img, kps: [number, number][]): Uint8Array {
  const [a, nb, tx, b, , ty] = similarity(kps);
  const det = a * a + b * b;
  const out = new Uint8Array(REC_SIZE * REC_SIZE * 3);
  const at = (x: number, y: number, c: number) =>
    x < 0 || y < 0 || x >= img.width || y >= img.height ? 0 : px(img, x, y, c);
  for (let v = 0; v < REC_SIZE; v++) {
    for (let u = 0; u < REC_SIZE; u++) {
      const du = u - tx, dv = v - ty;
      const sx = (a * du + b * dv) / det;
      const sy = (nb * du + a * dv) / det;
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const wx = sx - x0, wy = sy - y0;
      for (let c = 0; c < 3; c++) {
        const top = at(x0, y0, c) * (1 - wx) + at(x0 + 1, y0, c) * wx;
        const bot = at(x0, y0 + 1, c) * (1 - wx) + at(x0 + 1, y0 + 1, c) * wx;
        out[(v * REC_SIZE + u) * 3 + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return out;
}

/** 512-d L2-normalised embedding, comparable with Colab's `normed_embedding`. */
export async function embedFace(ort: OrtModule, rec: Session, img: Img, face: Face): Promise<Float32Array> {
  const crop = alignedCrop(img, face.kps);
  const plane = REC_SIZE * REC_SIZE;
  const blob = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++)
    for (let c = 0; c < 3; c++) blob[c * plane + i] = (crop[i * 3 + c] - 127.5) / 127.5;
  const out = await rec.run({ [rec.inputNames[0]]: new ort.Tensor("float32", blob, [1, 3, REC_SIZE, REC_SIZE]) });
  const emb = Float32Array.from(out[rec.outputNames[0]].data as Float32Array);
  const len = Math.hypot(...emb);
  return emb.map((v) => v / len);
}

/** Largest face in the image (the selfie subject), or null. */
export function largestFace(faces: Face[]): Face | null {
  const area = (f: Face) => (f.box[2] - f.box[0]) * (f.box[3] - f.box[1]);
  return faces.reduce<Face | null>((best, f) => (!best || area(f) > area(best) ? f : best), null);
}
