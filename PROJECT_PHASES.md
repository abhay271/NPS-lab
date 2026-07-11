# Project Phases: Secure Multi-Client TCP Stego-Transfer System

This file is the phased implementation specification for the project. It is not
the user-facing project README; Phase 12 includes creation of that README.

Give Codex one phase at a time. Example:

```text
Execute Phase 1 from PROJECT_PHASES.md. Do not move to the next phase until acceptance criteria pass.
```

---

## Global Rules (apply to every phase)

1. Implement only the requested phase — no future phase work early.
2. Preserve working behavior from previous phases; modify only what is needed.
3. Project must remain runnable after every phase.
4. Prefer simple, correct code. Avoid overengineering.
5. Use `net` (Node.js TCP) for all socket communication.
6. PNG only — no JPG/JPEG support.
7. TCP is stream-based — receiver must buffer and parse frames; never assume one `data` event = one chunk.
8. Binary metadata values (senderPublicKey, nonce, authTag) → base64 in JSON.
9. SHA-256 hashes → hex strings.
10. Each TCP connection must have its own isolated transfer state — no shared globals.

---

## Project Summary

**Flow:** Sender uploads PNG + message → ECDH key exchange → AES-GCM encrypt → LSB embed ciphertext into PNG → send over TCP chunks → receiver reconstructs → SHA-256 verify → LSB extract → AES-GCM decrypt → display plaintext. Dashboards show networking, security, and steganography analytics.

## Tech Stack

| Layer | Stack |
|---|---|
| Frontend | React, Vite, Axios, Socket.IO client, Tailwind CSS |
| Backend | Node.js, Express, Socket.IO, `net`, `crypto`, `pngjs`, `multer`, `cors` |

## Final Folder Structure

```
secure-tcp-stego-transfer/
  backend/
    package.json
    src/
      server.js
      routes/       sender.routes.js, receiver.routes.js
      crypto/       ecdh.js, aes.js, hash.js
      stego/        lsb.js, capacity.js
      tcp/          tcpSender.js, tcpReceiver.js, framing.js
      store/        transferStore.js
      utils/        id.js, fileUtils.js, tamper.js
    uploads/
    outputs/
  frontend/
    package.json
    index.html
    src/
      main.jsx, App.jsx
      pages/        SenderDashboard.jsx, ReceiverDashboard.jsx
      components/   ImageUploader, ChunkLogTable, ChangedBitTable,
                    CapacityAnalysisCard, NetworkAnalyticsCard,
                    HashVerificationCard, TamperDetectionCard, MultiClientTable
      services/     api.js, socket.js
```

---

## Phase 0: Project Setup

**Command:**

```text
Execute Phase 0. Create base project setup only. No TCP, encryption, stego, or real dashboards yet.
```

**Backend:** Express + CORS + HTTP server + Socket.IO. Route: `GET /api/health → { "status": "ok" }`. Emit a test event on client connect.

**Frontend:** Simple nav between Sender and Receiver placeholder pages. Call `/api/health`. Connect to Socket.IO.

**Dependencies:**
```bash
# backend
npm install express cors multer socket.io pngjs && npm install --save-dev nodemon
# frontend
npm install axios socket.io-client
```
Add `"dev": "nodemon src/server.js"` and `"start": "node src/server.js"` scripts to backend `package.json`.

**Acceptance:** Backend on `:5000`, frontend on `:5173`, `/api/health` returns ok, both pages open, Socket.IO connects without errors.

---

## Phase 1: Basic TCP Image Transfer with Proper Framing

**Command:**

```text
Execute Phase 1. Implement basic TCP image transfer with proper framing. No hashing, encryption, or stego yet.
```

**Goal:** Send a raw PNG over TCP chunks and reconstruct it on the receiver side.

**Files to create:** `tcp/framing.js`, `tcp/tcpSender.js`, `tcp/tcpReceiver.js`, `store/transferStore.js`, `routes/sender.routes.js`, `routes/receiver.routes.js`, `utils/id.js`, `utils/fileUtils.js`

