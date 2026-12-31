<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Middleware\RoleMiddleware;
use App\Models\QuickVehicle;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class QuickVehicleController extends Controller
{
    public function __construct()
    {
        $this->middleware('auth:sanctum');
        $this->middleware(RoleMiddleware::class . ':admin,manager');
    }

    // GET /api/quick-vehicles?type=LMV&search=..&due=expired|soon
    public function index(Request $request)
    {
        $filters = $request->validate([
            'type' => ['nullable', Rule::in(QuickVehicle::TYPES)],
            'search' => 'nullable|string|max:150',
            'due' => 'nullable|in:expired,soon',
        ]);
        $search = trim($filters['search'] ?? '');
        $due = $filters['due'] ?? null;
        $today = Carbon::today()->toDateString();
        $soon = Carbon::today()->addDays(30)->toDateString();

        return $this->accessible($request->user())
            ->with('user:id,name')
            ->when($filters['type'] ?? null, fn(Builder $b, $type) => $b->where('type', $type))
            ->when($search !== '', fn(Builder $b) => $b->where(function (Builder $x) use ($search) {
                foreach (['registration_no', 'owner_name', 'mobile', 'make_model', 'chassis_no', 'engine_no'] as $column) {
                    $x->orWhere($column, 'like', "%{$search}%");
                }
            }))
            ->when($due, fn(Builder $b) => $b->where(function (Builder $x) use ($due, $today, $soon) {
                foreach (QuickVehicle::EXPIRY_FIELDS as $column) {
                    $due === 'expired'
                        ? $x->orWhereDate($column, '<', $today)
                        : $x->orWhere(fn(Builder $d) => $d->whereDate($column, '>=', $today)->whereDate($column, '<=', $soon));
                }
            }))
            ->orderByDesc('id')
            ->paginate(30);
    }

    // POST /api/quick-vehicles
    public function store(Request $request)
    {
        $data = $this->validated($request);
        $data['user_id'] = $request->user()->id;

        return response()->json(QuickVehicle::create($data), 201);
    }

    // PUT /api/quick-vehicles/{id}
    public function update(Request $request, int $id)
    {
        $record = $this->accessible($request->user())->findOrFail($id);
        $record->update($this->validated($request, $record->id));

        return response()->json($record);
    }

    // DELETE /api/quick-vehicles/{id}
    public function destroy(Request $request, int $id)
    {
        $this->accessible($request->user())->findOrFail($id)->delete();

        return response()->json(['message' => 'Entry deleted.']);
    }

    private function validated(Request $request, ?int $ignoreId = null): array
    {
        // Same number typed as "cg 05-ab 1234" must still count as a duplicate
        $request->merge([
            'registration_no' => preg_replace('/[^A-Z0-9]/', '', strtoupper((string) $request->input('registration_no'))),
        ]);

        return $request->validate([
            'type' => ['required', Rule::in(QuickVehicle::TYPES)],
            'registration_no' => [
                'required',
                'string',
                'max:20',
                Rule::unique('quick_vehicles', 'registration_no')->ignore($ignoreId),
            ],
            'owner_name' => 'required|string|max:255',
            'mobile' => 'required|digits:10',
            'make_model' => 'nullable|string|max:150',
            'chassis_no' => 'nullable|string|max:150',
            'engine_no' => 'nullable|string|max:150',
            'insurance_upto' => 'nullable|date_format:Y-m-d',
            'pucc_upto' => 'nullable|date_format:Y-m-d',
            'fitness_upto' => 'nullable|date_format:Y-m-d',
            'tax_upto' => 'nullable|date_format:Y-m-d',
            'remarks' => 'nullable|string|max:255',
        ], [
            'registration_no.unique' => 'This vehicle number is already in Quick Entry.',
        ]);
    }

    // Branch managers only see entries made by their own branch
    private function accessible(User $user): Builder
    {
        $query = QuickVehicle::query();

        if ($user->role === 'manager' && $user->branch_id && $user->branch?->name !== 'Dhamtari') {
            $query->whereIn('user_id', User::where('branch_id', $user->branch_id)->pluck('id'));
        }

        return $query;
    }
}
