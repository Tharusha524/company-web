<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Spatie\Translatable\HasTranslations;

/** A form built in Admin → Forms (e.g. "Become a partner"). */
class Form extends Model
{
    use FlushesPublicCache, HasTranslations;

    public const TYPES = ['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'number', 'date'];

    protected $fillable = ['name', 'slug', 'title', 'intro', 'fields', 'submit_label', 'success_message', 'notify_emails', 'creates_lead', 'is_active'];

    /** @var array<int, string> */
    public array $translatable = ['title', 'intro', 'submit_label', 'success_message'];

    protected function casts(): array
    {
        return ['fields' => 'array', 'notify_emails' => 'array', 'creates_lead' => 'boolean', 'is_active' => 'boolean'];
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(FormSubmission::class);
    }
}
