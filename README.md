# Bijli Desk بجلی ڈیسک

Bijli Desk checks a Pakistan household electricity bill against NEPRA's notified
residential tariff, and shows how many units are left before the price jumps. It answers
in English, Urdu or Roman Urdu.

Live page: https://whatever0148-cmd.github.io/bijli-desk/

To try the assistant for free, open ⚙ AI model settings and select **Connect with OpenRouter**: it makes a key on a free OpenRouter account and uses a free model, with no card needed (free models have a daily limit). If it says the free model is busy (HTTP 429), open Advanced settings, set Model to `nvidia/nemotron-3.5-super-vl:free` and select Save and start. On Dec 19, 2026 the default free model was rate-limited upstream, and this one answered using the site's own tools.
Network: https://whatever0148-cmd.github.io/bijli-desk/bijli_desk.network.json

Built by Ahmed (BS Artificial Intelligence, University of Management and Technology,
Lahore) for the Open Agentic Web Challenge, with an AI coding assistant (Claude) writing most of
the code under his direction.

## Why

Most households in Pakistan pay on a slab tariff. A protected household (200 units or
less in each of the past 6 months) pays Rs 13.01 a unit for 101 to 200 units. Going one
unit over 200 bills the whole month at unprotected rates and ends protected status for
the next 6 months. For a 2 kW household, 200 units is Rs 2,955 before taxes and 201
units is Rs 7,353.10. People find this out from the bill, after the month is over.

Bijli Desk answers three questions with the notified numbers:

1. Is my bill right? The base bill, line by line, with the group and why.
2. How many units are left before the price jumps, and what does one unit over cost?
3. How do I stay under it? The daily pace, where it ends the month, the units a day
   that keep the household under, and which of the visitor's own appliances to run less.

The bill check and the month plan also sum themselves up in a few lines of Urdu. That Urdu was
written with an AI assistant's help.

## How it works

- `tariff.js` holds the schedule (S.R.O. 279(I)/2026, Annex-A-1, effective 12 February
  2026) and the bill math. `plan.js` plans the month and adds up appliances. Both are
  plain JavaScript with tests, and have no page access.
- The page's forms (bill check, month planner) call that code directly. They work with no
  AI and no key.
- The assistant is a two-agent network run in the visitor's browser by the Open Agentic
  Web runtime:
  - `bijli_desk_assistant` talks to the visitor, reads the schedule, checks bills and
    slab limits, compares ranges and fills the page's bill check when asked.
  - `bijli_desk_planner` runs the month plan: pace, daily budget, then appliance cuts.
    It cannot see the chat, so the front agent sends it every number in one request.
- Every rupee amount comes from a tool result. The model explains; the code counts.
  The instructions say what the site cannot do (taxes, future FCA, reading a bill from a
  photo, time of use meters, K-Electric) and never to ask for a consumer number, CNIC or
  name.
- The action bridge (`bridge/`) shares six reads with every agent site:
  `get_tariff_schedule`, `calculate_bill`, `check_slab_limit`, `compare_units`,
  `plan_month` and `appliance_units`. They run the same code on numbers the caller sends
  and read nothing from this page. The schedule also gives today's date, since a model has no clock. A solar, budgeting or utility site can call
  Bijli Desk's network and get the notified numbers instead of guessing them. The page's
  own form reads and the bill check fill are not shared.

## Privacy

The bill check and the planner run in the browser and send nothing anywhere. The
assistant sends the visitor's messages, and the page data it reads, to the LLM provider
the visitor picks in **⚙ AI model settings**. The site does not pay for model calls, so
the visitor brings a key (or signs in with OpenRouter or Otari). To stop using a key,
select **Delete setup** under **Advanced settings (optional)**, then close the tab: the
tab keeps using the key until it is closed.

## Limits

- Residential A-1, sanctioned load below 5 kW, the 11 ex-WAPDA distribution companies.
  Not K-Electric, time of use meters, prepaid, commercial, industrial or agricultural.
- Base charges only: energy charge, fixed charge, and FCA and QTA per unit, copied from the bill
  or filled with the ones notified for December 2026 to February 2027 bills. The page's button
  offers those only in those months. No sales tax, income tax, electricity duty, debt surcharge
  or TV fee.
