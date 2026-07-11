const cors = require("cors");
const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const receiverRoutes = require("./routes/receiver.routes");
const senderRoutes = require("./routes/sender.routes");
const { setSocketServer } = require("./tcp/tcpReceiver");

const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

const app = express();

app.use(
  cors({
    origin: FRONTEND_ORIGIN,
  }),
);
app.use(express.json());
app.use("/outputs", express.static(path.resolve(__dirname, "../outputs")));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});
app.use("/api/sender", senderRoutes);
app.use("/api/receiver", receiverRoutes);

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: FRONTEND_ORIGIN,
  },
});
setSocketServer(io);

io.on("connection", (socket) => {
  console.log(`Socket.IO client connected: ${socket.id}`);
  socket.emit("server:test", {
    message: "Socket.IO connection established",
  });

  socket.on("disconnect", () => {
    console.log(`Socket.IO client disconnected: ${socket.id}`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
