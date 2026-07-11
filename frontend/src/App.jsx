import { useEffect, useState } from "react";

import ReceiverDashboard from "./pages/ReceiverDashboard.jsx";
import SenderDashboard from "./pages/SenderDashboard.jsx";
import { getHealth } from "./services/api.js";
import { socket } from "./services/socket.js";

const pages = {
  sender: SenderDashboard,
  receiver: ReceiverDashboard,
};

function getInitialPage() {
  const page = window.location.hash.replace("#/", "");
  return pages[page] ? page : "sender";
}

export default function App() {
  const [activePage, setActivePage] = useState(getInitialPage);
  const [healthStatus, setHealthStatus] = useState("checking");
  const [socketStatus, setSocketStatus] = useState("connecting");

  useEffect(() => {
    const handleHashChange = () => setActivePage(getInitialPage());
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    getHealth()
      .then(({ status }) => setHealthStatus(status))
      .catch(() => setHealthStatus("error"));

    const handleConnect = () => setSocketStatus("connected");
    const handleDisconnect = () => setSocketStatus("disconnected");
    const handleConnectError = () => setSocketStatus("error");

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.disconnect();
    };
  }, []);

  const ActivePage = pages[activePage];

  return (
    <div className="app-shell">
      <header>
        <div>
          <p className="eyebrow">Secure Multi-Client Transfer</p>
          <h1>Secure TCP Stego Transfer</h1>
          <p className="subtitle">
            ECDH key exchange, AES-GCM encryption, PNG LSB steganography, and
            framed TCP delivery.
          </p>
        </div>
        <nav aria-label="Main navigation">
          <a className={activePage === "sender" ? "active" : ""} href="#/sender">
            Sender
          </a>
          <a
            className={activePage === "receiver" ? "active" : ""}
            href="#/receiver"
          >
            Receiver
          </a>
        </nav>
      </header>

      <main>
        <section className="status-panel" aria-label="Service status">
          <span className={`service-pill ${healthStatus}`}>
            API: {healthStatus}
          </span>
          <span className={`service-pill ${socketStatus}`}>
            Live updates: {socketStatus}
          </span>
        </section>
        <ActivePage />
      </main>
    </div>
  );
}
