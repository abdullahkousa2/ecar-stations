<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['current', 'price_per_kwh'])]
class Pricing extends Model
{
    protected $table = 'pricing';
}
