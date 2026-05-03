<?php

namespace Database\Seeders;

use App\Enums\IssueCategory;
use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Models\Issue;
use App\Services\EscalationEvaluator;
use App\Services\IssueSummaryService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class IssueSeeder extends Seeder
{
    public function run(): void
    {
        $summary = app(IssueSummaryService::class);

        $specs = [
            [
                'title' => 'Checkout fails on Safari',
                'description' => 'Users report the payment step spins indefinitely on Safari iOS 17 when Apple Pay is enabled.',
                'priority' => IssuePriority::High,
                'category' => IssueCategory::Bug,
                'status' => IssueStatus::Open,
                'age_days' => 5,
            ],
            [
                'title' => 'Add CSV export for audit logs',
                'description' => 'Compliance wants a monthly CSV of admin actions with filters by date range.',
                'priority' => IssuePriority::Normal,
                'category' => IssueCategory::Feature,
                'status' => IssueStatus::InProgress,
                'age_days' => 0,
            ],
            [
                'title' => 'Primary database failover test failed',
                'description' => 'Last DR drill showed replication lag above SLA during cutover.',
                'priority' => IssuePriority::Critical,
                'category' => IssueCategory::Infrastructure,
                'status' => IssueStatus::Open,
                'age_days' => 0,
            ],
        ];

        foreach ($specs as $spec) {
            $issue = new Issue([
                'title' => $spec['title'],
                'description' => $spec['description'],
                'priority' => $spec['priority'],
                'category' => $spec['category'],
                'status' => $spec['status'],
            ]);
            $summary->fill($issue);
            $issue->is_escalated = EscalationEvaluator::shouldEscalate($issue);
            $issue->save();

            if ($spec['age_days'] > 0) {
                $t = now()->subDays($spec['age_days'])->format('Y-m-d H:i:s');
                DB::table('issues')->where('id', $issue->id)->update([
                    'created_at' => $t,
                    'updated_at' => $t,
                ]);
                $issue->refresh();
                $issue->is_escalated = EscalationEvaluator::shouldEscalate($issue);
                $issue->saveQuietly();
            }
        }
    }
}
