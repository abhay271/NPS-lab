const net = require("net");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs/promises");

const { decryptAesGcm } = require("../crypto/aes");
const { deriveSharedKey, generateKeyPair } = require("../crypto/ecdh");
const { sha256 } = require("../crypto/hash");
const { extractPayloadFromPng } = require("../stego/lsb");
const {
  addTransfer,
  appendChunkLog,
  getActiveSenderCount,
  getCompletedTransferCount,
  getFailedTransferCount,
  getTransfer,
  getTransfers,
  updateTransfer,
} = require("../store/transferStore");
const { isPng, saveOutputPng } = require("../utils/fileUtils");
const { tamperPngRgbLsbs } = require("../utils/tamper");
const { TransferFrameParser } = require("./framing");

const outputDirectory = path.resolve(__dirname, "../../outputs");

let tcpServer = null;
let listenPort = null;
let io = null;
let receiverKeyPair = null;
const activeSockets = new Set();

function setSocketServer(socketServer) {
  io = socketServer;
}

function normalizeIp(address) {
  return address?.replace(/^::ffff:/, "") || "unknown";
}

function getReceiverPublicKey() {
  if (!tcpServer || !receiverKeyPair) {
    throw new Error("TCP receiver is not running");
  }
  return receiverKeyPair.publicKey;
}

async function simulateTamper(transferId) {
  const transfer = getTransfer(transferId);
  if (!transfer) {
    const error = new Error("Transfer not found");
    error.statusCode = 404;
    throw error;
  }
  if (transfer.status !== "completed" || !transfer.outputFileName) {
    const error = new Error("Only completed transfers can be tampered");
    error.statusCode = 409;
    throw error;
  }
  if (!receiverKeyPair) {
    const error = new Error("Receiver key pair is unavailable");
    error.statusCode = 409;
    throw error;
  }

  const outputPath = path.join(outputDirectory, transfer.outputFileName);
  const originalBuffer = await fs.readFile(outputPath);
  const { tamperedPngBuffer, flippedBits } = tamperPngRgbLsbs(originalBuffer);
  const tamperedHash = sha256(tamperedPngBuffer);
  const sharedKey = deriveSharedKey(
    receiverKeyPair.privateKey,
    transfer.senderPublicKey,
  );

  let aesGcmVerified = false;
  try {
    const tamperedCiphertext = extractPayloadFromPng(tamperedPngBuffer);
    decryptAesGcm(
      tamperedCiphertext,
      sharedKey,
      Buffer.from(transfer.nonce, "base64"),
      Buffer.from(transfer.authTag, "base64"),
    );
    aesGcmVerified = true;
  } catch {
    aesGcmVerified = false;
  }

  const result = {
    transferId,
    senderHash: transfer.senderHash,
    tamperedHash,
    sha256Verified: tamperedHash === transfer.senderHash,
    aesGcmVerified,
    messageRecovery: aesGcmVerified ? "Recovered" : "Blocked",
    flippedBits,
  };
  updateTransfer(transferId, { tamperResult: result });
  return result;
}

