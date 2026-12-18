# Korea → Germany used car import: B2B margins

A static page that compares Mangocar's Korean stock with mobile.de prices, for a B2B import under fiscal clearance:

- Total cost = Korean price (USD → EUR) + sea freight + 10% duty + transport and TÜV. No import VAT.
- Margin = German market price ÷ 1.19 (net of VAT) − total cost.

## Germany → S.Korea (`de-kr.html`)

The same car pairs, the other way round: buy in Germany, sell in S.Korea.

- Total cost = German price ÷ 1.19 (export is free of German VAT) + transport to port and export plates + sea freight + Korean duty (8%, or 0% under FTA for EU, UK and US brands) + consumption tax 5% and education tax (30% of it) + port, broker and inland + certification (emissions, noise, safety).
- Margin = Mangocar price (USD → EUR) ÷ 1.10 (net of Korean VAT) − total cost.
- `data/cost-de-kr.json` – these cost assumptions, including the duty-free brands. Edit this file to change them.
- `data/bookmarks-de-kr.json` – bookmarks for this page. `data/excluded.json` is shared by both pages.

## Files

- `index.html`, `de-kr.html`, `assets/` – the pages.
- `data/data.json` – the comparison data, copied from https://hyunwook-in.github.io/mangocar-germany/.
- `data/bookmarks.json` – bookmarked model rows, shown for every visitor. Edit this file to change them.
- `data/excluded.json` – Mangocar listing codes left out because the trim does not match. Edit this file to change the list for everyone.
- `.github/workflows/update-data.yml` – copies the latest data once a week. Run it by hand under **Actions → Update data weekly → Run workflow**.

Bookmarks and "Not comparable" marks made on the page are kept in each visitor's browser. Use **Copy list for GitHub** on the page and paste the result into `data/excluded.json` to share the marks.
