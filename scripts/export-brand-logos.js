const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..', 'docs', 'brand');

async function writePng(svgRel, outRel, width, height) {
  const svg = fs.readFileSync(path.join(root, svgRel));
  const out = path.join(root, outRel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(svg, { density: 300 }).resize(width, height).png().toFile(out);
  console.log(outRel, `${width}x${height}`);
}

async function writeJpg(svgRel, outRel, width, height) {
  const svg = fs.readFileSync(path.join(root, svgRel));
  const out = path.join(root, outRel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await sharp(svg, { density: 300 }).resize(width, height).jpeg({ quality: 92 }).toFile(out);
  console.log(outRel, `${width}x${height}`);
}

async function main() {
  await writePng('svg/mark-dark.svg', 'png/mark-512.png', 512, 512);
  await writePng('svg/mark-dark.svg', 'png/mark-192.png', 192, 192);
  await writePng('svg/mark-dark.svg', 'png/mark-1024.png', 1024, 1024);
  await writeJpg('svg/mark-dark.svg', 'png/mark-1024.jpg', 1024, 1024);
  await writePng('svg/mark-light.svg', 'png/mark-light-512.png', 512, 512);
  await writePng('svg/wordmark-dark.svg', 'png/wordmark-dark.png', 920, 180);
  await writePng('svg/wordmark-light.svg', 'png/wordmark-light.png', 920, 180);
  await writePng('svg/lockup-dark.svg', 'png/share-1200x630.png', 1200, 630);
  await writePng('svg/lockup-dark.svg', 'png/banner.png', 1200, 630);
  await writePng('svg/lockup-light.svg', 'png/banner-light.png', 1200, 630);
  await writePng('svg/mark-dark.svg', 'web/apple-icon.png', 180, 180);
  await writePng('web/favicon.svg', 'web/favicon-32.png', 32, 32);
  await writePng('svg/mark-dark.svg', 'app/icon.png', 1024, 1024);
  await writePng('svg/mark-dark.svg', 'app/splash-icon.png', 1024, 1024);
  await writePng('svg/mark-transparent.svg', 'app/android-icon-foreground.png', 1024, 1024);
  await writePng('svg/mark-monochrome.svg', 'app/android-icon-monochrome.png', 1024, 1024);
  await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: '#000000' },
  })
    .png()
    .toFile(path.join(root, 'app/android-icon-background.png'));
  console.log('app/android-icon-background.png 1024x1024');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