**TCP Framing Format:**
```
[4-byte metadata length][metadata JSON]
[4-byte total image length]
Repeated:
  [4-byte chunk number][4-byte chunk length][chunk bytes]
```

**Metadata shape:**
```json
{
  "transferId": "T-001", "fileName": "input.png", "fileSize": 245120,
  "chunkSize": 4096, "senderHash": null, "senderPublicKey": null,
  "nonce": null, "authTag": null, "payloadLength": null,
  "timestamp": "2026-06-07T10:00:00.000Z"
}
```

**Transfer store shape per transfer:**
```js
{ transferId, fileName, fileSize, chunkSize, receivedBytes, totalChunks, chunks: [], status, senderIp, startedAt, endedAt }
```

**Chunk log shape:** `{ transferId, chunkNo, size, cumulativeBytes, timestamp, status }`

**Routes:** `POST /api/receiver/start`, `POST /api/receiver/stop`, `GET /api/receiver/status`, `POST /api/sender/send-raw` (inputs: `image`, `receiverHost`, `receiverPort`, `chunkSize`).

**Frontend:** Receiver dashboard gets port input + start/stop buttons + status. Sender dashboard gets PNG upload, host/port/chunk-size inputs, send button, chunk log table.

**Acceptance:** Receiver TCP server starts from dashboard. Sender uploads and sends PNG. Receiver saves reconstructed PNG to `backend/outputs/` and it opens correctly. Sender shows chunk logs. Framing parser handles partial TCP data.

---

## Phase 2: SHA-256 Checksum Verification

**Command:**

```text
Execute Phase 2. Add SHA-256 verification to existing TCP transfer. No encryption or stego yet.
```

**Files:** Create `crypto/hash.js`. Modify `tcpSender.js`, `tcpReceiver.js`, `transferStore.js`. Create `HashVerificationCard.jsx`.

**Logic:**
```js
// hash.js
function sha256(buffer) { return crypto.createHash("sha256").update(buffer).digest("hex"); }
// sender: compute senderHash before send, add to metadata
// receiver: compute receiverHash after reconstruct, compare with metadata.senderHash
```

Store `{ senderHash, receiverHash, hashVerified }` per transfer. Show both hashes + `Verified / Failed` status on receiver dashboard.

**Acceptance:** Sender hash in metadata. Receiver computes and compares hash. Dashboard shows verification status. Phase 1 transfer still works.

---

## Phase 3: Multi-Client Receiver

**Command:**

```text
Execute Phase 3. Upgrade TCP receiver to support multiple simultaneous senders. No encryption or stego yet.
```

Each socket connection gets its own isolated state object:
```js
{ transferId, socketId, socket, senderIp, senderPort, metadata, expectedImageSize, receivedBytes, imageChunks, chunkLogs, startedAt, endedAt, status }
```

**transferStore.js** must expose: `addTransfer`, `updateTransfer`, `appendChunkLog`, `getTransfer`, `getTransfers`, `removeTransfer`, `getActiveSenderCount`, `getCompletedTransferCount`.

**Socket.IO events to emit:** `transfer:new`, `transfer:progress`, `transfer:completed`, `transfer:failed`, `chunk:received`.

**Frontend:** Create `MultiClientTable.jsx` — columns: Transfer ID, Sender IP, File Size, Progress, Hash Status, Status.

**Acceptance:** Two simultaneous senders work independently. Dashboard shows multiple transfers. One failed client doesn't crash the receiver. Hash verification still works per transfer.

---

## Phase 4: Network Transmission Analytics

**Command:**

```text
Execute Phase 4. Add network analytics using existing transfer store. No encryption or stego yet.
```

**Metrics per transfer:** file size, chunk size, total chunks, received chunks, start/end time, duration, throughput, progress %. **Global:** active senders, completed transfers, failed transfers.

