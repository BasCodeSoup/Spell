# Spell
Top-down 2D game of swords and rune spells, in medieval pixel art: duels, and a small world to explore on your own.

**[Play it in your browser](https://bascodesoup.github.io/Spell/)**, against the bot, a friend on a controller, or a practice dummy.

To run it yourself, open `index.html` in a browser; there is no build step.

- `js/sim.js` fight rules, 60 steps a second, deterministic, no drawing or devices. Move numbers are in `MOVES`, tunable ones in `DEFAULTS`.
- `js/bot.js` bot, `js/input.js` keyboard, mouse, touch and controllers, `js/render.js` drawing, `js/synth.js` makes the sound effects from noise and struck tones (no recordings), `js/audio.js` plays them, `js/main.js` menus and loop.
- `MUTED` in `js/pixels.js` sets how much colour the whole picture keeps; spells keep more of it than the land. A dash puts you ahead of walking once: until you have paid that back (`lead` in `js/sim.js`) you walk slower and dash shorter, so dashing in a row is never faster than walking.
- The pixel art is drawn in code, 16 art pixels per unit of the arena: `js/pixels.js` pixel buffer and sprite cache, `js/scene.js` meadow, wall and surroundings, `js/sprites.js` knights, swords, spells and ground effects. `js/render.js` puts it together and scales it up.
- The adventure runs on the same fight rules, with more fighters and a grid of tiles instead of an arena (`s.world` in `js/sim.js`). `js/world.js` has the maps, monsters, gear, runes, growth and saving, without any drawing; `js/worldart.js` paints it; `js/adventure.js` has its bars and screens.
- Adding to the adventure: a monster is a row in `MONSTERS`, a place a function in `MAPS`, both in `js/world.js`. Gear is in `js/items.js`: a base is a row in `GEAR` (attack or kind of defence, and the attributes it asks for; `attackOf`, `defenceOf` and `needsOf` turn that and the item level into numbers), a modifier a row in `MODS` (text, slots, value at level 1 and at 40), a one-of-a-kind item a row in `UNIQUES`. What modifiers do in a fight is in `js/sim.js`, wherever it reads `perks`; duels never have them. New looks go in `LOOKS` in `js/sprites.js`.
- The province: `js/country.js` has the three cities, the small towns, roads, rivers, the stretches of open country (`LANDS`) and what you come across there (`STAY`: camps, dens, farms, ruins); `MOVED` says where each domain lies. `js/places.js` is hand-written: Lindenford, its valley, and for every domain a chain of places with their middle, size, depth (0 at the border, 1 at the ruler) and what stands there. `js/province.js` holds the creatures (`add`), the zones (`ZONES`) and turns all of it into tiles; everything is checked for reachability.
- Dungeons: a row in `DELVES` in `js/dungeons.js`, with its stairs in `STAIRSDOWN` in `js/country.js`. Each people's gear and what two and four pieces do together: `RACES` in `js/items.js`.
- Your own pictures for monsters: put a PNG in `art/skins/` and name it in `js/skins.js`, which explains the layout.
- Growth is planned for level 40: `curve()` goes from 0.6 to about 5 times a duel fighter. The zones cover levels 1 to 40.
- Progress is saved in the browser under `spell.adventure`.
- `archive/` holds the page and renderer from before the pixel art.
- Tests: `node --test tests/sim.test.mjs tests/world.test.mjs`
- Spell balance: `node tests/balance.mjs` casts every shape on every path at moving targets; the numbers it leads to are in `BALANCE` in `js/sim.js`
- The runes of the adventure are in `js/runes.js`: names, descriptions and the level from which they drop. Numbers 1 to 4 are the runes of the duel, 11 to 14 only exist in the adventure; what they do is in `js/sim.js` (`roam` for paths, `from` for origins, `twist` for elements) and how they are evened out in `REACH`. `node tests/runes.mjs` compares them. What a rune can carry on top is a row in `TRAITS` in `js/world.js`.
- Spells live in `js/sim.js` too: `RUNES`, `SHAPES`, `ELEMENTS`. Marks left on the floor are in `state.marks`; `affect` and `react` hold the element reactions.
- Arenas are the `ARENAS` table in `js/sim.js`: with or without an edge, pillars and walls, holes and fire grates. The menu lists whatever is in the table; `js/scene.js` paints the ground by arena name.
- Characters are the `HEROES` table in `js/sim.js`: only numbers, copied into `kit` on each player. Their looks are in `js/sprites.js`, in the same order.
