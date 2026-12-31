# Activate sign-in and recovery

Use **Resume Gap Mapper** as the app name. The production site is `https://resume-gap-mapper.vercel.app`. Use this same address for sign-in and callback registration.

Save each pair below in [Vercel environment variables](https://vercel.com/akshitamittal156-7252/resume-gap-mapper/settings/environment-variables) for **Production**. Mark secrets and passwords sensitive. Keep all six values server-side and out of chat, Git and screenshots. Each pair can be enabled independently.

## Google

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), select or create a project. Set the app name, support email and audience. Add your test account if the app is in testing.
2. Create a **Web application** OAuth client. Use the production site as the authorized JavaScript origin.
3. Add this exact authorized redirect URI.

       https://resume-gap-mapper.vercel.app/api/auth/callback/google

4. Save the client ID as `GOOGLE_CLIENT_ID` and client secret as `GOOGLE_CLIENT_SECRET`. Check audience settings before sharing publicly.

## GitHub

1. [Register an OAuth app](https://github.com/settings/applications/new) under your account. Enter the app name and production homepage above. The Vercel deployment integration is separate.
2. Set the authorization callback URL to

       https://resume-gap-mapper.vercel.app/api/auth/callback/github

3. Register the app and generate a client secret. Save the ID as `GITHUB_CLIENT_ID` and the secret as `GITHUB_CLIENT_SECRET`.

## Gmail

1. Enable 2-Step Verification on the sending account and [generate an app password](https://myaccount.google.com/apppasswords) named Resume Gap Mapper. See [Google's eligibility notes](https://support.google.com/accounts/answer/185833) if unavailable.
2. Save the sender address as `GMAIL_USER` and the generated app password as `GMAIL_APP_PASSWORD`. Never enter your regular Google password.
3. Once both are configured, email sign-in requires verification, including for previously unverified users. They can request another link when signing in. Keep Gmail operational while verification is required.

## Deploy and check

Redeploy the latest production build in [Vercel](https://vercel.com/akshitamittal156-7252/resume-gap-mapper/deployments) after changing the variables. Open [Account](https://resume-gap-mapper.vercel.app/?dashboard=1) in a private window. The [signed-out capability response](https://resume-gap-mapper.vercel.app/api/account?op=list) should list both providers and show `mailEnabled` as true. This checks configuration presence only.

- Test each provider with a separate account. Automatic account linking is disabled. Use the original login method for an existing address.
- Register with an inbox you control. Confirm the verification link within one hour and sign in.
- Sign out, request a password reset, and use the link within 30 minutes. Confirm the new password works and the link cannot be reused.
- For a local regression run `npm test`. It uses a simulated inbox and test provider IDs. No production email is sent.
