const fs = require('fs');
const sharp = require('sharp');

async function bmpFrame(size) {
  const { data, info } = await sharp('public/logo.jpg')
    .resize(size, size)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(info.width, 4);
  header.writeInt32LE(info.height * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  const xor = Buffer.alloc(info.width * info.height * 4);
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const src = ((info.height - 1 - y) * info.width + x) * 4;
      const dst = (y * info.width + x) * 4;
      xor[dst] = data[src + 2];
      xor[dst + 1] = data[src + 1];
      xor[dst + 2] = data[src];
      xor[dst + 3] = data[src + 3];
    }
  }
  const maskRow = Math.ceil(info.width / 32) * 4;
  const andMask = Buffer.alloc(maskRow * info.height);
  return Buffer.concat([header, xor, andMask]);
}

async function writeIco(path, sizes) {
  const frames = [];
  for (const size of sizes) frames.push({ size, data: await bmpFrame(size) });
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = 6 + frames.length * 16;
  const entries = [];
  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += frame.data.length;
  }
  fs.writeFileSync(path, Buffer.concat([header, ...entries, ...frames.map((f) => f.data)]));
}

async function main() {
  await sharp('public/logo.jpg').resize(32, 32).png().toFile('src/app/icon.png');
  await sharp('public/logo.jpg').resize(180, 180).png().toFile('src/app/apple-icon.png');
  await sharp('public/logo.jpg').resize(192, 192).png().toFile('public/icon-192.png');
  await sharp('public/logo.jpg').resize(512, 512).png().toFile('public/icon-512.png');
  await writeIco('src/app/favicon.ico', [16, 32, 48]);
  await writeIco('public/favicon.ico', [16, 32, 48]);
  console.log('icons written');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
