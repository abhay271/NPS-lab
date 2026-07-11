const transfers = new Map();

function calculateMetrics(transfer, now = Date.now()) {
  const fileSize = Number(transfer.fileSize) || 0;
  const chunkSize = Number(transfer.chunkSize) || 0;
  const receivedBytes = Number(transfer.receivedBytes) || 0;
  const startedAtMs = transfer.startedAt
    ? new Date(transfer.startedAt).getTime()
    : now;
  const endedAtMs = transfer.endedAt
    ? new Date(transfer.endedAt).getTime()
    : now;
  const durationSec = Math.max(0, (endedAtMs - startedAtMs) / 1000);

  return {
    fileSize,
    chunkSize,
    totalChunks:
      Number(transfer.totalChunks) ||
      (chunkSize > 0 ? Math.ceil(fileSize / chunkSize) : 0),
    receivedChunks: transfer.chunks?.length || 0,
    durationSec,
    throughputKBps:
      durationSec > 0 ? fileSize / 1024 / durationSec : 0,
    progressPercent:
      fileSize > 0 ? Math.min(100, (receivedBytes / fileSize) * 100) : 0,
  };
}

function withMetrics(transfer) {
  return transfer ? { ...transfer, ...calculateMetrics(transfer) } : null;
}

function addTransfer(transfer) {
  if (transfers.has(transfer.transferId)) {
    throw new Error(`Transfer ${transfer.transferId} already exists`);
  }

  const storedTransfer = {
    senderHash: null,
    receiverHash: null,
    hashVerified: null,
    senderPublicKey: null,
    senderSharedKeyHash: null,
    receiverSharedKeyHash: null,
    sharedKeyVerified: null,
    nonce: null,
    authTag: null,
    ciphertextLength: null,
    payloadExtracted: null,
    recoveredPlaintext: null,
    aesGcmVerified: null,
    receivedImageUrl: null,
    tamperResult: null,
    ...transfer,
  };
  transfers.set(storedTransfer.transferId, storedTransfer);
  return withMetrics(storedTransfer);
}

function updateTransfer(transferId, updates) {
  const transfer = transfers.get(transferId);
  if (!transfer) {
    return null;
  }

  Object.assign(transfer, updates);
  return withMetrics(transfer);
}

function appendChunkLog(transferId, chunkLog) {
  const transfer = transfers.get(transferId);
  if (!transfer) {
    return null;
  }

  transfer.chunks.push(chunkLog);
  return chunkLog;
}

function getTransfer(transferId) {
  return withMetrics(transfers.get(transferId));
}

function getTransfers() {
  return Array.from(transfers.values()).sort(
    (left, right) => new Date(right.startedAt) - new Date(left.startedAt),
  ).map(withMetrics);
}

function removeTransfer(transferId) {
  return transfers.delete(transferId);
}

function getActiveSenderCount() {
  return getTransfers().filter((transfer) => transfer.status === "receiving")
    .length;
}

function getCompletedTransferCount() {
  return getTransfers().filter((transfer) => transfer.status === "completed")
    .length;
}

function getFailedTransferCount() {
  return getTransfers().filter((transfer) => transfer.status === "failed")
    .length;
}

function clearTransfers() {
  transfers.clear();
}

module.exports = {
  addTransfer,
  appendChunkLog,
  clearTransfers,
  getActiveSenderCount,
  getCompletedTransferCount,
  getFailedTransferCount,
  getTransfer,
  getTransfers,
  removeTransfer,
  updateTransfer,
};
