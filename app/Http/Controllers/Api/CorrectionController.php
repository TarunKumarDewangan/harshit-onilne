<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\RoleMiddleware;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CorrectionController extends Controller
{
    // Filter value for vehicles that have no category saved
    private const NO_CATEGORY = '__none__';

    public function __construct()
    {
        $this->middleware('auth:sanctum');
        $this->middleware(RoleMiddleware::class . ':admin,manager');
    }

    // GET /api/corrections/vehicle-categories?type=LMV&search=..
    public function vehicleCategories(Request $request)
    {
        $filters = $request->validate([
            'type' => 'nullable|string|max:100',
            'search' => 'nullable|string|max:150',
            'per_page' => 'nullable|integer|min:1|max:200',
        ]);
        $type = $filters['type'] ?? null;
        $search = trim($filters['search'] ?? '');

        $vehicles = $this->accessibleVehicles($request->user())
            ->with('citizen:id,name,mobile')
            ->when($type === self::NO_CATEGORY, fn(Builder $b) => $b->where(
                fn(Builder $x) => $x->whereNull('type')->orWhere('type', '')
            ))
            ->when($type && $type !== self::NO_CATEGORY, fn(Builder $b) => $b->where('type', $type))
            ->when($search !== '', fn(Builder $b) => $b->where(function (Builder $x) use ($search) {
                $x->where('registration_no', 'like', "%{$search}%")
                    ->orWhere('make_model', 'like', "%{$search}%")
                    ->orWhereHas('citizen', fn(Builder $c) => $c->where('name', 'like', "%{$search}%")
                        ->orWhere('mobile', 'like', "%{$search}%"));
            }))
            ->orderBy('registration_no')
            ->paginate((int) ($filters['per_page'] ?? 50));

        // The expiry attributes run several queries per vehicle and are not needed here
        $vehicles->getCollection()->each->setAppends([]);

        $counts = $this->accessibleVehicles($request->user())
            ->toBase()
            ->selectRaw("COALESCE(type, '') as type, COUNT(*) as total")
            ->groupByRaw("COALESCE(type, '')")
            ->orderByDesc('total')
            ->get();

        return response()->json([
            'vehicles' => $vehicles,
            'counts' => $counts,
            'types' => Vehicle::TYPES,
        ]);
    }

    // PATCH /api/corrections/vehicle-categories  { ids: [1,2], type: "LPV" }
    public function updateVehicleCategories(Request $request)
    {
        $data = $request->validate([
            'ids' => 'required|array|min:1|max:200',
            'ids.*' => 'integer|distinct',
            'type' => ['required', 'string', Rule::in(Vehicle::TYPES)],
        ]);

        $updated = $this->accessibleVehicles($request->user())
            ->whereIn('id', $data['ids'])
            ->update(['type' => $data['type']]);

        return response()->json([
            'message' => "{$updated} vehicle(s) changed to {$data['type']}.",
            'updated' => $updated,
        ]);
    }

    // Branch managers only see their own branch, same as the Citizens list
    private function accessibleVehicles(User $user): Builder
    {
        $query = Vehicle::query();

        if ($user->role === 'manager' && $user->branch_id && $user->branch?->name !== 'Dhamtari') {
            $branchUserIds = User::where('branch_id', $user->branch_id)->pluck('id');
            $query->whereHas('citizen', fn(Builder $c) => $c->whereIn('user_id', $branchUserIds));
        }

        return $query;
    }
}
