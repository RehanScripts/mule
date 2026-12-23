# Test results

All tests use ledgers made by `python/sim.py`, where the right answers are known. Each covers 30 days, about 1.9 lakh payments, 12,000 customers, 700 merchants and 60 mule rings, plus genuine accounts that look suspicious.

## Which account to act on first

300 simulated shifts, one analyst, 20 open cases, 10 minutes per hold. Script: `run_queue.py`

| Order | Remaining stolen money secured |
|---|---|
| **UniGraph: money left × speed** | **77%** |
| Most stolen money left | 75% |
| Largest amount received | 61% |
| Random | 39% |
| Case by case | 38% |

Most of the gain comes from ranking by the stolen money left. Speed adds 1.2 points. The test assumes the trail was traced correctly.

## Innocent money wrongly held

180 cases, 24 hours after the payment. Script: `run_trace.py`

| Hold | Average wrongly held per case |
|---|---|
| **Stolen share only (UniGraph)** | **₹0.57 lakh** |
| Full amount received | ₹1.13 lakh |
| Whole account | ₹13.46 lakh |

UniGraph's hold still covered 93% of the stolen money left in the accounts.

## Payment order

Three ledgers. Script: `run_order.py`

| | Without order check | With order check |
|---|---|---|
| Loops found | 259 | 236 |
| Loops inside a mule ring | 125 | 125 |

111 of the 236 remaining loops were not mule rings, so a loop is only one signal.

## Risk scoring

Trained on four ledgers and tested on three others. Script: `detect.py`

| Method | PR-AUC |
|---|---|
| **LightGBM with graph features** | **0.99** |
| LightGBM with account details only | 0.94 |
| Simple rule | 0.46 |

These scores are optimistic, because training and test ledgers come from the same generator.

## Repeat the tests

The random seeds are fixed, so the results should match. Raw results for every run are in `python/results/`.
