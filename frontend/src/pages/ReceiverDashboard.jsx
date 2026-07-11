import { useCallback, useEffect, useState } from "react";

import EncryptedMessageCard from "../components/EncryptedMessageCard.jsx";
import HashVerificationCard from "../components/HashVerificationCard.jsx";
import MultiClientTable from "../components/MultiClientTable.jsx";
import NetworkAnalyticsCard from "../components/NetworkAnalyticsCard.jsx";
import ReceivedImageCard from "../components/ReceivedImageCard.jsx";
import TamperDetectionCard from "../components/TamperDetectionCard.jsx";
import {
  getReceiverStatus,
  simulateTamper,
  startReceiver,
  stopReceiver,
} from "../services/api.js";
import { socket } from "../services/socket.js";
import { isValidPort } from "../utils/format.js";

function errorMessage(error) {
  return error.response?.data?.error || error.message;
}

export default function ReceiverDashboard() {
  const [port, setPort] = useState("5001");
  const [receiver, setReceiver] = useState({
    running: false,
    port: null,
    transfers: [],
    activeSenders: 0,
    completedTransfers: 0,
    failedTransfers: 0,
    publicKey: null,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedTransferId, setSelectedTransferId] = useState("");
  const [tamperResult, setTamperResult] = useState(null);
  const [tamperError, setTamperError] = useState("");
  const [tamperLoading, setTamperLoading] = useState(false);
  const selectedTransfer =
    receiver.transfers.find(
      (transfer) => transfer.transferId === selectedTransferId,
    ) ||
    receiver.transfers[0] ||
    null;

  useEffect(() => {
    if (!selectedTransferId && receiver.transfers[0]) {
      setSelectedTransferId(receiver.transfers[0].transferId);
    }
  }, [receiver.transfers, selectedTransferId]);

  useEffect(() => {
    setTamperResult(selectedTransfer?.tamperResult || null);
    setTamperError("");
  }, [selectedTransfer?.transferId, selectedTransfer?.tamperResult]);

  const refreshStatus = useCallback(async () => {
    try {
      setReceiver(await getReceiverStatus());
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }, []);

  useEffect(() => {
    refreshStatus();
    const timer = window.setInterval(refreshStatus, 1500);
    socket.on("transfer:new", refreshStatus);
    socket.on("transfer:progress", refreshStatus);
    socket.on("chunk:received", refreshStatus);
    socket.on("transfer:completed", refreshStatus);
    socket.on("transfer:failed", refreshStatus);

    return () => {
      window.clearInterval(timer);
      socket.off("transfer:new", refreshStatus);
      socket.off("transfer:progress", refreshStatus);
      socket.off("chunk:received", refreshStatus);
      socket.off("transfer:completed", refreshStatus);
      socket.off("transfer:failed", refreshStatus);
    };
  }, [refreshStatus]);

  const handleStart = async () => {
    if (!isValidPort(port)) {
      setError("TCP port must be between 1 and 65535.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      setReceiver(await startReceiver(port));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setBusy(true);
    setError("");
    try {
      setReceiver(await stopReceiver());
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const handleTamper = async () => {
    if (!selectedTransfer) {
      return;
    }
    setTamperLoading(true);
    setTamperError("");
    try {
      const result = await simulateTamper(selectedTransfer.transferId);
      setTamperResult(result);
      await refreshStatus();
    } catch (requestError) {
      setTamperError(errorMessage(requestError));
    } finally {
      setTamperLoading(false);
    }
  };

  return (
    <div className="dashboard-grid">
      <section className="card">
        <p className="eyebrow">Receiver</p>
        <h2>TCP Receiver</h2>
        <div className="receiver-controls">
          <label>
            TCP port
            <input
              disabled={receiver.running}
              max="65535"
              min="1"
              onChange={(event) => setPort(event.target.value)}
              type="number"
              value={receiver.running ? receiver.port : port}
            />
          </label>
          <button disabled={busy || receiver.running} onClick={handleStart}>
            Start receiver
          </button>
          <button
            className="secondary"
            disabled={busy || !receiver.running}
            onClick={handleStop}
          >
            Stop receiver
          </button>
        </div>
        <p className="message">
          Status:{" "}
          <strong>
            {receiver.running ? `listening on ${receiver.port}` : "stopped"}
          </strong>
        </p>
        <div className="receiver-summary">
          <span>Active senders: {receiver.activeSenders}</span>
          <span>Completed: {receiver.completedTransfers}</span>
          <span>Failed: {receiver.failedTransfers}</span>
        </div>
        {receiver.publicKey && (
          <div className="public-key-preview">
            <span>Receiver public key</span>
            <code>{receiver.publicKey}</code>
          </div>
        )}
        {error && <p className="message error">{error}</p>}
      </section>

      <section className="card">
        <h2>Multi-Client Transfers</h2>
        <MultiClientTable
          onSelect={setSelectedTransferId}
          selectedTransferId={selectedTransfer?.transferId}
          transfers={receiver.transfers}
        />
      </section>

      <HashVerificationCard transfer={selectedTransfer} />

      <ReceivedImageCard transfer={selectedTransfer} />

      <EncryptedMessageCard transfer={selectedTransfer} />

      <NetworkAnalyticsCard
        activeSenders={receiver.activeSenders}
        completedTransfers={receiver.completedTransfers}
        failedTransfers={receiver.failedTransfers}
        transfer={selectedTransfer}
      />

      <TamperDetectionCard
        error={tamperError}
        loading={tamperLoading}
        onSimulate={handleTamper}
        result={tamperResult}
        transfer={selectedTransfer}
      />
    </div>
  );
}
