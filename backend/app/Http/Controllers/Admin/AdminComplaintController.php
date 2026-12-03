<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CopyrightComplaint;
use Illuminate\Http\Request;

class AdminComplaintController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:open,reviewing,resolved,dismissed'],
        ]);

        return response()->json([
            'complaints' => CopyrightComplaint::with(['book.author'])
                ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
                ->latest()
                ->paginate(20),
        ]);
    }

    public function update(Request $request, CopyrightComplaint $complaint)
    {
        $data = $request->validate([
            'status' => ['required', 'in:open,reviewing,resolved,dismissed'],
            'resolution_notes' => ['nullable', 'string', 'max:3000'],
        ]);

        $complaint->update([
            'status' => $data['status'],
            'resolution_notes' => $data['resolution_notes'] ?? $complaint->resolution_notes,
            'resolved_at' => in_array($data['status'], ['resolved', 'dismissed'], true) ? now() : null,
        ]);

        return response()->json(['complaint' => $complaint->fresh()->load('book')]);
    }
}
