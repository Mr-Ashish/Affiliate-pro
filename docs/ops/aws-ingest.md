# Daily network ingest (Fargate)

The website does not pull coupons. A one-shot Fargate task runs `pnpm worker:ingest`, writes `offers` / `source_runs`, and exits. EventBridge is the clock. Same CLI runs on this Mac against local Postgres.

Staging schedule is **on** (`cron(0 6 * * ? *)`, 06:00 UTC) after a successful manual ingest. Disable with `enable_ingest_schedule = false` if a pull misbehaves.

## Local (this Mac)

Postgres on `localhost:5434`. Tokens in `.env.networks` (gitignored).

```bash
# Does not call Awin/TradeDoubler; still expires ended offers and writes JSON
ENABLED_SOURCES= pnpm worker:ingest

# Real pull against local DB
pnpm worker:ingest
pnpm worker:expire
```

Automated tests (no AWS):

```bash
pnpm exec vitest run tests/unit/ingest/run-worker.test.ts tests/unit/ingest/overlap.test.ts tests/integration/expire-ended.test.ts tests/unit/ingest/run-mapped.test.ts
```

## Staging — one-time setup

1. Build and push the worker image:

```bash
bash scripts/aws/build-push.sh staging
```

2. Apply Terraform (creates worker task definition, SG, empty `NETWORKS` secret). Merge new keys from `.env.aws.generated` into `.env.aws`:

- `ECS_WORKER_TASK_FAMILY`
- `ECS_WORKER_SG`

3. Put real tokens in Secrets Manager secret `coupon-hub-staging/NETWORKS`. JSON keys must match exactly:

```json
{
  "AWIN_API_TOKEN": "...",
  "AWIN_PUBLISHER_ID": "...",
  "TRADEDOUBLER_VOUCHERS_TOKEN": "...",
  "ENABLED_SOURCES": "awin,tradedoubler"
}
```

Do not commit this JSON. Terraform ignores later changes to the secret value.

4. Manual run (laptop still cannot reach RDS; this task can):

```bash
bash scripts/aws/ingest.sh staging
```

5. Check CloudWatch log group `/ecs/coupon-hub-staging-worker` and that a new `source_runs` row exists. A failed Awin pull must not expire existing Ottocast rows.

## Daily clock

Default schedule: `cron(0 6 * * ? *)` (06:00 UTC). Staging uses `enable_ingest_schedule = true` in `infra/terraform/terraform.tfvars` (gitignored).

```bash
# from infra/terraform
terraform apply -var='enable_ingest_schedule=true'    # enable
terraform apply -var='enable_ingest_schedule=false'   # disable
```

Or disable the EventBridge rule `coupon-hub-staging-ingest` in the console.

## What this does not do

Laptop Prisma cannot read staging RDS. Admitad/Impact are not ingested. The public web task does not receive network tokens.
