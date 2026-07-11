const crypto = require("crypto");

const CURVE = "prime256v1";

function generateKeyPair() {
  const ecdh = crypto.createECDH(CURVE);
  const publicKey = ecdh.generateKeys();

  return {
    publicKey: publicKey.toString("base64"),
    privateKey: ecdh.getPrivateKey().toString("base64"),
  };
}

function deriveSharedKey(privateKeyBase64, otherPublicKeyBase64) {
  const ecdh = crypto.createECDH(CURVE);
  ecdh.setPrivateKey(Buffer.from(privateKeyBase64, "base64"));
  return ecdh.computeSecret(Buffer.from(otherPublicKeyBase64, "base64"));
}

module.exports = {
  deriveSharedKey,
  generateKeyPair,
};
