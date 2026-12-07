# Fidget Orbs website

Static GitHub Pages storefront. Product names, prices, colors, and photos are in `products.js`; product photos live in `Assets/`.

## Orders

The order page submits each order to a Google Form. The form response sheet is the order list. Until `order-config.js` contains the form response URL and all five question entry IDs, the page will not accept orders or show a sent confirmation.

1. Sign in to the Google account that will manage Fidget Orbs orders.
2. Create a Google Form named **Fidget Orbs orders** with questions in this order: **Name**, **Phone**, **Spinner**, **Quantity**, **Requests**. Set Quantity to a number question. Requests can be optional.
3. In Responses, create a spreadsheet.
4. Add a tab named **Totals** and put this formula in cell A1:

   ```
   =QUERY(FormResponses1!A:F, "select D, sum(E) where D is not null group by D label D 'Spinner', sum(E) 'Total ordered'", 1)
   ```

5. In the form, use **Get pre-filled link** and enter sample answers. Use the generated URL to find the `entry.123456` ID for each question. Copy the form's response URL ending in `/formResponse`.
6. Paste the response URL and the five `entry.` IDs into `order-config.js` (`name`, `phone`, `product`, `quantity`, and `requests`). Keep the exact form question order above so the Totals formula uses the right columns.
7. Publish the site with GitHub Pages.

The browser submits to Google Forms in a hidden frame. Google does not expose its response contents to this site, so the confirmation indicates that the response page loaded; check the response spreadsheet to confirm the row arrived. Do not collect payment card details or passwords in the form.

## Products and prices

Edit `products.js` to change the catalog. Prices are displayed in ETB. Update the product list and the order form together if you change product IDs.

## Legacy files

`Code.gs`, `config.js`, `status.js`, and `order-status.html` belong to the previous Apps Script order tracker. The current order page does not use them.
