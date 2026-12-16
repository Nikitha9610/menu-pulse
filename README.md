# Menu Pulse

**MorselMark** is a responsive restaurant menu builder with a pink, cyan, and lavender theme.

## Preview

Open `index.html` in a modern browser. Google Fonts and QRCode.js load from CDNs, so an internet connection is needed for those assets.

## Features

- Restaurant name, cuisine, address, and feedback email fields
- Add dishes and prices
- Search Google Images for a dish, then upload a selected photo for the preview
- Guest menu preview and QR code generation/download
- Feedback form that opens the guest's email app

## Prototype limitations

This is a static front-end prototype. Sign-in is for demonstration only; it does not create secure accounts or save restaurant data on a server. A local preview can generate a QR code, but its `file://` URL cannot be opened from guests' phones. Deploy to a public HTTPS address before sharing the QR code.

Uploaded photos appear in the current browser preview. The QR link omits locally uploaded image data, so guest-visible photos require public image URLs or hosted image storage. Feedback opens the guest's configured email app and requires a restaurant feedback email.

## Render

Create a Render Static Site connected to this repository and publish the repository root (`.`). No build command is needed; Render serves `index.html` directly.
