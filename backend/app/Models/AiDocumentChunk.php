<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One short piece of a document's text, so only the relevant parts go to the AI. */
class AiDocumentChunk extends Model
{
    public $timestamps = false;

    protected $fillable = ['ai_document_id', 'position', 'page', 'text'];

    public function document(): BelongsTo
    {
        return $this->belongsTo(AiDocument::class, 'ai_document_id');
    }
}
