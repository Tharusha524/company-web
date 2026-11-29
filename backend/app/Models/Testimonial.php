<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Testimonial extends Model
{
    use FlushesPublicCache, HasTranslations, SoftDeletes;

    protected $fillable = [
        'client_id',
        'author_name',
        'author_title',
        'company_name',
        'quote',
        'photo_id',
        'consent_obtained',
        'approval_status',
        'approved_by',
        'approved_at',
        'is_visible',
        'sort_order',
    ];

    /** @var array<int, string> */
    public array $translatable = [
        'author_title',
        'quote',
    ];

    protected function casts(): array
    {
        return [
            'consent_obtained' => 'boolean',
            'is_visible' => 'boolean',
            'approved_at' => 'datetime',
        ];
    }

    /** Never publish unapproved claims: approved + consent + visible. */
    public function scopePubliclyVisible(Builder $query): Builder
    {
        return $query->where('approval_status', 'approved')
            ->where('consent_obtained', true)
            ->where('is_visible', true);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function photo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'photo_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
