# Mock data

A version of the app that is safe to show people: every customer, order, price
and destination is made up. It runs as a separate compose project with its own
database, so it never reads or changes your real one, and the worker reads
`mock/inbox/` instead of Gmail.

```bash
./scripts/mock-up.sh            # start (add --fresh to wipe and reseed)
docker compose -p cashflow-mock down
```

It uses the same ports as the normal stack, so stop that first.

The seed (`mock/seed.sql`) has 165 orders to 30+ cities in 17 countries, 10 catalog products and
18 one-offs, 15 of them sold. Platform fees are estimates for a Canadian seller:
Grailed, Depop and eBay take a commission, the website pays only Stripe, and
Facebook Marketplace and Instagram take nothing.
