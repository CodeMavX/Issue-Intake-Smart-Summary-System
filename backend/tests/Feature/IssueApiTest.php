<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class IssueApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_create_and_list_issues(): void
    {
        $create = $this->postJson('/api/issues', [
            'title' => 'Test ticket',
            'description' => 'Something went wrong in production.',
            'priority' => 'normal',
            'category' => 'bug',
            'status' => 'open',
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.title', 'Test ticket')
            ->assertJsonStructure([
                'data' => [
                    'summary',
                    'next_action',
                    'is_escalated',
                ],
            ]);

        $this->assertDatabaseHas('issues', ['title' => 'Test ticket']);

        $this->getJson('/api/issues?status=open')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }

    public function test_validation_rejects_empty_body(): void
    {
        $this->postJson('/api/issues', [])->assertUnprocessable();
    }

    public function test_delete_issue(): void
    {
        $id = $this->postJson('/api/issues', [
            'title' => 'To delete',
            'description' => 'Remove me.',
            'priority' => 'low',
            'category' => 'other',
            'status' => 'open',
        ])->json('data.id');

        $this->deleteJson("/api/issues/{$id}")->assertNoContent();

        $this->assertDatabaseMissing('issues', ['id' => $id]);
    }
}
