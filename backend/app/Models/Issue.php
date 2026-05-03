<?php

namespace App\Models;

use App\Enums\IssueCategory;
use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use Illuminate\Database\Eloquent\Model;

class Issue extends Model
{
    protected $fillable = [
        'title',
        'description',
        'priority',
        'category',
        'status',
        'summary',
        'next_action',
        'is_escalated',
    ];

    protected function casts(): array
    {
        return [
            'priority' => IssuePriority::class,
            'category' => IssueCategory::class,
            'status' => IssueStatus::class,
            'is_escalated' => 'boolean',
        ];
    }

    public function isTerminal(): bool
    {
        return in_array($this->status, [IssueStatus::Resolved, IssueStatus::Closed], true);
    }
}
