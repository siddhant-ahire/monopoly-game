# मुंबई व्यापार · Mumbai Tycoon

## Local play

Use Node 22 and Chrome. Run `npm ci` then `npm run dev`. Open http://localhost:5173 in two different browser profiles. Register a different username in each. Create a room in the first window and enter its ten-character code in the second. The camera and microphone start off. The red phone stops sending both tracks and mutes the other player. A guest can exit their seat. The host ends the room for everyone.

Open `/?solo` for offline play. Offline game data stays in local storage. Online accounts are separate and use password hashes. Login sessions last 24 hours. One account occupies one seat and has one active room connection. Reload to rejoin. Rooms expire after all players have been offline for a day. Restarting the server clears rooms and login sessions, but leaves accounts on disk.

## Room size and Wi-Fi

Choose 2, 3 or 4 total seats including the host. The host can edit Seats next to the occupancy count. Occupied seats cannot be removed. The first roll waits for every seat. After play begins, adding a seat allows another guest to join with ₹15,000 without pausing for an empty seat. Each device needs a different account. A reload restores its seat.

For LAN testing, stop the development server first. Run `HOST=192.168.0.102 npm run lan` with the current Wi-Fi IP in place of the example address. The same process serves both `http://localhost:5173` and `http://192.168.0.102:4173`. Running independent development and production servers creates separate room registries. Plain HTTP on a LAN is for trusted test networks only. Use test passwords. Mobile camera and microphone require HTTPS.

## Two physical devices

Serve the same Node process to both devices at a trusted HTTPS origin. A static host or a localhost link alone will not connect two devices.

1. Run `npm ci && npm run build`. Serve with `npm start` behind an HTTPS reverse proxy. The default upstream is `127.0.0.1:4173`. Preserve the original Host header. Disable proxy buffering for `/api/events`, allow streaming, and use a timeout above 30 seconds.
2. Set `SECURE_COOKIE=1` behind HTTPS. Choose a persistent private directory with `GAME_DATA` for account files. Keep the directory outside the public assets. Use one server replica. If terminating TLS in Node instead, set `TLS_CERT` and `TLS_KEY` to the full certificate chain and key file paths. Set `HOST` and `PORT` for the desired listener.
3. Configure `ICE_SERVERS` with a JSON array of WebRTC ICE server entries. The default empty array is intended for local testing. For separate networks use your own STUN and TURN services. Example syntax follows.
   
   ```json
   [{"urls":"stun:relay.example.org:3478"},{"urls":"turns:relay.example.org:5349","username":"temporary-user","credential":"temporary-password"}]
   ```
   Signed-in clients receive these entries. Use short-lived TURN credentials, never a relay signing secret. Audio and video use WebRTC. The game server forwards connection messages and does not record the call.
4. Share the HTTPS address and room code privately. Each player must sign in separately. Public account registration is enabled, so limit access to trusted testers during a private trial.

For Docker, build with `docker build -t mumbai-game .` and run behind the same HTTPS proxy with `docker run --rm -p 127.0.0.1:4173:4173 -v mumbai-users:/accounts -e ICE_SERVERS mumbai-game`.

## Checks

Run `npm test` for the isolated production build, full browser workflows and game simulations. No development server is needed. Open [the latest report](test-results/index.html) after the run. See [the scenario matrix](TESTING.md) for prerequisites, expected outcomes and scope.

## iPhone on the same Wi-Fi

For a private LAN test, start the shared server as above. In another terminal run `HOST=192.168.0.102 npm run https` with the same actual Wi-Fi address. This adds a TLS frontend on port 4443 to localhost:5173. It uses OpenSSL 3 to generate a 90-day server certificate for that IP. The temporary signing key is discarded. Only the public root certificate is exported as `Mumbai-Tycoon-iPhone.cer`. Never share the `.private` folder.

Transfer that file directly from your Mac to the iPhone using AirDrop. Install the profile and enable trust for this specific certificate in Settings → General → About → Certificate Trust Settings. Open `https://192.168.0.102:4443/` in Safari. Do not bypass browser certificate warnings. Keep using localhost:5173 on the Mac. Use separate game accounts. Plain LAN HTTP is still available for older clients and should not be used for login. Remove the test certificate profile when finished. If the IP changes or the server certificate expires, remove the old trust profile, generate a fresh pair and transfer the new public certificate.
