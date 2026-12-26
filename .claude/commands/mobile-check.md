Check how the site looks on phones, with Playwright in headless mode. Never open a browser window or play sound.

1. Run `node scripts/mobile-check.mjs $ARGUMENTS` (page names, then a phone; nothing = everything). It starts the dev server itself. If browsers are missing: `npx playwright install chromium webkit`. To be quick, run it once per phone at the same time: `small`, `iphone`, `pixel`, `galaxy`.
2. Look at every picture in `mobile-screenshots/`: sideways scrolling, cut-off or overlapping text, tiny buttons, broken menus or images. For the player also: the slide looks as on a computer, and the labels sit on the figure.
3. List the problems by page and phone, fix them without changing the desktop layout, take the pictures again and confirm each fix.
