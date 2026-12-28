# मुंबई व्यापार · Mumbai Tycoon

## World boards

Choose **Change board** when creating a room or starting a new solo game. Select World Map for cities around the globe, or pick a country and region with an optional city. World Map uses English and USD. Use Share URL or open `/?board=world`. [Board coverage, data sources, language fallbacks and regeneration](world/README.md).

## Local play

Use Node 22 and Chrome. Run `npm ci` then `npm run dev`. Open http://localhost:5173 in two different browser profiles. Register a different username in each. Create a room in the first window and enter its ten-character code in the second. The camera and microphone start off. The red phone stops sending both tracks and mutes the other player. A guest can exit their seat. The host ends the room for everyone.

Open `/?solo` for offline play. Offline game data stays in local storage. Online accounts are separate and use password hashes. Login sessions last 24 hours. One account occupies one seat and has one active room connection. Reload to rejoin. Rooms expire after all players have been offline for a day. Restarting the server clears rooms and login sessions, but leaves accounts on disk.

## Room size and Wi-Fi

Choose a board from 4×4 through 12×12 and 2–10 total seats including the host. Board size stays fixed for that game. The 9×9 default keeps the original 32 spaces. Each size adds or removes one space per edge. All sizes keep four corners, two Lucky Draw spaces and two Mystery Box spaces. The 4×4 pairs Taj Hotel with Rani Baug, and Sea Link with Ghatkopar. On 5×5 and 6×6 each edge is one colour set. From 7×7 upward each edge has two sets. The host can edit Seats next to the occupancy count. Resizing only removes empty seats. The first roll waits for every seat. After play begins, adding a seat allows another guest to join with the room’s shared starting budget without pausing for an empty seat. Each device needs a different account. A reload restores its seat.

For LAN testing, stop the development server first. Run `HOST=192.168.0.102 npm run lan` with the current Wi-Fi IP in place of the example address. The same process serves both `http://localhost:5173` and `http://192.168.0.102:4173`. Running independent development and production servers creates separate room registries. Plain HTTP on a LAN is for trusted test networks only. Use test passwords. Mobile camera and microphone require HTTPS.

## Lucky Dice

Offline, choose **Lucky Dice** in New game settings or tap the Lucky Dice button on a fresh board. Each local human gets eight seconds to roll on the shared screen. Bots roll automatically. Reloading resumes the draw or the saved order. Choose **Seat order** for the original sequence.

New online rooms default to Lucky Dice. Once all seats connect, everyone can roll for their place in the turn order. The server rolls for anyone still waiting after eight seconds. Higher totals go first. Each tied group rerolls independently until its ranks are settled. These rolls never move pieces or award bonuses. Ranks stay fixed across rounds and reconnects. Late arrivals play last. Choose **Join order** for the original host-first rules.

## Auto Pilot in online rooms

Once all seats have connected, other players can continue while someone is offline. If an absent player needs to act, the server waits 15 seconds, then runs their turn with normal dice, bonus rolls, cards and rent. Rejoining restores control at the next unresolved decision. If all remaining players are offline the match pauses.

Online turns have no time limit. While waiting for an online player, use **Vote for bot** in the room panel. All other active human players must agree, including temporarily disconnected players. Partial votes expire if the player acts. The bot starts immediately on each turn and stays through reconnects. Use **Vote to restore** for a separate unanimous vote. Bots and eliminated players cannot vote.

Auto Pilot keeps ₹1,000 in reserve for purchases and upgrades. It pays rent in full, declines waiver requests and covers deficits with mortgages before bank sales. Trading requires both players online. Pending offers survive a short reconnect and expire without a transfer after the countdown. After five consecutive offline turns the host can choose **Remove** next to the guest’s name. Their properties return to the bank. Reconnecting resets the counter.

## Room music

In an online room, **Room music** appears in the rightmost column on wide screens and below the Game Log on smaller screens. Enter a song name to search in a new YouTube tab. Paste a public, embeddable YouTube video link and press **Play**. All connected members can pause, play, replay, replace or remove it. Drag the timeline or jump 10 seconds backward or forward for everyone. Seeking while paused keeps the video paused. The volume slider applies only to this device.

The room stores a video ID and a playback clock in memory. Each device streams from YouTube directly. The player loads only after a link is shared. Tap **Tap to listen on this device** if autoplay is blocked. Network buffering, ads and device policies can affect synchronization.

## Starting cash

Use **Starting budget per player** when creating a room or starting a new offline game. The default is ₹15,000. Enter a positive whole number with up to 12 digits. **Customize by player** lets you override individual amounts, including those of computer players. Blank fields follow the shared amount. Online, the host is player 1 and guests fill the other seats in join order. Changing capacity or reconnecting does not reset anyone’s cash.

## Rules and controls

