<?php

namespace App\Services;

use App\Models\Book;
use App\Models\BookChapter;
use App\Models\ReadingActivity;
use App\Models\ReadingProgress;
use App\Models\ReadingSession;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ReadingService
{
    /**
     * Record reading time for a heartbeat sent by the web reader.
     *
     * Qualified activity is capped per heartbeat, per book per day and per
     * reader per day; anything above the cap never reaches the revenue pool.
     *
     * @return array{qualified_seconds: int, daily_seconds: int, capped: bool, reason: string|null}
     */
    public function heartbeat(
        User $user,
        Book $book,
        ?BookChapter $chapter,
        int $seconds,
        ?float $percent = null,
        ?string $ip = null
    ): array {
        $seconds = max(0, $seconds);

        $maxHeartbeat = (int) config('platform.reading.max_heartbeat_seconds', 120);
        $minSession = (int) config('platform.reading.min_session_seconds', 30);
        $dailyCap = (int) config('platform.reading.daily_cap_seconds', 14400);

        $reason = null;
        $requested = min($seconds, $maxHeartbeat);

        if ($seconds > $maxHeartbeat) {
            // Trust at most one heartbeat's worth of time, but keep it qualified.
            $reason = 'heartbeat_too_long';
        }

        $hasAccess = $user->hasActiveSubscription() || $book->isOwnedBy($user);
        $blocked = ! $hasAccess;

        if ($blocked) {
            $reason = 'no_active_subscription';
        }

        return DB::transaction(function () use ($user, $book, $chapter, $requested, $reason, $blocked, $minSession, $dailyCap, $percent, $ip) {
            $today = now()->toDateString();

            $alreadyToday = (int) ReadingActivity::where('user_id', $user->id)
                ->where('activity_date', $today)
                ->sum('seconds');

            $remaining = max(0, $dailyCap - $alreadyToday);
            $qualified = $blocked ? 0 : min($requested, $remaining);

            if (! $blocked && $qualified < $requested) {
                $reason = 'daily_cap_reached';
            }

            if ($qualified > 0 && $qualified < $minSession) {
                $qualified = 0;
                $reason = 'session_too_short';
            }

            $session = ReadingSession::create([
                'user_id' => $user->id,
                'book_id' => $book->id,
                'chapter_id' => $chapter?->id,
                'seconds' => $requested,
                'is_qualified' => $qualified > 0,
                'flag_reason' => $reason,
                'ip' => $ip,
                'started_at' => now(),
                'ended_at' => now(),
            ]);

            if ($qualified > 0) {
                ReadingActivity::updateOrCreate(
                    [
                        'user_id' => $user->id,
                        'book_id' => $book->id,
                        'activity_date' => $today,
                    ],
                    ['author_id' => $book->author_id]
                )->increment('seconds', $qualified);
            }

            if ($percent !== null) {
                ReadingProgress::updateOrCreate(
                    ['user_id' => $user->id, 'book_id' => $book->id],
                    [
                        'chapter_id' => $chapter?->id,
                        'percent' => max(0, min(100, round($percent, 2))),
                        'last_read_at' => now(),
                    ]
                );
            }

            $dailyTotal = ReadingActivity::where('user_id', $user->id)
                ->where('activity_date', $today)
                ->sum('seconds');

            return [
                'qualified_seconds' => $qualified,
                'daily_seconds' => (int) $dailyTotal,
                'capped' => $reason === 'daily_cap_reached' || $reason === 'heartbeat_too_long' || $reason === 'session_too_short',
                'reason' => $reason,
                'session_id' => $session->id,
            ];
        });
    }
}
