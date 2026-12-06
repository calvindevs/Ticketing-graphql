<?php

namespace Database\Seeders;

use App\Models\Priority;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class PrioritySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $priorities = [
            [
                'code' => 'LOW',
                'name' => 'Low',
                'badge_tone' => 'neutral',
                'sort_order' => 10
            ],
            [
                'code' => 'MEDIUM',
                'name' => 'Medium',
                'badge_tone' => 'tint',
                'sort_order' => 20
            ],
            [
                'code' => 'HIGH',
                'name' => 'High',
                'badge_tone' => 'solid',
                'sort_order' => 30
            ],
            [
                'code' => 'CRITICAL',
                'name' => 'Critical',
                'badge_tone' => 'red',
                'sort_order' => 40
            ],
        ];

        foreach ($priorities as $priority) {
            Priority::updateOrCreate([
                'code' => $priority['code']
            ], $priority);
        }
    }
}
