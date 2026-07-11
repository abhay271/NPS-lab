export default function SenderHashCard({ transferId, senderHash }) {
  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Integrity</p>
          <h2>Sender SHA-256</h2>
        </div>
        <span className={`status-badge ${senderHash ? "completed" : ""}`}>
          {senderHash ? "Calculated" : "Pending"}
        </span>
      </div>
      <dl className="hash-list">
        <div>
          <dt>Transfer</dt>
          <dd>{transferId || "Pending"}</dd>
        </div>
        <div>
          <dt>Stego PNG hash</dt>
          <dd className="hash-value">{senderHash || "Pending"}</dd>
        </div>
      </dl>
    </section>
  );
}