function handleConnection(socket) {
  activeSockets.add(socket);
  const state = {
    transferId: null,
    socketId: crypto.randomUUID(),
    socket,
    senderIp: normalizeIp(socket.remoteAddress),
    senderPort: socket.remotePort,
    metadata: null,
    expectedImageSize: null,
    receivedBytes: 0,
    imageChunks: [],
    chunkLogs: [],
    startedAt: new Date().toISOString(),
    endedAt: null,
    status: "connected",
    sharedKey: null,
    completed: false,
    failed: false,
  };

  const failTransfer = (error) => {
    if (state.failed || state.completed) {
      return;
    }
    state.failed = true;
    state.status = "failed";
    state.endedAt = new Date().toISOString();
    if (state.transferId) {
      const failedTransfer = updateTransfer(state.transferId, {
        status: "failed",
        endedAt: state.endedAt,
        error: error.message,
      });
      io?.emit("transfer:failed", failedTransfer);
    }
    socket.destroy();
  };

  const parser = new TransferFrameParser({
    onMetadata(metadata) {
      if (!metadata.transferId || !metadata.fileName || !metadata.chunkSize) {
        throw new Error("Required transfer metadata is missing");
      }

      state.metadata = metadata;
      if (!metadata.senderPublicKey) {
        throw new Error("Sender public key is missing");
      }
      if (!receiverKeyPair) {
        throw new Error("Receiver key pair is unavailable");
      }
      state.sharedKey = deriveSharedKey(
        receiverKeyPair.privateKey,
        metadata.senderPublicKey,
      );
      const receiverSharedKeyHash = sha256(state.sharedKey);
      const sharedKeyVerified =
        Boolean(metadata.sharedKeyHash) &&
        receiverSharedKeyHash === metadata.sharedKeyHash;
      console.log(
        `ECDH shared key ${sharedKeyVerified ? "verified" : "mismatch"} for ${metadata.transferId}: ${receiverSharedKeyHash}`,
      );
      state.status = "receiving";
      const transfer = addTransfer({
        transferId: metadata.transferId,
        socketId: state.socketId,
        fileName: metadata.fileName,
        fileSize: metadata.fileSize,
        chunkSize: metadata.chunkSize,
        receivedBytes: 0,
        totalChunks: Math.ceil(metadata.fileSize / metadata.chunkSize),
        chunks: [],
        status: "receiving",
        senderIp: state.senderIp,
        senderPort: state.senderPort,
        startedAt: state.startedAt,
        endedAt: null,
        outputFileName: null,
        senderHash: metadata.senderHash || null,
        receiverHash: null,
        hashVerified: null,
        senderPublicKey: metadata.senderPublicKey,
        senderSharedKeyHash: metadata.sharedKeyHash || null,
        receiverSharedKeyHash,
        sharedKeyVerified,
        nonce: metadata.nonce || null,
        authTag: metadata.authTag || null,
        ciphertextLength: metadata.payloadLength ?? null,
        recoveredPlaintext: null,
        aesGcmVerified: null,
        error: null,
      });
      state.transferId = metadata.transferId;
      io?.emit("transfer:new", transfer);
    },
    onImageLength(imageLength) {
      if (imageLength !== state.metadata.fileSize) {
        throw new Error("Image length does not match metadata");
      }
      state.expectedImageSize = imageLength;
    },
    onChunk(chunkNo, chunk, cumulativeBytes) {
      state.imageChunks.push(chunk);
      state.receivedBytes = cumulativeBytes;
      const chunkLog = {
        transferId: state.metadata.transferId,
        chunkNo,
        size: chunk.length,
        cumulativeBytes,
        timestamp: new Date().toISOString(),
        status: "received",
      };
      state.chunkLogs.push(chunkLog);
      appendChunkLog(state.metadata.transferId, chunkLog);
      const updatedTransfer = updateTransfer(state.metadata.transferId, {
        receivedBytes: cumulativeBytes,
      });
      io?.emit("chunk:received", chunkLog);
      io?.emit("transfer:progress", updatedTransfer);
    },
    async onComplete() {
      try {
        const imageBuffer = Buffer.concat(state.imageChunks);
        if (
          imageBuffer.length !== state.expectedImageSize ||
          !isPng(imageBuffer)
        ) {
          throw new Error("Received file is not a valid PNG");
        }

        const receiverHash = sha256(imageBuffer);
        const hashVerified =
          Boolean(state.metadata.senderHash) &&
          receiverHash === state.metadata.senderHash;
        const { outputFileName } = await saveOutputPng(
          outputDirectory,
          state.metadata.transferId,
          state.metadata.fileName,
          imageBuffer,
        );
        updateTransfer(state.metadata.transferId, {
          receivedBytes: imageBuffer.length,
          outputFileName,
          receivedImageUrl: `/outputs/${encodeURIComponent(outputFileName)}`,
          senderHash: state.metadata.senderHash || null,
          receiverHash,
          hashVerified,
        });
        const ciphertextInMetadata = Boolean(state.metadata.ciphertext);
        if (!state.metadata.nonce || !state.metadata.authTag) {
          throw new Error("AES-GCM metadata is incomplete");
        }
        const ciphertext = ciphertextInMetadata
          ? Buffer.from(state.metadata.ciphertext, "base64")
          : extractPayloadFromPng(imageBuffer);
        if (
          state.metadata.payloadLength !== null &&
          state.metadata.payloadLength !== undefined &&
          ciphertext.length !== state.metadata.payloadLength
        ) {
          throw new Error("Extracted payload length does not match metadata");
        }
        updateTransfer(state.metadata.transferId, {
          ciphertextLength: ciphertext.length,
          payloadExtracted: !ciphertextInMetadata,
        });
        let recoveredPlaintext;
        try {
          recoveredPlaintext = decryptAesGcm(
            ciphertext,
            state.sharedKey,
            Buffer.from(state.metadata.nonce, "base64"),
            Buffer.from(state.metadata.authTag, "base64"),
          ).toString("utf8");
        } catch {
          updateTransfer(state.metadata.transferId, {
            aesGcmVerified: false,
          });
          throw new Error("AES-GCM authentication failed");
        }
        state.completed = true;
        state.status = "completed";
        state.endedAt = new Date().toISOString();
        const completedTransfer = updateTransfer(state.metadata.transferId, {
          status: "completed",
          endedAt: state.endedAt,
          recoveredPlaintext,
          aesGcmVerified: true,
          payloadExtracted: !ciphertextInMetadata,
        });
        io?.emit("transfer:completed", completedTransfer);
      } catch (error) {
        failTransfer(error);
      }
    },
  });

  socket.on("data", (data) => {
    try {
      parser.push(data);
    } catch (error) {
      failTransfer(error);
    }
  });

  socket.on("end", () => {
    try {
      parser.finish();
    } catch (error) {
      failTransfer(error);
    }
  });

  socket.on("error", failTransfer);
  socket.on("close", () => {
    activeSockets.delete(socket);
  });
}

