<?php

use App\Http\Controllers\Admin\AdminBookController;
use App\Http\Controllers\Admin\AdminCategoryController;
use App\Http\Controllers\Admin\AdminComplaintController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminEarningsController;
use App\Http\Controllers\Admin\AdminPaymentController;
use App\Http\Controllers\Admin\AdminReviewController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Author\AuthorBookController;
use App\Http\Controllers\Author\AuthorDashboardController;
use App\Http\Controllers\Author\AuthorProfileController;
use App\Http\Controllers\BookController;
use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\CatalogueController;
use App\Http\Controllers\CopyrightComplaintController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\PaymentWebhookController;
use App\Http\Controllers\ReadingController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\SubscriptionController;
use App\Http\Controllers\TwoFactorController;
use App\Services\SettingsService;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public catalogue
|--------------------------------------------------------------------------
*/
Route::get('/meta', function () {
    $settings = app(SettingsService::class);

    return response()->json([
        'platform_name' => $settings->get('platform_name'),
        'support_email' => $settings->get('support_email'),
        'copyright_policy' => $settings->get('copyright_policy'),
        'locales' => ['en', 'fr'],
        'currencies' => ['XAF', 'USD', 'EUR'],
        'author_pool_share' => $settings->float('author_pool_share'),
        'min_payout_xaf' => $settings->float('min_payout_xaf'),
        'preview_chapters' => $settings->int('preview_chapters'),
    ]);
});

Route::get('/home', [CatalogueController::class, 'home']);
Route::get('/categories', [CatalogueController::class, 'categories']);
Route::get('/plans', [CatalogueController::class, 'plans']);
Route::get('/authors/{id}', [CatalogueController::class, 'author']);

Route::get('/books', [BookController::class, 'index']);
Route::get('/books/{book}', [BookController::class, 'show']);
Route::get('/books/{book}/preview', [BookController::class, 'preview']);
Route::get('/books/{book}/reviews', [ReviewController::class, 'index']);
Route::post('/copyright-complaints', [CopyrightComplaintController::class, 'store'])->middleware('throttle:5,1');

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:auth');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:auth');
Route::get('/auth/verify-email', [AuthController::class, 'verifyEmail'])->name('verification.verify');
Route::post('/auth/email/resend', [AuthController::class, 'resendVerification'])->middleware('throttle:6,1');
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:password-reset');
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:password-reset');
Route::post('/auth/two-factor/setup', [TwoFactorController::class, 'setup'])->middleware('throttle:auth');
Route::post('/auth/two-factor/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:auth');
Route::post('/auth/two-factor/challenge', [TwoFactorController::class, 'challenge'])->middleware('throttle:auth');
Route::middleware('auth:sanctum')->post('/auth/two-factor/disable', [TwoFactorController::class, 'disable']);

/*
|--------------------------------------------------------------------------
| Payment provider webhooks (signature verified in the controller)
|--------------------------------------------------------------------------
*/
Route::post('/payments/webhook/{provider}', [PaymentWebhookController::class, 'handle']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::put('/auth/password', [AuthController::class, 'updatePassword']);

    // Reader library & reading
    Route::get('/library', [LibraryController::class, 'index']);
    Route::post('/library/{book}', [LibraryController::class, 'toggle']);
    Route::get('/books/{book}/bookmarks', [BookmarkController::class, 'index']);
    Route::post('/books/{book}/bookmarks', [BookmarkController::class, 'store']);
    Route::delete('/bookmarks/{bookmark}', [BookmarkController::class, 'destroy']);
    Route::get('/books/{book}/read', [ReadingController::class, 'show']);
    Route::post('/reading/heartbeat', [ReadingController::class, 'heartbeat'])->middleware('throttle:heartbeat');

    // Reviews
    Route::post('/books/{book}/reviews', [ReviewController::class, 'store']);
    Route::delete('/reviews/{review}', [ReviewController::class, 'destroy']);

    // Billing
    Route::get('/subscriptions/current', [SubscriptionController::class, 'current']);
    Route::post('/subscriptions/checkout', [SubscriptionController::class, 'checkout'])->middleware('throttle:checkout');
    Route::post('/subscriptions/{subscription}/cancel', [SubscriptionController::class, 'cancel']);
    Route::get('/payments', [SubscriptionController::class, 'payments']);
    Route::post('/payments/{reference}/confirm', [SubscriptionController::class, 'confirm']);

    /*
    |----------------------------------------------------------------------
    | Author area
    |----------------------------------------------------------------------
    */
    Route::middleware('role:author')->prefix('author')->group(function () {
        Route::get('/dashboard', [AuthorDashboardController::class, 'index']);
        Route::get('/earnings', [AuthorDashboardController::class, 'earnings']);
        Route::get('/payouts', [AuthorDashboardController::class, 'payouts']);

        Route::get('/profile', [AuthorProfileController::class, 'show']);
        Route::put('/profile', [AuthorProfileController::class, 'update']);

        Route::get('/books', [AuthorBookController::class, 'index']);
        Route::post('/books', [AuthorBookController::class, 'store']);
        Route::get('/books/{book}', [AuthorBookController::class, 'show']);
        Route::post('/books/{book}', [AuthorBookController::class, 'update']);
        Route::post('/books/{book}/submit', [AuthorBookController::class, 'submit']);
        Route::delete('/books/{book}', [AuthorBookController::class, 'destroy']);
        Route::get('/books/{book}/stats', [AuthorBookController::class, 'stats']);
    });

    /*
    |----------------------------------------------------------------------
    | Administration
    |----------------------------------------------------------------------
    */
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminDashboardController::class, 'index']);
        Route::get('/settings', [AdminDashboardController::class, 'settings']);
        Route::put('/settings', [AdminDashboardController::class, 'updateSettings']);

        Route::get('/users', [AdminUserController::class, 'index']);
        Route::patch('/users/{user}', [AdminUserController::class, 'update']);

        Route::get('/books', [AdminBookController::class, 'index']);
        Route::get('/books/{book}', [AdminBookController::class, 'show']);
        Route::post('/books/{book}/approve', [AdminBookController::class, 'approve']);
        Route::post('/books/{book}/reject', [AdminBookController::class, 'reject']);
        Route::post('/books/{book}/unpublish', [AdminBookController::class, 'unpublish']);
        Route::patch('/books/{book}/feature', [AdminBookController::class, 'feature']);

        Route::get('/categories', [AdminCategoryController::class, 'index']);
        Route::post('/categories', [AdminCategoryController::class, 'store']);
        Route::patch('/categories/{category}', [AdminCategoryController::class, 'update']);
        Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy']);

        Route::get('/payments', [AdminPaymentController::class, 'index']);
        Route::get('/subscriptions', [AdminPaymentController::class, 'subscriptions']);

        Route::get('/earnings', [AdminEarningsController::class, 'overview']);
        Route::post('/earnings/calculate', [AdminEarningsController::class, 'calculate']);
        Route::get('/earnings/rows', [AdminEarningsController::class, 'earnings']);
        Route::get('/payouts', [AdminEarningsController::class, 'payouts']);
        Route::post('/payouts/run', [AdminEarningsController::class, 'runPayouts']);
        Route::patch('/payouts/{payout}', [AdminEarningsController::class, 'updatePayout']);

        Route::get('/complaints', [AdminComplaintController::class, 'index']);
        Route::patch('/complaints/{complaint}', [AdminComplaintController::class, 'update']);

        Route::get('/reviews', [AdminReviewController::class, 'index']);
        Route::patch('/reviews/{review}', [AdminReviewController::class, 'update']);
    });
});
