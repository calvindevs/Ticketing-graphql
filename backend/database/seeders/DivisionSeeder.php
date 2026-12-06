<?php

namespace Database\Seeders;

use App\Models\Division;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DivisionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $divisions = [
            [
                'code' => 'IT_SUPPORT',
                'name' => 'IT Support',
                'sort_order' => 10
            ],
            [
                'code' => 'SARPRAS',
                'name' => 'Sarpras',
                'sort_order' => 20
            ],
        ];

        foreach ($divisions as $division) {
            Division::updateOrCreate([
                'code' => $division['code']
            ], $division);
        }
    }
}
