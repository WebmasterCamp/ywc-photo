// Checks src/lib/face.ts against Python insightface output (ref.json from Colab-equivalent code).
// usage: npx tsx scripts/parity.ts <ref.json>
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-node";
import { detectFaces, embedFace } from "../src/lib/face";

async function main() {
  const ref = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const det = await ort.InferenceSession.create("public/models/det_500m.onnx");
  const rec = await ort.InferenceSession.create("public/models/w600k_mbf.onnx");
  let worst = 1;
  for (const r of ref) {
    const img = { data: readFileSync(r.raw), width: r.w, height: r.h, channels: 3 as const };
    const faces = await detectFaces(ort, det, img);
    console.log(`${r.raw.split("/").pop()}: js ${faces.length} faces, python ${r.faces.length}`);
    for (const p of r.faces) {
      // match by nearest box
      const f = faces.reduce((b, f) =>
        Math.hypot(f.box[0] - p.box[0], f.box[1] - p.box[1]) < Math.hypot(b.box[0] - p.box[0], b.box[1] - p.box[1]) ? f : b);
      const emb = await embedFace(ort, rec, img, f);
      const cos = emb.reduce((s, v, i) => s + v * p.emb[i], 0);
      const boxErr = Math.max(...f.box.map((v, i) => Math.abs(v - p.box[i])));
      worst = Math.min(worst, cos);
      console.log(`  score ${f.score.toFixed(3)}/${p.score.toFixed(3)}  box err ${boxErr.toFixed(2)}px  cos ${cos.toFixed(5)}`);
    }
  }
  console.log(`worst cosine: ${worst.toFixed(5)}`);
}
main();
