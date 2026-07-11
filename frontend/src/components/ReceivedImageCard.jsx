export default function ReceivedImageCard({ transfer }) {
  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Stego PNG</p>
          <h2>Received Image</h2>
        </div>
        <span className={`status-badge ${transfer?.receivedImageUrl ? "completed" : ""}`}>
          {transfer?.receivedImageUrl ? "Available" : "Pending"}
        </span>
      </div>
      {transfer?.receivedImageUrl ? (
        <div className="received-image">
          <img
            alt={`Received stego PNG for ${transfer.transferId}`}
            src={transfer.receivedImageUrl}
          />
          <span>{transfer.outputFileName}</span>
        </div>
      ) : (
        <p className="muted">Complete a transfer to preview its stego PNG.</p>
      )}
    </section>
  );
}
