const net = require("net");

const { sha256 } = require("../crypto/hash");
const { encodeChunkFrame, encodeTransferHeader } = require("./framing");

function writeBuffer(socket, buffer) {
  return new Promise((resolve, reject) => {
    const handleError = (error) => {
      socket.off("error", handleError);
      reject(error);
    };

    socket.once("error", handleError);
    socket.write(buffer, () => {
      socket.off("error", handleError);
      resolve();
    });
  });
}

function connect(socket, receiverPort, receiverHost) {
  return new Promise((resolve, reject) => {
    const handleError = (error) => {
      socket.off("connect", handleConnect);
      reject(error);
    };
    const handleConnect = () => {
      socket.off("error", handleError);
      resolve();
    };

    socket.once("error", handleError);
    socket.once("connect", handleConnect);
    socket.connect(receiverPort, receiverHost);
  });
}

async function sendRawPng({
  imageBuffer,
  metadata,
  receiverHost,
  receiverPort,
  chunkSize,
}) {
  const socket = new net.Socket();
  const chunkLogs = [];

  try {
    const imageHash = sha256(imageBuffer);
    if (metadata.senderHash && metadata.senderHash !== imageHash) {
      throw new Error("Sender hash does not match image bytes");
    }
    metadata.senderHash = imageHash;
    await connect(socket, receiverPort, receiverHost);
    await writeBuffer(
      socket,
      encodeTransferHeader(metadata, imageBuffer.length),
    );

    let cumulativeBytes = 0;
    let chunkNo = 0;

    for (let offset = 0; offset < imageBuffer.length; offset += chunkSize) {
      chunkNo += 1;
      const chunk = imageBuffer.subarray(
        offset,
        Math.min(offset + chunkSize, imageBuffer.length),
      );
      await writeBuffer(socket, encodeChunkFrame(chunkNo, chunk));
      cumulativeBytes += chunk.length;
      chunkLogs.push({
        transferId: metadata.transferId,
        chunkNo,
        size: chunk.length,
        cumulativeBytes,
        timestamp: new Date().toISOString(),
        status: "sent",
      });
    }

    await new Promise((resolve) => socket.end(resolve));
    return chunkLogs;
  } catch (error) {
    socket.destroy();
    throw error;
  }
}

module.exports = { sendRawPng };
