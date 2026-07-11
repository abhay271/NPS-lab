import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

export async function getHealth() {
  const response = await api.get("/health");
  return response.data;
}

export async function sendStegoImage({
  image,
  receiverHost,
  receiverPort,
  chunkSize,
  message,
}) {
  const formData = new FormData();
  formData.append("coverImage", image);
  formData.append("receiverHost", receiverHost);
  formData.append("receiverPort", receiverPort);
  formData.append("chunkSize", chunkSize);
  formData.append("message", message);

  const response = await api.post("/sender/send", formData);
  return response.data;
}

export async function startReceiver(port) {
  const response = await api.post("/receiver/start", { port });
  return response.data;
}

export async function stopReceiver() {
  const response = await api.post("/receiver/stop");
  return response.data;
}

export async function getReceiverStatus() {
  const response = await api.get("/receiver/status");
  return response.data;
}

export async function simulateTamper(transferId) {
  const response = await api.post(`/receiver/tamper/${transferId}`);
  return response.data;
}
