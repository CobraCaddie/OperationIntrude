# Stealth Game - Demo

A classic-style 2D stealth game (256x192) that runs in the browser. This is the demo.

## Run it

1. Add the assets (the repository has no pictures or sounds). Either unzip `stealth-demo-assets.zip` here (loose files, `assets/ASSETS.md` lists them), or unzip `stealth-demo-assets-packed.zip` (one scrambled file, `assets/assets.pak`, that cannot be browsed or previewed; it is used instead of loose files when present). Either way `assets/` must end up next to `index.html`. The packed file only keeps casual browsing out: a browser has to unpack it to play, so it is not protection against someone who studies the page.
2. Serve the folder with any web server (a page cannot read files by itself) and open it:
   - `python3 -m http.server 8000` then open http://localhost:8000
   - or push it to GitHub and turn on GitHub Pages (the `.nojekyll` file is already here).

No server access to the assets folder (e.g. GitHub Pages without the assets in the repository)? Open the page and press CHOOSE ASSETS ZIP (or drop the zip on it): either assets zip works. It is kept in that browser only (IndexedDB, nothing is uploaded), so it is asked once per browser; clearing the site data forgets it.

If the pictures are missing the game says so on its start screen.

## On a phone or tablet

The page notices a touch screen and switches to a sideways layout with an on-screen controller (D-pad, A / B / X / Y, item and weapon buttons, START and MENU). Hold the phone sideways; FULLSCREEN and HIDE (controls) are at the top. Tap the menus directly as usual. Add ?touch=1 to the address to force it on a computer, ?touch=0 to turn it off.

## Co-op without a server

Press CONNECT TO CO-OP on the title screen. One player picks I'M HOSTING and sends the code to a friend; the friend picks I'M JOINING, pastes it and sends the reply code back.
It connects the two browsers directly (WebRTC), so nothing has to be installed or hosted. Up to 4 players: the host makes one code per friend.

