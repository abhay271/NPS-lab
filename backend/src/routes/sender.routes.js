const express = require("express");
const multer = require("multer");

const { encryptAesGcm } = require("../crypto/aes");
const { deriveSharedKey, generateKeyPair } = require("../crypto/ecdh");
const { sha256 } = require("../crypto/hash");
const { analyzeCapacity } = require("../stego/capacity");
const {
  embedPayloadInPng,
  extractPayloadFromPng,
} = require("../stego/lsb");
const {
  createLsbHeatmap,
  saveStegoVisualizations,
} = require("../stego/visualization");
const { sendRawPng } = require("../tcp/tcpSender");
const { isPng } = require("../utils/fileUtils");
const { createTransferId } = require("../utils/id");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

function receiverApiUrl(receiverHost) {
  const apiPort = process.env.RECEIVER_API_PORT || process.env.PORT || 5000;
  const host = receiverHost.includes(":")
    ? `[${receiverHost.replace(/^\[|\]$/g, "")}]`
    : receiverHost;
  return `http://${host}:${apiPort}/api/receiver/public-key`;
}

async function fetchReceiverPublicKey(receiverHost) {
  const publicKeyResponse = await fetch(receiverApiUrl(receiverHost));
  const payload = await publicKeyResponse.json();
  if (!publicKeyResponse.ok) {
    throw new Error(payload.error || "Unable to fetch receiver public key");
  }
  if (!payload.publicKey) {
    throw new Error("Receiver public key response is invalid");
  }
  return payload.publicKey;
}

router.post("/send-raw", upload.single("image"), async (request, response) => {
  try {
    if (!request.file || !isPng(request.file.buffer)) {
      response.status(400).json({ error: "A valid PNG image is required" });
      return;
    }

    const receiverHost = String(request.body.receiverHost || "").trim();
    const receiverPort = Number(request.body.receiverPort);
    const chunkSize = Number(request.body.chunkSize);
    const message = String(request.body.message || "");

    if (!receiverHost) {
      response.status(400).json({ error: "Receiver host is required" });
      return;
    }
    if (!Number.isInteger(receiverPort) || receiverPort < 1 || receiverPort > 65535) {
      response.status(400).json({ error: "Receiver port must be between 1 and 65535" });
      return;
    }
    if (!Number.isInteger(chunkSize) || chunkSize < 256 || chunkSize > 16 * 1024 * 1024) {
      response.status(400).json({ error: "Chunk size must be between 256 and 16777216 bytes" });
      return;
    }
    if (!message.trim()) {
      response.status(400).json({ error: "Message is required" });
      return;
    }

    const transferId = createTransferId();
    const receiverPublicKey = await fetchReceiverPublicKey(receiverHost);
    const senderKeyPair = generateKeyPair();
    const sharedKey = deriveSharedKey(
      senderKeyPair.privateKey,
      receiverPublicKey,
    );
    const sharedKeyHash = sha256(sharedKey);
    const { ciphertext, nonce, authTag } = encryptAesGcm(message, sharedKey);
    const capacityAnalysis = analyzeCapacity(
      request.file.buffer,
      ciphertext.length,
    );
    if (!capacityAnalysis.canEmbed) {
      response.status(413).json({
        error: "Encrypted payload exceeds PNG steganography capacity",
        capacityAnalysis,
      });
      return;
    }
    const stegoResult = embedPayloadInPng(
      request.file.buffer,
      ciphertext,
    );
    const extractedCiphertext = extractPayloadFromPng(
      stegoResult.stegoPngBuffer,
    );
    if (!extractedCiphertext.equals(ciphertext)) {
      throw new Error("LSB embed/extract verification failed");
    }
    const metadata = {
      transferId,
      fileName: request.file.originalname,
      fileSize: request.file.size,
      chunkSize,
      senderHash: null,
      senderPublicKey: senderKeyPair.publicKey,
      sharedKeyHash,
      ciphertext: ciphertext.toString("base64"),
      nonce: nonce.toString("base64"),
      authTag: authTag.toString("base64"),
      payloadLength: ciphertext.length,
      timestamp: new Date().toISOString(),
    };

    const chunkLogs = await sendRawPng({
      imageBuffer: request.file.buffer,
      metadata,
      receiverHost,
      receiverPort,
      chunkSize,
    });

    response.json({
      status: "sent",
      transferId,
      metadata,
      chunkLogs,
      keyExchange: {
        sharedKeyHash,
      },
      encryption: {
        ciphertextLength: ciphertext.length,
        nonce: metadata.nonce,
        authTag: metadata.authTag,
      },
      capacityAnalysis,
      stegoAnalysis: {
        bitsEmbedded: stegoResult.bitsEmbedded,
        bitsChanged: stegoResult.bitsChanged,
        changedBitSample: stegoResult.changedBitSample,
        roundtripVerified: true,
      },
    });
  } catch (error) {
    response.status(502).json({ error: error.message });
  }
});

