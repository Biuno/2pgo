# 2pGO launch kit

Replace `[LINK]` with your real address once the site is hosted.

## 1. Before you post anywhere

- [ ] Host it: custom domain (e.g. `2pgo.app`/`2pgo.fun`, ~€10/yr) on Netlify, Cloudflare Pages or GitHub Pages
- [ ] In `index.html`, change `og:image` and `twitter:image` to the full address (`https://yourdomain/og-image.png`). Facebook, WhatsApp and LinkedIn need a full address.
- [ ] Paste your link into https://www.opengraph.xyz to check the preview card
- [ ] Record the gameplay video (shot list in section 4)
- [ ] Add simple, privacy-friendly analytics (Plausible, Umami or Cloudflare Web Analytics) so you can see which channel brings players
- [ ] Optional: a "Challenge a friend" share button (I can add it; it would share `[LINK]?play=<game>`)

### Game links (new)
`?play=<id>` opens a game straight away. Use these in posts:
`hockey` · `pool` · `sumo` · `tanks` · `pingpong` · `hoops` · `darts` · `minigolf` · `penalty` · `snakes` · `checkers` · `connect4` · `ttt` · `ultimate` · `reversi` · `mancala` · `memory` · `mathduel` · `rps` · `tug` · `quicktap` · `race` · `bowling` · `archery` · `curling` · `flick` · `sky` · `slice` · `stack` · `wobble` · `bricks` · `jumprace` · `colors` · `dice` · `dots` · `gomoku` · `hex` · `morris` · `pong`

Example: `[LINK]?play=hockey`

## 2. Launch list (dated)

Over the holidays, families and friends are in one room with one phone, so lead with that angle now.

| When | Where | What | Asset |
|---|---|---|---|
| Sat 19 – Sun 20 Dec | Hosting + itch.io | Go live, set up the itch.io page (HTML5, tags below) | `og-image.png`, all `story-*.png` |
| Mon 21 Dec | TikTok / Reels / Shorts | Video #1 "Games for Christmas with your family, one phone" | video |
| Tue 22 Dec | r/WebGames | Post #A | video or `story-1` |
| Wed 23 Dec | Friends & family WhatsApp | Personal message #F | link preview |
| 24–31 Dec | TikTok / Reels | One clip every 1–2 days, one game each (hockey, sumo, tanks, pool, tug of war) | video |
| Mon 28 Dec | r/AndroidGaming + r/iosgaming | Post #B (web app, no store) | `square-1080` |
| Sat 2 Jan | r/boardgames (check rules: self-promo is often only allowed on set days) | Post #C (checkers, mancala, hex, nine men's morris) | screenshot |
| Tue 5 Jan | Hacker News, Show HN | Post #D (tech angle) | link only |
| Wed 6 Jan | Product Hunt | Launch #E (00:01 Pacific time) | `og-image`, `story-*` as gallery |
| Thu 7 Jan | r/SideProject, r/InternetIsBeautiful | Short version of #A | `og-image` |
| Jan, week 2 | CrazyGames, Poki, GameDistribution | Submit the 3–5 strongest games as standalone builds | per-game screenshots |
| Jan, week 2 | Newgrounds, GameJolt | Upload HTML5 build | same |
| Jan, week 3 | Parent/teacher blogs, "best 2 player games" lists | Email pitch #G | `og-image` |
| Ongoing | Search | One page per game ("Air Hockey 2 Player Online Free") | – |

**itch.io tags:** `local-multiplayer`, `2-player`, `two-player`, `party-game`, `board-game`, `casual`, `mobile`, `html5`, `free`, `pvp`

**Reddit rules of thumb:** post from an account that has some history, put the link in the post itself (not a link-only post) where the subreddit allows it, reply to every comment in the first 2 hours, and don't post to several subreddits on the same day.

## 3. Post drafts

### #A Reddit, r/WebGames
**Title:** I made 39 two-player games you play on one phone (free, no download)

