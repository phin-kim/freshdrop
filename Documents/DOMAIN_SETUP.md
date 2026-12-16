## NEW DOMAIN SETUP:

- Head into cloudflare domain section, cick add domain
- Select connect an existing domain `this is after purchasing a domain`
- Type the domain into the input box and click continue
- Choose the free plan and continue
- You will be taken to this page ![alt text](image.png) that is the cloud flare page for DNS record review page
- Head into the dns provider (where you bought the domain name) and check whether they have an option to export the dns records, bind the file and click import in cloudflare for it to do all the other work
- Else If Hospinnacle doesn't support export, click the blue + Add record button and manually enter the required records one by one according to the actual configuration at Hospinnacle. The key records to add are:

Record Type | Name | Content | Purpose
A | @ | Server IP | | Root domain resolution
CNAME | www | freshdrop.co.ke or server address | www subdomain resolution
MX | @ | Mail server address | Email reception
TXT | @ | SPF record | Email anti-spoofing
TXT | \_dmarc | DMARC record | Email policy

- Before switching name severs, it is recomended to set A/Cname records pro
  xy status to DNS ONLY wait until domain becomes active and confirm website is accessible then switch to orange cloud to avoid proxy related issues during migration
- We need to finish cloudflare A and Cname records b4 going to hostpinnacle to change the nameservers
- In the target section in the CName just write [www]
- Cloudflare will give u name servers copy them and paste them into hostpinnacle and save changes
- Wait for propagation

## 301 REDIRECTS

- Open freshdop.co.ke go to rules and next redirect rules and create a rule
- Fill in the **Request URL -> http*://*freshdop.co.ke/\*** and the **Target URL -> https://freshdrop.co.ke/${2}** and e status code is 301
- Click deploy
  **_NB Ensure that the freshdop.co.ke is proxied for the redirect to take effect_**
- We encountred chroms securty popup so what we did is went to custom filter instead of wildcard and in the expression field i have this **_(http.host eq "freshdop.co.ke" and not starts_with(http.request.uri.path, "/.well-known/"))_**
- And then in the target URL ***https://freshdrop.co.ke${http.request.uri.path}***
- In the server run

```bash
grep -r "server_name" /etc/nginx/
```

this will list all the server name lines and the file paths

```bash
sudo nano /etc/nginx/sites-available/default ## identify the server_name and ensure it has server_name freshdrop.co.ke www.freshdrop.co.ke freshdop.co.ke www.freshdop.co.ke;
 ## Save the file
 sudo nginx -t
 sudo systmectl reload nginx
```

- Running this 2 [curl -i https://freshdop.co.ke/.well-known/assetlinks.json] and [curl -i https://freshdrop.co.ke/.w

ell-known/assetlinks.json] should return http : 200

### THE STEPS ABOVE WERE WHAT I FOLLOWED AND DOCUMNETED WHE I WAS SETTING UP USING DEEPSEEK INFORMATION THE ONE BELLOW IS GEMINI'S INSTRUCTIONS

# End-to-End Guide: New Domain + Cloudflare DNS + Vercel Hosting

A complete checklist for connecting a newly purchased domain (e.g., via Truehost) to Cloudflare DNS and deploying a frontend on Vercel with clean SSL, canonical redirects, and Android Digital Asset Links (`assetlinks.json`) support.

---

## Phase 1: Connect Your Domain to Cloudflare

