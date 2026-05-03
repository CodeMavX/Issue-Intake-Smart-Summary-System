<?php

namespace App\Services;

use App\Enums\IssueCategory;
use App\Enums\IssuePriority;
use App\Models\Issue;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

class IssueSummaryService
{
    public function fill(Issue $issue): void
    {
        [$summary, $next] = $this->generate(
            $issue->title,
            $issue->description,
            $issue->priority,
            $issue->category
        );
        $issue->summary = $summary;
        $issue->next_action = $next;
    }

    public function generate(
        string $title,
        string $description,
        IssuePriority $priority,
        IssueCategory $category
    ): array {
        $key = config('services.openai.key');
        if (is_string($key) && $key !== '') {
            $fromLlm = $this->fromOpenAi($title, $description, $priority, $category);
            if ($fromLlm !== null) {
                return $fromLlm;
            }
        }

        return $this->fromRules($title, $description, $priority, $category);
    }

    private function fromOpenAi(
        string $title,
        string $description,
        IssuePriority $priority,
        IssueCategory $category
    ): ?array {
        $model = config('services.openai.model', 'gpt-4o-mini');
        $url = rtrim((string) config('services.openai.base_url', 'https://api.openai.com/v1'), '/').'/chat/completions';

        try {
            $response = Http::withToken((string) config('services.openai.key'))
                ->timeout(30)
                ->acceptJson()
                ->post($url, [
                    'model' => $model,
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => 'You help operations triage tickets. Reply with a JSON object only, keys: summary (one short sentence), next_action (one short imperative line).',
                        ],
                        [
                            'role' => 'user',
                            'content' => "Title: {$title}\nCategory: {$category->value}\nPriority: {$priority->value}\nDescription:\n{$description}",
                        ],
                    ],
                    'response_format' => [
                        'type' => 'json_object',
                    ],
                ]);
        } catch (Throwable) {
            return null;
        }

        if (! $response->successful()) {
            return null;
        }

        $text = data_get($response->json(), 'choices.0.message.content');
        if (! is_string($text) || $text === '') {
            return null;
        }

        $decoded = json_decode($text, true);
        if (! is_array($decoded)) {
            return null;
        }

        $summary = $decoded['summary'] ?? null;
        $next = $decoded['next_action'] ?? null;
        if (! is_string($summary) || ! is_string($next)) {
            return null;
        }

        $summary = Str::limit(trim($summary), 500);
        $next = Str::limit(trim($next), 500);

        return [$summary, $next];
    }

    private function fromRules(
        string $title,
        string $description,
        IssuePriority $priority,
        IssueCategory $category
    ): array {
        $snippet = Str::limit(trim($description), 160);
        $summary = "({$category->value}/{$priority->value}) {$title}".($snippet !== '' ? " — {$snippet}" : '');

        $next = match ($category) {
            IssueCategory::Bug => 'Reproduce in a clean environment, capture logs, and assign to the owning service team.',
            IssueCategory::Feature => 'Confirm requirements with the requester, size the work, and add it to the iteration plan.',
            IssueCategory::Infrastructure => 'Check health monitors and recent deploys; plan a maintenance window if a change is required.',
            IssueCategory::Other => 'Clarify business impact, set an owner, and schedule a short triage call if still unclear.',
        };

        if (in_array($priority, [IssuePriority::High, IssuePriority::Critical], true)) {
            $next = 'Escalate to on-call: '.$next;
        }

        return [Str::limit($summary, 500), Str::limit($next, 500)];
    }
}
