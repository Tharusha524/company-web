<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A private file shared with one customer (agreement, manual, quotation…). */
class CustomerDocument extends Model
{
    protected $fillable = ['customer_id', 'title', 'path', 'original_name', 'mime', 'size', 'uploaded_by'];

    protected $hidden = ['path'];
}
