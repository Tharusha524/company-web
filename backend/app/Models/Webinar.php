<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A free online workshop people register for on the website. */
class Webinar extends Model
{
    use FlushesPublicCache;

    protected $fillable = [
        'title', 'slug', 'language', 'summary', 'description', 'speaker', 'starts_at', 'duration_minutes',
        'capacity', 'join_url', 'recording_url', 'status',
    ];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'duration_minutes' => 'integer', 'capacity' => 'integer'];
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(WebinarRegistration::class);
    }

    public function scopePublished(Builder $q): Builder
    {
        return $q->where('status', 'published');
    }

    public function endsAt(): \Illuminate\Support\Carbon
    {
        return $this->starts_at->copy()->addMinutes($this->duration_minutes);
    }

    /** null = no limit. */
    public function seatsLeft(): ?int
    {
        return $this->capacity === null ? null : max(0, $this->capacity - $this->registrations()->count());
    }
}
