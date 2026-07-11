const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const NONCE_LENGTH = 12;

function validateKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error("AES-GCM key must be a 32-byte Buffer");
  }
}

function encryptAesGcm(plaintext, key) {
  validateKey(key);
  const nonce = crypto.randomBytes(NONCE_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, nonce);
  const plaintextBuffer = Buffer.isBuffer(plaintext)
    ? plaintext
    : Buffer.from(String(plaintext), "utf8");
  const ciphertext = Buffer.concat([
    cipher.update(plaintextBuffer),
    cipher.final(),
  ]);

  return {
    ciphertext,
    nonce,
    authTag: cipher.getAuthTag(),
  };
}

function decryptAesGcm(ciphertext, key, nonce, authTag) {
  validateKey(key);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, nonce);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

module.exports = {
  decryptAesGcm,
  encryptAesGcm,
};