- Select the game mode when creating a room or opening Settings in offline play. **Classic** is the default and has no round limit. **Quick** offers 20, 30, 50 or 100 rounds. The last remaining player wins in either mode. At the Quick limit, highest net worth wins and tied leaders share the win.
- After an offline round limit, choose **Results → Continue in Classic** to carry balances, loans, upgrades and ownership into the next round. This also works with earlier saves that ended at round 20. Use the same browser profile and URL as the original offline match.
- On 4×4 through 6×6, roll one die and earn another roll on a six. On 7×7 through 12×12, roll two dice and earn another roll only on double six. Resolve the current space first. This also applies to the final turn of a Quick game.
- Before rolling, choose **Trade** to exchange multiple deeds and rupees. Both sides must give something, with at least one deed in the trade. The recipient accepts or declines. The proposer may cancel. The offer freezes play until resolved. Mortgaged cards are excluded. Offline bots accept if they receive at least as much value as they give.
- Choose **Sell assets** before rolling to sell to the bank. At zero cash, you can continue with property. When cash is negative, use **Sell to bank**, **Trade** for cash or **Mortgage**. Combine options until the deficit is covered or the last property is gone. A declined or cancelled offer returns to these choices. At zero or below, pledged cards may be sold with their loan payoff deducted. Elimination requires both nonpositive cash and no remaining property.
- A complete colour set charges level 3 rent. A mortgaged deed counts toward ownership but earns no rent. The bonus affects rent only. Actual upgrades transfer with a traded deed, while sales to the bank clear the upgrades. Border flames show effective rent levels in yellow (L1), red (L2) and blue (L3), alongside the level badges.

## Two physical devices

Serve the same Node process to both devices at a trusted HTTPS origin. A static host or a localhost link alone will not connect two devices.

1. Run `npm ci && npm run build`. Serve with `npm start` behind an HTTPS reverse proxy. The default upstream is `127.0.0.1:4173`. Preserve the original Host header. Disable proxy buffering for `/api/events`, allow streaming, and use a timeout above 30 seconds.
2. Set `SECURE_COOKIE=1` behind HTTPS. Choose a persistent private directory with `GAME_DATA` for account files. Keep the directory outside the public assets. Use one server replica. If terminating TLS in Node instead, set `TLS_CERT` and `TLS_KEY` to the full certificate chain and key file paths. Set `HOST` and `PORT` for the desired listener.
3. Configure `ICE_SERVERS` with a JSON array of WebRTC ICE server entries. Calls default to `CALL_MODE=hybrid`. If Railway has an explicit `CALL_MODE=relay` override, change it to `hybrid` when deploying. WebRTC can select direct or relayed media for each pair. Peers may learn each other's IP addresses. An empty list permits direct calls only. Malformed JSON disables call setup. Hybrid accepts explicit STUN URLs and adds a STUN entry for each plain TURN UDP endpoint, without credentials or transport parameters. Example configuration
   
   ```json
   [{"urls":["turn:relay.example.org:3478?transport=udp","turns:relay.example.org:5349"],"username":"temporary-user","credential":"temporary-password"}]
   ```
   Signed-in clients receive these entries. Use short-lived TURN credentials, never a relay signing secret. Audio and video use WebRTC. The game server forwards connection messages and does not record the call.

   In hybrid mode direct calls can continue with Coturn offline. Set `CALL_MODE=relay` to require authenticated TURN for all calls. In that mode stopping the only relay cuts media. Allow time for browser disconnect detection and a five-second grace period before local capture stops. After restarting Coturn, use Reconnect and enable camera and microphone again. Relay traffic consumes server bandwidth for each pair of players.

   Set `CALL_MODE=off` to disable call setup on the game server. For isolated local testing only, `CALL_MODE=direct` enables peer-to-peer calls without TURN. Restart the game server after configuration changes and reload all tabs. Old direct calls need to be closed separately.
4. Share the HTTPS address and room code privately. Each player must sign in separately. Public account registration is enabled, so limit access to trusted testers during a private trial.

For Docker, build with `docker build -t mumbai-game .` and run behind the same HTTPS proxy with `docker run --rm -p 127.0.0.1:4173:4173 -v mumbai-users:/accounts -e ICE_SERVERS mumbai-game`.

## Checks

Run `npm test` for the isolated production build, full browser workflows and game simulations. No development server is needed. Open [the latest report](test-results/index.html) after the run. See [the scenario matrix](TESTING.md) for prerequisites, expected outcomes and scope.

## iPhone on the same Wi-Fi

For a private LAN test, start the shared server as above. In another terminal run `HOST=192.168.0.102 npm run https` with the same actual Wi-Fi address. This adds a TLS frontend on port 4443 to localhost:5173. It uses OpenSSL 3 to generate a 90-day server certificate for that IP. The temporary signing key is discarded. Only the public root certificate is exported as `Mumbai-Tycoon-iPhone.cer`. Never share the `.private` folder.

Transfer that file directly from your Mac to the iPhone using AirDrop. Install the profile and enable trust for this specific certificate in Settings → General → About → Certificate Trust Settings. Open `https://192.168.0.102:4443/` in Safari. Do not bypass browser certificate warnings. Keep using localhost:5173 on the Mac. Use separate game accounts. Plain LAN HTTP is still available for older clients and should not be used for login. Remove the test certificate profile when finished. If the IP changes or the server certificate expires, remove the old trust profile, generate a fresh pair and transfer the new public certificate.
