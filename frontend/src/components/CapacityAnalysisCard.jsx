import { formatBytes } from "../utils/format.js";

export default function CapacityAnalysisCard({ analysis }) {
  if (!analysis) {
    return (
      <section className="card">
        <h2>Steganography Capacity</h2>
        <p className="muted">
          Submit a PNG and message to calculate embedding capacity.
        </p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">1-bit RGB LSB</p>
          <h2>Steganography Capacity</h2>
        </div>
        <span
          className={`status-badge ${
            analysis.canEmbed ? "completed" : "failed"
          }`}
        >
          {analysis.canEmbed ? "Fits" : "Too large"}
        </span>
      </div>
      <div className="capacity-grid">
        <div>
          <span>Resolution</span>
          <strong>
            {analysis.width} x {analysis.height}
          </strong>
        </div>
        <div>
          <span>Maximum capacity</span>
          <strong>{formatBytes(analysis.capacityBytes)}</strong>
        </div>
        <div>
          <span>Payload size</span>
          <strong>{formatBytes(analysis.payloadBytes)}</strong>
        </div>
        <div>
          <span>Capacity used</span>
          <strong>{analysis.usagePercent.toFixed(2)}%</strong>
        </div>
        <div>
          <span>Risk level</span>
          <strong className={`risk-${analysis.riskLevel.toLowerCase()}`}>
            {analysis.riskLevel}
          </strong>
        </div>
      </div>
      {!analysis.canEmbed && (
        <p className="message error">
          The encrypted payload cannot fit in this PNG.
        </p>
      )}
    </section>
  );
}
