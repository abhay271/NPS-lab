export default function HashVerificationCard({ transfer }) {
  if (!transfer) {
    return (
      <section className="card">
        <h2>SHA-256 Verification</h2>
        <p className="muted">Complete a transfer to compare its hashes.</p>
      </section>
    );
  }

  const verificationLabel =
    transfer.hashVerified === null
      ? "Pending"
      : transfer.hashVerified
        ? "Verified"
        : "Failed";

  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Integrity</p>
          <h2>SHA-256 Verification</h2>
        </div>
        <span
          className={`status-badge ${
            transfer.hashVerified ? "completed" : transfer.hashVerified === false ? "failed" : ""
          }`}
        >
          {verificationLabel}
        </span>
      </div>
      <dl className="hash-list">
        <div>
          <dt>Transfer</dt>
          <dd>{transfer.transferId}</dd>
        </div>
        <div>
          <dt>Sender hash</dt>
          <dd className="hash-value">{transfer.senderHash || "Pending"}</dd>
        </div>
        <div>
          <dt>Receiver hash</dt>
          <dd className="hash-value">{transfer.receiverHash || "Pending"}</dd>
        </div>
      </dl>
    </section>
  );
}
