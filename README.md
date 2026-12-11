# Household Finance

A shared budget, spending, baskets and goals tracker for two people. Plain HTML, CSS and JavaScript. No build step, no server, no accounts.

Built from `Project_Finance.xlsx`: the same budget lines, income sources, baskets and goals.

## Put it online (GitHub Pages)

1. Create a new repository on GitHub and upload everything in this folder (keep the folder structure).
2. Repository **Settings > Pages > Build and deployment > Source: GitHub Actions** (the included workflow deploys on every push to `main`). Or choose "Deploy from a branch", `main`, `/ (root)`.
3. Open `https://<your-user>.github.io/<repo>/` on both phones and add it to the home screen.

The site contains **no financial data**. Your numbers live in the browser and, if you connect it, in your Google Sheet.

## Share data between two people

Without this step each device has its own copy.

1. Open your Google Sheet, **Extensions > Apps Script**, paste `apps-script/Code.gs`.
2. Change `SECRET` to a long random phrase.
3. **Deploy > New deployment > Web app**. Execute as: *Me*. Who has access: *Anyone*. Copy the web app URL.
4. In the site: **Settings > Share between two phones**. Paste the URL and the same secret on both devices. Save and connect.

The app stores its data in a hidden `_app_data` tab of that sheet and syncs every 30 seconds and after each change. If both of you save at the same moment the later one is asked to reload the first one's version.

## Everyday use

- **Budget**: planned monthly amount per person, yearly bucket amounts, autopay switches.
- **Income**: expected income per month.
- **Spending**: add entries (also contributions to baskets/savings and spending from baskets). "Add planned contributions" books the month's planned basket and savings money in one click.
- **Baskets, Goals**: balances, allocations and "how much per month to hit the target".
- **Settings**: names, year, currency, backup (JSON), CSV export, demo data.

## Notes

- Privacy: the Apps Script secret is the only gate on your data. Keep the repo's `Code.gs` secret changed locally in the script editor, not committed.
- Browsers can clear site storage. Download a backup from Settings now and then.