router.post("/send", upload.single("coverImage"), async (request, response) => {
  try {
    if (!request.file || !isPng(request.file.buffer)) {
      response.status(400).json({ error: "A valid PNG cover image is required" });
      return;
    }

    const receiverHost = String(request.body.receiverHost || "").trim();
    const receiverPort = Number(request.body.receiverPort);
    const chunkSize = Number(request.body.chunkSize);
    const message = String(request.body.message || "");

    if (!receiverHost) {
      response.status(400).json({ error: "Receiver host is required" });
      return;
    }
    if (!Number.isInteger(receiverPort) || receiverPort < 1 || receiverPort > 65535) {
      response.status(400).json({ error: "Receiver port must be between 1 and 65535" });
      return;
    }
    if (!Number.isInteger(chunkSize) || chunkSize < 256 || chunkSize > 16 * 1024 * 1024) {
      response.status(400).json({ error: "Chunk size must be between 256 and 16777216 bytes" });
      return;
    }
    if (!message.trim()) {
      response.status(400).json({ error: "Message is required" });
      return;
    }

    const transferId = createTransferId();
    const receiverPublicKey = await fetchReceiverPublicKey(receiverHost);
    const senderKeyPair = generateKeyPair();
    const sharedKey = deriveSharedKey(
      senderKeyPair.privateKey,
      receiverPublicKey,
    );
    const sharedKeyHash = sha256(sharedKey);
    const { ciphertext, nonce, authTag } = encryptAesGcm(message, sharedKey);
    const capacityAnalysis = analyzeCapacity(
      request.file.buffer,
      ciphertext.length,
    );
    if (!capacityAnalysis.canEmbed) {
      response.status(413).json({
        error: "Encrypted payload exceeds PNG steganography capacity",
        capacityAnalysis,
      });
      return;
    }

    const stegoResult = embedPayloadInPng(request.file.buffer, ciphertext);
    const extractedCiphertext = extractPayloadFromPng(
      stegoResult.stegoPngBuffer,
    );
    if (!extractedCiphertext.equals(ciphertext)) {
      throw new Error("LSB embed/extract verification failed");
    }

    const heatmapPngBuffer = createLsbHeatmap(
      request.file.buffer,
      stegoResult.changedPixelMask,
    );
    const visualizationUrls = await saveStegoVisualizations({
      transferId,
      coverPngBuffer: request.file.buffer,
      stegoPngBuffer: stegoResult.stegoPngBuffer,
      heatmapPngBuffer,
    });
    const senderHash = sha256(stegoResult.stegoPngBuffer);
    const metadata = {
      transferId,
      fileName: `stego-${request.file.originalname}`,
      fileSize: stegoResult.stegoPngBuffer.length,
      chunkSize,
      senderHash,
      senderPublicKey: senderKeyPair.publicKey,
      sharedKeyHash,
      nonce: nonce.toString("base64"),
      authTag: authTag.toString("base64"),
      payloadLength: ciphertext.length,
      timestamp: new Date().toISOString(),
    };

    const startedAt = Date.now();
    const chunkLogs = await sendRawPng({
      imageBuffer: stegoResult.stegoPngBuffer,
      metadata,
      receiverHost,
      receiverPort,
      chunkSize,
    });
    const endedAt = Date.now();
    const durationSec = (endedAt - startedAt) / 1000;
    const networkAnalytics = {
      fileSize: stegoResult.stegoPngBuffer.length,
      chunkSize,
      totalChunks: Math.ceil(stegoResult.stegoPngBuffer.length / chunkSize),
      receivedChunks: chunkLogs.length,
      durationSec,
      throughputKBps:
        durationSec > 0
          ? stegoResult.stegoPngBuffer.length / 1024 / durationSec
          : 0,
      progressPercent: 100,
      status: "sent",
      transferId,
    };

    response.json({
      status: "sent",
      transferId,
      metadata,
      senderHash,
      chunkLogs,
      capacityAnalysis,
      stegoAnalysis: {
        bitsEmbedded: stegoResult.bitsEmbedded,
        bitsChanged: stegoResult.bitsChanged,
        changedBitSample: stegoResult.changedBitSample,
        roundtripVerified: true,
      },
      visualization: {
        ...visualizationUrls,
        changedPixels: stegoResult.changedPixels,
        totalPixels: capacityAnalysis.width * capacityAnalysis.height,
        changedPixelPercent:
          (stegoResult.changedPixels /
            (capacityAnalysis.width * capacityAnalysis.height)) *
          100,
        changedBits: stegoResult.bitsChanged,
        bitsEmbedded: stegoResult.bitsEmbedded,
        payloadDensityPercent: capacityAnalysis.usagePercent,
      },
      networkAnalytics,
    });
  } catch (error) {
    response.status(502).json({ error: error.message });
  }
});

module.exports = router;
