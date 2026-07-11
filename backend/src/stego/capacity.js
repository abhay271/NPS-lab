const { PNG } = require("pngjs");

function riskLevelForUsage(usagePercent) {
  if (usagePercent <= 10) {
    return "Low";
  }
  if (usagePercent <= 30) {
    return "Medium";
  }
  return "High";
}

function analyzeCapacity(inputPngBuffer, ciphertextLength) {
  if (
    !Number.isInteger(ciphertextLength) ||
    ciphertextLength < 0
  ) {
    throw new Error("Ciphertext length must be a non-negative integer");
  }

  let png;
  try {
    png = PNG.sync.read(inputPngBuffer);
  } catch {
    throw new Error("Unable to decode PNG for capacity analysis");
  }

  const capacityBytes = Math.floor((png.width * png.height * 3) / 8);
  const payloadBytes = 4 + ciphertextLength;
  const usagePercent =
    capacityBytes > 0 ? (payloadBytes / capacityBytes) * 100 : Infinity;

  return {
    width: png.width,
    height: png.height,
    capacityBytes,
    payloadBytes,
    usagePercent,
    riskLevel: riskLevelForUsage(usagePercent),
    canEmbed: payloadBytes <= capacityBytes,
  };
}

module.exports = {
  analyzeCapacity,
  riskLevelForUsage,
};
