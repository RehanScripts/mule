# UniGraph

**Every rupee has a trail. We follow it.**

UniGraph traces stolen money through mule accounts, estimates how much is still in each one, and shows investigators which account to act on first.

Built by Team Beyond Just Programming for TechFiesta 2027, problem statement **FT-04: AI-Based Detection of Money-Mule & Layered Transaction Networks**.

> All data in this repository is synthetic. It contains no real accounts, people or banks.

![Fund trail for one case](docs/images/case.png)

## Features

| Area | What it does |
|---|---|
| Priority queue | Ranks accounts from all open cases by ₹ at risk per minute |
| Fund tracing | Follows a reported payment through every layer, with a replay slider |
| Fair hold | Suggests holding only the stolen share, and shows the range under other tracing methods |
| Alerts | Finds suspicious accounts from a risk model, quick onward payments and circular flows |
| Networks | Shows groups of accounts that mostly pay each other |
| Case work | Evidence on both sides, notes, hold plan and draft report |
| Controls | Analyst and approver steps, hold register, customer notice and tamper-evident audit log |
| Import | Traces your own payments from a CSV file, inside the browser |

## Quick start

The web app has nothing to install. Start a local server from the project folder:

```bash
python -m http.server 8080 --directory web
```

Then open <http://localhost:8080>. You can also open `web/index.html` directly.

To try it with a file, go to **Import data** and choose `web/data/sample_payments.csv`.

## How it works

```mermaid
flowchart LR
  A[Payments ledger] --> B[Transaction graph]
  C[Fraud report] --> D[Time-ordered fund tracing]
  B --> D
  B --> E[Mule rings, loops and risk score]
  D --> F[Priority queue]
  E --> G[Alerts]
  F --> H[Officer review and hold]
  G --> H
```

**₹ at risk per minute** = stolen money still in the account × share not yet sent on ÷ usual time before money moves

![Priority queue](docs/images/queue.png)

See [How it works](docs/how-it-works.md) for the method, assumptions and limits.

## Results

Measured on our own synthetic data:

| Test | UniGraph | Comparison |
|---|---|---|
| Remaining stolen money secured, 20 open cases | 77% | 38% working case by case, 75% ranking by money left alone |
| Innocent money wrongly held per case, after 24 hours | ₹0.57 lakh | ₹1.13 lakh when holding the full amount received |
| Impossible loops removed by checking payment order | 23 of 259 | None of the 23 belonged to a mule ring |

These results do not predict performance at a real bank. See [Test results](docs/test-results.md).

## Project structure

```text
web/          Browser app: tracing engine, pages and data
  src/        engine.js, import.js, app.js, views.js, boot.js
  data/       Sample ledger, model output and a CSV to import
python/       Ledger generator, detection model and experiments
  data/       One full test ledger as CSV
  results/    Saved results of every test
tests/        Automated tests
docs/         Method, test results and sources
```

## Development

Run the tests (Node.js 20 or later):

```bash
npm test
```

Run the Python experiments (Python 3.10 or later):

```bash
cd python
pip install -r requirements.txt
python network.py      # rings, loops and risk spread
python run_queue.py    # which account to act on first
python run_trace.py    # how much innocent money gets locked
python detect.py       # risk scoring
python console.py && python export_web.py    # rebuild the web app's data
```

## Current status

Tracing, ranking, holds, alerts, loops and import run in the browser. Risk scores (LightGBM, with SHAP reasons) and rings (Leiden) are worked out in Python and loaded by the app.

Not built yet: live bank feed (Kafka, Flink), Neo4j, a server with sign-in, encryption, and AI-written case reports. The analyst and approver switch only demonstrates the approval step.

## Credits

Python, pandas, NumPy, scikit-learn, LightGBM (MIT), igraph (GPL-2.0) and leidenalg (GPL-3.0). Sources for the figures and rules we use are in [Sources](docs/sources.md).
