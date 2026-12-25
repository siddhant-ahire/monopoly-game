Self-hosted WebRTC TURN server \| Quick reference

## 1. Every time the Mac starts

Connect the Mac mini to the iPhone Jio hotspot. Check the current global IPv6 address and compare it with the configured address.

ifconfig en1 \| grep inet6  
grep '^listening-ip=' ~/coturn-server/turnserver.conf

Use the global secured address, not fe80::, temporary or clat46. If en1 is no longer the hotspot interface, check route -n get default and inspect the correct interface. If no global IPv6 exists, reconnect the hotspot before proceeding.

## Scenario A — IPv6 is unchanged

Check whether Coturn is already running. If not, start it. No Railway changes are needed.

pgrep -x turnserver  
turnserver -c ~/coturn-server/turnserver.conf

Keep the server Terminal open. If it is already running, do not launch a second instance. Verify relay allocation and a video call.

## Scenario B — IPv6 has changed

Back up the configuration and open it for editing.

cp ~/coturn-server/turnserver.conf ~/coturn-server/turnserver.conf.pre-ip-change  
nano ~/coturn-server/turnserver.conf

Replace only the old addresses on these two lines with the new global IPv6 (no brackets in the configuration). Keep existing credentials and security rules.

listening-ip=NEW_IPV6_ADDRESS  
relay-ip=NEW_IPV6_ADDRESS  
allocation-default-address-family=ipv6

The last setting should already exist; retain it once. Save with Control+O, Enter, then Control+X. Stop the old server if running and start again:

pkill -x turnserver  
turnserver -c ~/coturn-server/turnserver.conf

Railway & connectivity

## 2. Scenario B continued — update Railway

Open Railway → Project → Service → Variables. Edit the existing ICE servers JSON variable, retaining its original name. Replace both TURN URLs with the new IPv6. Example:

\[  
{"urls":"stun:stun.l.google.com:19302"},  
{"urls":"turn:\[NEW_IPV6_ADDRESS\]:3478?transport=udp",  
"username":"YOUR_USERNAME","credential":"YOUR_PASSWORD"},  
{"urls":"turn:\[NEW_IPV6_ADDRESS\]:3478?transport=tcp",  
"username":"YOUR_USERNAME","credential":"YOUR_PASSWORD"}  
\]

Replace placeholders with real values; keep brackets around the IPv6 in URLs. Apply changes and redeploy. No turns: URL is configured because TLS is not set up.

## 3. Verify after either scenario

On a second device using a different IPv6-capable network, open the Trickle ICE tester: https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/

Remove old servers, add the UDP TURN URL and credentials, then Gather candidates. Look for type relay. Repeat with TCP if needed. A relay candidate confirms allocation, not actual media delivery. Test a real call; temporarily use iceTransportPolicy: "relay" in the app to force TURN and verify media flows. Restore normal policy afterward.

## 4. If something fails

Timeout — Check hotspot, current IPv6, running server and firewall. Try TCP and inspect server logs.

Error 440 — Confirm allocation-default-address-family=ipv6. Explicit IPv4 requests may still fail.

401 Unauthorized — Initial challenge is normal; repeated failures require checking credentials.

Relay but no video — Check relay UDP ports 49160–49200, peer IPv6 support and WebRTC connection stats.

ls -t /var/tmp/turn\_\*.log \| head -1

Use tail -n 60 with the returned log path. Do not share credentials in screenshots or logs.

Firewall & safe shutdown

## 5. Scenario C — firewall disabled or blocking Coturn

sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate  
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate on  
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add "\$(command -v turnserver)"  
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp "\$(command -v turnserver)"  
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --listapps

Keep Block all incoming connections off. Confirm turnserver is allowed. Repeat the external Trickle ICE and actual call tests. Firewall changes do not require Railway changes unless the IP also changed. Do not disable the entire firewall just to troubleshoot.

## 6. Scenario D — stop or restart the server

Press Control+C in the server Terminal to stop it, or run the command below. Shutdown also stops Coturn. Sleep or hotspot disconnection can interrupt calls. To resume, follow Scenario A or B.

pkill -x turnserver

## 7. Security and operational checklist

- Keep macOS and Coturn updated; disable unused sharing and remote login services.

- Keep the temporary Python HTTP test server stopped.

- Use strong TURN credentials; rotate any previously exposed credentials. Browser-delivered static credentials are not secret; consider expiring credentials.

- Keep existing private-peer restrictions and quotas; review effective rules and bandwidth limits before unattended operation.

- Keep the Mac awake and hotspot connected while calls are needed. Jio data limits and address changes still apply.

## Current status and limitations

IPv6 TURN allocation was demonstrated on the Jio hotspot. Actual media delivery, IPv4-only compatibility and firewall-enabled operation still require verification. Automatic startup, dynamic DNS and automatic IP updates are not configured. Public exposure is not risk-free; this is an operational guide, not a security audit.
