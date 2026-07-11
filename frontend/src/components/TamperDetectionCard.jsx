export default function TamperDetectionCard({
  transfer,
  result,
  loading,
  error,
  onSimulate,
}) {
  const canSimulate = transfer?.status === "completed";

  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Integrity Demo</p>
          <h2>Tamper Detection</h2>
        </div>
        <button
          disabled={!canSimulate || loading}
          onClick={onSimulate}
          type="button"
        >
          {loading ? "Simulating..." : "Simulate Tampering"}
        </button>
      </div>
      {!transfer && (
        <p className="muted">Select a completed transfer to run the demo.</p>
      )}
      {error && <p className="message error">{error}</p>}
      {result && (
        <>
          <div className="table-wrap tamper-table">
            <table>
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>SHA-256 Verification</td>
                  <td>
                    <span className="status-badge failed">
                      {result.sha256Verified ? "Verified" : "Failed"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td>AES-GCM Authentication</td>
                  <td>
                    <span className="status-badge failed">
                      {result.aesGcmVerified ? "Verified" : "Failed"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td>Message Recovery</td>
                  <td>
                    <span className="status-badge failed">
                      {result.messageRecovery}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <dl className="hash-list">
            <div>
              <dt>Original sender hash</dt>
              <dd className="hash-value">{result.senderHash}</dd>
            </div>
            <div>
              <dt>Tampered PNG hash</dt>
              <dd className="hash-value">{result.tamperedHash}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
