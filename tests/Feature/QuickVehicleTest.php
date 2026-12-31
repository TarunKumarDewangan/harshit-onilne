<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Citizen;
use App\Models\QuickVehicle;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\WhatsAppService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuickVehicleTest extends TestCase
{
    use DatabaseTransactions;

    private const URL = '/api/quick-vehicles';

    private function user(string $role, ?int $branchId = null): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role, 'branch_id' => $branchId])->save();
        return $user->fresh();
    }

    private function payload(array $extra = []): array
    {
        return $extra + ['type' => 'LMV', 'registration_no' => 'ZZ05AB1234', 'owner_name' => 'ZZTEST', 'mobile' => '9000000000'];
    }

    public function test_create_update_delete_without_touching_vehicles(): void
    {
        Sanctum::actingAs($this->user('admin'));
        $before = Vehicle::count();

        $id = $this->postJson(self::URL, $this->payload(['insurance_upto' => '2027-03-15']))
            ->assertCreated()->assertJsonPath('insurance_upto', '2027-03-15')->json('id');
        $this->assertSame($before, Vehicle::count());

        $this->postJson(self::URL, $this->payload(['registration_no' => 'zz 05-ab 1234']))
            ->assertStatus(422)->assertJsonValidationErrors('registration_no');
        $this->postJson(self::URL, $this->payload(['registration_no' => 'ZZ05AB1', 'type' => 'HGV']))->assertStatus(422);

        $this->putJson(self::URL . "/$id", $this->payload(['type' => 'MCWG']))->assertOk()->assertJsonPath('type', 'MCWG');
        $this->deleteJson(self::URL . "/$id")->assertOk();
        $this->assertNull(QuickVehicle::find($id));
    }

    public function test_filters(): void
    {
        Sanctum::actingAs($this->user('admin'));
        $this->postJson(self::URL, $this->payload(['registration_no' => 'ZZ1', 'pucc_upto' => now()->subDay()->toDateString()]));
        $this->postJson(self::URL, $this->payload(['registration_no' => 'ZZ2', 'type' => 'MCWG', 'tax_upto' => now()->toDateString()]));
        $this->postJson(self::URL, $this->payload(['registration_no' => 'ZZ3', 'tax_upto' => now()->addDays(60)->toDateString()]));

        foreach (['' => 3, '&type=MCWG' => 1, '&due=expired' => 1, '&due=soon' => 1, '&due=soon&type=LMV' => 0] as $query => $total) {
            $this->getJson(self::URL . '?search=ZZTEST' . $query)->assertOk()->assertJsonPath('total', $total);
        }
    }

    private function oldVehicleWithInsurance(User $owner, string $reg, string $endDate): Vehicle
    {
        $citizen = Citizen::create(['name' => 'ZZTEST', 'mobile' => '9000000000', 'user_id' => $owner->id]);
        $vehicle = Vehicle::create(['citizen_id' => $citizen->id, 'registration_no' => $reg]);
        $vehicle->insurances()->create(['insurance_type' => 'Third Party', 'company_name' => 'X', 'policy_number' => $reg, 'end_date' => $endDate]);
        return $vehicle;
    }

    public function test_expiry_report_includes_quick_entries(): void
    {
        $admin = $this->user('admin');
        $quick = QuickVehicle::create($this->payload(['user_id' => $admin->id, 'insurance_upto' => '2027-03-15', 'pucc_upto' => '2027-04-20']));
        $old = $this->oldVehicleWithInsurance($admin, 'ZZ05AB9999', '2027-03-16');
        // Same document id in both tables must not hide either row
        $old->insurances()->toBase()->update(['id' => $quick->id + 100000]);
        QuickVehicle::whereKey($quick->id)->toBase()->update(['id' => $quick->id + 100000]);

        Sanctum::actingAs($admin);
        $this->getJson('/api/reports/expiries?owner_name=ZZTEST')->assertOk()->assertJsonPath('total', 3)
            ->assertJsonPath('data.0.source', 'quick')->assertJsonPath('data.0.expiry_date', '15-03-2027');
        $this->getJson('/api/reports/expiries?owner_name=ZZTEST&doc_type=PUCC')->assertJsonPath('total', 1);
        $this->getJson('/api/reports/expiries?owner_name=ZZTEST&exact_date=2027-03-15')->assertJsonPath('total', 1);

        Sanctum::actingAs($this->user('manager', Branch::forceCreate(['name' => 'ZZ Test Branch'])->id));
        $this->getJson('/api/reports/expiries?owner_name=ZZTEST')->assertJsonPath('total', 0);
    }

    public function test_reminder_is_sent_once_for_quick_entries(): void
    {
        $target = now()->addDays(10)->toDateString();
        $admin = $this->user('admin');
        QuickVehicle::create($this->payload(['insurance_upto' => $target, 'tax_upto' => now()->addDays(11)->toDateString()]));
        // This vehicle is in both registers, so it must get one message, not two
        QuickVehicle::create($this->payload(['registration_no' => 'ZZ05AB9999', 'insurance_upto' => $target]));
        $this->oldVehicleWithInsurance($admin, 'ZZ05AB9999', $target);

        $sent = [];
        $this->mock(WhatsAppService::class, function ($mock) use (&$sent) {
            $mock->shouldReceive('sendTextMessage')->andReturnUsing(function ($phone, $message) use (&$sent) {
                $sent[] = $message;
                return true;
            });
        });
        $this->artisan('notifications:send-expiries')->assertSuccessful();

        foreach (['ZZ05AB1234', 'ZZ05AB9999'] as $reg) {
            $this->assertCount(1, array_filter($sent, fn($m) => str_contains($m, $reg) && str_contains($m, 'Insurance)')));
        }
        $this->assertCount(2, array_filter($sent, fn($m) => str_contains($m, 'ZZ05')));
    }

    public function test_access_rules(): void
    {
        $branch = Branch::forceCreate(['name' => 'ZZ Test Branch']);
        $other = QuickVehicle::create($this->payload(['user_id' => $this->user('admin')->id]));

        Sanctum::actingAs($this->user('manager', $branch->id));
        $this->getJson(self::URL . '?search=ZZTEST')->assertOk()->assertJsonPath('total', 0);
        $this->putJson(self::URL . "/{$other->id}", $this->payload())->assertNotFound();
        $this->deleteJson(self::URL . "/{$other->id}")->assertNotFound();

        Sanctum::actingAs($this->user('user'));
        $this->getJson(self::URL)->assertForbidden();
        $this->postJson(self::URL, $this->payload())->assertForbidden();
    }
}
