const express = require("express");

const {
  getReceiverStatus,
  getReceiverPublicKey,
  simulateTamper,
  startReceiver,
  stopReceiver,
} = require("../tcp/tcpReceiver");

const router = express.Router();

router.get("/public-key", (_request, response) => {
  try {
    response.json({ publicKey: getReceiverPublicKey() });
  } catch (error) {
    response.status(409).json({ error: error.message });
  }
});

router.post("/start", async (request, response) => {
  const port = Number(request.body.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    response.status(400).json({ error: "Port must be between 1 and 65535" });
    return;
  }

  try {
    response.json(await startReceiver(port));
  } catch (error) {
    response.status(409).json({ error: error.message });
  }
});

router.post("/stop", async (_request, response) => {
  try {
    response.json(await stopReceiver());
  } catch (error) {
    response.status(500).json({ error: error.message });
  }
});

router.get("/status", (_request, response) => {
  response.json(getReceiverStatus());
});

router.post("/tamper/:transferId", async (request, response) => {
  try {
    response.json(await simulateTamper(request.params.transferId));
  } catch (error) {
    response
      .status(error.statusCode || 500)
      .json({ error: error.message });
  }
});

module.exports = router;
