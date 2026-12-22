# Handover

Last updated 22 December 2026. Keep this file and the Drive document “Kashi • Project handover (start here)” in step.

## What the owner wants

A real-feeling simulated Varanasi where they organise a treasure hunt every week. Players join, follow clues from place to place as in a real-world hunt, and win cash. Everything (dates, prizes, clues, rules) must be changeable from an admin dashboard without touching code.

## Decision: no entry fee

The owner asked for paid entry with cash prizes. This was not built. Section 2(g) of India’s Promotion and Regulation of Online Gaming Act 2025, in force since 1 May 2026, bans any online game played for a fee in expectation of winning money, whether skill or chance. Offering one or processing its payments carries up to 3 years in prison and/or a fine of up to ₹1 crore. Hunts are free to enter and the organiser or a sponsor funds the prize. Do not add entry fees, paid hints or paid retries to a cash-prize hunt without written advice from an Indian gaming lawyer. The sources read did not explicitly cover sponsor-funded prizes, so the owner should confirm that model with a lawyer too.

## History

1. `75d10c0`: single-player game. Five fixed seals, nine ghats, answers in the browser, progress in localStorage, single-file `Kashi.html`.
2. Branch `weekly-hunt`: server, accounts, dashboard, 59 named ghats, 27 landmarks, live Varanasi daylight. The single-file build and the Python playtest were removed because hunts now need the server.

## How it fits together

- `server.js`: HTTP, SQLite and all judging. No packages beyond Node 24.
- `geo.js`: coordinates, collisions and `reachable()`. Used by the game and the server, which refuses a hiding place nobody can walk to.
- `street.js` 3D engine, `scenery.js` temples and people, `map.js` 2D map, `main.js` player screens, `admin.js` dashboard.
- `practice.js`: the public practice hunt, created only on an empty database.
- `city.json`, `landmarks.json`: map data. Units are metres east and south of 83° E, 25.3° N.

## Rules to keep

- The repo is public. Never commit real clues, answers, `data/` or `.env`.
- The server sends a player only their current clue. `server.test.js` checks this.
- Everyone races the same clock: finishing time plus hint penalties. Clue count is frozen once play starts.
- Prizes are paid by hand after the organiser confirms results. The dashboard only records the payment.

## Known limits

- Mobile numbers and emails are not verified, so one person can open several accounts. Check identity before paying.
- The server trusts the position a browser reports. Wrong tries force a wait that grows with repeated misses, and the dashboard shows every try, but a modified browser can jump around the map.
- Building heights, façades and temple shapes are simplified. Real phones have not been tested, only a phone-sized Chrome window.
- Rate limits are held in memory: run one server process.
- Check Esri’s imagery terms before a public launch.

## Next

Host it on HTTPS with backups of `data/hunt.db`; legal check; OTP sign-in; test on real phones; more detailed models of the main ghats.
