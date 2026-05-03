<?php

namespace App\Http\Controllers\Api;

use App\Enums\IssueCategory;
use App\Enums\IssuePriority;
use App\Enums\IssueStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreIssueRequest;
use App\Http\Requests\UpdateIssueRequest;
use App\Http\Resources\IssueResource;
use App\Models\Issue;
use App\Services\EscalationEvaluator;
use App\Services\IssueSummaryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class IssueController extends Controller
{
    public function __construct(
        private IssueSummaryService $summaryService
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        if ($request->has('status') && $request->query('status') !== null && $request->query('status') !== '') {
            $request->validate([
                'status' => [Rule::enum(IssueStatus::class)],
            ]);
        }
        if ($request->has('category') && $request->query('category') !== null && $request->query('category') !== '') {
            $request->validate([
                'category' => [Rule::enum(IssueCategory::class)],
            ]);
        }
        if ($request->has('priority') && $request->query('priority') !== null && $request->query('priority') !== '') {
            $request->validate([
                'priority' => [Rule::enum(IssuePriority::class)],
            ]);
        }

        $query = Issue::query()->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('category')) {
            $query->where('category', $request->string('category'));
        }
        if ($request->filled('priority')) {
            $query->where('priority', $request->string('priority'));
        }

        return IssueResource::collection($query->paginate(10));
    }

    public function store(StoreIssueRequest $request): JsonResponse
    {
        return DB::transaction(function () use ($request) {
            $issue = Issue::create($request->validated());
            $this->summaryService->fill($issue);
            $issue->is_escalated = EscalationEvaluator::shouldEscalate($issue);
            $issue->save();

            return (new IssueResource($issue->fresh()))->toResponse($request)->setStatusCode(201);
        });
    }

    public function show(Issue $issue): IssueResource
    {
        return new IssueResource($issue);
    }

    public function update(UpdateIssueRequest $request, Issue $issue): IssueResource
    {
        $issue->fill($request->validated());
        if ($issue->isDirty(['description', 'title', 'priority', 'category'])) {
            $this->summaryService->fill($issue);
        }
        $issue->is_escalated = EscalationEvaluator::shouldEscalate($issue);
        $issue->save();

        return new IssueResource($issue->fresh());
    }

    public function destroy(Issue $issue): JsonResponse
    {
        $issue->delete();

        return response()->json(null, 204);
    }
}
