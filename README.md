# YouTube Channel Age Checker

**Find out when any YouTube channel was really created — free, no sign-up.**

Paste a channel link, `@handle`, or channel ID and get the real creation
("Joined") date, the exact age in years / months / days, plus subscriber and
video counts.

🔴 **Live demo:** https://agedprofilez.github.io/youtube-channel-age-checker/

## Why this exists

A channel's age is the first thing to check before buying one. A channel
created in 2008 is worth far more than one created last month — but the
"Joined" date is easy to fake in a screenshot. This tool reads the date
straight from YouTube's own data, so it cannot be faked.

## Features

- ✅ Real creation date from the YouTube Data API — no guessing, no fake data
- ✅ Exact age: years, months, and days (plus total days)
- ✅ Subscriber count and video count
- ✅ Accepts channel URLs, `@handles`, channel IDs, and even video links
- ✅ No sign-up, no server, no database — everything runs in your browser
- ✅ Your API key stays in your browser and is sent only to Google

## How to use

1. Open the [live demo](https://agedprofilez.github.io/youtube-channel-age-checker/).
2. Paste a channel link (e.g. `https://www.youtube.com/@ChannelName`), a
   `@handle`, or a channel ID (starts with `UC…`).
3. Paste your free YouTube API key (see below) and click **Check Age**.

## How to get a free YouTube API key (about 2 minutes)

YouTube needs an API key to answer the request. The key is free, and it
stays in your browser — this tool never sends it anywhere except Google.

1. Open [Google Cloud Console — YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com)
   and sign in with any Google account.
2. Create a project if asked, then click **Enable** for the YouTube Data API v3.
3. Go to **Credentials → Create Credentials → API key** and copy the key.
4. Paste it into the tool. Done.

Free quota is 10,000 API units a day. One age check costs just **1 unit**
(a name search fallback costs 100), so a single key covers thousands of
checks a day.

## Run it yourself

No build step, no server. Just open `index.html` in a browser, or serve the
folder with any static host (GitHub Pages works out of the box).

## Buying an aged channel?

Verify the age first — then browse aged YouTube accounts on
[AgedProfilez](https://agedprofilez.com/) —
[aged YouTube accounts](https://agedprofilez.com/product-category/aged-youtube-accounts/).

## Privacy

- No tracking, no analytics, no cookies.
- Your API key is stored only in your browser's local storage (if you tick
  "Remember key"), and is sent only to `www.googleapis.com`.
- No data is sent to any other server — there is no server in this project.

## License

MIT — see [LICENSE](LICENSE).
