Mac mini + iPhone Jio hotspot + Railway WebRTC application

Version 1.0 \| 25 December 2026 \| Setup and troubleshooting record

# 1. Outcome and architecture

Goal: replace the limited third-party TURN service for a private video calling application with Coturn running on a Mac mini. No separate VPS or TURN subscription is required for this setup; electricity and mobile data costs still apply.

Browser A / Browser B  
\| signaling: Railway application  
\| media relay when required: IPv6 Internet  
v  
iPhone Jio hotspot -\> Mac mini -\> Coturn :3478  
UDP relay ports 49160-49200

Verified: external IPv6 HTTP access, TURN requests over UDP and TCP, and successful IPv6 UDP relay candidate allocation in Trickle ICE. Pending: actual audio/video relay, TCP allocation after the fix, Railway deployment confirmation, IPv4-only compatibility and multi-user load testing.

# 2. What we tried before the fix

Metered.ca was limited to 500 MB/month on the existing plan. Cloud alternatives were considered but payment setup was undesirable. Home broadband forwarding failed: the D-Link router had a private WAN address behind an upstream TP-Link router. Forwarding only on the D-Link was insufficient. ISP assistance was requested. The alternative was to connect the Mac directly to an iPhone Jio hotspot and use its globally reachable IPv6 address.

## Prerequisites

Mac mini, Homebrew, iPhone with Jio data and Personal Hotspot, a second device on a different network, and access to the Railway service variables. Coturn 4.19.2 was observed in the successful session.

# 3. Install and verify IPv6 connectivity

brew install coturn  
mkdir -p ~/coturn-server  
turnserver --help

Connect the Mac to the iPhone hotspot and disconnect the previous home network. Identify the active interface and its addresses:

route -n get default  
ifconfig en1 \| grep -E 'inet \|inet6 '  
curl -4 --max-time 10 https://icanhazip.com  
curl -6 --max-time 10 https://icanhazip.com

Use the active interface instead of en1 if different. Choose its global, non-temporary IPv6 address (not fe80::, a temporary address or CLAT address). The address returned by curl may be a temporary source address. The observed public IPv4 was translated egress, not proof of inbound IPv4 reachability.

## External HTTP test

mkdir -p ~/ipv6-test  
cd ~/ipv6-test  
python3 -m http.server 8080 --bind ::

From a second device on a different network, open http://\[YOUR_IPV6\]:8080/. A directory listing was successfully displayed during the test. Use an empty directory and stop the server with Ctrl+C immediately afterward. This proves inbound TCP on that port, not UDP or media relay.

## Back up the previous configuration

cp ~/coturn-server/turnserver.conf \\  
~/coturn-server/turnserver.conf.backup

If starting from scratch, create the configuration file instead. Remove old listening-ip, relay-ip and external-ip entries referring to home broadband. A directly assigned global IPv6 relay does not need the old IPv4 NAT mapping.

# 4. Coturn configuration

Save the following reconstructed configuration in ~/coturn-server/turnserver.conf. Replace YOUR_IPV6 and YOUR_PASSWORD. This is a cleaned-up reference based on the tested settings, not a byte-for-byte copy of the original file. Legacy no-cli and no-loopback-peers flags are omitted; explicit peer restrictions are retained.

listening-port=3478  
listening-ip=YOUR_IPV6  
relay-ip=YOUR_IPV6  
allocation-default-address-family=ipv6  
min-port=49160  
max-port=49200  
fingerprint  
lt-cred-mech  
realm=myturnserver  
user=siddhant:YOUR_PASSWORD  
no-tls  
no-dtls  
no-multicast-peers  
denied-peer-ip=0.0.0.0-0.255.255.255  
denied-peer-ip=10.0.0.0-10.255.255.255  
denied-peer-ip=100.64.0.0-100.127.255.255  
denied-peer-ip=127.0.0.0-127.255.255.255  
denied-peer-ip=169.254.0.0-169.254.255.255  
denied-peer-ip=172.16.0.0-172.31.255.255  
denied-peer-ip=192.168.0.0-192.168.255.255  
denied-peer-ip=::1  
denied-peer-ip=fc00::-fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff  
denied-peer-ip=fe80::-febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff  
user-quota=30  
total-quota=100  
verbose

The original logs showed warnings for some legacy options, including no-dtls. Check your installed version’s help and startup output; do not assume every flag is accepted. TLS/DTLS were not configured or tested. Do not use turns: URLs for this setup.

chmod 600 ~/coturn-server/turnserver.conf  
pkill -x turnserver 2\>/dev/null  
turnserver -c ~/coturn-server/turnserver.conf

Keep the server terminal open. Check that the IPv6 TCP and UDP listeners and relay initialization appear in the logs.

# 5. Error 440: root cause and fix

