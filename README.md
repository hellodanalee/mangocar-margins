# Korea → Germany used car import: B2B margins

A static page that compares Mangocar's Korean stock with mobile.de prices, for a B2B import under fiscal clearance:

- Total cost = Korean price (USD → EUR) + sea freight + 10% duty + transport and TÜV. No import VAT.
- Margin = German market price ÷ 1.19 (net of VAT) − 7.5% trim adjustment − €1,500 negotiation − total cost.

## Files

- `index.html`, `assets/` – the page.
- `data/data.json` – the comparison data, copied from https://hyunwook-in.github.io/mangocar-germany/.
- `data/bookmarks.json` – bookmarked model rows, shown for every visitor. Edit this file to change them.
- `data/excluded.json` – Mangocar listing codes left out because the trim does not match. Edit this file to change the list for everyone.
- `.github/workflows/update-data.yml` – copies the latest data once a week. Run it by hand under **Actions → Update data weekly → Run workflow**.

Bookmarks and "Not comparable" marks made on the page are kept in each visitor's browser. Use **Copy list for GitHub** on the page and paste the result into `data/excluded.json` to share the marks.
