<p align="center">
  <img src="docs/images/banner.png" alt="UniGraph: every rupee has a trail, we follow it" width="100%">
</p>

<h3 align="center">
  <a href="https://rehanscripts.github.io/mule/web/"><img src="https://img.shields.io/badge/Open_the_live_prototype-2456b4?style=for-the-badge" alt="Open the live prototype" height="42"></a>
  <br>
  <a href="https://rehanscripts.github.io/mule/web/">https://rehanscripts.github.io/mule/web/</a>
</h3>

<p align="center">
  <img src="https://img.shields.io/badge/TechFiesta_2027-FinTech_FT--04-2456b4" alt="TechFiesta 2027, FinTech FT-04">
  <img src="https://img.shields.io/badge/tests-8-2e7d4f" alt="8 automated tests">
  <img src="https://img.shields.io/badge/web_app-no_install-1a222b" alt="Web app needs no install">
  <img src="https://img.shields.io/badge/data-100%25_synthetic-8a5a00" alt="All data is synthetic">
</p>

<p align="center">
  <a href="#see-it-work">Demo</a> ·
  <a href="#key-features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#results">Results</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#status">Status</a>
</p>

UniGraph is an investigation platform for bank fraud teams. When a victim reports a fraud payment, it follows the money through every mule account, estimates how much is left in each one, and ranks which account to act on first.

Built by **Team Beyond Just Programming** for **TechFiesta 2027**, problem statement **FT-04: AI-Based Detection of Money-Mule & Layered Transaction Networks**.

## See it work

One reported payment of ₹3,29,053, followed for two hours. It splits across seven accounts, and ₹29,299 is cashed out. The other ₹2,99,755 can still be held.

<p align="center">
  <img src="docs/images/demo.gif" alt="Replay of stolen money moving from the victim through four layers of accounts to a cash withdrawal" width="90%">
</p>

## The problem