> Hand the phone across the table: each player gets one side of the screen. Air hockey, sumo, tanks, pool, checkers, tug of war and more. No ads, no sign-up, works offline once loaded, and there's a bot if you're alone.
>
> [LINK]
>
> Favourites so far: Air Hockey and Sumo Push. I'd love to know which games feel unfair or confusing.

### #B r/AndroidGaming / r/iosgaming
**Title:** Free 2-player games on one screen, as an installable web app (no store, no ads)

> I wanted local two-player games without ads every round, so I built 2pGO. Open it in your browser, choose "Add to Home Screen", and it runs full-screen and offline. 39 games, plus a tournament mode where most wins takes the cup.
> [LINK]

### #C r/boardgames
**Title:** Free pass-and-play versions of checkers, mancala, hex and nine men's morris for one phone

> Made for waiting rooms and trains: classic two-player board games on one screen, each player on their own side so nobody has to turn the phone. Free, no account. [LINK]

### #D Show HN
**Title:** Show HN: 2pGO – 39 two-player games on one screen, in plain JavaScript

> 2pGO is an installable web app of local two-player games: each player gets half the screen. It's plain JS and Canvas with no framework and no build step, and everything, the icons included, is drawn in code. There's a small physics helper for the puck and ball games, and a service worker makes it work offline. About 9k lines in total.
>
> I'd love feedback on touch input with two people on one screen; that was the hardest part to get right.
> [LINK]

### #E Product Hunt
- **Product Hunt page:** https://www.producthunt.com/posts/2pgo (draft, editor: https://www.producthunt.com/posts/2pgo/edit)
- **Video:** https://www.youtube.com/watch?v=-wFecKCaiBg
- **Name:** 2pGO
- **Tagline (≤60):** 39 free two-player games on one phone
- **Description:** Grab a friend and share one screen. Air hockey, pool, sumo, tanks, checkers and 34 more, each player on their own side. No download, no sign-up, no ads. Works offline and installs to your home screen.
- **First comment:** why you built it, your favourite game, and what you'd like feedback on.
- **Gallery:** `og-image.png`, then `story-1` to `story-4`, then the video.

### #F WhatsApp / friends
> I built a little thing for the holidays 🎄 39 two-player games on one phone, no app needed. Try air hockey against someone next to you: [LINK]?play=hockey

### #G Email pitch to bloggers / list writers
**Subject:** A free one-phone 2-player game collection for your list

> Hi [name], I liked your post "[their article]". I made 2pGO, 39 free two-player games played on one phone (air hockey, checkers, sumo, tanks…). It has no ads, needs no sign-up and runs in the browser. If it fits your list, here's the link and a preview image: [LINK]. Thanks either way!

### Short-video captions
- "POV: you and your sibling have one phone and a grudge" (sumo / tanks)
- "Games to play with your partner while waiting for food" (air hockey)
- "Christmas with the family but make it competitive" (tug of war / quick tap)
- Hashtags: `#2playergames #gamesforcouples #familygamenight #phonegames #boredgames`

## 4. Video shot list (record on a real phone, vertical)

Two people's hands on one phone from above, on a table or couch, with real reactions.

1. 0–2 s: hook text on screen ("2 players. 1 phone.") while the air hockey puck flies
2. 2–8 s: three fast cuts: sumo push-out, tank hit, pool break
3. 8–12 s: someone wins, confetti, the other player groans
4. 12–15 s: home screen scroll, ending text "39 games · free · link in bio"

Record at 1080×1920. Add trending audio in the app you post with, not before.

## 5. Files in this folder

| File | Use |
|---|---|
| `og-image.png` (1200×630) | Link previews (also copied to the site root), Product Hunt thumbnail, Reddit |
| `square-1080.png` | Instagram post, r/AndroidGaming, Product Hunt gallery |
| `story-1-hockey.png` … `story-4-home.png` (1080×1920) | Stories, video covers, itch.io / store screenshots |
| `templates/` | The HTML templates and capture script, to redo the images (serve the site, change the captions, run `cap.mjs`) |
