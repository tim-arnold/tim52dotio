# Cloudflare Zero Trust — Client Authentication Setup

## Context

The `/evals/firefly-tutoring` path on `tim52.io` is protected by Cloudflare Zero Trust Access. This doc covers how to grant clients access using their existing Microsoft (Hotmail/Outlook) or Google accounts — no passwords or OTP emails required.

One-Time PIN was the initial approach but Cloudflare's free plan does not support custom email providers, making OTP unreliable with Gmail and Hotmail. OAuth via Microsoft Entra ID or Google is the better solution.

---

## Option A: Microsoft Entra ID (for Hotmail / Outlook / Live accounts)

### Step 1: Register an app in Azure

1. Go to [portal.azure.com](https://portal.azure.com) and sign in with any Microsoft account
2. Search for **Microsoft Entra ID** in the top search bar
3. Go to **App registrations → New registration**
4. Fill in:
   - **Name:** `Cloudflare Zero Trust` (or anything descriptive)
   - **Supported account types:** Select **"Personal Microsoft accounts only"** — this covers Hotmail, Outlook.com, and Live.com addresses
   - **Redirect URI:** Leave blank for now (you'll add it in a moment)
5. Click **Register**

### Step 2: Note your credentials

On the app overview page, copy:
- **Application (client) ID** — you'll need this for Cloudflare
- **Directory (tenant) ID** — for personal Microsoft accounts, use `consumers` in Cloudflare rather than this value

### Step 3: Create a client secret

1. In the left sidebar, go to **Certificates & secrets → Client secrets → New client secret**
2. Add a description (e.g., `Cloudflare Access`) and set an expiry (24 months is fine)
3. Click **Add** and immediately copy the **Value** — it's only shown once

### Step 4: Add the redirect URI

1. In the left sidebar, go to **Authentication → Add a platform → Web**
2. Enter the Cloudflare callback URL:
   ```
   https://<your-team-name>.cloudflareaccess.com/cdn-cgi/access/callback
   ```
   Replace `<your-team-name>` with your Zero Trust team name (Zero Trust → Settings → Team name and domain)
3. Click **Configure**

### Step 5: Configure Entra ID in Cloudflare Zero Trust

> **Unverified:** Cloudflare's [Entra ID guide](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/entra-id/) is written for organizational tenants and asks for admin-consented Graph permissions (`Directory.Read.All`, `GroupMember.Read.All`) that personal accounts can't grant. It doesn't document `consumers` as a Directory ID. Leave **Support Groups** off and run **Test** after saving. If it fails, use **Generic OIDC** instead with issuer `https://login.microsoftonline.com/consumers/v2.0` and the same client ID and secret.

1. Go to **Zero Trust → Integrations → Identity providers → Add new identity provider → Azure AD**
2. Enter:
   - **App ID:** your Application (client) ID from Step 2
   - **Client Secret:** the secret value from Step 3
   - **Directory ID:** enter `consumers` (not your actual tenant ID) — this tells Cloudflare to accept personal Microsoft accounts
3. Save

### Step 6: Update the application policy

1. Go to **Zero Trust → Access → Applications → Evals: Firefly Tutoring → Edit**
2. Under **Authentication**, ensure **Microsoft Entra ID** is selected as an allowed login method
3. In the **Policy** (Client: Firefly Tutoring), set the rule to allow the client's specific email address:
   - Selector: **Emails**
   - Value: the client's Hotmail/Outlook address
4. Save

---

## Option B: Google (for Gmail accounts)

### Step 1: Create a Google OAuth app

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (or use an existing one)
3. Go to **APIs & Services → OAuth consent screen**
   - User type: **External**
   - Fill in app name, support email, and developer email
   - No scopes needed — just save and continue through to the end
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - Authorized redirect URIs: add your Cloudflare callback URL (same format as above)
5. Copy the **Client ID** and **Client Secret**

### Step 2: Configure Google in Cloudflare Zero Trust

1. Go to **Zero Trust → Integrations → Identity providers → Add new identity provider → Google**
2. Enter the Client ID and Client Secret from Step 1
3. Save

### Step 3: Update the application policy

Same as Option A Step 6 — add the client's Gmail address as an allowed email in the policy.

---

## Overlapping applications

The **Evals: Firefly Tutoring** app (`tim52.io/evals/firefly-tutoring`) and the broader **Evals** app (`tim52.io/evals`) share a root path. Cloudflare applies the more specific path's policy regardless of list order, and the specific app does not inherit rules from `/evals`. So the Firefly policy alone decides who gets in, and it must include your own email if you want access there too. See [Application paths: policy inheritance](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/).

---

## Testing

1. Open an incognito/private browser window
2. Navigate to `tim52.io/evals/firefly-tutoring`
3. You should see a login screen with the Microsoft (and/or Google) option
4. Sign in with the client's account — if the policy email matches, access is granted
