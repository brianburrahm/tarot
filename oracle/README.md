# Claude Oracle setup

The website is a static GitHub Pages app. The Claude key must stay in a server-side secret, never in index.html or oracle.js.

1. Create an API key and enable API billing at https://platform.claude.com/settings/keys. Set a low workspace spending limit.
2. From this repository's oracle directory, run `npx wrangler@latest login`, then `npx wrangler@latest deploy`. The configuration includes an approximate per-IP limit of three requests per minute.
3. Run `npx wrangler@latest secret put ANTHROPIC_API_KEY` and paste the Claude key into the terminal prompt. Run `npx wrangler@latest secret put ORACLE_ACCESS_CODE` and enter a separate, strong random code shared only with trusted testers. The worker refuses requests until both secrets exist.
4. If your key requires a workspace ID, set ANTHROPIC_WORKSPACE_ID as a Worker secret or variable. The defaults are claude-haiku-5-5 and API version 2023-06-01; set CLAUDE_MODEL or ANTHROPIC_VERSION as Worker variables if your API configuration requires different values.
5. Copy the deployed HTTPS Worker URL into ORACLE_ENDPOINT in the root oracle.js file and commit. Only the URL is public. Never commit either secret.
6. Draw ten cards, enter the Oracle access code, and click Read my spread. Test an incorrect code, correct code, empty question, reset and changed question. Confirm API billing and analytics. For public release replace the shared code with verified user authentication and enforce per-user quotas and a hard usage budget.

Until the URL is configured, the app offers Copy reading prompt and Open Claude, which do not use the owner's API. The site sends the question, card positions, names and meanings only on request, not the user's written interpretation. Analytics record events, not questions or readings. No Oracle response is persisted by this integration.