**Formulas:**
```js
const durationSec = (endTime - startTime) / 1000;
const throughputKBps = durationSec > 0 ? (fileSizeBytes / 1024) / durationSec : 0;
const totalChunks = Math.ceil(fileSizeBytes / chunkSize);
const progressPercent = (receivedBytes / fileSizeBytes) * 100;
```

**Frontend:** Create `NetworkAnalyticsCard.jsx` showing a metrics table (file size, chunk size, total chunks, transfer time, throughput, active senders).

**Acceptance:** Per-transfer progress %, duration, and throughput shown. Global sender count shown. TCP + hash + multi-client still work.

---

## Phase 5: ECDH Key Exchange

**Command:**

```text
Execute Phase 5. Add ECDH key exchange. No AES encryption yet except a shared-key verification debug log.
```

**File:** Create `crypto/ecdh.js` using curve `prime256v1` (P-256). Implement `generateKeyPair()` and `deriveSharedKey(privateKeyBase64, otherPublicKeyBase64)`.

**Behavior:**
- Receiver: generates one ECDH key pair when TCP server starts, keeps private key in memory, exposes public key via `GET /api/receiver/public-key → { "publicKey": "base64..." }`.
- Sender: fetches receiver public key, generates its own key pair, derives shared key, adds `senderPublicKey` (base64) to TCP metadata.
- Receiver: reads `senderPublicKey` from metadata, derives same shared key with its private key.

For debug only: log/compare derived shared key hashes to verify both sides match. Never expose private keys to frontend.

**Acceptance:** Both sides derive the same shared key. No private key travels over the network. All previous functionality still works.

---

## Phase 6: AES-GCM Encryption

**Command:**

```text
Execute Phase 6. Add AES-GCM encrypt/decrypt using ECDH-derived key. Send ciphertext in metadata as base64 for testing (temporary — stego replaces this in Phase 8/9).
```

**File:** Create `crypto/aes.js`. Implement `encryptAesGcm(plaintext, key)` and `decryptAesGcm(ciphertext, key, nonce, authTag)`. Store `nonce`, `authTag`, `senderPublicKey` as base64 in TCP metadata.

Add `message` field to sender route input. Sender encrypts message and includes ciphertext, nonce, authTag in metadata (clearly marked temporary). Receiver derives AES key, decrypts, stores recovered plaintext in transfer store.

**Acceptance:** Sender encrypts, receiver decrypts and displays plaintext. Wrong auth tag fails decryption. TCP image transfer still works.

---

## Phase 7: Steganography Capacity Analysis

**Command:**

```text
Execute Phase 7. Add PNG stego capacity analysis. No actual embedding yet.
```

**Files:** Create `stego/capacity.js` and `CapacityAnalysisCard.jsx`.

**Formula (1-bit RGB LSB):**
```js
const capacityBytes = Math.floor((width * height * 3) / 8);
const payloadBytes = 4 + ciphertext.length;  // 4-byte length prefix + ciphertext
const usagePercent = (payloadBytes / capacityBytes) * 100;
// Risk: 0–10% → Low, 10–30% → Medium, >30% → High
```

Dashboard shows: resolution, max capacity, payload size, capacity used %, risk level. Block embedding if payload is too large.

**Acceptance:** All metrics shown on sender dashboard. Oversized payload is blocked. No actual embedding happens yet.

---

## Phase 8: PNG LSB Steganography

**Command:**

```text
Execute Phase 8. Implement PNG LSB steganography. Verify embed+extract roundtrip before replacing old test pipeline.
```

**Files:** Create `stego/lsb.js` and `ChangedBitTable.jsx`.

**Payload layout hidden in PNG:** `[4-byte payload length][ciphertext bytes]`

**Embedding rules:** Use PNGJS (pixel order `R G B A R G B A ...`). Embed only into R, G, B — skip alpha.

