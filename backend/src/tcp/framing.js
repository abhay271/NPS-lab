const MAX_METADATA_LENGTH = 1024 * 1024;
const MAX_IMAGE_LENGTH = 1024 * 1024 * 1024;
const MAX_CHUNK_LENGTH = 16 * 1024 * 1024;

function uint32Buffer(value) {
  const buffer = Buffer.allocUnsafe(4);
  buffer.writeUInt32BE(value, 0);
  return buffer;
}

function encodeTransferHeader(metadata, imageLength) {
  const metadataBuffer = Buffer.from(JSON.stringify(metadata), "utf8");
  return Buffer.concat([
    uint32Buffer(metadataBuffer.length),
    metadataBuffer,
    uint32Buffer(imageLength),
  ]);
}

function encodeChunkFrame(chunkNo, chunk) {
  return Buffer.concat([
    uint32Buffer(chunkNo),
    uint32Buffer(chunk.length),
    chunk,
  ]);
}

class TransferFrameParser {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.buffer = Buffer.alloc(0);
    this.stage = "metadataLength";
    this.metadataLength = 0;
    this.imageLength = 0;
    this.receivedBytes = 0;
    this.expectedChunkNo = 1;
    this.currentChunkNo = 0;
    this.currentChunkLength = 0;
  }

  push(data) {
    if (!Buffer.isBuffer(data) || data.length === 0) {
      return;
    }

    this.buffer = Buffer.concat([this.buffer, data]);
    this.parse();
  }

  finish() {
    if (this.stage !== "complete") {
      throw new Error("TCP connection ended before the transfer completed");
    }
  }

  take(length) {
    const value = this.buffer.subarray(0, length);
    this.buffer = this.buffer.subarray(length);
    return value;
  }

  parse() {
    let madeProgress = true;

    while (madeProgress) {
      madeProgress = false;

      if (this.stage === "metadataLength" && this.buffer.length >= 4) {
        this.metadataLength = this.take(4).readUInt32BE(0);
        if (
          this.metadataLength === 0 ||
          this.metadataLength > MAX_METADATA_LENGTH
        ) {
          throw new Error("Invalid metadata length");
        }
        this.stage = "metadata";
        madeProgress = true;
      }

      if (
        this.stage === "metadata" &&
        this.buffer.length >= this.metadataLength
      ) {
        const metadataJson = this.take(this.metadataLength).toString("utf8");
        let metadata;
        try {
          metadata = JSON.parse(metadataJson);
        } catch {
          throw new Error("Invalid metadata JSON");
        }
        this.handlers.onMetadata?.(metadata);
        this.stage = "imageLength";
        madeProgress = true;
      }

      if (this.stage === "imageLength" && this.buffer.length >= 4) {
        this.imageLength = this.take(4).readUInt32BE(0);
        if (this.imageLength === 0 || this.imageLength > MAX_IMAGE_LENGTH) {
          throw new Error("Invalid image length");
        }
        this.handlers.onImageLength?.(this.imageLength);
        this.stage = "chunkHeader";
        madeProgress = true;
      }

      if (this.stage === "chunkHeader" && this.buffer.length >= 8) {
        this.currentChunkNo = this.take(4).readUInt32BE(0);
        this.currentChunkLength = this.take(4).readUInt32BE(0);
        const remainingBytes = this.imageLength - this.receivedBytes;
        if (this.currentChunkNo !== this.expectedChunkNo) {
          throw new Error("Unexpected chunk number");
        }
        if (
          this.currentChunkLength === 0 ||
          this.currentChunkLength > MAX_CHUNK_LENGTH ||
          this.currentChunkLength > remainingBytes
        ) {
          throw new Error("Invalid chunk length");
        }
        this.stage = "chunk";
        madeProgress = true;
      }

      if (
        this.stage === "chunk" &&
        this.buffer.length >= this.currentChunkLength
      ) {
        const chunk = this.take(this.currentChunkLength);
        this.receivedBytes += chunk.length;
        this.expectedChunkNo += 1;
        this.handlers.onChunk?.(this.currentChunkNo, chunk, this.receivedBytes);
        this.stage =
          this.receivedBytes === this.imageLength ? "complete" : "chunkHeader";
        if (this.stage === "complete") {
          if (this.buffer.length > 0) {
            throw new Error("Unexpected data after completed transfer");
          }
          this.handlers.onComplete?.();
        }
        madeProgress = true;
      }
    }
  }
}

module.exports = {
  TransferFrameParser,
  encodeChunkFrame,
  encodeTransferHeader,
};
