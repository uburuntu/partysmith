# Hosting

One process, one SQLite file, no other services. Pin an exact version, and don't update in the week of the party.

## Which way
| You have | Use |
|---|---|
| A laptop, and everybody is in one room | `partysmith start`, no server and no internet needed |
| A server with Docker | The ready image |
| A server with nginx and no Docker | Node 24 and systemd, behind that nginx |
| A server and no domain | Either of these, with a certificate for the IP address |

Rooms, photos and the evening page are deleted after 3 days without activity (`KEEP_DAYS`), so there is nothing to back up.

Tried on 1 January 2027: a laptop, Docker with settings, with a party folder, read-only, and with no network at all. Written from documentation and not tried yet: systemd, nginx and the certificate for an IP address.

## On a laptop, without internet
```sh
partysmith ready    # at home, while there is internet: says what is missing
partysmith start
```
Open `http://localhost:8787/tv` in a browser on the laptop, in full screen, and connect it to the TV by cable. The phones scan the code: it shows the laptop's address in the Wi-Fi. If a phone can't open it, click the address on the TV, a computer may have several.

- **Mobile data.** A phone that sees no internet on the Wi-Fi may quietly go back to mobile data. Ask guests to turn it off or to choose "stay connected".
- **Guest Wi-Fi** often keeps devices apart. Use the main one, a phone's hotspot, or a cheap travel router.
- **Firewall.** The laptop may ask whether to accept connections. Say yes.
- **Sleep.** Plug the laptop in, and turn off sleep and notifications.
- Without `https` browsers don't keep a phone awake by themselves, so the page plays a silent video for that. It works after the first tap. Saving the evening page works, the share menu doesn't.

## With Docker
```sh
docker run -d --name party --restart unless-stopped -p 8787:8787 -v party:/data \
  -e PARTY_NAME="Anna turns 40" -e LANGS=en ghcr.io/uburuntu/partysmith:0.1.5
```
With a party folder, add `-v "$PWD:/event:ro"`, and restart after a change. Or build it in with the `Dockerfile` that `partysmith new` made. In a home network add `-e ADDRESS=http://<this computer's address>:8787`: a container can't know it. It needs about 100 MB of memory while nobody plays. Put HTTPS in front of it: nginx as below, Caddy, or a tunnel.

## Without Docker, behind nginx
Node 24 or newer is required: SQLite and TypeScript support come with it.

`/etc/systemd/system/partysmith.service`:
```ini
[Service]
User=partysmith
WorkingDirectory=/opt/party
Environment=NODE_ENV=production PORT=8787 DATA_DIR=/var/lib/partysmith
ExecStart=/usr/bin/npx partysmith start
Restart=always
StateDirectory=partysmith
LimitNOFILE=65536
[Install]
WantedBy=multi-user.target
```
nginx, inside the `server` block. Without the two upgrade lines the games load but never connect:
```nginx
location / {
  proxy_pass http://127.0.0.1:8787;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_read_timeout 75s;
  client_max_body_size 2m;
}
```

## Without a domain
Let's Encrypt gives certificates for public IP addresses. They last about six days, so renewal must be automatic. Port 80 has to be reachable from the internet. An address like 192.168.x.x can't get one.
```sh
acme.sh --issue --server letsencrypt -d 203.0.113.195 -w /var/www/html --cert-profile shortlived --days 3
acme.sh --install-cert -d 203.0.113.195 --key-file /etc/nginx/party.key --fullchain-file /etc/nginx/party.crt --reloadcmd "systemctl reload nginx"
```
acme.sh adds its own daily cron job. Check the certificate on the morning of the party.

## When strangers may use it
An open server is a service to the public, and you are the one who runs it. Set `MAX_PLAYING`, `NEW_PER_HOUR` and `PRIVACY_URL`, and say on that page who you are and how to report something. To delete a room before its time, with its photos and its evening page:
```sh
partysmith forget 123456                                       # or the link of the evening page
docker exec party node bin/partysmith.js forget 123456         # in Docker
```
Countries have their own laws about such services and about personal data. Look yours up before you share the address.

## Behind Cloudflare
Nothing to set in Partysmith: if the proxy next to it reports an address of Cloudflare, the visitor is taken from `CF-Connecting-IP`. Without that a whole city would share one rate limit. Somebody who comes past Cloudflare and writes that header is not believed.

- Get the certificate first, with the record set to "DNS only". Then switch the proxy on and set SSL to Full (strict).
- Pictures, sounds, fonts and scripts are kept at the edge by themselves, pages and `/api` are not. Don't add a "cache everything" rule: guests' photos are private.
- WebSockets work on every plan. A phone that loses its line comes back by itself.
- Turn on Smart Tiered Cache. Leave Rocket Loader, Bot Fight Mode and Web Analytics off: they add scripts to the pages.
