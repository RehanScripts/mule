# How UniGraph works

## Fund tracing

A reported payment is followed forward in time. When stolen and genuine money mix in one account, every payment out is assumed to carry the same mix (pro-rata).

**Example:** an account has ₹70,000 of its own and receives ₹30,000 of stolen money. If it sends ₹50,000, about ₹15,000 of that is treated as stolen. The other ₹15,000 is still there, so that is the suggested hold.

First in, first out and last in, first out are also available. The app shows the range when the methods disagree.

## Priority

₹ at risk per minute = stolen money still in the account × share not yet sent on ÷ usual time before money moves

- The usual time is the median time accounts in the same trail took to pass money on.
- If no onward payment has been seen, 60 minutes is assumed.
- The share already sent on is capped at 98%.

## Alerts

| Rule | Default |
|---|---|
| High risk score | 0.5 or more |
| Sends credits on quickly | 80% of a credit of ₹25,000 or more, within 120 minutes |
| Part of a payment loop | Up to 5 payments, each within 48 hours of the one before |

Two or more rules make a High alert. A loop alone is Low.

We tested and left out a common rule, "5 or more senders in 24 hours, then sent on". It flagged 121 accounts in the sample ledger, and only 5 were mules.

## Assumptions

- The bank can provide payment time, sender, receiver, amount and opening balance.
- The complaint identifies the first stolen payment correctly.
- Pro-rata mixing is our accounting choice. A bank or court may use another rule.
- After a hold, later payments use only the account's own money.

## Limits

- Only synthetic data has been used. IBM's public AML dataset has not been tested.
- The trail stops where the data stops. Following money across banks needs shared data.
- The risk score and rings use the full 30-day ledger, so they are not limited to what was known at the time.
- A flag is a reason to check an account. It is not proof of guilt.