**Functions:** `embedPayloadInPng(inputPngBuffer, payloadBuffer)` and `extractPayloadFromPng(stegoPngBuffer)`.

**Changed-bit tracking:** Return first 100–200 rows of `{ pixelIndex, channel, originalLSB, newLSB, changed }` plus summary `{ bitsEmbedded, bitsChanged, changedBitSample }`.

**Critical test:** After embedding, extract payload and compare byte-for-byte with original ciphertext — must match exactly.

**Acceptance:** Embed/extract roundtrip is exact. Stego PNG opens as valid image. Alpha channel unchanged. Changed-bit table appears. Capacity check respected.

---

## Phase 9: Full Sender Pipeline

**Command:**

```text
Execute Phase 9. Integrate full sender pipeline: ECDH → AES-GCM → capacity check → LSB embed → SHA-256 → TCP transfer.
```

**Route:** `POST /api/sender/send` (multipart: `coverImage`, `message`, `receiverHost`, `receiverPort`, `chunkSize`)

**Sender pipeline (exact order):**
1. Receive PNG + message
2. Fetch receiver public key
3. Generate sender ECDH key pair → derive AES key
4. Encrypt message with AES-GCM
5. Analyze capacity (`4 + ciphertext.length`)
6. Embed ciphertext into PNG via LSB → get changed-bit summary
7. SHA-256 hash of stego PNG
8. Build TCP metadata (include senderHash, senderPublicKey, nonce, authTag, payloadLength)
9. Send stego PNG over TCP chunks
10. Return dashboard summary

**Sender dashboard:** cover image preview, capacity analysis, changed-bit table, sender SHA-256 hash, chunk logs, network analytics, send status.

**Acceptance:** Single button triggers full pipeline. Stego PNG is sent (not raw cover). Metadata contains all crypto fields. All dashboard widgets populate. Receiver receives the stego PNG.

---

## Phase 10: Full Receiver Pipeline

**Command:**

```text
Execute Phase 10. Integrate full receiver pipeline: TCP receive → SHA-256 verify → LSB extract → ECDH → AES-GCM decrypt → display plaintext.
```

**Receiver pipeline (after full stego PNG received):**
1. Save stego PNG
2. Compute receiver SHA-256 hash → compare with `metadata.senderHash`
3. Extract ciphertext from PNG via LSB
4. Read `senderPublicKey` from metadata → derive AES key with receiver private key
5. Read `nonce` and `authTag` from metadata → decrypt ciphertext
6. Store recovered plaintext → emit `transfer:completed`

**Receiver dashboard:** transfer row, chunk progress, sender/receiver hashes, hash verification status, received image preview, recovered plaintext, network analytics.

**Acceptance:** SHA-256 verification succeeds. Ciphertext extracted and decrypted correctly. Plaintext displayed. Multi-client still works.

---

## Phase 11: Tamper Detection Demo

**Command:**

```text
Execute Phase 11. Add tamper detection demo on receiver side. Do not break normal transfer.
```

**Files:** Create `utils/tamper.js` and `TamperDetectionCard.jsx`.

**Tamper method** (do NOT flip raw file bytes — corrupts PNG container):
1. Decode PNG with `pngjs`
2. Flip a few RGB LSBs
3. Re-encode PNG losslessly
4. Recalculate SHA-256
5. Attempt LSB extract + AES-GCM decrypt (both should fail)

**Route:** `POST /api/receiver/tamper/:transferId`

**Response:**
```json
{
  "transferId": "T-001",
  "senderHash": "hex...", "tamperedHash": "hex...",
  "sha256Verified": false, "aesGcmVerified": false, "messageRecovery": "Blocked"
}
```

Dashboard shows a table: SHA-256 Verification → Failed, AES-GCM Authentication → Failed, Message Recovery → Blocked.

**Acceptance:** Normal transfer still succeeds. "Simulate Tampering" button triggers the demo. Both SHA-256 and AES-GCM checks visibly fail.

