<?php

namespace App\Admin;

use Illuminate\Database\Eloquent\Model;

/**
 * Describes one editable content type for the generic admin content API:
 * model, permission, public URL prefix, validation, translatable/rich fields and relations.
 */
final class ContentType
{
    /**
     * @param  class-string<Model>  $model
     * @param  array<string, array<int, mixed>>  $rules  rules for NON-translatable fields
     * @param  array<string, array<int, mixed>>  $translatable  field => rules applied to each locale value
     * @param  array<int, string>  $rich  translatable fields containing HTML (sanitized on save)
     * @param  array<string, class-string<Model>>  $relations  many-to-many relation => related model
     */
    public function __construct(
        public readonly string $key,
        public readonly string $label,
        public readonly string $model,
        public readonly string $permission,
        public readonly string $titleField,
        public readonly ?string $publicPath,
        public readonly array $rules,
        public readonly array $translatable,
        public readonly array $rich = [],
        public readonly array $relations = [],
        public readonly array $with = [],
    ) {}

    /** @return array<int, string> */
    public function translatableFields(): array
    {
        return array_keys($this->translatable);
    }

    public function publicUrl(Model $model): ?string
    {
        return $this->publicPath ? rtrim($this->publicPath, '/').'/'.$model->getAttribute('slug') : null;
    }
}
