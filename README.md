# OrderFlow

A small order-entry tool for customer service staff. Create an employee profile, enter customer and product details, apply discounts and shipping, and track orders on a dashboard. Each order can be exported as a printable PDF invoice.

It's a static site: plain HTML, CSS and JavaScript, with no build step and no backend.

## Features

- **Sign-in screen:** enter your name to start. It appears on every order and invoice, and you can change it later from the profile button in the navbar.
- **Order form:** customer details, cash or card payment, and an editable product table.
- **Totals:** discount codes, shipping cost and 13% tax, calculated as you type.
- **Dashboard:** order count, revenue, amount collected, and order cards with Finish, PDF and Delete actions.
- **PDF invoice:** opens a print view in a new window (allow pop-ups for the site).
- **Light and dark themes:** follows your system setting, with a toggle in the navbar.
- **Responsive:** works on desktop, tablet and phone.

## Running locally

On Windows, double-click `start.bat` to open the app in your default browser.

Any static file server also works. For example:

```bash
npx serve .
```

Or put the folder in your web server's document root (for example `C:\wamp64\www\Customer-Service`) and open `http://localhost/Customer-Service/`.

You can also open `index.html` directly in a browser.

## Discount codes

| Code         | Discount |
|--------------|----------|
| `SAVE10`     | 10%      |
| `DISCOUNT15` | 15%      |
| `PLEASE`     | 50%      |

The codes are defined in `DISCOUNT_CODES` at the top of `Customer.js`.

## Limitations

- **No persistence.** Orders live in memory only, so a page reload clears them.
- **Not a payment system.** The card number field is only kept in memory and is never charged. Don't enter real card data.
- **Email domains are restricted.** Customer emails must use one of these providers: gmail.com, hotmail.com, yahoo.com, outlook.com, icloud.com, live.com.

## Project structure

```
index.html     Markup for the three pages (Setup, New order, Dashboard)
Customer.css   Styles and light/dark theme tokens
Customer.js    App logic: sign-in, products, totals, orders, dashboard
Invoice.js     Printable PDF invoice template (exportPDF)
```

## External dependencies (loaded from CDNs)

- [Geist](https://fonts.google.com/specimen/Geist) font (Google Fonts)
- [Tabler Icons](https://tabler.io/icons) webfont 3.19.0
- [GSAP](https://gsap.com/) 3.12.5, for small transitions and the dashboard count-up