The initial Trickle ICE tests returned timeout or allocation errors. Coturn logs confirmed incoming requests and the following error:

incoming packet ALLOCATE processed, error 440:  
Unsupported address family

The server had only an IPv6 relay address, while TURN defaults to IPv4 if the client does not specify a requested address family. The observed 401 before allocation was consistent with the normal long-term authentication challenge.

turnserver --help 2\>&1 \| grep -i -A 8 -B 2 'address-family'

The installed version confirmed support for allocation-default-address-family=ipv6. Adding that line to the configuration and restarting Coturn resolved the observed allocation failure. Do not append it again if already present. This changes the RFC default and does not override an explicit IPv4 request.

## Trickle ICE verification

Open https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/ on the second device. Remove old servers, add the TURN URI, enter the configured username and password, select relay under ICE options and click Gather candidates.

turn:\[YOUR_IPV6\]:3478?transport=udp  
turn:\[YOUR_IPV6\]:3478?transport=tcp

Test UDP first, then TCP separately. IPv6 literals require square brackets in URLs. If URL validation fails, check whitespace and syntax. A hostname with an AAAA record is another option.

Observed result: type relay, protocol udp, global IPv6 relay address and a port in the configured range. This confirms allocation, not actual media forwarding. The generic ICE warning below the results is not itself evidence of failure.

## Log inspection

ls -t /var/tmp/turn\*.log \| head  
\# Replace LOG_FILE with the current log path  
tail -n 60 LOG_FILE

If no incoming requests appear, check the current IPv6 address, hotspot and firewall. If 440 persists, the browser may explicitly request IPv4. If authentication fails repeatedly, verify credentials and realm.

# 6. Railway application integration

In Railway, open Project \> Service \> Variables. Locate the existing variable containing the Metered ICE servers JSON array. Its exact name was not provided. Replace its value with the following JSON, substituting the current IPv6 address and Coturn password in both entries.

\[  
{ "urls": "stun:stun.l.google.com:19302" },  
{  
"urls": "turn:\[YOUR_IPV6\]:3478?transport=udp",  
"username": "siddhant",  
"credential": "YOUR_PASSWORD"  
},  
{  
"urls": "turn:\[YOUR_IPV6\]:3478?transport=tcp",  
"username": "siddhant",  
"credential": "YOUR_PASSWORD"  
}  
\]

Apply changes and redeploy the service. If the variable is injected at frontend build time, ensure the frontend is rebuilt. The Railway application remains the signaling/application host; Coturn runs independently on the Mac.

## Force relay for an end-to-end test

const pc = new RTCPeerConnection({  
iceServers, // parsed ICE server array  
iceTransportPolicy: "relay"  
});

Call between two devices on separate networks. Verify two-way audio and video and inspect getStats() for the selected candidate pair, relay candidate type and increasing bytes sent/received. Test TCP separately if required. Restore iceTransportPolicy: "all" for normal operation so direct connections can avoid relay bandwidth.

## Security

Passwords and the actual public IPv6 address are intentionally omitted from this document. Rotate any previously shared credentials. Static TURN credentials delivered to a browser are visible to that browser; use authenticated, short-lived TURN credentials for a production service. Do not publish secrets in source control or screenshots.

# 7. Restart and maintenance checklist

After Mac restart or hotspot reconnection:

1.  Reconnect the Mac to the iPhone hotspot and check the active network interface.

2.  Check the current global IPv6 address. If changed, update both listening-ip and relay-ip in Coturn configuration.

3.  Restart Coturn and confirm listeners are running.

4.  Update both TURN URLs in Railway if the address changed; redeploy.

5.  Run external Trickle ICE and an actual two-way call.

## Troubleshooting quick reference

Invalid TURN URL — Use turn:\[IPv6\]:3478?transport=udp with no spaces.

Timeout — Check address, hotspot, firewall, listener and server logs.

440 Unsupported address family — Check IPv6 default setting; explicit IPv4 requests remain unsupported.

Relay candidate but no media — Check relay UDP ports, peer permissions, candidate pair and IPv6 reachability.

Works on one network only — Test client IPv6 support; an IPv4-only client may need a dual-stack TURN service.

## Operational limitations

Keep the Mac awake and the hotspot connected. Jio data policy, speed, changing IPv6 prefixes and power availability affect uptime. The 41-port relay range and quotas are initial settings, not a verified capacity guarantee. For 4–6 friends, test simultaneous calls and measure bandwidth; mesh group calls can increase relay traffic substantially. No unlimited bandwidth or universal reachability is guaranteed.

## Final status

Successful milestone: IPv6 UDP TURN allocation on Jio hotspot, after fixing Error 440. Railway configuration was prepared; deployment and real media tests were not confirmed at the time of writing.
