<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A private PDF whose text the AI assistant uses to answer customers. */
class AiDocument extends Model
{
    protected $fillable = ['title', 'original_name', 'path', 'size', 'pages', 'characters', 'status', 'is_active', 'uploaded_by'];

    protected $hidden = ['path'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function chunks(): HasMany
    {
        return $this->hasMany(AiDocumentChunk::class)->orderBy('position');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
