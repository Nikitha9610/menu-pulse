# Menu Pulse

Menu Pulse is a static restaurant-menu builder. It has no account sign-up, authentication provider, or database. A completed menu is encoded into its share link and QR code, so scanning it opens the menu on any device without a backend.

## Features

- Responsive pink, cyan, and lavender design with motion that respects reduced-motion settings.
- Add restaurant name, cuisine, address, feedback email, and up to eight dishes.
- Search matching dish photos and paste public image URLs.
- Generate and download a QR code or copy the share link.
- Guest feedback opens an email to the restaurant.

## Limits of the static version

- Menus are carried in their share links; QR codes may be too dense if a menu contains long descriptions or many large image URLs.
- There is no online account or central database. Editing a menu means generating and sharing a new QR code.
- Photos must already have public image URLs. File uploads need a storage backend, which is intentionally not included.
- Feedback is sent through the guest's email app; Menu Pulse does not collect feedback centrally.

## Run locally

Serve this folder over HTTP (for example with the VS Code Live Server extension). The QR library and fonts load from CDNs, so an internet connection is needed.
