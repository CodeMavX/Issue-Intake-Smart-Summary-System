<?php

namespace App\Services;

use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Models\Issue;
use Illuminate\Support\Carbon;

class EscalationEvaluator
{
    public static function shouldEscalate(Issue $issue): bool
    {
        $status = $issue->status instanceof IssueStatus ? $issue->status : IssueStatus::from((string) $issue->status);
        if (in_array($status, [IssueStatus::Resolved, IssueStatus::Closed], true)) {
            return false;
        }

        $priority = $issue->priority instanceof IssuePriority ? $issue->priority : IssuePriority::from((string) $issue->priority);

        if ($priority === IssuePriority::Critical) {
            return true;
        }

        $createdAt = $issue->created_at instanceof Carbon ? $issue->created_at : Carbon::parse((string) $issue->created_at);

        if ($priority === IssuePriority::High && $createdAt->lt(now()->subHours(48))) {
            return true;
        }

        if ($createdAt->lt(now()->subDays(7))) {
            return true;
        }

        return false;
    }
}
