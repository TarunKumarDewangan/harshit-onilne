<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Standalone LMV / MCWG register. Deliberately not linked to citizens or vehicles.
return new class extends Migration {
    public function up(): void
    {
        Schema::create('quick_vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete(); // who entered it
            $table->string('type', 10)->index(); // LMV or MCWG
            $table->string('registration_no', 20)->unique();
            $table->string('owner_name');
            $table->string('mobile', 10)->index();
            $table->string('make_model', 150)->nullable();
            $table->string('chassis_no', 150)->nullable();
            $table->string('engine_no', 150)->nullable();
            $table->date('insurance_upto')->nullable();
            $table->date('pucc_upto')->nullable();
            $table->date('fitness_upto')->nullable();
            $table->date('tax_upto')->nullable();
            $table->string('remarks')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quick_vehicles');
    }
};
