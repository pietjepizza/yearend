# Pulse: a live meeting deck with anonymous voting

The whole meeting runs from this app: slides, live anonymous polls that race across the big screen, the Improvement Awards with one live vote and three awards, an AI warm-up, a timeline with the workload, a kudos wall, a live Q&A and a "YES WE CAN!" finale. People join by scanning a QR code once and stay in for the whole session. Nobody logs in and no names are collected.

**The content is private.** The public website holds only the app. The presentation itself (slides, timeline, notes, polls) lives in a small Supabase database: the presenter screen opens it with the **presenter key**, and phones get only the poll questions, with the join code that the QR code on the big screen carries. Every page tells search engines not to index it.

## Using it on the day

1. Open `presenter.html` on the laptop connected to the projector and enter the presenter key once ("Remember on this computer"). The key never shows in the address bar.
2. Press **?** for the **presenter guide**: full screen, every key and button, a before-you-start checklist and a check for placeholders still in the content.
3. Press **F** (or F11, or Ctrl ⌘ F on a Mac) for full screen.
4. Click **Reset** twice to clear test votes.
5. Optional: in the guide, click **Open presenter view**. It opens on your laptop with your speaker notes, the next screen, live counts, a clock and big Next/Back buttons. The projector follows it.
6. Optional: use your **phone as a clicker**. On the start page, scan the QR code on the **Phone remote** card with your phone (or open `presenter.html#notes` on it) and enter the presenter key. **Back**, **Next** and **Reveal** stay at the top while you scroll through your notes. Test it on the venue network first: if it blocks live connections, the big screen follows a couple of seconds later (mobile data avoids that).

| Key | Action |
| --- | --- |
| → / Space / Page Down (clicker) | Next screen; phones follow |
| ← / Page Up | Previous screen |
| H | Reveal results, or hide them again. Award: the reveal. Timeline: skip the animation. Tug of war: start, and again for a rematch. |
| F | Full screen on or off |
| S | Snow on or off |
| U | Bring back removed words, Q&A questions and kudos |
| C, then C | Clear the votes of the current question |
| ? / Esc | Open or close the presenter guide |

Move the mouse to show the control bar: ← →, Reveal now, Snow, Reset (click twice), Full screen and Guide. Click a word in the word cloud to remove it. In the Q&A, click a question once to mark it answered and again to hide it.

## What's in the show

