const crypto = require("crypto");

function createTransferId() {
  return `T-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

module.exports = { createTransferId };
