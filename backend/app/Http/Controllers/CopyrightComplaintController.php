<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\CopyrightComplaint;
use Illuminate\Http\Request;

class CopyrightComplaintController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'book_slug' => ['nullable', 'string'],
            'reporter_name' => ['required', 'string', 'max:190'],
            'reporter_email' => ['required', 'email', 'max:190'],
            'claim' => ['required', 'string', 'max:5000'],
        ]);

        $book = null;

        if (! empty($data['book_slug'])) {
            $book = Book::withTrashed()->where('slug', $data['book_slug'])->first();
        }

        $complaint = CopyrightComplaint::create([
            'book_id' => $book?->id,
            'reporter_name' => $data['reporter_name'],
            'reporter_email' => $data['reporter_email'],
            'claim' => $data['claim'],
            'status' => 'open',
        ]);

        return response()->json([
            'message' => 'Complaint received. Our moderation team will review it.',
            'reference' => 'CP-'.$complaint->id,
        ], 201);
    }
}
