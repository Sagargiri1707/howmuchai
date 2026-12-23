# Spec: howmuchai

## Objective
One command turns a developer's local git history into a year-end story they want to post.
Hook: "AI co-authored X% of my commits this year. What's yours?"

## Assumptions
1. A command-line tool that writes one self-contained HTML file. No server, account or upload.
2. Node 20+ and git are the only requirements. No npm dependencies.
3. Cards are 1080x1350 (4:5), which suits X and LinkedIn.
4. "AI co-authored" means the commit message credits an AI tool. Uncredited AI use is not counted.

## Commands
- Run: `node bin/howmuchai.js [folders...]`
- Test: `npm test`

## Structure
- `bin/` command line; `src/git.js` finds repos and reads logs; `src/stats.js` pure calculations
- `src/font.js`, `src/cards.js` pure SVG; `src/page.js` the HTML viewer; `test/` node:test

## Testing
`node:test` against real temporary git repos for reading; plain data for calculations.

## Boundaries
- Always: read-only git commands; dedupe worktrees, clones and rebases; escape all text
- Ask first: adding dependencies, publishing to npm, any network feature
- Never: write to a scanned repo; put repo names, file names, commit messages or emails in the output unless `--reveal`

## Success criteria
- The same commit in two clones or worktrees counts once; a rebased copy counts once; stashes never count
- Hours use the clock where the commit was made
- Default HTML contains no repo name, file path, commit subject or email
- Every card exports as a 1080x1350 PNG
- Works with keyboard, at 320px width, and with reduced motion
