<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QuickVehicle extends Model
{
    public const TYPES = ['LMV', 'MCWG'];

    public const EXPIRY_FIELDS = ['insurance_upto', 'pucc_upto', 'fitness_upto', 'tax_upto'];

    // Document name used in the Expiry Report and WhatsApp messages => expiry column
    public const DOCUMENTS = [
        'Insurance' => 'insurance_upto',
        'PUCC' => 'pucc_upto',
        'Fitness' => 'fitness_upto',
        'Tax' => 'tax_upto',
    ];

    protected $fillable = [
        'user_id',
        'type',
        'registration_no',
        'owner_name',
        'mobile',
        'make_model',
        'chassis_no',
        'engine_no',
        'insurance_upto',
        'pucc_upto',
        'fitness_upto',
        'tax_upto',
        'remarks',
    ];

    protected $casts = [
        'insurance_upto' => 'date:Y-m-d',
        'pucc_upto' => 'date:Y-m-d',
        'fitness_upto' => 'date:Y-m-d',
        'tax_upto' => 'date:Y-m-d',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
