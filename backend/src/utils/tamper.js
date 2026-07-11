const { PNG } = require("pngjs");

const LENGTH_PREFIX_BITS = 32;

function rgbDataIndex(bitIndex) {
  const pixelIndex = Math.floor(bitIndex / 3);
  const channelOffset = bitIndex % 3;
  return pixelIndex * 4 + channelOffset;
}

function tamperPngRgbLsbs(inputPngBuffer, flipCount = 4) {
  let png;
  try {
    png = PNG.sync.read(inputPngBuffer);
  } catch {
    throw new Error("Unable to decode PNG for tampering");
  }

  const availableBits = png.width * png.height * 3;
  if (availableBits <= LENGTH_PREFIX_BITS) {
    throw new Error("PNG is too small for the tamper demonstration");
  }

  const flippedBits = [];
  const count = Math.min(flipCount, availableBits - LENGTH_PREFIX_BITS);
  for (let index = 0; index < count; index += 1) {
    const bitIndex = LENGTH_PREFIX_BITS + index * 8;
    if (bitIndex >= availableBits) {
      break;
    }
    const dataIndex = rgbDataIndex(bitIndex);
    png.data[dataIndex] ^= 1;
    flippedBits.push(bitIndex);
  }

  if (flippedBits.length === 0) {
    throw new Error("No RGB LSBs were available to tamper");
  }

  return {
    tamperedPngBuffer: PNG.sync.write(png),
    flippedBits,
  };
}

module.exports = { tamperPngRgbLsbs };
