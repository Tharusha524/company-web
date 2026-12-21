<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A DIO system the customer uses (product, plan, renewal date). */
class CustomerSystem extends Model
{
    protected $fillable = ['customer_id', 'product_id', 'name', 'plan', 'starts_on', 'renews_on', 'renewal_notice_days', 'status', 'notes'];

    protected function casts(): array
    {
        return ['starts_on' => 'date', 'renews_on' => 'date'];
    }

    protected static function booted(): void
    {
        // A new renewal date earns new reminders.
        static::updating(function (CustomerSystem $s) {
            if ($s->isDirty('renews_on')) {
                $s->renewal_notice_days = null;
            }
        });
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
