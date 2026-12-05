data "aws_iam_policy_document" "events_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "events_ingest" {
  statement {
    actions   = ["ecs:RunTask"]
    resources = [aws_ecs_task_definition.worker.arn]
  }

  statement {
    actions = ["iam:PassRole"]
    resources = [
      aws_iam_role.exec.arn,
      aws_iam_role.task.arn,
    ]
  }
}

resource "aws_iam_role" "events_ingest" {
  count              = var.enable_ingest_schedule ? 1 : 0
  name               = "${local.name}-events-ingest"
  assume_role_policy = data.aws_iam_policy_document.events_assume.json
}

resource "aws_iam_role_policy" "events_ingest" {
  count  = var.enable_ingest_schedule ? 1 : 0
  name   = "ecs-run-task"
  role   = aws_iam_role.events_ingest[0].id
  policy = data.aws_iam_policy_document.events_ingest.json
}

resource "aws_cloudwatch_event_rule" "ingest" {
  count               = var.enable_ingest_schedule ? 1 : 0
  name                = "${local.name}-ingest"
  description         = "Daily coupon ingest (Awin + TradeDoubler)"
  schedule_expression = var.ingest_schedule_expression
}

resource "aws_cloudwatch_event_target" "ingest" {
  count    = var.enable_ingest_schedule ? 1 : 0
  rule     = aws_cloudwatch_event_rule.ingest[0].name
  arn      = aws_ecs_cluster.this.arn
  role_arn = aws_iam_role.events_ingest[0].arn
  ecs_target {
    task_count          = 1
    task_definition_arn = aws_ecs_task_definition.worker.arn
    launch_type         = "FARGATE"
    network_configuration {
      subnets          = aws_subnet.public[*].id
      security_groups  = [aws_security_group.worker.id]
      assign_public_ip = true
    }
  }
}
