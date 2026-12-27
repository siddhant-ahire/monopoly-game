# Mumbai Tycoon automated checks

Run `npm test` from the project directory. The command starts its own loopback servers on available ports. It can run alongside an ongoing match. It uses a temporary build, generated test accounts, clean browser profiles and a temporary certificate. It does not install a trust profile or access the game server on your Wi-Fi.

On a fresh machine, install Node 22, Google Chrome and OpenSSL 3, then run `npm ci` and `npx playwright install webkit`. The shorter `npm run test:rules` includes the engine, room API and HTTPS checks without launching a browser.

## Reading a run

- Open [test-results/index.html](test-results/index.html) for the latest run. Expand a group to see its log. Each browser workflow is one group even when it performs multiple checks. The Node test count includes nested tests. Three tests simulate 900 matches with two to four players. Nine additional matches exercise ten players on every board size.
- [test-results/results.json](test-results/results.json) contains group names, status, durations in seconds and logs. Failures return a nonzero process exit code. Browser groups have a three-minute limit each. A failed build prevents browser tests from running. Remaining groups continue after a failed workflow.
- Screenshots are grouped by run in `test-results/tycoon-*/`. They illustrate states reached in the browser. Automated checks use game state, UI assertions, frame samples and media statistics. The report requires no screenshot approval.

## Scenario matrix

