import { formatBytes } from "../utils/format.js";

function formatNumber(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "-";
}

export default function NetworkAnalyticsCard({
  transfer,
  activeSenders,
  completedTransfers,
  failedTransfers,
}) {
  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Network</p>
          <h2>Transfer Analytics</h2>
        </div>
        <span className="status-badge">
          {transfer ? transfer.transferId : "No transfer"}
        </span>
      </div>

      <div className="metric-grid">
        <div>
          <span>Active senders</span>
          <strong>{activeSenders}</strong>
        </div>
        <div>
          <span>Completed transfers</span>
          <strong>{completedTransfers}</strong>
        </div>
        <div>
          <span>Failed transfers</span>
          <strong>{failedTransfers}</strong>
        </div>
      </div>

      {transfer ? (
        <div className="table-wrap analytics-table">
          <table>
            <tbody>
              <tr>
                <th>File size</th>
                <td>{formatBytes(transfer.fileSize)}</td>
              </tr>
              <tr>
                <th>Chunk size</th>
                <td>{formatBytes(transfer.chunkSize)}</td>
              </tr>
              <tr>
                <th>Total chunks</th>
                <td>{transfer.totalChunks}</td>
              </tr>
              <tr>
                <th>Received chunks</th>
                <td>{transfer.receivedChunks}</td>
              </tr>
              <tr>
                <th>Progress</th>
                <td>{formatNumber(transfer.progressPercent, 1)}%</td>
              </tr>
              <tr>
                <th>Transfer time</th>
                <td>{formatNumber(transfer.durationSec, 3)} s</td>
              </tr>
              <tr>
                <th>Throughput</th>
                <td>{formatNumber(transfer.throughputKBps)} KB/s</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted analytics-empty">
          Start a transfer to populate network metrics.
        </p>
      )}
    </section>
  );
}