1. **Create/Open Site in Cloudflare**
    - Log into the [Cloudflare Dashboard](https://dash.cloudflare.com/) and click **Add a site**.
    - Enter your root domain (e.g., `freshdrop.co.ke`) and select the **Free** plan.
    - Ignore or delete any default registrar parking records (such as shared hosting `A` records) imported during the scan.

2. **Update Nameservers at Your Registrar (e.g., Truehost)**
    - Copy the two assigned Cloudflare nameservers (e.g., `*.ns.cloudflare.com`).
    - Log into your domain registrar's client area, open **Manage Nameservers** for your domain, switch to **Custom Nameservers**, and paste both Cloudflare nameservers.
    - _Verification:_ Wait until Cloudflare shows the domain status as **Active** (typically 5–30 minutes).

---

## Phase 2: Add the Domain in Vercel

1. **Attach Domains to Your Vercel Project**
    - Open your project in **Vercel Dashboard > Settings > Domains**.
    - Add your root domain (`example.com`) and `www` subdomain (`www.example.com`).
    - Vercel will display the exact DNS records required for your specific project (either an `A` record like `76.76.21.21` or a project-specific CNAME like `<hash>.vercel-dns-017.com`).

2. **Set Primary Domain & Redirect Strategy**
    - Decide on one canonical host (either `example.com` or `www.example.com`).
    - **Standard setup:** Set your canonical host to **Production (No Redirect)** and let Vercel redirect the secondary variant (`308`) to the canonical host.
    - **Exception (Android TWA / `assetlinks.json` on multiple domains):** If Android Digital Asset Links must return `200 OK` on _both_ a primary domain and a legacy/typo domain, set **all** domain variants in Vercel to **No Redirect** and handle conditional redirects in `vercel.json` (see Phase 4).

---

## Phase 3: Configure DNS Records in Cloudflare

1. **Add Vercel's Exact DNS Records**
    - Go to **Cloudflare > DNS > Records** for your domain.
    - Remove any conflicting `A`, `AAAA`, or `CNAME` records on `@` and `www`.
    - Add the exact records shown in your Vercel Domains panel:
      | Type | Name | Target / Content | Proxy Status |
      | :--- | :--- | :--- | :--- |
      | `CNAME` (or `A`) | `@` | `<value-from-vercel>` | **DNS only (Grey Cloud)** |
      | `CNAME` | `www` | `<value-from-vercel>` | **DNS only (Grey Cloud)** |
    - _Note:_ Cloudflare automatically flattens `CNAME` records on the root `@` domain.

2. **Keep Proxy Off (Grey Cloud) for SSL & Performance**
    - Leave **Proxy status** set to **DNS only (grey cloud)**.
    - Why: Vercel handles global CDN edge caching, DDoS mitigation, and automatic Let's Encrypt SSL certificates directly. Enabling Cloudflare's orange proxy hides real visitor IPs from Vercel, adds latency, and can break SSL renewals.

3. **Verify SSL Issuance**
    - Return to **Vercel > Settings > Domains** and click the **Refresh** icon next to each domain.
    - Wait for `Generating SSL Certificate` to turn into a **blue checkmark**.

---

## Phase 4: Redirect a Secondary/Typo Domain Without Breaking `assetlinks.json`

If you own a typo or secondary domain (e.g., `freshdop.co.ke`) that must redirect users to your main domain (`freshdrop.co.ke`), while still serving `/.well-known/assetlinks.json` with `HTTP 200` (since Android fails verification on any `301`/`308` redirect):

1. Attach all variants (`freshdrop.co.ke`, `www.freshdrop.co.ke`, `freshdop.co.ke`, `www.freshdop.co.ke`) to the same Vercel project with **Redirect to: No Redirect**.
2. Place your `assetlinks.json` file at `public/.well-known/assetlinks.json` in your frontend repo so it builds as a static JSON file.
3. Add a conditional redirect in your root `vercel.json`:

```json
{
    "redirects": [
        {
            "source": "/:path((?!\\.well-known/assetlinks\\.json).*)",
            "has": [
                {
                    "type": "host",
                    "value": "(www\\.)?freshdop\\.co\\.ke"
                }
            ],
            "destination": "[https://freshdrop.co.ke/:path](https://freshdrop.co.ke/:path)*",
            "permanent": true
        },
        {
            "source": "/:path((?!\\.well-known/assetlinks\\.json).*)",
            "has": [
                {
                    "type": "host",
                    "value": "www.freshdrop.co.ke"
                }
            ],
            "destination": "[https://freshdrop.co.ke/:path](https://freshdrop.co.ke/:path)*",
            "permanent": true
        }
    ]
}
```
