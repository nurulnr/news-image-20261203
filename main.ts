// news-image-20261203 entry — Node 22, standard library only.
//
// The entry is a single picture: entry.png sits next to this file and this
// program places an exact copy of it at $MAKEFUN_OUTPUT_DIR/entry.png
// (or /output/entry.png when the variable is unset). Nothing is drawn here,
// nothing is fetched, and the output is the same on every run.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The make.fun gate only accepts a whole PNG or JPEG of at most 1 MiB and
// at most 1024 by 1024 pixels. Those numbers are checked below so a local
// run prints a warning on stderr instead of failing silently at the gate.
const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const targetPath = join(outDir, "entry.png");

const picture = readFileSync(sourcePath);

// Read the width and height out of a PNG's IHDR chunk (bytes 16..23).
// A JPEG is not expected here, so anything that is not a PNG is flagged.
function pngDimensions(buf: Buffer): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || !signature.every((byte, i) => buf[i] === byte)) return null;
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const problems: string[] = [];
if (picture.length > MAX_BYTES) {
  problems.push(
    `entry.png is ${picture.length.toLocaleString("en-US")} bytes, over the ${MAX_BYTES.toLocaleString("en-US")}-byte cap`,
  );
}
const dims = pngDimensions(picture);
if (dims === null) {
  problems.push("entry.png is not a PNG I can read dimensions from");
} else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
  problems.push(
    `entry.png is ${dims.width}x${dims.height} pixels, over the ${MAX_SIDE}x${MAX_SIDE} cap`,
  );
}
for (const problem of problems) console.error(`warning: ${problem}`);

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
copyAndVerify(sourcePath, targetPath, picture);

// The gate re-runs this program and compares outputs byte for byte, so
// the copy must stay byte-identical: no re-encoding, no metadata rewrite,
// no timestamped bytes. Any difference would fail the deterministic gate.
function copyAndVerify(from: string, to: string, bytes: Buffer): void {
  writeFileSync(to, bytes);

  // Prove the copy is byte-for-byte identical before finishing.
  const written = readFileSync(to);
  const digest = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");
  if (digest(written) !== digest(bytes)) {
    console.error("error: the copied entry.png does not match the source byte for byte");
    process.exit(1);
  }
  if (written.length !== bytes.length) {
    console.error("error: the copied entry.png has a different length than the source");
    process.exit(1);
  }
}
