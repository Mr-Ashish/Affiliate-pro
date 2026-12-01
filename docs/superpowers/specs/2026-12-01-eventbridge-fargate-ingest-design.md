# EventBridge + Fargate daily ingest

Approved direction 2026-12-01. Implementation plan: [2026-12-01-eventbridge-fargate-ingest.md](../plans/2026-12-01-eventbridge-fargate-ingest.md).

## Goal

Once a day, pull joined offers from enabled affiliate networks, upsert them into the same `merchants` / `offers` tables the public site already reads, expire stale feed rows, and record a `source_runs` row. The same Node CLI runs on this Mac against local Postgres and in AWS as a Fargate one-shot started by EventBridge.

## Locked decisions

| Decision | Choice |
|---|---|
| Clock | EventBridge cron, default `cron(0 6 * * ? *)` (06:00 UTC) |
| Compute | Fargate one-shot, 256 CPU / 512 MB, public subnets, `assign_public_ip = true` |
| Not used | Lambda, NAT Gateway, Redis/BullMQ, always-on worker service |
| Code | One CLI: `pnpm worker:ingest`. Local and Fargate run the same file. |
| Database | Staging/prod = existing private RDS. Local = `localhost:5434`. |
| Networks in v1 | Awin + TradeDoubler. Admitad/Impact stay probes only. |
| Web service | Unchanged. No cron inside Next.js. |
| Secrets | Network tokens on the **worker task only**, not the public web task. |
| Schedule on first apply | **Off** until tokens are in Secrets Manager and a manual `run-task` succeeded. |

## Why Fargate (not Lambda)

The job must call public network APIs and write private RDS in one process. Staging has no NAT. VPC Lambdas have no public IP. Fargate migrate tasks already use public IPs and reach RDS. Copy that placement.

## Data flow

```
EventBridge (or `pnpm worker:ingest` on this Mac)
  → skip if a source_runs row is still `running` and younger than 2 hours
  → for each enabled source with credentials:
       client.pull() → map → ingestMappedResults
         start source_runs
         upsert (source_id, source_record_id)
         expire unseen **only if** that source’s pull completed without fatal error
         finish source_runs
  → expire_offers: active rows with ends_at < now() → expired
  → exit 1 if any enabled source failed
```

Public pages keep reading `offers`. Manual admin rows (`source_id = manual`) are never expired by a feed unseen-pass. They can expire on `ends_at`.

## Existing pieces to reuse

- `src/lib/sources/awin/*`, `src/lib/sources/tradedoubler/*`
- `src/lib/ingest/run-mapped.ts`, `push-offer.ts`, `source-run.ts`
- Fargate migrate task in `infra/terraform/ecs.tf` + `scripts/aws/migrate.sh`

## New pieces

- `pnpm worker:ingest` / `pnpm worker:expire`
- Overlap lock on `source_runs.status = running`
- Docker target `worker`, ECR tag `:staging-worker`
- Terraform: worker SG, task definition, network secret, EventBridge rule + IAM
- `scripts/aws/ingest.sh` for a manual staging run

## Failure rules

| Failure | Behavior |
|---|---|
| One coupon fails validate/upsert | Skip, count `errors`, continue that source |
| HTTP pull fails / pagination incomplete | That source `error`; **do not** expire unseen for it |
| Enabled source missing credentials | That source `error`; other sources still run |
| Previous run still `running` (< 2h) | Exit 0, log skip, do not start a second pull |
| Stale `running` (≥ 2h) | Mark that row `error` (`stale lock`), then proceed |
| Task crash | Non-zero container exit; EventBridge/CloudWatch show failure |

## Out of scope

- Admitad / Impact ingest adapters
- Auto category mapping
- Cross-source dedupe
- CloudWatch SNS alarm (log inspection is enough for v1)
- Opening RDS to the internet
- NAT Gateway

## Success

1. `pnpm worker:ingest` against local Postgres writes `source_runs` for awin and tradedoubler.
2. Manual `bash scripts/aws/ingest.sh staging` writes the same tables on staging RDS.
3. Enabling the EventBridge rule makes that happen daily without touching the web service.
