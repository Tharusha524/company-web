<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Redirect extends Model
{
    protected $fillable = [
        'from_path',
        'to_path',
        'status_code',
        'is_active',
        'is_automatic',
        'hits',
        'last_hit_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'is_automatic' => 'boolean',
            'hits' => 'integer',
            'status_code' => 'integer',
            'last_hit_at' => 'datetime',
        ];
    }
}
