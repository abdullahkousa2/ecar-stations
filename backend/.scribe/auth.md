# Authenticating requests

To authenticate requests, include an **`Authorization`** header with the value **`"Bearer {YOUR_ACCESS_TOKEN}"`**.

All authenticated endpoints are marked with a `requires authentication` badge in the documentation below.

Drivers get a token from <code>POST /api/v1/auth/login</code> (or <code>verify-otp</code>); dashboard staff from <code>POST /api/v1/admin/auth/verify-2fa</code>.
