<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $roles = [
            [
                'code' => 'SUPER_ADMIN',
                'name' => 'Super Admin',
                'description' => 'super admin',
                'sort_order' => 10
            ],
            [
                'code' => 'TECHNICIAN',
                'name' => 'Technician',
                'description' => 'teknisi',
                'sort_order' => 20
            ],
            [
                'code' => 'REQUESTER',
                'name' => 'Requester',
                'description' => 'requester',
                'sort_order' => 30
            ]
        ];

        foreach ($roles as $role) {
            Role::updateOrCreate(
                [
                    'code' => $role['code']
                ],
                $role
            );
        }
    }
}
