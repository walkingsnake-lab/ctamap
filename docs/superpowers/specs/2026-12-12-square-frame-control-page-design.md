# Square frame control page: design and plan (Dec 12, 2026)

Short design for the frame's control page, and the task list that builds it.
Follows `2026-12-12-square-frame-firmware-design.md`. Decided with Jake on
Dec 12; the look is the approved mockup "Square frame control page"
(https://claude.ai/artifact/GaHimuzoaARvSgH7BSVEcK).

## Intent

The S3's buttons are behind the frame's back, so the frame needs a way to
be controlled from the couch. The board serves one small page on the home
WiFi; a phone opens it and changes what the frame shows.

## Decided by Jake

- The board serves its own page. No Fly server, no account.
- Changes apply at once; a **Save button** makes them survive a power cut.
- The palette can be **Auto** (rotating) or one fixed palette of the six.
- Look as mocked: near-black ground, system font, Jersey 20 for the title
  and the brightness reading, views as a two-column grid, accent **teal**
  (`#38e8c6`).

## Approaches

1. **Page in the firmware, small JSON API on the board (picked).** One HTML
   file with its script, compiled in; the page reads and posts settings.
   Works with the internet down. A page change needs a USB flash.
2. **Server-rendered form posts (no script), as Trackside's setup page.**
   Simpler, but every tap reloads the page and the slider can't apply live.
3. **Page hosted elsewhere, talking to the board.** Page changes without a
   flash, but a secure page cannot call a plain-HTTP board on the LAN.

## Design (builder's calls unless listed above)

- **Address:** `http://squareframe.local` (mDNS) and the IP printed on
  serial. Port 80. Not served in bring-up mode or without WiFi.
- **API:** `GET /` the page; `GET /api/state`; `POST /api/set` (form
  fields, any subset); `POST /api/save`. Both POSTs answer with the state.
- **Fields:** `view` 0..5, `rotate` 0/1, `view_min` 1..120, `palette` -1
  (auto) or 0..5, `overlay` 0/1, `cap` 0.2..1.6 (amps). An invalid value is
  rejected and changes nothing; unknown fields are ignored. The cap can
  never be set above `kCapMaxAmps` (1.6) from the page.
- **No password** (home WiFi, personal build). POSTs must carry the header
  `X-Frame: 1`, which a page on another site cannot send, so a stray web
  page cannot change the frame.
- **Settings gain** `view` (the view asked for; also where the frame starts
  after power-on) and `palette`. `Show` reads them each frame. Rotation
  moves on from the chosen view without rewriting the setting.
- **Storage:** the saved settings are one short string in the board's
  flash (NVS namespace `sqframe`, key `cfg`), in the same `key=value&...`
  form the API takes. Loaded at start; a bad or missing string means
  defaults. Flash is written only on Save.
- **Page:** plain HTML, CSS and script in `firmware-frame/page/index.html`,
  generated into `src/page.h` (`scripts/build-frame-page.js`; a test keeps
  them in step). It polls the state every 2 s. Jersey 20 loads from Google
  Fonts and falls back to the system font when the phone is offline.
- **The draw loop** serves at most one request per frame.

## Non-goals

Spotify, WiFi setup from the page, updates over WiFi, a password, more than
one frame.

## Tasks

1. **Settings and Show:** `Settings::view`, `Settings::palette`,
   `kCapMaxAmps`; Show follows `view` changes, starts on it, and holds a
   pinned palette. Tests in `show_test.cpp`.
2. **control.{h,cpp}** (plain C++): `apply_setting`, `apply_form`,
   `save_form`, `state_json`. Tests in `control_test.cpp` /
   `control.test.js`: every field's bounds, junk rejected with nothing
   changed, unknown fields ignored, save/load round trip, bad saved string
   gives defaults, JSON shape.
3. **Page:** `page/index.html`, `scripts/build-frame-page.js`, `src/page.h`,
   a test that they are in step and that the page uses only the API's
   fields. Checked in a real browser against a stand-in server before
   hand-off.
4. **Device:** web server, mDNS, flash load and save, in `device.cpp` and
   the sketch; README and CLAUDE.md. CI is the compile check.
