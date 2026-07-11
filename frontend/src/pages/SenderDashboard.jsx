import { useEffect, useState } from "react";

import CapacityAnalysisCard from "../components/CapacityAnalysisCard.jsx";
import ChangedBitTable from "../components/ChangedBitTable.jsx";
import ChunkLogTable from "../components/ChunkLogTable.jsx";
import NetworkAnalyticsCard from "../components/NetworkAnalyticsCard.jsx";
import SenderHashCard from "../components/SenderHashCard.jsx";
import StegoVisualizationCard from "../components/StegoVisualizationCard.jsx";
import { sendStegoImage } from "../services/api.js";
import { formatBytes, isValidPort } from "../utils/format.js";

function errorMessage(error) {
  return error.response?.data?.error || error.message;
}

export default function SenderDashboard() {
  const [image, setImage] = useState(null);
  const [receiverHost, setReceiverHost] = useState("localhost");
  const [receiverPort, setReceiverPort] = useState("5001");
  const [chunkSize, setChunkSize] = useState("4096");
  const [message, setMessage] = useState("");
  const [chunkLogs, setChunkLogs] = useState([]);
  const [capacityAnalysis, setCapacityAnalysis] = useState(null);
  const [stegoAnalysis, setStegoAnalysis] = useState(null);
  const [senderHash, setSenderHash] = useState("");
  const [networkAnalytics, setNetworkAnalytics] = useState(null);
  const [visualization, setVisualization] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [transferId, setTransferId] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return undefined;
    }
    const nextPreviewUrl = URL.createObjectURL(image);
    setPreviewUrl(nextPreviewUrl);
    return () => URL.revokeObjectURL(nextPreviewUrl);
  }, [image]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setChunkLogs([]);
    setCapacityAnalysis(null);
    setStegoAnalysis(null);
    setSenderHash("");
    setNetworkAnalytics(null);
    setVisualization(null);
    setTransferId("");

    if (!image) {
      setError("Choose a PNG image first.");
      setStatus("error");
      return;
    }
    const isPng =
      image.type === "image/png" || image.name.toLowerCase().endsWith(".png");
    if (!isPng) {
      setError("Only PNG images are supported.");
      setStatus("error");
      return;
    }
    if (!message.trim()) {
      setError("Enter a non-empty secret message.");
      setStatus("error");
      return;
    }
    if (!receiverHost.trim()) {
      setError("Enter the receiver host.");
      setStatus("error");
      return;
    }
    if (!isValidPort(receiverPort)) {
      setError("Receiver port must be between 1 and 65535.");
      setStatus("error");
      return;
    }

    setStatus("sending");
    try {
      const result = await sendStegoImage({
        image,
        receiverHost,
        receiverPort,
        chunkSize,
        message,
      });
      setChunkLogs(result.chunkLogs);
      setCapacityAnalysis(result.capacityAnalysis);
      setStegoAnalysis(result.stegoAnalysis);
      setSenderHash(result.senderHash);
      setNetworkAnalytics(result.networkAnalytics);
      setVisualization(result.visualization);
      setTransferId(result.transferId);
      setStatus("sent");
    } catch (requestError) {
      setCapacityAnalysis(
        requestError.response?.data?.capacityAnalysis || null,
      );
      setError(errorMessage(requestError));
      setStatus("error");
    }
  };

  return (
    <div className="dashboard-grid">
      <section className="card">
        <p className="eyebrow">Sender</p>
        <h2>Send Stego PNG</h2>
        <form onSubmit={handleSubmit}>
          <label>
            PNG image
            <input
              accept="image/png,.png"
              onChange={(event) => setImage(event.target.files[0] || null)}
              type="file"
            />
          </label>
          {previewUrl && (
            <div className="cover-preview">
              <span>
                Cover image preview: {image.name} ({formatBytes(image.size)})
              </span>
              <img alt="Selected PNG cover" src={previewUrl} />
            </div>
          )}
          <label>
            Secret message
            <textarea
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Enter the message to encrypt"
              required
              rows="4"
              value={message}
            />
          </label>
          <div className="form-row">
            <label>
              Receiver host
              <input
                onChange={(event) => setReceiverHost(event.target.value)}
                required
                value={receiverHost}
              />
            </label>
            <label>
              Receiver port
              <input
                max="65535"
                min="1"
                onChange={(event) => setReceiverPort(event.target.value)}
                required
                type="number"
                value={receiverPort}
              />
            </label>
            <label>
              Chunk size (bytes)
              <select
                onChange={(event) => setChunkSize(event.target.value)}
                value={chunkSize}
              >
                <option value="1024">1 KB</option>
                <option value="4096">4 KB</option>
                <option value="8192">8 KB</option>
                <option value="16384">16 KB</option>
              </select>
            </label>
          </div>
          <button disabled={status === "sending"} type="submit">
            {status === "sending" ? "Running pipeline..." : "Encrypt, Embed & Send"}
          </button>
        </form>
        {error && <p className="message error">{error}</p>}
        {status === "sending" && (
          <p className="message">Encrypting, embedding, hashing, and sending...</p>
        )}
        {status === "sent" && (
          <p className="message success">
            Stego transfer {transferId} was written to the TCP socket.
          </p>
        )}
      </section>

      <CapacityAnalysisCard analysis={capacityAnalysis} />

      <StegoVisualizationCard visualization={visualization} />

      <ChangedBitTable analysis={stegoAnalysis} />

      <SenderHashCard senderHash={senderHash} transferId={transferId} />

      <section className="card">
        <h2>Chunk Log</h2>
        <ChunkLogTable chunkLogs={chunkLogs} />
      </section>

      <NetworkAnalyticsCard
        activeSenders={status === "sending" ? 1 : 0}
        completedTransfers={status === "sent" ? 1 : 0}
        failedTransfers={status === "error" ? 1 : 0}
        transfer={networkAnalytics}
      />
    </div>
  );
}
