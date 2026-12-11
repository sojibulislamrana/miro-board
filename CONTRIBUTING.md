# Contributing

Thanks for considering a contribution. Keep changes focused and describe the behavior they change.

## Before opening a pull request

1. Create a branch for the change.
2. Install dependencies with `npm install`.
3. Run `npm run lint` and `npm run build` when the change affects the app.
4. For interface changes, include a short description and screenshots where useful.

There is no automated test suite configured yet. Add tests when introducing behavior that can be tested independently.

## Pull request notes

- Explain the problem and the approach.
- Mention any required Convex schema or environment changes.
- Do not include `.env.local`, API keys, deploy keys, user data, or generated build output.
- Keep credentials in service dashboards or ignored local environment files.
- Make pull from `development` or `feature` branch 

## Reporting bugs

Include the steps to reproduce, expected behavior, actual behavior, browser and operating system, and relevant console or server errors. Remove secrets and personal data from logs before posting.
