<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    // Ketentuan 1a: Reset database setiap kali test dijalankan
    use RefreshDatabase;

    public function test_new_user_is_assigned_requester_role_upon_registration(): void
    {
        $this->seed(RoleSeeder::class);

        $response = $this->postJson('/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertStatus(201);

        $this->assertDatabaseHas('users', [
            'email' => 'budi@example.com',
            'role_code' => 'REQUESTER',
        ]);

        $this->assertAuthenticated();

        $user = User::where('email', 'budi@example.com')->firstOrFail();
        $this->assertTrue(Hash::check('password123', $user->password));
    }

    public function test_client_supplied_role_is_ignored(): void
    {
        $this->seed(RoleSeeder::class);

        $response = $this->postJson('/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role_code' => 'SUPER_ADMIN',
        ]);

        $response->assertStatus(201);

        $this->assertDatabaseHas('users', [
            'email' => 'budi@example.com',
            'role_code' => 'REQUESTER',
        ]);

        $this->assertDatabaseMissing('users', [
            'email' => 'budi@example.com',
            'role_code' => 'SUPER_ADMIN'
        ]);

        // $user = User::where('email', 'budi@example.com')->firstOrfail();
    }
}
