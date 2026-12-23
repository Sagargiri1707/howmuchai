# howmuchai

**How much of your git year did AI co-author?**

```sh
npx howmuchai
```

It reads every repo on your machine, counts each commit once, and turns the answer into cards you can post. The scan runs locally.

<p>
<img src="docs/ai.png" width="32%" alt="Pink card showing the share of commits co-authored by AI as a field of squares">
<img src="docs/clock.png" width="32%" alt="Dark blue card showing commits by hour of day as a skyline">
<img src="docs/finale.png" width="32%" alt="Summary card with a coding type and seven numbers from the year">
</p>

<sub>Pictures use made-up data.</sub>

## Run it

Needs Node 20.11 or later and git. With no folders it searches your home folder. To search less:

```sh
npx howmuchai ~/code ~/work
```

The page opens when it is ready. Use the arrow keys to move, then **Save this card** for a 1080×1350 PNG.

| Option | What it does |
| --- | --- |
| `--year 2025` | Reads another year |
| `--email you@work.com` | Counts only this address. Repeat it for several |
| `--name Sam` | Changes the name on the cards. `--name ""` removes it |
| `--reveal` | Allows your top repo and file name on the cards |
| `--json` | Prints the numbers instead |

## Share on X (Twitter)

Choose **Share on X (Twitter)** and keep the tab visible while the browser records all cards into one silent 1080×1350 video. Review the preview for names and any details shown by `--reveal`.

- **Share video + text** appears on supported devices. Choose X and check the caption and attachment before posting. If your app drops the text, use **Copy caption** on the report.
- On desktop, save the MP4, then **Open X draft** and attach the video. The draft link sends X the caption and project link. It cannot attach a local file automatically.
- Export format depends on your browser. If you get WebM, try a browser with MP4 recording support.

Recording runs locally and nothing is posted automatically.

## What it leaves out of the page

Repo names, file names, commit messages and email addresses never reach the page unless you pass `--reveal`. The cards do show counts, dates, times, file types and common words such as "fix".

## How it counts

- **Commits** exclude merges and stashes. Worktrees, clones and rebased copies count once.
- **You** means your global git email or name. The terminal lists every identity it matched, so check that list.
- **AI co-authored** means the commit message credits an AI tool. Uncredited use is not counted, so treat it as a minimum.
- **Hours** use the clock recorded in each commit.
- **Lines** exclude lockfiles, build output, data files such as JSON, and commits over 20,000 lines.
- Only history on this machine counts. Repos you have not cloned are missing.

## Tests

```sh
npm test
```

`npm run demo` writes `demo.html` from made-up commits, which is handy when working on the cards.

## Similar tools

[commit-wrapped](https://github.com/Necromancervbh/commit-wrapped) and [dev-wrapped](https://github.com/Curtis-sama/dev-wrapped) also turn git history into a year-end story, and can put a card on your GitHub profile.

## License

[MIT](LICENSE)
