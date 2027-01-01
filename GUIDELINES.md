# Guidelines

These are the decisions behind Dragon Island. Follow them when you change or add anything.

## Text the child reads

The player is about 7 years old. Every text the child sees must be easy to read alone.

- Use short sentences with everyday words. One idea per sentence.
- Write "Let's", not "Let us". Contractions are fine.
- Avoid hard words. For example, say "big rocks", not "boulders", "bells", not "chimes", "golden", not "brass", "extra challenge", not "side quest", and "coin gate", not "toll gate".
- Talk to the child directly and be friendly: "You solved the whole island!"
- Questions ask one thing: "How many fish does each one get?"
- Buttons are 1 to 4 words.
- The parents' pages may use adult language, but they must still be correct and clear.
- Check long texts on a small phone, upright and sideways. The talk bubble and buttons must fit.

## Languages

All text lives in `src/lang.js`. English, Dutch and German have exactly the same keys. A new text gets all three at once.

- Translate the meaning so it sounds natural to a child in that language. Don't translate word for word.
- Keep every placeholder (`{name}`, `{a}`, `{b}` ...). The story sums use `{a}` and `{b}` exactly once each (`npm test` checks this).
- Use the right word for the thing. A windmill has "wieken" in Dutch and "Flügel" in German, not sails.
- German: islands are feminine, so write "zur {land}", "von der {land}" and "auf der {land}". The times sign is `·`.
- Dutch: "Op je plaats... Klaar... Af!" for a countdown, and "één" with accents when it means the number one.
- Story sums use the right tense ("Yesterday you read ...").

## Points and rewards

- Hearts or stars come only from going forward. Nothing pays twice: replaying a finished stop pays nothing (`src/earn.js`).
- Later islands pay more.
- A sum with more than 2 wrong picks pays nothing.
- The one exception: a small daily reward for review sums, at most 11 a day. Parents can switch it off.

## Learning flow

- A stop is short: 8 sums, with at most 2 extra after mistakes. No mastery gating and no grinding. The child must keep moving.
- Coverage comes from asking unseen sums first, from reviews after days, and from more islands.
- Lots of plus and minus come before multiplication. Tables start on Snow Island and are never asked before it, not even as review.
- Taking long is a sign of struggle. A slow right answer is not counted as solid, comes back sooner and shows in the report. It never blocks the child or costs points.
- Clock questions: reading the clock is the exercise. Never say the start time in text or aloud ("What time is it 30 minutes later?").

## Helpers and hints

- Plus and minus: the child chooses a helper (split it as at school, the number line, or try alone). The helper is a choice, never forced.
- Tables: no splitting. The hint is the nearest 5× or 10×, then add or take off the rest.
- The bow and arrow puzzle fills in one number. Both numbers are open only after clean play.
- A sum's answers appear after 0.5 seconds, so a quick tap can't pick one by accident. That moment never counts as the child's time: time on a sum, and the friendly monster's clock, start when the answers appear. The help button comes 5 seconds after that, so the child first thinks. Parents can change that wait (at once, 5, 10 or 20 seconds).

## The start

- The very first time, the child walks along the path alone and finds the egg. Then the egg stop starts.

## Islands and obstacles

- The island order: Dragon, Jungle, Farm, Volcano, Market, Candy, Odd and Even Caves, Money, Mystery, then Snow (the first tables), Pattern Reef, Crystal, Measuring, Graph Garden, Star, Weight, Clock, Story.
- Odd and even, missing numbers, patterns and bar charts are not tables, so they may come before Snow Island. On Mystery Island every new sum has a missing number (7 + ? = 15). After a mistake the retry is the plain sum with help.
- Missing numbers (3 + ? = 7) and "which one makes 7?" start on Mystery Island, halfway through the game. Before it every sum is asked straight (3 + 4 = ?), also by the big dragons of Challenge Island. The bow and arrow puzzle is a game, not a sum, and stays on the early islands.
- Sharing Island (division) comes later. Don't build it until the owner asks.
- Every island has its own obstacles. Don't repeat an obstacle from another island.
- The friendly monster comes once per island, halfway. It asks 3 sums from the next island. With 2 right the first time, in time, the child skips to the next island.
- During "feed the dragon", the boss and the extra challenge, the dragon faces the child and doesn't turn.
- The map is round. Challenge Island is in the middle with Shape Island beside it, and the islands of the journey lie in a ring around them, joined by bridges. All islands fit in one view, and zooming in shows the names and rope bridges.

## Challenge Island

- One big island where the big dragon of every island lives. A road sign shows the island's name and its kind of sums. The big dragons are friendly and each one looks like its own island.
- No menus to choose from. The child moves the dragon by holding a finger on the island and dragging; the dragon walks to the spot under the finger. Arrows round the dragon show this until the first drag. Moving must be smooth, with no bouncing at the edge of a path.
- The signs only point the way. Flying is allowed anywhere, and flying back to the square is a choice, never needed.
- Three easy warm-up gates come before each big dragon, then its hardest sums. Once the first gate is answered, the rest (the other gates and the big dragon) follows by itself.
- Flying never skips the warm-ups: flying over closed gates lands the dragon at the first one.
- After a big dragon the child walks back on their own. The big dragon must not block the view of the way back.
- A road opens when its island is finished. Only the first medal of each big dragon pays.

## Look and feel

- Colours and style follow the TourBus game.
- There's no smoke or exhaust behind the flying dragon.
- When the phone is sideways, nothing jumps around during a stop. The dragon, the child and the camera stay put, and the board is on the right.
- Question pictures, such as the clock, hang beside the dragon and are big enough to read.

## Saves and releases

- Old saves must keep loading. The key is `dragon-island`, `version: 1`. Never insert islands without a new row in `MOVED` in `src/route.js`.
- Only a version tag updates the public page. The owner makes the tags.
- Never put personal details about the player or the family in the repository.
