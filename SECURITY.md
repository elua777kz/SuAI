# Security policy

## Supported versions

SuAI is an early-stage MVP. Security fixes are made on `main` and in the latest release only.

| Version | Supported |
|---|---|
| 0.1.x | ✅ |

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately through GitHub: on the repository's **Security** tab, choose
**Report a vulnerability**. If that button is not available, contact the maintainer
(GitHub: `elua777kz`) through the contact details on their GitHub profile and ask for a private channel.

Please include:

- the affected version or commit, and the component (API endpoint, frontend page, configuration);
- steps to reproduce, or a proof of concept;
- the impact you expect (data exposure, unauthorised writes, denial of service, …).

You will receive an acknowledgement as soon as the maintainer can respond. This is a volunteer
project with no guaranteed response times. Please allow a reasonable period for a fix before
public disclosure.

## Security-relevant design

- **Write endpoints.** `POST /api/v1/sensors/{code}/readings` and `POST /api/v1/weather/sync`
  require the `X-API-Key` header matching `SUAI_INGEST_KEY`, compared in constant time.
  Authentication runs before the request body is parsed. Both endpoints are disabled
  (HTTP 503) while no key is configured.
- **Read endpoints** are unauthenticated by design in this MVP. Do not expose a deployment
  holding private farm data to the public internet without a reverse proxy that adds
  authentication.
- **CORS** allows only the configured origins (`SUAI_CORS_ORIGINS`) with `GET` and `POST`.
- **Input validation.**
  - Readings are range-checked: VWC 0–100 %, battery 0–100 %, signal −150 to 0 dBm.
  - At most 5,000 readings per request.
  - Timestamps more than 10 minutes in the future are rejected.
- **Static files** are served only from the configured build directory. Path traversal is rejected.
- **Secrets** belong in environment variables or `backend/.env`. `.env` files and
  databases are git-ignored. Never commit real keys.
