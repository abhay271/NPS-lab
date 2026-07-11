import { formatBytes, formatTimestamp } from "../utils/format.js";

export default function ChunkLogTable({ chunkLogs }) {
  if (chunkLogs.length === 0) {
    return <p className="muted">No chunks sent yet.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Chunk</th>
            <th>Size</th>
            <th>Cumulative</th>
            <th>Status</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {chunkLogs.map((chunk) => (
            <tr key={`${chunk.transferId}-${chunk.chunkNo}`}>
              <td>{chunk.chunkNo}</td>
              <td>{formatBytes(chunk.size)}</td>
              <td>{formatBytes(chunk.cumulativeBytes)}</td>
              <td>
                <span className="status-badge completed">{chunk.status}</span>
              </td>
              <td>{formatTimestamp(chunk.timestamp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
