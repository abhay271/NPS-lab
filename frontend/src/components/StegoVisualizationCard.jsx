import { useState } from "react";

function percent(value) {
  return `${Number(value || 0).toFixed(2)}%`;
}

export default function StegoVisualizationCard({ visualization }) {
  const [comparisonPosition, setComparisonPosition] = useState(50);
  const [revealStrength, setRevealStrength] = useState(80);

  if (!visualization) {
    return (
      <section className="card">
        <h2>Stego Reveal</h2>
        <p className="muted">
          Complete a transfer to compare the cover, stego image, and exact RGB
          LSB change heatmap.
        </p>
      </section>
    );
  }

  return (
    <section className="card visualization-card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Pixel-Level Evidence</p>
          <h2>Stego Reveal</h2>
        </div>
        <span className="status-badge completed">Transfer data unchanged</span>
      </div>

      <div className="visualization-stats">
        <div>
          <span>Changed pixels</span>
          <strong>{visualization.changedPixels.toLocaleString()}</strong>
        </div>
        <div>
          <span>Changed bits</span>
          <strong>{visualization.changedBits.toLocaleString()}</strong>
        </div>
        <div>
          <span>Image touched</span>
          <strong>{percent(visualization.changedPixelPercent)}</strong>
        </div>
        <div>
          <span>Payload density</span>
          <strong>{percent(visualization.payloadDensityPercent)}</strong>
        </div>
      </div>

      <div className="visualization-grid">
        <div>
          <div className="visualization-labels">
            <span>Original cover</span>
            <span>Generated stego</span>
          </div>
          <div className="comparison-stage">
            <img
              alt="Original cover PNG"
              className="comparison-image"
              src={visualization.coverImageUrl}
            />
            <img
              alt="Generated stego PNG"
              className="comparison-image comparison-stego"
              src={visualization.stegoImageUrl}
              style={{
                clipPath: `inset(0 ${100 - comparisonPosition}% 0 0)`,
              }}
            />
            <span
              className="comparison-divider"
              style={{ left: `${comparisonPosition}%` }}
            />
          </div>
          <label className="visualization-control">
            Drag to compare cover and stego
            <input
              max="100"
              min="0"
              onChange={(event) =>
                setComparisonPosition(Number(event.target.value))
              }
              type="range"
              value={comparisonPosition}
            />
          </label>
        </div>

        <div>
          <div className="visualization-labels">
            <span>RGB LSB heatmap</span>
            <span>{revealStrength}% reveal</span>
          </div>
          <div className="heatmap-stage">
            <img
              alt="Stego PNG beneath the LSB heatmap"
              className="heatmap-base"
              src={visualization.stegoImageUrl}
            />
            <img
              alt="Heatmap of pixels changed during LSB embedding"
              className="heatmap-overlay"
              src={visualization.heatmapImageUrl}
              style={{ opacity: revealStrength / 100 }}
            />
          </div>
          <label className="visualization-control">
            Amplify hidden-bit differences
            <input
              max="100"
              min="0"
              onChange={(event) =>
                setRevealStrength(Number(event.target.value))
              }
              type="range"
              value={revealStrength}
            />
          </label>
        </div>
      </div>

      <p className="heatmap-legend">
        Bright pixels changed in at least one RGB channel. Hotter pixels changed
        in two or three channels; dark pixels were untouched.
      </p>
    </section>
  );
}
