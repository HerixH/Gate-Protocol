const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

async function main() {
  const source = path.join("docs", "brand", "png", "share-1200x630.png");
  const image = await sharp(source).resize(1200, 630).png().toBuffer();
  for (const dest of ["public/share-card.png", "public/og.png", "public/opengraph-image.png"]) {
    await sharp(image).toFile(dest);
  }
  const meta = await sharp("public/share-card.png").metadata();
  console.log(`${meta.width}x${meta.height}`);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing ${source}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
