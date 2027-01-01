# What has changed

Before 1.0 anything may change between versions, so a party pins an exact one. Update on purpose, and never in the week of the party.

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
