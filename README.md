# Heatshield record branch

This branch holds **machine-written data only**, not code or the website.

`record.json` is an append-only list of automated runs. A scheduled GitHub
Actions job (`.github/workflows/record.yml` on `main`) runs the three Heatshield
thefts against both demo apps, as a read-only Stellar testnet simulation, and
appends the real outcome with its time and a link to the job log.

Nothing here is submitted to the network and no secret key is used. The
`vercel.json` here tells Vercel not to build this branch.
