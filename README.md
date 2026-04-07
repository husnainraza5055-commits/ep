# Easypaisa Payment Link App

This project gives you a small hosted payment page for Easypaisa.

Your customer opens your page, clicks the pay button, and the server generates the signed Easypaisa request using your secret hash key.

## What it does

- Shows a simple payment page at `/`
- Lets you prefill amount and title in the URL
- Redirects the customer to Easypaisa hosted checkout
- Completes the Easypaisa `Confirm.jsf` handshake
- Shows the final payment result page
- Includes a `/health` endpoint for Render health checks

## Setup

1. Install packages:

```powershell
npm install
```

2. Create your local env file:

```powershell
Copy-Item .env.example .env
```

3. Fill in these values in `.env`:

- `EASYPAY_STORE_ID`
- `EASYPAY_ACCOUNT_ID`
- `EASYPAY_HASH_KEY`
- `APP_BASE_URL`
- `EASYPAY_TRANSACTION_POST_URL` if Easypaisa gave you an exact transaction URL
- `EASYPAY_CONFIRM_URL` if Easypaisa gave you an exact confirm URL
- `EASYPAY_POSTBACK_URL` if you already have an approved postback URL
- `DEFAULT_PAYMENT_METHOD` should stay `CC_PAYMENT_METHOD` or `IB_PAYMENT_METHOD` for hosted checkout
- `TRUST_PROXY=true` when deploying behind Render or another proxy

## Run

```powershell
npm start
```

Open:

- `http://localhost:3000/`

Example shareable link:

- `http://localhost:3000/?amount=2500.0&title=Invoice%20Payment`

## Deploy To Render

1. Push this project to a GitHub repository.
2. In Render, create a new Web Service from that GitHub repo.
3. Render will detect [render.yaml](E:/PlayConsoleProjects/eppasyaproject/render.yaml).
4. In Render environment variables, set:

- `EASYPAY_STORE_ID`
- `EASYPAY_ACCOUNT_ID`
- `EASYPAY_HASH_KEY`
- `APP_BASE_URL`
- `EASYPAY_TRANSACTION_POST_URL`
- `EASYPAY_CONFIRM_URL`
- `EASYPAY_POSTBACK_URL` if Easypaisa requires a specific registered callback URL

5. Deploy the service.
6. After Render gives you a public URL, set `APP_BASE_URL` to that exact `https://...onrender.com` URL and redeploy.

Your health check will be:

- `/health`

## Push To GitHub

```powershell
git init
git add .
git commit -m "Prepare Easypaisa payment app for Render"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

## Important notes

- Keep `EASYPAY_HASH_KEY` only in `.env`. Never expose it in frontend code.
- `APP_BASE_URL` must be your public HTTPS URL when you go live, because Easypaisa redirects back to your app.
- Production checkout can use `https://easypay.easypaisa.com.pk/tpg/?` and then confirm via `https://easypay.easypaisa.com.pk/easypay/Confirm.jsf`.
- If Easypaisa gave you exact production, sandbox, or postback URLs, set them in `.env` so the app uses those instead of defaults.
- The current implementation uses Easypaisa hosted checkout and AES-ECB encrypted `merchantHashedReq`.
- Hosted checkout should use `CC_PAYMENT_METHOD` or `IB_PAYMENT_METHOD`. Mobile-account (`MA`) and OTC flows use Easypaisa's separate API flow, not this redirect page.
- `EASYPAY_ACCOUNT_ID` is saved in config for future inquiry/Open API work, but the hosted checkout page itself mainly needs `storeId` and `hashKey`.

## References used

The implementation follows the public Easypaisa post-method flow and confirm handshake described in the Easypaisa integration guide mirror on Scribd, plus public integration examples:

- [Easypaisa Integration Guide mirror](https://www.scribd.com/document/398008969/easy-paisa-open-cart)
- [Stack Overflow hosted form example](https://stackoverflow.com/questions/50349025/angular-5-simple-form-with-action-is-not-working)
