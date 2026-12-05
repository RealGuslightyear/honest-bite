# Ingredient lists from pack photos

For products with no ingredient list typed into Open Food Facts, `ocr.py` reads the text that Open Food Facts'
Google Cloud Vision run found on the product's photos (AWS open-data bucket `openfoodfacts-images`) and keeps the
part that starts with "Ingredients/Ingredientes/...". Results are machine-read and unchecked.
`europe-missing.txt.gz`: 2,407,536 European barcodes (not Portugal) with no typed list in the OFF export of 2026-12-05,
most-scanned first. Edit `run.json` (start, count in chunks of `size`) and push to start a run on GitHub Actions.
Data: Open Food Facts, ODbL; photos CC BY-SA.
