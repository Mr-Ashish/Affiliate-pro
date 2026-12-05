#!/usr/bin/env bash
# Run network ingest *inside the VPC* (Fargate one-off).
# Laptop Prisma cannot reach private RDS — this is the supported path.
# Usage: bash scripts/aws/ingest.sh staging|prod
set -euo pipefail
ROOT="${COUPON_HUB_ROOT:-/Users/ashishmishra/Documents/affiliate}"
# shellcheck source=_lib.sh
source "$ROOT/scripts/aws/_lib.sh"
load_aws_env
require_aws

ENV_NAME="${1:-staging}"
case "$ENV_NAME" in
  staging|prod|production) ;;
  *) die "Usage: bash scripts/aws/ingest.sh staging|prod" ;;
esac
[[ "$ENV_NAME" == production ]] && ENV_NAME=prod

need ECS_WORKER_TASK_FAMILY
need ECS_WORKER_SG

ECS_ONEOFF_TASK_FAMILY="$ECS_WORKER_TASK_FAMILY"
ECS_ONEOFF_SG="$ECS_WORKER_SG"
export ECS_ONEOFF_TASK_FAMILY ECS_ONEOFF_SG

info "Logs: CloudWatch /ecs/coupon-hub-${ENV_NAME}-worker"
run_fargate_oneoff "ingest ($ENV_NAME)"