---

## Phase 12: UI Polish and Final Demo Readiness

**Command:**

```text
Execute Phase 12. Polish UI for presentation. No new major features.
```

**Sender dashboard final:** project title, cover image upload, secret message input, receiver host/port inputs, chunk size selector, send button, capacity card, changed-bit table, hash card, chunk log table, network analytics card, transfer status.

**Receiver dashboard final:** project title, TCP port input, start/stop buttons, receiver status, receiver public key preview, multi-client transfer table, selected transfer details, hash verification card, received image preview, recovered message, network analytics card, tamper detection card.

**UX requirements:** loading/success/error states, disable send during transfer, validate PNG type + port number + non-empty message, human-readable file sizes and timestamps.

**README:** project overview, features, architecture, setup commands, run instructions, demo steps, notes on PNG-only constraint, explanation of TCP framing, explanation of ECDH + AES-GCM + LSB pipeline.

**Acceptance:** Clean UI, working README, end-to-end transfer works, multi-client demo works, tamper demo works, no console errors during normal use.

---

## Final Acceptance Criteria (full project)

- Sender uploads PNG, enters message, triggers full pipeline from one action
- ECDH shared key derived without private key crossing the network
- Message encrypted with AES-GCM, ciphertext hidden in PNG via LSB
- Capacity analysis and changed-bit table shown on sender side
- Stego PNG sent over TCP chunks with proper framing
- Receiver reconstructs image, verifies SHA-256, extracts and decrypts message
- Receiver supports multiple simultaneous senders
- Network analytics shown on both dashboards
- Tamper detection demo works
- README covers setup and demo steps

---

## Demo Script (after Phase 12)

1. **Start receiver** — open receiver dashboard, enter port `5001`, click Start, verify status + public key shown.
2. **Send** — open sender dashboard, upload PNG, enter message, host `localhost`, port `5001`, chunk size `4096`, click Send.
3. **Sender side** — show capacity analysis, changed-bit table, sender hash, chunk logs, network analytics.
4. **Receiver side** — show multi-client table, chunk progress, hash verification, received image, recovered plaintext.
5. **Multi-client** — open a second sender tab, send another image, show receiver tracking both simultaneously.
6. **Tamper demo** — select a completed transfer, click "Simulate Tampering", show SHA-256 failure and blocked decryption.

---

## Phase 13: Stego Visualization and Attack Mode

**Command:**

```text
Execute Phase 13. Add visual steganography reveal tools and attack-mode demos.
```

**Goal:** Make the hidden-data behavior visually obvious for presentations without changing the cryptographic pipeline.

**Sender visualization:**
- [x] Show original cover PNG and generated stego PNG side by side.
- [x] Add a draggable before/after comparator.
- [x] Generate an RGB LSB heatmap where changed pixels glow.
- [x] Show changed pixels, changed bits, percent of image touched, and payload density.
- [x] Add a reveal slider that amplifies hidden-bit differences for explanation.

**Receiver / attack mode:**
- Add buttons for controlled attack demos:
  - Flip hidden RGB LSBs
  - Change AES-GCM auth tag
  - Change sender SHA-256 hash
  - Use wrong public key / wrong derived key
- Show which defense catches each attack: SHA-256, AES-GCM, ECDH mismatch, or message recovery blocked.

**Acceptance:**
- Cover and stego images look visually identical in normal preview.
- Heatmap clearly marks where payload bits were embedded.
- Comparator and heatmap do not alter transfer data.
- Attack mode demonstrates failures without breaking normal transfers.
- Existing Phase 12 end-to-end, multi-client, and tamper demos still work.

---

## Recommended Codex Usage Pattern

```text
Execute Phase 0 from PROJECT_PHASES.md. Stop after Phase 0 is complete. List files created and how to test.
```
Repeat for each phase up to Phase 12. **Do not ask Codex to execute all phases at once.**