| Screen | What happens |
| --- | --- |
| **Join** | A big QR code with how it works: scan once, vote and react, watch your answers live. Fully anonymous. Players pop in with secret names such as "Captain VLOOKUP". |
| **Polls** | A countdown, then a reveal with confetti and an upbeat headline. Answers race along their lanes and words float in as bubbles. |
| **Slides** | Title, agenda (compact when it is long), sections, highlights, quotes. Text in `[brackets]` is highlighted as a placeholder. |
| **Bar chart** | A calm, businesslike revenue reveal: the earlier years grow in quickly, then this year (the last bar) builds up quarter by quarter with a live counter on top that turns gold when it passes last year. The outlook rises (hatched), the total settles and the takeaway fades in. No confetti or flashes on this screen. Reported figures are solid, the outlook is hatched. A takeaway sits beside it (a badge, a big figure, a few points and a tagline) and the source in the footer. Use public figures only. |
| **Improvement Awards** | Three colleagues each tell the story of an improvement. "Meet them" shows the three and the awards to come, with a photo circle per presenter (taken from `team`: "A & B" gives two circles). Fill them on the presenter screen like the new joiners' photos: hover a card and click the camera, or drag a photo onto a circle. The photos stay on that laptop and are never uploaded; then each story gets its own **slide from the presenter's laptop** (a `local` step per improvement, see below). After the last story there is **one vote** with three awards (for example Impact, Innovation and Inspiration): on their phone everyone goes through the awards one at a time (a tap picks the story and moves on to the next award) and locks in all three at once. Anonymous. While the votes come in, the big screen shows a live race: per improvement a moving bar with its share of all picks and a "+1" as votes land, and on each card a badge (in the award's own colour) for the award it leads right now. When the lead changes, the badge flies to its new card. Press H for the reveal: nothing moves, because the badges already sit on the right cards. The race bars fade, and one award at a time the badge lights up where it stands as the award ("Winner", in its own colour, with the prize and a burst of sparkles), and then the finale. The awards go to different improvements (each at least one) in the way that matches the most votes in total, so the room's favourite gets the award it scored best on; on an exact tie, chance decides (a pick seeded by the votes, so the big screen, the phones and the presenter view agree). The live badges follow the same rule. The phones wait for the reveal (about 7 seconds) and then show who won what. (A single-winner vote and the older 1 to 5 ratings also still work, see below.) |
| **AI warm-up** | Five minutes before a colleague takes over with the AI app and event: how often do you use AI (a baseline to ask again later), **guess the next word** (the room's words next to an illustration of how a language model ranks the next word), **spot the hallucination** (one made-up sentence in an AI answer, marked on the reveal with why it is wrong) and which task you would hand to AI first. Then a handover slide to a colleague, a **film** and a save-the-dates slide. |
| **Film** | A private HTML file (for example a teaser with sound) opens in the middle of the slide: the deck's header, title and footer stay around it, and the HTML itself plays in a frame (it stays HTML, nothing is turned into a video). It starts when its screen opens. **H** or the button in the presenter view or on the phone remote: skip to the end, or play it again. Next stops it. Phones show "Watch the big screen". (`fullscreen: true` covers the whole screen instead.) |
| **New colleagues** | A `shoutouts` slide: a card per person (up to 4 in one row; 5 to 10 in two rows). Give a person a `ring` to colour their circle by team: `orange`, `green`, `yellow`, `purple`, `blue`, `teal`, `pink`, `red` or a `#hex` colour (without it the ring is gold). The presenter can **type each name, job title and team on the slide itself**: click it on the presenter screen and type, Enter goes to the next one, Escape cancels, an empty field shows the placeholder again. Each card can also show a **photo** instead of the initials: hover a card and click the camera, or drag photos onto the cards (several at once fill the next cards; large phone photos are scaled down). Typed text and photos are kept by the browser on that laptop only, like the slide from your laptop: they are not in the content, not online and never on the phones, and they are still there after a reload. Hover a photo for Replace and Remove. The presenter view counts what is filled in. Each person in the content is `{ name, title, team }`. Text and photo belong to the card's position, or to a person's `photo` id when you give one. |
| **Slide from your laptop** | For a confidential slide: the slide's header and footer stay, and in the middle a frame shows a file from the presenter's laptop (PNG, JPG or PDF; export the PowerPoint slide as a picture). Choose it with the button or drag it onto the slide. The browser keeps it on that laptop only (it is remembered after a reload, Remove deletes it): nothing is uploaded, not to GitHub, not to Supabase, and the phones only see "Look up!". Replace and Remove appear when you move the mouse over it. Load it before the session, on the laptop that runs the presenter screen. Templates in the deck's style are in `templates/`. For the improvements there is one PowerPoint per presenter (`improvement-1-template.pptx` to `improvement-3-template.pptx`, preview in `improvement-template-preview.png`): a picture of your slide with the story in three steps (problem, what we did, result), one big picture, before and after, the building blocks and an empty canvas. Click the picture icon in a frame, or select the frame and paste. `strategy-template.pptx` has an example with three pillars, a **building blocks** slide to copy from (text styles, card, big numbers, tags, arrows, timeline, checklist, progress bars, steps, key message, an editable chart and icons, each block grouped; preview in `building-blocks-preview.png`), an example built from those blocks and an empty canvas. Fill a slide in PowerPoint; File > Export > PNG gives 1920 x 1080. `strategy-background.png` is the background alone and `strategy-example.png` the pillar layout with placeholder text. |
| **The road ahead** | A clean Gantt-style timeline: workstreams as thin bars and milestones on a month axis, holidays shaded, the key milestone as a gold line, and the peak weeks shaded gold with "look out for each other". Underneath, a team workload line worked out from how everything overlaps. Key figures (key moments, weeks to go-live, one team) count up beside the title. |
| **Recap** | "Thank you for your honesty!" Each poll's result with a **We'll do** pledge. |
| **Kudos wall** | Section 02: colleagues thank each other from their phones: pick a kind (Thank you, Hero of the year, Team player, Calm in the storm, Energy boost), write who it is for and a line. One card at a time sits in the spotlight (a new one goes there straight away); the others form a wall. Click a card to remove it, U brings it back. |
| **Tug of war** | Just before the finale: every phone is on Team Debit or Team Credit (picked at random, about half and half). Press H: 3-2-1, then "PULL!" and 20 seconds of tapping. The rope and its gold knot follow the pulls live; the winner gets gold, confetti and fireworks. H again for a rematch. |
| **Live Q&A** | People ask anonymously on their phones and upvote each other's questions. The big screen shows them ranked live. |
| **Finale** | Rally lines, a giant "YES WE CAN!", fireworks and confetti. A few seconds later the holiday moment: the lines make way, baubles drop from the string lights, the snow thickens and a golden "Happy holidays" lands letter by letter with the thank-you line beneath. Phones turn into a **CHEER!** button with the holiday greeting. |
| **February check-in** | Extra screens after the finale (Next never runs into them). Open them from the presenter guide: the energy question again, with **December's score beside today's**, plus a go-live question. Same QR code. Don't press Reset first if you want the comparison. |

After the event, **Download results** in the presenter guide saves a one-page summary (all polls, the Improvement Awards vote, the pledges and the Q&A questions) that you can share or print as PDF.

## Edit the content

The content is `questions.json`. It is **not in git**: it lives on your own computer and in Supabase. `questions.example.json` shows the structure with example text.

```bash
PULSE_KEY=<presenter key> npm run content:pull   # download the current content into questions.json
# edit questions.json
PULSE_KEY=<presenter key> npm run content:push   # upload it; the live screens use it on the next load
```

To keep the key dates off the live presentation for a while, `npm run dates:hide` parks the real timeline in a private archive (behind the presenter key, never shown on any screen) and puts a neutral "date TBD" timeline live; `npm run dates:show` puts the real one back. Both need `PULSE_KEY`.

The main parts of `questions.json`:

- **`show`**: the running order. Every step has a `type` (`title`, `lobby`, `agenda`, `section`, `bullets`, `stats`, `shoutouts`, `quote`, `nominees`, `presenting`, `awards`, `question`, `roadmap`, `recap`, `qa`, `kudos`, `tug`, `chart`, `finale`), a short `nav` label and **`notes`** (shown in the presenter view). Steps with `extra: true` are the February check-in. A section starts a chapter in the bar at the top; `"chapter": false` keeps a step in the current one (for example a recap inside a closing section).
- **`questions`**: the polls. Each has a `title`, `context`, `wordPrompt`, `options` (`label`, `icon` such as `help:mail`, `help:notes`, `help:fx`, `help:translate`, `help:search`, `help:pen`, `help:chat`, `help:bot`, `help:shield`, `help:boost` or `chart:bull`, an optional `score` from 1 to 5 and a `note`), `takeaways` (the headline, picked by outcome) and a `pledge`. `group: "checkin"` marks check-in polls; `compareWith` shows an earlier poll's score beside the new one.
- **The Improvement Awards**: one question with `type: "award"`: a `title`, `context`, the `options` (one per improvement: `id`, `label`, `team` for the presenter and team, an optional `idea` in one line, and an optional `icon` for the picture on the `nominees` slide: `topic:report`, `topic:dashboard`, `topic:flow` or any `help:` icon), the `categories` (the awards: `id`, `label` as shown on the phones, `award` for the name on the big screen, `icon`, a short `hint`, an optional `prize` and an optional `color` for its live badge), and `prize` (what comes with each award, unless a category has its own). With as many categories as improvements every improvement wins exactly one. A `nominees` step with that `question` introduces the three and the awards, a `question` step runs the vote, and H reveals the awards. Without `categories` the vote has one winner: one tap per phone, `prize` for the winner and `winnerText` (`{winner}` is filled in), with the vote shares at the reveal. Older style: one question per improvement with `type: "rate"` and `group: "award"` (`presenter`, `team`, `idea`, a `prompt` and `options` with an `award` name each), a `presenting` step during the talk and an `awards` step to reveal the awards.
- **The AI warm-up**: questions with `group: "ai"` are numbered on their own and stay out of the recap. `type: "nextword"` takes a `sentence` with `___` for the blank, one option, a `model` list (`word`, `p` in %, shown as an illustration) and a `lesson`. `type: "spot"` takes the sentences as `options`, with `correct: true` on the made-up one (never sent to the phones), a `prompt`, an `explain` and a `lesson`.
- **`chart`** steps: `bars` (each with a `label`, a `note`, a `total` text and `parts` of `label` and `value`; a bar of one part needs no part `label`, its total sits on top; an outlook part adds `max` for its range and `outlook: true` for the hatching), `unit`, `callout` (`badge`, `value`, `label`, `points`, `tagline`) and `source`.
- **`tug`** and **`kudos`** steps: the tug of war takes `teams` (two names) and `seconds`; the kudos wall takes `title`, `subtitle` and, for the simulator, `demo` cards.
- **`roadmap`**: the timeline. `start`/`end` (the date range), `holidays` (`label`, `start`, `end`), and `rows` of `items`: bars (`start`, `end`, both days included, `fade`, `key`) and milestones (`date`; `key: true` makes it the gold line). `weight` sets how much an item adds to the workload, `peakZone` (default 55) where the gold peak weeks start, and `stats` the figures beside the title.
- **`countdown`**: the chip at the top right, counting the days to a `date`.
- **`finale`**: `lines` (the rally lines), `title` ("YES WE CAN!"), `holidays` (the holiday greeting; `""` leaves out the holiday moment) and `thanks` (the line beneath it).
- **`local`** steps: `local` names the slot (for example `"strategy"`), with an optional `title`, `subtitle` and `label` (footer). The file itself is never in the content.
- **`film`** steps: `title` and `subtitle` above the frame, `label` in the footer, and `media` names the film, `media/<media>.html` on your computer (the `media/` folder is not in git). `npm run content:push` uploads it to Supabase next to the content, only when it changed, and the presenter screens fetch it with the presenter key, so it never appears on the public website. It plays in a sandboxed frame. Test it in the simulator, or locally with `npm start`.
- **`backup`** and **`spareQuestions`**: screens and questions that are not in the running order but are kept for later. A step in `backup` keeps everything it had (text, notes); to use it again, move it back into `show` (and its question from `spareQuestions` back into `questions`). Nothing in them is shown, sent to the phones or checked by the presenter guide.
- `timer` (seconds per poll), `lobby`, `recap`, `ticker` (the light-hearted lines in the bottom ticker; it keeps the same reading speed however many lines there are) and `reactions`.

## Testing

- **Simulator** (`simulator.html`, after the presenter key): the presenter screen with live phones beside it and a control panel. Jump to any screen, run a simulated room of up to 120 players (they also ask and upvote Q&A questions), fire reactions.
- **Node server**, for a fully local run on your own network: `npm install`, then `HOST_KEY=letmein npm start`. Open `/host?key=letmein` (or `/host?key=letmein#notes` for the presenter view); phones open the address printed at startup. It reads `questions.json`, or the example if that is missing.

## How it is built

- `public/`: the app, shared by every mode: `core.js` (state, polls, Q&A, numbering), `host.js` (presenter screen), `join.js` (phone), `notes.js` (presenter view), `help.js` (presenter guide, results download), `lock.js` (presenter key and join code), `fx.js`, `icons.js`, `style.css`.
- `artifact/`: the bundled app and its transport (Supabase, claude.ai, or same-browser for the simulator).
- `server.js`: the local Node server with Server-Sent Events.
- `scripts/build-pages.js` builds `docs/` for GitHub Pages with **no content inside**. It fails if any text from `questions.json` would end up in a public page. `scripts/content.js` uploads and downloads the content.
- `supabase/`: the database. `pulse_live_voting.sql` holds the screen state and the anonymous answers; `pulse_private_content.sql` holds the content behind the presenter key and the join code. The presenter key and the join code are stored only as SHA-256 hashes. Never commit the key.

If a network blocks WebSockets, the pages fall back to checking every couple of seconds; reactions and the "connected" counter need the live connection. The presenter screens also check every few seconds while the live connection looks fine, and right away when the tab comes back into view, so a connection that silently stops delivering (a proxy, a laptop that slept, a background tab) never leaves the big screen behind: kudos, Q&A, votes and the phone remote keep coming through.

## Privacy

No names and no login. Phones get a random token so people can change their answer. Player names come from fixed word lists, so nobody can put their own text on screen as a name. Words and Q&A questions people type can be removed by the presenter with a click.
