# Hosting at home with a Cloudflare Tunnel

Friends reach `https://family2.<domain>` and `https://family3.<domain>` from anywhere. Nothing is opened on
your router; the `cloudflared` container makes an outbound connection to Cloudflare.

## 1. One-time Cloudflare setup
1. Get a domain and add it to Cloudflare (free plan). Cheapest: register one at Cloudflare Registrar or any registrar, then point nameservers to Cloudflare.
2. Cloudflare dashboard → **Zero Trust** → **Networks → Tunnels → Create a tunnel** → type *Cloudflared* → name it `academy`.
3. Choose **Docker**, and copy only the token (the long string after `--token`). Don't run their command.
4. Add three **routes** (Networking → Tunnels → academy → Routes → Add route → *Published application*):
   | Hostname | Service |
   |---|---|
   | `home.<domain>` (your own family) | `HTTP` → `summer-academy:3000` |
   | `family2.<domain>` | `HTTP` → `academy-family2:3000` |
   | `family3.<domain>` | `HTTP` → `academy-family3:3000` |
   (Container names resolve because cloudflared runs in the same compose network.)
5. **Zero Trust → Access → Applications → Add → Self-hosted.** Create one app per hostname (or one app covering both)
   with a policy *Allow → Emails* listing the allowed email addresses (for `home.` your own and your partner's; for the
   friends' hostnames, theirs). Visitors get a one-time code by email before they can even see the app. This is your real
   protection; the 4-digit PIN is only the second layer. The kid pages themselves have no login, so never skip this step.
   Set the application's **session duration** to 1 month so a child's tablet only needs the emailed code about once a month.

## 2. On the home machine
`.env` next to `docker-compose.yml`:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5-mini
PARENT_SESSION_SECRET=<openssl rand -hex 32>
TUNNEL_TOKEN=<token from step 3>
```
Start everything:
```
docker compose --profile tunnel up -d --build
```
Containers have `restart: unless-stopped`, so they come back after a reboot once Docker is running.

## 3. Keep the machine reachable (macOS)
- Docker Desktop → Settings → General → **Start Docker Desktop when you sign in**.
- Stop it sleeping while plugged in: `sudo pmset -c sleep 0` (display can still sleep). Closing a MacBook lid sleeps it regardless, unless it's on an external display, so use a Mac mini or leave the lid open.
- If the machine is off, the friends' sites are simply down (nothing is lost; data lives in Docker volumes).

## 4. Backups
Data is in the Docker volumes. Weekly, from the repo folder:
```
for c in academy-family2 academy-family3; do docker exec $c npm run db:backup; done
```
then copy the files out: `docker cp academy-family2:/app/data/backups ./backups-family2`.

## 5. Updating
`git pull && docker compose --profile tunnel up -d --build` (volumes are kept).

## Friends' first login
Open `https://family2.<domain>` → enter the emailed code → Parent → default PIN `1234` → change it in Settings → add their kids.
