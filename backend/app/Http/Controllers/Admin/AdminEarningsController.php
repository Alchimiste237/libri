<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuthorEarningResource;
use App\Http\Resources\PayoutResource;
use App\Models\AuthorEarning;
use App\Models\Payout;
use App\Models\RevenuePool;
use App\Services\EarningsService;
use Illuminate\Http\Request;

class AdminEarningsController extends Controller
{
    public function __construct(private readonly EarningsService $earnings) {}

    public function overview(Request $request)
    {
        $period = $request->query('period');

        return response()->json([
            'pools' => RevenuePool::orderByDesc('period')->limit(12)->get(),
            'totals' => [
                'author_pool_xaf' => round((float) RevenuePool::sum('author_pool_xaf'), 2),
                'eligible_xaf' => round((float) RevenuePool::sum('eligible_amount_xaf'), 2),
                'qualified_hours' => round((float) RevenuePool::sum('qualified_seconds') / 3600, 1),
            ],
            'latest_earnings' => AuthorEarningResource::collection(
                AuthorEarning::with('author')
                    ->when($period, fn ($q, $value) => $q->where('period', $value))
                    ->orderByDesc('period')
                    ->limit(20)
                    ->get()
            ),
        ]);
    }

    public function calculate(Request $request)
    {
        $data = $request->validate([
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ]);

        $pool = $this->earnings->calculate($data['period']);

        return response()->json([
            'message' => "Revenue pool for {$data['period']} calculated.",
            'pool' => $pool,
        ]);
    }

    public function earnings(Request $request)
    {
        $filters = $request->validate([
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'author_id' => ['nullable', 'integer'],
        ]);

        $rows = AuthorEarning::query()
            ->with('author')
            ->when($filters['period'] ?? null, fn ($q, $period) => $q->where('period', $period))
            ->when($filters['author_id'] ?? null, fn ($q, $author) => $q->where('author_id', $author))
            ->orderByDesc('period')
            ->paginate(30);

        return AuthorEarningResource::collection($rows);
    }

    public function payouts(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:pending,processing,paid,failed'],
        ]);

        return PayoutResource::collection(
            Payout::with('author')
                ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
                ->latest()
                ->paginate(20)
        );
    }

    public function runPayouts(Request $request)
    {
        $data = $request->validate([
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ]);

        $result = $this->earnings->runPayouts($data['period']);

        return response()->json([
            'message' => "Created {$result['created']->count()} payout batch(es).",
            'created' => PayoutResource::collection($result['created']->load('author')),
            'skipped' => $result['skipped'],
        ]);
    }

    public function updatePayout(Request $request, Payout $payout)
    {
        $data = $request->validate([
            'status' => ['required', 'in:processing,paid,failed'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = match ($data['status']) {
            'processing' => $this->earnings->markPayoutProcessing($payout),
            'paid' => $this->earnings->markPayoutPaid($payout),
            'failed' => $this->earnings->markPayoutFailed($payout, $data['notes'] ?? null),
        };

        if (! empty($data['notes']) && $data['status'] !== 'failed') {
            $updated->update(['notes' => $data['notes']]);
            $updated->refresh();
        }

        return new PayoutResource($updated->load('author'));
    }
}
