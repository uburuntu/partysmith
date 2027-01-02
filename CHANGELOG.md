# What has changed

Before 1.0 anything may change between versions, so a party pins an exact one. Update on purpose, and never in the week of the party.

## 0.1.7, 2 January 2027
- **TVs from 2020 work.** The big screen now runs in Chromium 68 and newer, which is what LG and Samsung sets of 2020 have. Before, sets from before 2022 could show an empty screen. Every game is played on that old engine before a release. We test the engine, not every TV: try yours a day before the party.
- **A browser that is too old says so,** in English and Russian, and suggests a laptop with a cable.
- **Easier to use with a screen reader, a keyboard or weak eyes.** The menu on the phone closes with Esc, keeps the focus and gives it back. Switches tell a screen reader which one is chosen, and messages are read out. Small letters have more contrast, for example how many characters are left and the points under your name.
- Pictures can't be dragged off the page any more, and a quick double tap doesn't select the words on a button.
- **If your own game has a big screen:** flex `gap` doesn't work on those old TVs, margins do. `docs/games.md` has the list.

## 0.1.6, 2 January 2027
- **Headlines have a new font, Kuznya.** We drew it for Partysmith, and it replaces Unbounded in the lobby, on phones and in Charades. Names in Kazakh, Kyrgyz and Vietnamese are now in one font in headlines too, letters are larger in the same width, and a timer no longer jumps when a 1 comes up. It is one file of 16 KB instead of up to four with 100 KB. Anybody may use it: SIL Open Font License, source in `art/fonts/kuznya`.
- **If your own game names `"Unbounded"` in its CSS:** it is no longer included. Put the font into your party's `public/fonts` with an `@font-face`, or write `"Kuznya"`.

## 0.1.5, 2 January 2027
- Names in Polish, Czech, Turkish, Kazakh, Kyrgyz and many other languages are written in one font. Before, letters such as `ү`, `ł` and `ş` came from a font of the device. A phone fetches the extra letters only when a name needs them. The headline faces Unbounded and Dela Gothic One have no Kazakh and Kyrgyz letters at all, so those still look foreign in a headline.

## 0.1.4, 2 January 2027
- The server takes only what the phone makes as a guest's picture: a JPEG of up to 512 by 512 pixels and 350 KB. Before, anything up to 800 KB was kept and could be opened by its address.
- The link to your `PRIVACY_URL` is called "Rules, privacy, report", because it is also the way to report something. Say on that page how.

## 0.1.3, 2 January 2027
- "Page of the night", opened in the first second after a game, said that the page is gone. It opens now.
- For people who change Partysmith: `npm run e2e` plays every game in real browsers in about half a minute.

## 0.1.2, 2 January 2027
**Update if strangers can reach your server.** `ws`, the library for live connections, had five published holes that let anybody stop or overload a server. This version has the fixed one.

- On the phone's first page the last digits of the room code were cut off. The code fits now.
- One visitor can no longer open endless connections or flood a room with messages, and an IPv6 visitor can't get around the limits by changing the address.
- New: `partysmith forget <code or link>` deletes one room at once, with its photos and its evening page.
- The link to your rules and privacy page (`PRIVACY_URL`) now also stands where guests join, in the menu and on the evening page.
- The skill works when it is installed alone: `npx skills add uburuntu/partysmith`.
- Deleted rooms are overwritten in the database file, not only marked as free.

## 0.1.1, 1 January 2027
- **Renamed:** game folders and ids are now the English titles of the games: `jokes` is `punchline`, `gossip` is `broken-telephone`, `croc` is `charades`, `doodles` is `bad-art`, `lies` is `fib`, `top` is `top-answers`, `who` is `which-one-of-us`, `spy` is `impostor`, `solo` is `great-minds`, `wave` is `same-wavelength`, `clock` is `twelve-strikes`, `arcade` is `thumb-olympics`. A party made with 0.1.0 has to rename its folders.
- A saved room whose game no longer exists opens in the lobby, and a browser tab older than the server loads itself again.
- `partysmith check` also finds unknown placeholders and unknown fields inside `moment` and `colors`.
- A page of your own may have no stylesheet.

## 0.1.0, 1 January 2027
The first version: twelve games in English and Russian, a recorded host, the page of the evening, and parties as folders.
