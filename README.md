# Secure TCP Stego Transfer

A full-stack demonstration of secure message delivery through PNG
steganography and framed TCP transport.

The sender derives an ephemeral ECDH shared key, encrypts a message with
AES-256-GCM, embeds the ciphertext into a PNG using RGB least-significant
bits, hashes the resulting stego PNG, and sends it in framed TCP chunks. The
receiver reconstructs the PNG, verifies its SHA-256 hash, extracts the hidden
ciphertext, authenticates and decrypts it, and displays the recovered message.

## Features

- PNG-only cover images
- P-256 (`prime256v1`) ECDH key exchange
- AES-256-GCM authenticated encryption
- RGB-only 1-bit LSB steganography with unchanged alpha channels
- Capacity analysis and embedding-risk classification
- SHA-256 integrity verification
- Buffered TCP framing that handles partial stream data
- Multiple simultaneous sender connections with isolated state
- Live Socket.IO progress events
- Sender and receiver network analytics
- Changed-bit inspection table
- Received stego-image preview
- Tamper detection demonstration

## Architecture

```text
React sender dashboard
        |
        | HTTP multipart request
        v
Express sender pipeline
  ECDH -> AES-GCM -> capacity check -> LSB embed -> SHA-256
        |
        | Node.js net socket with framed chunks
        v
TCP receiver
  reconstruct -> save -> SHA-256 verify -> LSB extract
        |
        v
ECDH derive -> AES-GCM authenticate/decrypt -> transfer store
        |
        | REST status + Socket.IO events
        v
React receiver dashboard
```

The backend HTTP and Socket.IO server listens on port `5000`. The Vite
frontend listens on port `5173`. The receiver TCP port is started from the
receiver dashboard and defaults to `5001`.

## Project Structure

```text
backend/
  src/
    crypto/     AES-GCM, ECDH, and SHA-256 helpers
    routes/     sender and receiver HTTP routes
    stego/      capacity analysis and PNG LSB operations
    store/      in-memory transfer records
    tcp/        sender, receiver, and framing parser
    utils/      IDs, file helpers, and tamper simulation
  outputs/      reconstructed stego PNG files
frontend/
  src/
    components/ dashboard cards and tables
    pages/      sender and receiver dashboards
    services/   Axios and Socket.IO clients
```

## Requirements

- Node.js 18 or newer
- npm
- Two terminal windows

## Setup

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd frontend
npm install
```

## Run

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

On Windows PowerShell systems that block `npm.ps1`, use `npm.cmd`:

```powershell
npm.cmd run dev
```

## Demo

1. Open the **Receiver** dashboard.
2. Enter TCP port `5001` and select **Start receiver**.
3. Confirm that the receiver status and public-key preview appear.
4. Open the **Sender** dashboard.
5. Select a PNG cover image and enter a non-empty secret message.
6. Use receiver host `localhost`, port `5001`, and chunk size `4 KB`.
7. Select **Encrypt, Embed & Send**.
8. Review sender capacity, changed-bit, SHA-256, chunk, and network results.
9. Return to the receiver dashboard and select the completed transfer.
10. Review hash verification, received image, extracted ciphertext source,
    recovered plaintext, and network analytics.
11. Open a second sender tab and send another PNG to demonstrate concurrent
    clients.
12. Select a completed transfer and choose **Simulate Tampering**. SHA-256 and
    AES-GCM checks should fail and message recovery should be blocked.

## TCP Framing

TCP is a byte stream, so the receiver never assumes that one `data` event is
one complete frame. Each connection owns a separate buffered parser and
transfer state.

```text
[4-byte metadata length][metadata JSON]
[4-byte total image length]
Repeated:
  [4-byte chunk number][4-byte chunk length][chunk bytes]
```

Integers are unsigned 32-bit big-endian values. Binary metadata values such
as public keys, nonces, and authentication tags are base64 strings. SHA-256
hashes are hexadecimal strings.

## Security and Steganography Pipeline

1. The receiver generates a P-256 ECDH keypair when its TCP server starts.
2. The sender fetches only the receiver public key.
3. The sender creates an ephemeral ECDH keypair.
4. Both sides independently derive the same 32-byte shared key.
5. The sender encrypts the UTF-8 message using AES-256-GCM with a random
   12-byte nonce and a 16-byte authentication tag.
6. The payload is encoded as `[4-byte ciphertext length][ciphertext]`.
7. Payload bits are embedded into the R, G, and B LSBs of the decoded PNG.
   Alpha bytes are never modified.
8. The sender hashes the re-encoded stego PNG with SHA-256.
9. The receiver reconstructs and saves the exact PNG bytes sent over TCP.
10. The receiver compares SHA-256 hashes before extracting the ciphertext.
11. The receiver extracts the LSB payload and decrypts it using its derived
    ECDH key, nonce, and authentication tag.

Private keys and the shared AES key are never sent to the frontend or across
the TCP connection.

## Capacity

The maximum payload capacity for one RGB LSB per channel is:

```text
floor(width * height * 3 / 8) bytes
```

The embedded payload consumes four bytes for its length prefix plus the
ciphertext length. Requests that exceed capacity are rejected before a TCP
connection is opened.

## Tamper Demonstration

The demo decodes the saved PNG, flips selected ciphertext-region RGB LSBs,
and re-encodes a separate in-memory PNG. It does not corrupt arbitrary PNG
container bytes and does not overwrite the original received image.

The altered PNG produces a different SHA-256 hash. Its modified ciphertext
also fails AES-GCM authentication, so plaintext recovery is blocked.

## Stego Visualization

The sender includes a visual steganography reveal panel:

- **Before/after comparator:** draggable slider between the original cover PNG
  and the final stego PNG.
- **LSB heatmap:** overlay or separate image showing pixels whose RGB LSBs
  changed during embedding.
- **Change statistics:** changed pixels, changed bits, percent of image
  touched, and payload density.
- **Reveal slider:** normal image view on one side and amplified hidden-bit
  changes on the other.

These visual assets are generated after embedding and are never used as
transfer input, so the comparator and heatmap cannot alter the transmitted
stego PNG.

## Future Enhancement: Attack Mode

- **Attack mode panel:** buttons for tampering scenarios such as flipping
  hidden bits, changing the auth tag, changing the sender hash, or using the
  wrong public key, then showing which verification layer catches the attack.

This would make the key demo idea more visual: the PNG appears unchanged, but
the heatmap reveals where the encrypted message lives.

## Notes

- JPG and JPEG images are intentionally unsupported because lossy
  recompression would destroy deterministic LSB payloads.
- Transfer history is stored in memory and resets when the backend restarts.
- Received images remain in `backend/outputs/` until manually removed.
- The project is a teaching and demonstration system, not a production file
  transfer service.