| Trigger | Expected result | Automated coverage |
| --- | --- | --- |
| Land on each of the 32 default spaces | Marathi and English names exist. Prices match the fixed board table. All 24 available properties can be bought. | qa/rules.test.mjs |
| Share room music | Check ten subscribers, controls across players, invalid seek positions, stale commands, replay, removal and game revision independence. Two Chrome clients simulate YouTube player events for autoplay, timeline changes, 10-second skips, paused reload, resume and replacement. | qa/api.test.mjs, music.test.mjs |
| Set starting cash | Verify shared and individual budgets, Devanagari numerals, offline bots, invalid values, new seats, join order, reload and both online balances. | budget.test.mjs, qa/api.test.mjs |
| Select each board size and start with 10 players | Verify perimeter length, corner roles, board-specific pricing, wrapping, jail, 10 avatars and distinct seats from 4×4 to 12×12. On 4×4 to 6×6, verify one die moves 1–6 spaces and only a six earns a bonus. On 7×7 and larger, verify two dice and a bonus only on double six. Confirm all 10 subscribers see the same roll. | qa/updates.test.mjs, qa/api.test.mjs, updates.test.mjs |
| Roll a single six or 6 + 6, including repeated rolls or the last turn | Resolve the landing first. Preserve the turn and round through a purchase, card, rescue or waiver. | qa/updates.test.mjs, updates.test.mjs |
| Offer cash or multiple deeds, decline, cancel, reload, leave | Only the recipient can accept. Check funds and ownership again. Preserve real construction, synchronize both accounts and discard invalid offers. | qa/updates.test.mjs, updates.test.mjs |
| Collect or split a colour set | All active deeds in a full group earn level 3 rent. Breaking it restores underlying levels. Compare the 3D board, badges and portfolio. | qa/updates.test.mjs, updates.test.mjs |
| Run out of cash after rent | Allow continuing at zero. For a deficit combine sales, mortgage and trades. Check cancellation, refusal, loan payoff and resuming a saved deficit. Eliminate only after all assets are gone. | qa/rules.test.mjs, qa/updates.test.mjs, updates.test.mjs, bank-online.test.mjs |
| Roll each of 36 dice pairs from space 30 | Motion carries the dice and origin. Start pays ₹2,000 once, including exact landing. | qa/rules.test.mjs |
| Draw every card on each of four card spaces | Correct amount applied once. Acknowledgement advances the turn. Police sends the player to jail for ₹500. | qa/rules.test.mjs |
| Visit each property at levels 0 through 3 | Rent starts at 20% and doubles each level. Construction costs half the base price. Upgrades stop at level 3. | qa/rules.test.mjs |
| Gain or lose money on Mystery Box, then buy Marine Drive | Animated signed delta and balance change appear above dialogs. Purchase includes the deed and a flying card. Host and guest see the same Mystery Box credit, sale, mortgage and purchase. Reload suppresses replay. | receipts.test.mjs, bank-online.test.mjs |
| Cross Start and draw Lucky Draw together, pay rent or waive | Separate Start and Lucky Draw amounts. Show both rent balances, no cash receipt for a waiver or stale state. | qa/transactions.test.mjs |
| Pay rent, ask for a waiver or decline | Owner alone decides. Decline requires payment, approval waives this visit. An exact payment leaves zero cash. With property left, keep playing or sell. | test.mjs, qa/rules.test.mjs |
| Arrive at Ghatkopar short of cash | Keep the purchase open. Reject partial, duplicate or ineligible selections without changing state. Cancel clears selection. Insufficient total offers Next. | bank.test.mjs, qa/rules.test.mjs |
| Raise ₹2,900 by sale or ₹900 by mortgage, then reload | ₹3,600 remains available for purchase. Both online clients see ownership, balance and the correct remaining deeds. | bank-online.test.mjs, bank.test.mjs, mortgage.test.mjs |
| Borrow on each property at each level | Loan equals half the upgraded value. Rounded 10% interest reduces net worth. Pledged property earns no rent. Only emergency sales at zero or below may redeem the lien from the proceeds. Exact repayment restores rent. | qa/rules.test.mjs, mortgage.test.mjs |
| Classic or Quick | Classic continues beyond rounds 20 and 100. Each Quick limit ends after the final live seat, including bonus rolls. Both clients see the same limit. | qa/modes.test.mjs, updates.test.mjs |
| Resume a legacy offline match | Continue from round 20 into Classic round 21 with the same assets and balances after reload. | test.mjs |
| Go bankrupt, finish Quick round 20 or tie | Use property before elimination. Skip eliminated players. Stop at one survivor or the last round. Resuming an offline bot turn handles a net-worth tie. | qa/rules.test.mjs, test.mjs |
| Leave mid-turn or while a waiver is pending | Reassign seats, keep unrelated requests, release departing assets and stop at the selected Quick limit. | qa/leave.test.mjs |
| Repeat an old action or act out of turn | Reject commands without changing balances, ownership, position or revision. Two simultaneous rolls commit once. | qa/rules.test.mjs, qa/api.test.mjs |
| Play 300 matches for each of 2, 3 and 4 seats | Seeds 1–300 per size. Check turn validity, balances, ownership, debt cleanup and termination after each sequence. A failure includes seed and revision. | qa/rules.test.mjs |
| Register, log in, log out or use an invalid account | Accept Marathi names. Reject invalid and duplicate registrations and wrong passwords. Logout clears session. | qa/api.test.mjs, online.test.mjs |
| Create, join, resize and close a room | Normalize pasted codes. Distinguish missing and full rooms. Only the host can change capacity. Wait for seats and retire the closed code. | qa/api.test.mjs, online.test.mjs |
| Disconnect during play | Verify the 60-second boundary with a simulated clock, bonus rolls, rent, waiver requests, mortgage before sale, paused empty rooms, interrupted trades and five-turn removal eligibility. Two Chrome clients also exercise a shortened countdown, rent and return. | qa/pilot.test.mjs, qa/kick.test.mjs, qa/api.test.mjs, bank-online.test.mjs |
| Reload a tab or reconnect after a disconnect | Restore seat, replace old stream, reject old call signals, keep game state synchronized. | qa/api.test.mjs, online.test.mjs |
| Create a room via HTTPS, join via HTTP | Verify the temporary IP certificate using its own CA. Secure session cookie works and both listeners reach the same room. | qa/https.test.mjs |
| Camera unavailable, audio autoplay blocked, mute, unmute and hang up | Recover audio on a tap. Verify inbound audio energy and playback in Chrome and mobile-size WebKit. Check host video reaches three Chrome guests and hang-up stops local tracks. | online.test.mjs |
| Walk across the bottom board edge | Track the red character's pixels during actual rendering. Require over 290 pixels of travel and less than 8 pixels of backward movement per sampled step. | movement.test.mjs |
| Open portfolio and handbook at 390×844 and 1360×850 | Preserve name tags. Show six deeds with two side by side inside the viewport. List 24 properties and find Taj in Marathi and English. | interface.test.mjs |

## Limits

Chrome uses synthetic camera and microphone tracks. WebKit emulates a mobile viewport. The suite does not measure physical speaker volume, camera quality, iPhone certificate installation, real Wi-Fi interference or calls across different networks with a TURN relay. The motion sample covers one route. Simulated matches exercise the shared online rules engine, while the offline client is covered by targeted browser workflows.
