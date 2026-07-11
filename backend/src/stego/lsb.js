const { PNG } = require("pngjs");

const LENGTH_PREFIX_BYTES = 4;
const SAMPLE_LIMIT = 200;
const CHANNEL_NAMES = ["R", "G", "B"];

function payloadWithLengthPrefix(payloadBuffer) {
  const lengthPrefix = Buffer.allocUnsafe(LENGTH_PREFIX_BYTES);
  lengthPrefix.writeUInt32BE(payloadBuffer.length, 0);
  return Buffer.concat([lengthPrefix, payloadBuffer]);
}

function readBit(buffer, bitIndex) {
  const byteIndex = Math.floor(bitIndex / 8);
  const bitOffset = 7 - (bitIndex % 8);
  return (buffer[byteIndex] >> bitOffset) & 1;
}

function embedPayloadInPng(inputPngBuffer, payloadBuffer) {
  if (!Buffer.isBuffer(payloadBuffer)) {
    throw new Error("Payload must be a Buffer");
  }

  let png;
  try {
    png = PNG.sync.read(inputPngBuffer);
  } catch {
    throw new Error("Unable to decode PNG for LSB embedding");
  }

  const framedPayload = payloadWithLengthPrefix(payloadBuffer);
  const bitsEmbedded = framedPayload.length * 8;
  const availableBits = png.width * png.height * 3;
  if (bitsEmbedded > availableBits) {
    throw new Error("Payload exceeds PNG LSB capacity");
  }

  const changedBitSample = [];
  const changedPixelMask = new Uint8Array(png.width * png.height);
  let bitsChanged = 0;
  let changedPixels = 0;
  let bitIndex = 0;

  for (let pixelIndex = 0; pixelIndex < png.width * png.height; pixelIndex += 1) {
    const pixelOffset = pixelIndex * 4;
    for (let channelOffset = 0; channelOffset < 3; channelOffset += 1) {
      if (bitIndex >= bitsEmbedded) {
        break;
      }

      const dataIndex = pixelOffset + channelOffset;
      const originalLSB = png.data[dataIndex] & 1;
      const newLSB = readBit(framedPayload, bitIndex);
      const changed = originalLSB !== newLSB;
      png.data[dataIndex] = (png.data[dataIndex] & 0xfe) | newLSB;
      if (changed) {
        bitsChanged += 1;
        if (changedPixelMask[pixelIndex] === 0) {
          changedPixels += 1;
        }
        changedPixelMask[pixelIndex] += 1;
      }
      if (changedBitSample.length < SAMPLE_LIMIT) {
        changedBitSample.push({
          pixelIndex,
          channel: CHANNEL_NAMES[channelOffset],
          originalLSB,
          newLSB,
          changed,
        });
      }
      bitIndex += 1;
    }
  }

  return {
    stegoPngBuffer: PNG.sync.write(png),
    bitsEmbedded,
    bitsChanged,
    changedPixels,
    changedPixelMask,
    changedBitSample,
  };
}

function extractBytesFromRgb(png, byteLength) {
  const output = Buffer.alloc(byteLength);
  const requiredBits = byteLength * 8;
  let bitIndex = 0;

  for (let pixelIndex = 0; pixelIndex < png.width * png.height; pixelIndex += 1) {
    const pixelOffset = pixelIndex * 4;
    for (let channelOffset = 0; channelOffset < 3; channelOffset += 1) {
      if (bitIndex >= requiredBits) {
        return output;
      }

      const bit = png.data[pixelOffset + channelOffset] & 1;
      const byteIndex = Math.floor(bitIndex / 8);
      const bitOffset = 7 - (bitIndex % 8);
      output[byteIndex] |= bit << bitOffset;
      bitIndex += 1;
    }
  }

  if (bitIndex < requiredBits) {
    throw new Error("PNG does not contain enough RGB bits");
  }
  return output;
}

function extractPayloadFromPng(stegoPngBuffer) {
  let png;
  try {
    png = PNG.sync.read(stegoPngBuffer);
  } catch {
    throw new Error("Unable to decode PNG for LSB extraction");
  }

  const capacityBytes = Math.floor((png.width * png.height * 3) / 8);
  if (capacityBytes < LENGTH_PREFIX_BYTES) {
    throw new Error("PNG is too small to contain a payload length");
  }

  const lengthPrefix = extractBytesFromRgb(png, LENGTH_PREFIX_BYTES);
  const payloadLength = lengthPrefix.readUInt32BE(0);
  if (payloadLength > capacityBytes - LENGTH_PREFIX_BYTES) {
    throw new Error("Embedded payload length exceeds PNG capacity");
  }

  const framedPayload = extractBytesFromRgb(
    png,
    LENGTH_PREFIX_BYTES + payloadLength,
  );
  return framedPayload.subarray(LENGTH_PREFIX_BYTES);
}

module.exports = {
  embedPayloadInPng,
  extractPayloadFromPng,
};
