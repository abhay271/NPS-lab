const fs = require("fs/promises");
const path = require("path");

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function isPng(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= PNG_SIGNATURE.length &&
    buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  );
}

function safeFileName(fileName) {
  const parsed = path.parse(path.basename(fileName || "image.png"));
  const baseName = parsed.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "image";
  return `${baseName}.png`;
}

async function ensureDirectory(directoryPath) {
  await fs.mkdir(directoryPath, { recursive: true });
}

async function saveOutputPng(outputDirectory, transferId, fileName, buffer) {
  await ensureDirectory(outputDirectory);
  const outputFileName = `${transferId}-${safeFileName(fileName)}`;
  const outputPath = path.join(outputDirectory, outputFileName);
  await fs.writeFile(outputPath, buffer);
  return { outputFileName, outputPath };
}

module.exports = {
  ensureDirectory,
  isPng,
  safeFileName,
  saveOutputPng,
};
