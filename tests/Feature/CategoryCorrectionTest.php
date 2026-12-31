<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Citizen;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CategoryCorrectionTest extends TestCase
{
    use DatabaseTransactions;

    private const URL = '/api/corrections/vehicle-categories';

    private function user(string $role, ?int $branchId = null): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role, 'branch_id' => $branchId])->save();
        return $user->fresh();
    }

    private function vehicle(User $owner, string $reg, ?string $type): Vehicle
    {
        $citizen = Citizen::create(['name' => 'Owner ' . $reg, 'mobile' => '9000000000', 'user_id' => $owner->id]);
        return Vehicle::create(['citizen_id' => $citizen->id, 'registration_no' => $reg, 'type' => $type]);
    }

    public function test_admin_can_search_and_change_only_selected_vehicles(): void
    {
        $admin = $this->user('admin');
        $a = $this->vehicle($admin, 'ZZTEST0001', 'LMV');
        $b = $this->vehicle($admin, 'ZZTEST0002', 'LMV');
        $this->vehicle($admin, 'ZZTEST0003', null);
        Sanctum::actingAs($admin);

        $this->getJson(self::URL . '?type=LMV&search=ZZTEST')->assertOk()->assertJsonPath('vehicles.total', 2);
        $this->getJson(self::URL . '?type=__none__&search=ZZTEST')->assertOk()->assertJsonPath('vehicles.total', 1);

        $this->patchJson(self::URL, ['ids' => [$a->id], 'type' => 'LPV'])->assertOk()->assertJsonPath('updated', 1);
        $this->assertSame('LPV', $a->fresh()->type);
        $this->assertSame('LMV', $b->fresh()->type);

        $this->patchJson(self::URL, ['ids' => [$a->id], 'type' => 'WRONG'])->assertStatus(422);
    }

    public function test_normal_user_is_forbidden(): void
    {
        Sanctum::actingAs($this->user('user'));

        $this->getJson(self::URL)->assertForbidden();
        $this->patchJson(self::URL, ['ids' => [1], 'type' => 'LPV'])->assertForbidden();
    }

    public function test_branch_manager_cannot_change_other_branch_vehicles(): void
    {
        $branch = Branch::forceCreate(['name' => 'ZZ Test Branch']);
        $manager = $this->user('manager', $branch->id);
        $own = $this->vehicle($manager, 'ZZTEST0001', 'LMV');
        $other = $this->vehicle($this->user('admin'), 'ZZTEST0002', 'LMV');
        Sanctum::actingAs($manager);

        $this->getJson(self::URL . '?search=ZZTEST')->assertOk()->assertJsonPath('vehicles.total', 1);
        $this->patchJson(self::URL, ['ids' => [$own->id, $other->id], 'type' => 'MPV'])->assertJsonPath('updated', 1);
        $this->assertSame('LMV', $other->fresh()->type);
    }
}
