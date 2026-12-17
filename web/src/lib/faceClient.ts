"use client";
import { detectFaces, embedFace, largestFace, type Session } from "./face";

const ORT_VERSION = "1.23.2"; // keep in sync with package.json

type Models = { ort: typeof import("onnxruntime-web/wasm"); det: Session; rec: Session };
let models: Promise<Models> | null = null;

/** Downloads ~16MB of models once per visit; later calls reuse them. */
export function loadModels(): Promise<Models> {
  models ??= (async () => {
    const ort = await import("onnxruntime-web/wasm");
    ort.env.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
    ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which would block Drive images
    const [det, rec] = await Promise.all([
      ort.InferenceSession.create("/models/det_500m.onnx"),
      ort.InferenceSession.create("/models/w600k_mbf.onnx"),
    ]);
    return { ort, det, rec };
  })();
  models.catch(() => (models = null));
  return models;
}

export type Selfie = { embedding: number[]; preview: string };

/** Selfie file → embedding of the biggest face + a small preview of that face. Runs fully in the browser. */
export async function embedSelfie(file: File): Promise<Selfie | null> {
  const { ort, det, rec } = await loadModels();
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * s);
  canvas.height = Math.round(bmp.height * s);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();

  const img = { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height, channels: 4 as const };
  const face = largestFace(await detectFaces(ort, det, img));
  if (!face) return null;
  const embedding = Array.from(await embedFace(ort, rec, img, face));

  const [x1, y1, x2, y2] = face.box;
  const side = Math.max(x2 - x1, y2 - y1) * 1.4;
  const thumb = document.createElement("canvas");
  thumb.width = thumb.height = 160;
  thumb.getContext("2d")!.drawImage(canvas, (x1 + x2 - side) / 2, (y1 + y2 - side) / 2, side, side, 0, 0, 160, 160);
  return { embedding, preview: thumb.toDataURL("image/jpeg", 0.85) };
}
