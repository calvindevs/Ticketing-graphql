<?php

namespace Tests\Feature\Graphql;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MeQueryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    public function test_authenticated_user_can_query_me(): void
    {
        $user = User::factory()->create([
            'name' => 'admin',
            'email' => 'admin@email.com',
            'password' => Hash::make('password'),
            'role_code' => 'SUPER_ADMIN',
        ]);

        $this->post('/login', [
            'email' => 'admin@email.com',
            'password' => 'password',
        ]);

        $response = $this->postJson('/graphql', [
            'query' => '
                query {
                    me {
                        id
                        name
                        email
                        role {
                            code
                            name
                        }
                        isActive
                    }
                }',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.me.email', 'admin@email.com')
            ->assertJsonPath('data.me.role.code', 'SUPER_ADMIN')
            ->assertJsonPath('data.me.isActive', true)
            ->assertJsonMissingPath('errors');
        $this->assertAuthenticatedAs($user);
    }

    public function test_guest_cannot_query_me(): void
    {
        $response = $this->postJson('/graphql', [
            'query' => '{ me { id email role { code } } }',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.me', null)
            ->assertJsonStructure(['errors']);
    }
}
