<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $users = [
            [
                'name' => 'Super Admin',
                'email' => 'superadmin@sekolah.test',
                'role_code' => 'SUPER_ADMIN',
                'division_code' => null,
            ],
            [
                'name' => 'Teknisi IT',
                'email' => 'teknisi@sekolah.test',
                'role_code' => 'TECHNICIAN',
                'division_code' => 'IT_SUPPORT',
            ],
            [
                'name' => 'Requester Demo',
                'email' => 'requester@sekolah.test',
                'role_code' => 'REQUESTER',
                'division_code' => null,
            ],
        ];

        foreach ($users as $user) {
            User::updateOrCreate(
                ['email' => $user['email']],
                [
                    ...$user,
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                ]
            );
        }
    }
}
