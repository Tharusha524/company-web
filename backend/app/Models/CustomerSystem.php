<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A DIO system the customer uses (product, plan, renewal date). */
class CustomerSystem extends Model
{
    protected $fillable = ['customer_id', 'product_id', 'name', 'plan', 'starts_on', 'renews_on', 'status', 'notes'];

    protected function casts(): array
    {
        return ['starts_on' => 'date', 'renews_on' => 'date'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
