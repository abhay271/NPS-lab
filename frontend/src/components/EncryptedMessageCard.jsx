export default function EncryptedMessageCard({ transfer }) {
  if (!transfer) {
    return (
      <section className="card">
        <h2>Encrypted Message</h2>
        <p className="muted">Complete a transfer to recover its message.</p>
      </section>
    );
  }

  const verified = transfer.aesGcmVerified;
  const label = verified === null ? "Pending" : verified ? "Authenticated" : "Failed";

  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">AES-256-GCM</p>
          <h2>Recovered Message</h2>
        </div>
        <span
          className={`status-badge ${
            verified ? "completed" : verified === false ? "failed" : ""
          }`}
        >
          {label}
        </span>
      </div>
      <dl className="hash-list">
        <div>
          <dt>Ciphertext length</dt>
          <dd>{transfer.ciphertextLength ?? "Pending"} bytes</dd>
        </div>
        <div>
          <dt>Ciphertext source</dt>
          <dd>
            {transfer.payloadExtracted === null
              ? "Pending"
              : transfer.payloadExtracted
                ? "Extracted from PNG LSBs"
                : "Legacy metadata"}
          </dd>
        </div>
        <div>
          <dt>Nonce</dt>
          <dd className="hash-value">{transfer.nonce || "Pending"}</dd>
        </div>
        <div>
          <dt>Authentication tag</dt>
          <dd className="hash-value">{transfer.authTag || "Pending"}</dd>
        </div>
      </dl>
      <div className="recovered-message">
        {transfer.recoveredPlaintext || (
          <span className="muted">
            {verified === false
              ? "Message recovery blocked by authentication failure."
              : "Waiting for authenticated decryption."}
          </span>
        )}
      </div>
    </section>
  );
}