function startReceiver(port) {
  if (tcpServer) {
    return Promise.reject(new Error("TCP receiver is already running"));
  }

  return new Promise((resolve, reject) => {
    const keyPair = generateKeyPair();
    const server = net.createServer(handleConnection);
    const handleStartupError = (error) => {
      server.close();
      reject(error);
    };

    server.once("error", handleStartupError);
    server.listen(port, () => {
      server.off("error", handleStartupError);
      server.on("error", (error) => {
        console.error("TCP receiver error:", error);
      });
      tcpServer = server;
      listenPort = port;
      receiverKeyPair = keyPair;
      resolve(getReceiverStatus());
    });
  });
}

function stopReceiver() {
  if (!tcpServer) {
    return Promise.resolve(getReceiverStatus());
  }

  return new Promise((resolve, reject) => {
    const server = tcpServer;
    for (const socket of activeSockets) {
      socket.destroy(new Error("TCP receiver stopped"));
    }
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      tcpServer = null;
      listenPort = null;
      receiverKeyPair = null;
      resolve(getReceiverStatus());
    });
  });
}

function getReceiverStatus() {
  return {
    running: Boolean(tcpServer),
    port: listenPort,
    transfers: getTransfers(),
    activeSenders: getActiveSenderCount(),
    completedTransfers: getCompletedTransferCount(),
    failedTransfers: getFailedTransferCount(),
    publicKey: receiverKeyPair?.publicKey || null,
  };
}

module.exports = {
  getReceiverPublicKey,
  getReceiverStatus,
  setSocketServer,
  simulateTamper,
  startReceiver,
  stopReceiver,
};