- The assistant and the shared tools can also take a bill month from March 2026 to February
  2027 and add the FCA and QTA NEPRA notified for it (`adjustments.js`). Until November 2026 a
  bill charged the FCA on the units of two months before, so the tools ask for those units. Any
  other month is refused with the reason, never counted as zero. Bills before March 2026 used an
  older base tariff that is not here. Three of the amounts come from press reports of NEPRA's
  notifications, not from the notifications themselves: the FCA for July and November 2026 bills
  and the QTA for September to November 2026.
- NEPRA resets the base tariff once a year. The 2027 reset was due in January 2027 and had not
  been notified on 30 December 2026, so check the rate per unit on bills from January on.
- Bijli Desk bills an unprotected month at the reached slab's rate for every unit, which
  is how it reads the schedule. The visitor's bill from the distribution company is the
  final word.
- The schedule was checked again on 26 December 2026. A new notification changes `tariff.js`
  and its tests.

## Run it

The commands below assume this folder and a copy of
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) side by side, and Node.js
22 or newer. From this folder:

```shell
node --test "tests/*.test.mjs"
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs bijli_desk.hocon --manifest agent-manifest.json --check
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```

Then open http://127.0.0.1:8080/. On `localhost` and `127.0.0.1` the runtime keeps saved
setups, keys included, in a cookie for every local port, so use a key with a low spending
limit and delete the setup afterwards.

`bijli_desk.hocon` is the source of the network. After changing it, run
`build_network.mjs` without `--check` to write `bijli_desk.network.json`, `agent-mcp.json`,
`.well-known/` and `bridge/agent-manifest.json` again.

The `check` workflow runs the tests, checks the network file and runs the challenge's
conformance check on the page in Chrome, on every push.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `styles.css`, `script.js` | The page: bill check, month planner, assistant, schedule |
| `tariff.js` | The notified schedule and the bill math |
| `adjustments.js` | The FCA and QTA NEPRA notified for each bill month, with sources |
| `plan.js` | Month planner and appliance units |
| `urdu.js` | The Urdu summaries |
| `bill-tools.js` | Input schemas and wrappers shared by the page and the bridge |
| `site-actions.js` | The page's actions for the agents |
| `site.js` | Mounts the assistant |
| `bijli_desk.hocon` | The agent network source |
| `bijli_desk.network.json` | The built network |
| `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` | Manifest and discovery files |
| `bridge/` | The action bridge other sites call |
| `runtime/` | The Open Agentic Web browser runtime, copied unchanged |
| `tests/` | Tests for the tariff, the planner, the agents and the page |
| `docs/` | Submission text and video script |

## How it is tested

40 tests. One compares every bill from 0 to 1,000 units with a separately written sum of the
schedule. One checks that living on the planner's daily budget really stays within 200 units,
for every meter reading. One asks 42 household questions (bill months, slab edges, meter readings,
missing details) whose answers a separate script, `tests/questions.py`, worked out from the
schedule and the orders. The code before bill months were added answered 21 of them; this one
answers 42. Others run the real agent runtime with a scripted model.

## Sources

- NEPRA, S.R.O. 279(I)/2026 dated 12-02-2026, Annex-A-1:
  https://nepra.org.pk/tariff/Tariff/Notifications/2026/02%20Feb/S.R.O.%20279(1)2026%20dated%2012-02-2026.pdf
- NEPRA, S.R.O. 2353(I)/2026 dated 08-12-2026 (FCA of Rs 2.86 per unit):
  https://nepra.org.pk/tariff/Tariff/Notifications/2026/12%20Dec/SRO2353(I)2026%20FFCA%20XWDISCOs%20Oct-2026%20to%20Dec-2026%20Dated%2008-12-2026.PDF
- The order or report behind every other month's FCA and QTA is in `adjustments.js`.
- Dawn, on NEPRA's quarterly adjustment of Rs 1.1948 per unit:
  https://www.dawn.com/news/2050457/nepra-notifies-fresh-rs119-per-unit-hike
- NEPRA, TRF-100 determination for XWDISCOs, 23-09-2021 (protected and lifeline
  definitions):
  https://www.nepra.org.pk/tariff/Tariff/Ex-WAPDA%20DISCOS/2021/TRF-100%20Determination%20XWDISCOs%2023-09-2021%2037543-45.PDF

## License

MIT. `runtime/` keeps its own license from agentic-web.
