export default function MultiClientTable({
  transfers,
  selectedTransferId,
  onSelect,
}) {
  if (transfers.length === 0) {
    return <p className="muted">No transfers received yet.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Transfer ID</th>
            <th>Sender IP</th>
            <th>File Size</th>
            <th>Started</th>
            <th>Progress</th>
            <th>Hash Status</th>
            <th>Key Exchange</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {transfers.map((transfer) => {
            const progress = transfer.progressPercent || 0;
            return (
              <tr
                className={
                  transfer.transferId === selectedTransferId
                    ? "selected-row"
                    : ""
                }
                key={transfer.transferId}
              >
                <td>
                  <button
                    className="table-link"
                    onClick={() => onSelect(transfer.transferId)}
                    type="button"
                  >
                    {transfer.transferId}
                  </button>
                </td>
                <td>
                  {transfer.senderIp}:{transfer.senderPort}
                </td>
                <td>{formatBytes(transfer.fileSize)}</td>
                <td>{formatTimestamp(transfer.startedAt)}</td>
                <td>
                  <div className="progress-cell">
                    <div
                      aria-label={`${progress.toFixed(1)}% received`}
                      className="progress-track"
                    >
                      <span style={{ width: `${progress}%` }} />
                    </div>
                    <span>{progress.toFixed(1)}%</span>
                  </div>
                </td>
                <td>
                  {transfer.hashVerified === null ? (
                    "Pending"
                  ) : (
                    <span
                      className={`status-badge ${
                        transfer.hashVerified ? "completed" : "failed"
                      }`}
                    >
                      {transfer.hashVerified ? "Verified" : "Failed"}
                    </span>
                  )}
                </td>
                <td>
                  {transfer.sharedKeyVerified === null ? (
                    "Pending"
                  ) : (
                    <span
                      className={`status-badge ${
                        transfer.sharedKeyVerified ? "completed" : "failed"
                      }`}
                    >
                      {transfer.sharedKeyVerified ? "Matched" : "Mismatch"}
                    </span>
                  )}
                </td>
                <td>
                  <span className={`status-badge ${transfer.status}`}>
                    {transfer.status}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
import { formatBytes, formatTimestamp } from "../utils/format.js";
