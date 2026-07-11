const fs = require("fs/promises");
const path = require("path");
const { PNG } = require("pngjs");

const { ensureDirectory } = require("../utils/fileUtils");

const VISUALIZATION_DIRECTORY = path.resolve(
  __dirname,
  "../../outputs/visualizations",
);

function createLsbHeatmap(coverPngBuffer, changedPixelMask) {
  let cover;
  try {
    cover = PNG.sync.read(coverPngBuffer);
  } catch {
    throw new Error("Unable to decode PNG for heatmap generation");
  }

  if (changedPixelMask.length !== cover.width * cover.height) {
    throw new Error("Changed-pixel mask does not match PNG dimensions");
  }

  const heatmap = new PNG({ width: cover.width, height: cover.height });
  for (let pixelIndex = 0; pixelIndex < changedPixelMask.length; pixelIndex += 1) {
    const offset = pixelIndex * 4;
    const channelChanges = changedPixelMask[pixelIndex];

    if (channelChanges > 0) {
      heatmap.data[offset] = 255;
      heatmap.data[offset + 1] = 45 + channelChanges * 35;
      heatmap.data[offset + 2] = 78;
    } else {
      const luminance = Math.round(
        cover.data[offset] * 0.2126 +
          cover.data[offset + 1] * 0.7152 +
          cover.data[offset + 2] * 0.0722,
      );
      const background = Math.round(luminance * 0.12);
      heatmap.data[offset] = background;
      heatmap.data[offset + 1] = background;
      heatmap.data[offset + 2] = background + 4;
    }
    heatmap.data[offset + 3] = 255;
  }

  return PNG.sync.write(heatmap);
}

async function saveStegoVisualizations({
  transferId,
  coverPngBuffer,
  stegoPngBuffer,
  heatmapPngBuffer,
}) {
  await ensureDirectory(VISUALIZATION_DIRECTORY);

  const fileNames = {
    cover: `${transferId}-cover.png`,
    stego: `${transferId}-stego.png`,
    heatmap: `${transferId}-heatmap.png`,
  };

  await Promise.all([
    fs.writeFile(
      path.join(VISUALIZATION_DIRECTORY, fileNames.cover),
      coverPngBuffer,
    ),
    fs.writeFile(
      path.join(VISUALIZATION_DIRECTORY, fileNames.stego),
      stegoPngBuffer,
    ),
    fs.writeFile(
      path.join(VISUALIZATION_DIRECTORY, fileNames.heatmap),
      heatmapPngBuffer,
    ),
  ]);

  return {
    coverImageUrl: `/outputs/visualizations/${fileNames.cover}`,
    stegoImageUrl: `/outputs/visualizations/${fileNames.stego}`,
    heatmapImageUrl: `/outputs/visualizations/${fileNames.heatmap}`,
  };
}

module.exports = {
  createLsbHeatmap,
  saveStegoVisualizations,
};
