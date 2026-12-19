const sharp = require('sharp');

async function main() {
  const logo = await sharp('public/logo.jpg').resize(176, 176).png().toBuffer();
  const svg = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#000000"/>
    <text x="600" y="392" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="62" font-weight="700" letter-spacing="6">GATE PROTOCOL</text>
    <text x="600" y="452" text-anchor="middle" fill="#c8c8c8" font-family="Arial, Helvetica, sans-serif" font-size="28">Event tickets and attendance</text>
  </svg>`);
  const image = await sharp(svg)
    .composite([{ input: logo, top: 118, left: 512 }])
    .png()
    .toBuffer();
  await sharp(image).toFile('public/og.png');
  await sharp(image).toFile('public/opengraph-image.png');
  const meta = await sharp('public/og.png').metadata();
  console.log(`${meta.width}x${meta.height}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