- **Mule accounts are everywhere.** India had identified [32.08 lakh first-layer mule accounts](https://pib.gov.in/PressReleasePage.aspx?PRID=2290377) by 30 June 2026.
- **The losses are large.** Reported cyber fraud losses reached [₹22,495 crore in 2025](https://www.dynamitenews.com/national/cyber-frauds-mount-to-rs22495-crore-in-2025-over-rs8000-crore-saved-through-rapid-response-system).
- **The money moves fast.** It is split across layers of accounts, so checking them one by one is slow.
- **Holds can hurt innocent people.** Stolen money mixes with genuine money, and locking a whole account locks both.

An officer needs three answers quickly: **where is the money, which account comes first, and how much should be held?**

## Key features

### 1. One priority list for all cases

Accounts from every open case are ranked by **₹ at risk per minute**: how much stolen money is left and how quickly it usually moves.

<img src="docs/images/queue.png" alt="Priority queue ranking 70 accounts from 20 cases by rupees at risk per minute" width="100%">

### 2. Trace every layer

Each case shows the full trail, the money left in every account and the evidence for and against it. Payments are followed in time order, so money never moves before it arrives.

<img src="docs/images/case.png" alt="Fund trail for case 115 with account details and evidence" width="100%">

### 3. Hold only the stolen share

UniGraph suggests a hold for the stolen part, so the rest of the account stays usable. It also shows how the amount changes under other tracing methods.

<img src="docs/images/hold-plan.png" alt="Hold plan listing the suggested amount and range for each account" width="100%">

### 4. Find mule networks before a complaint

Risk scores, quick onward payments and circular flows raise alerts. Accounts that mostly pay each other are grouped into rings.

<table>
  <tr>
    <td width="50%"><img src="docs/images/networks.png" alt="Mule ring shown as a network"><br><b>Networks:</b> rings and their high-risk members</td>
    <td width="50%"><img src="docs/images/alerts.png" alt="Alerts list with the reasons for each"><br><b>Alerts:</b> each one lists the rules it hit</td>
  </tr>
</table>

### 5. Keep people in control

An analyst requests a hold and an approver decides. Every action goes into an audit log that shows if an entry was edited later.

<table>
  <tr>
    <td width="50%"><img src="docs/images/approvals.png" alt="Hold requests waiting for approval"><br><b>Approvals:</b> two roles for every hold</td>
    <td width="50%"><img src="docs/images/audit.png" alt="Audit log with a seal on every entry"><br><b>Audit log:</b> SHA-256 seal on every entry</td>
  </tr>
</table>

<details>
<summary><b>More screens</b>: overview, circular flows, hold register and case report</summary>
<br>
<table>
  <tr>
    <td width="50%"><img src="docs/images/overview.png" alt="Overview of open cases"><br><b>Overview</b></td>
    <td width="50%"><img src="docs/images/loops.png" alt="List of circular payment flows"><br><b>Circular flows</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/report.png" alt="Draft case report"><br><b>Draft case report</b></td>
    <td width="50%"><img src="docs/images/holds.png" alt="Register of active holds with deadlines"><br><b>Hold register</b></td>
  </tr>
</table>
</details>

## Architecture

<img src="docs/images/architecture.png" alt="Inputs go through graph analysis and the live engine to investigation and control" width="100%">

**How the ranking works**

```text
₹ at risk per minute = stolen money left
                       × share not yet sent on
                       ÷ usual minutes before money moves
```

The full method, its assumptions and its limits are in [How UniGraph works](docs/how-it-works.md).

## Results

<img src="docs/images/results.png" alt="UniGraph secured 77% of remaining stolen money against 38% case by case, and wrongly held 0.57 lakh rupees per case against 13.46 lakh for whole-account holds" width="100%">

- **Twice the money secured:** 77% of the stolen money left, against 38% when working case by case.
- **Half the innocent money locked:** ₹0.57 lakh per case, against ₹1.13 lakh when the full amount received is held.
- **Fewer false loops:** checking payment order removed 23 impossible loops out of 259. None belonged to a mule ring.

> These are results on our own synthetic data, not a real bank. Most of the first gain comes from ranking by money left; adding speed improves it by 1.2 points. See [all test results](docs/test-results.md).

## Quick start

**Fastest way:** open the [live prototype](https://rehanscripts.github.io/mule/web/). There is nothing to install.

To run it on your computer, you only need Python and a browser:

```bash
git clone https://github.com/RehanScripts/mule.git
cd mule
python3 -m http.server 8080 --directory web
```

Open <http://localhost:8080>. On Windows, use `python` instead of `python3`.

### Try it in two minutes

1. Open **Cases**, choose **Case 115** and press **Replay**.
2. Press **Request hold** for the selected account.
3. Change the role at the top right to **Approver**, open **Hold approvals** and approve it.
4. Open **Audit log** and press **Check for tampering**.
5. Open **Import data** and load `web/data/sample_payments.csv` to trace payments from a file.

<details>
<summary><b>Run the tests and experiments</b></summary>

Automated tests (Node.js 20 or later):

```bash
npm test
```

Experiments (Python 3.10 or later):

```bash
cd python
pip install -r requirements.txt
python3 network.py      # rings, loops and risk spread
python3 run_queue.py    # which account to act on first
python3 run_trace.py    # how much innocent money gets locked
python3 detect.py       # risk scoring
python3 console.py && python3 export_web.py    # rebuild the web app's data
```

</details>

## Tech stack

| Part | Technology |
|---|---|
| Web app | HTML, CSS and JavaScript, with no framework or build step |
| Tracing, ranking and alerts | JavaScript engine that runs in the browser |
| Risk scoring | LightGBM, with SHAP reasons |
| Networks | Leiden and personalised PageRank, using igraph and leidenalg |
| Data and experiments | Python, pandas, NumPy and scikit-learn |
| Tests | Node.js test runner |

## Status

| Working now | Planned |
|---|---|
| Fund tracing and priority ranking | Live bank feed with Kafka and Flink |
| Stolen-share holds with approval steps | Neo4j graph database |
| Alerts, circular flows and mule rings | Server with sign-in and encryption |
| Case reports from a fixed template | AI-written case reports |
| CSV import and audit log | Tests on IBM's public AML dataset |

Risk scores and rings are worked out in Python and loaded by the app. The analyst and approver switch only demonstrates the approval step.

## Project structure

```text
web/          Browser app
  src/        Tracing engine, import, pages and actions
  data/       Sample ledger, model output and a CSV to import
python/       Ledger generator, risk model and experiments
  results/    Saved results of every test
tests/        Automated tests
docs/         Method, test results, sources and images
```

## Documentation

- [How UniGraph works](docs/how-it-works.md): method, assumptions and limits
- [Test results](docs/test-results.md): every experiment and how to repeat it
- [Sources](docs/sources.md): official figures, rules and research

---

<p align="center">
  <b>Team Beyond Just Programming</b> · TechFiesta 2027 · FT-04<br>
  A flag is a reason to check an account, not proof of guilt.
</p>
