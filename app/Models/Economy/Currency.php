<?php

namespace App\Models\Economy;

use Illuminate\Database\Eloquent\Model;

class Currency extends Model
{
    protected $fillable = ['code', 'name', 'symbol', 'minor_unit_digits'];
}