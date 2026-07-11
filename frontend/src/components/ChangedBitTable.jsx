export default function ChangedBitTable({ analysis }) {
  if (!analysis) {
    return (
      <section className="card">
        <h2>Changed LSB Sample</h2>
        <p className="muted">
          Submit a fitting payload to preview RGB LSB changes.
        </p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Embed/Extract Test</p>
          <h2>Changed LSB Sample</h2>
        </div>
        <span className="status-badge completed">
          {analysis.roundtripVerified ? "Roundtrip verified" : "Not verified"}
        </span>
      </div>
      <div className="receiver-summary">
        <span>Bits embedded: {analysis.bitsEmbedded.toLocaleString()}</span>
        <span>Bits changed: {analysis.bitsChanged.toLocaleString()}</span>
        <span>Sample rows: {analysis.changedBitSample.length}</span>
      </div>
      <div className="table-wrap changed-bit-table">
        <table>
          <thead>
            <tr>
              <th>Pixel</th>
              <th>Channel</th>
              <th>Original LSB</th>
              <th>New LSB</th>
              <th>Changed</th>
            </tr>
          </thead>
          <tbody>
            {analysis.changedBitSample.map((bit, index) => (
              <tr key={`${bit.pixelIndex}-${bit.channel}-${index}`}>
                <td>{bit.pixelIndex}</td>
                <td>{bit.channel}</td>
                <td>{bit.originalLSB}</td>
                <td>{bit.newLSB}</td>
                <td>
                  <span
                    className={`status-badge ${
                      bit.changed ? "failed" : "completed"
                    }`}
                  >
                    {bit.changed ? "Yes" : "No"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
