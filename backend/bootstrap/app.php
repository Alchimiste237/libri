<?php

use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\OptionalSanctumAuth;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => EnsureRole::class,
        ]);

        // Behind a reverse proxy so $request->secure() and client IPs (rate
        // limiting, logs) reflect X-Forwarded-*. Default trusts Docker
        // private ranges (compose/Caddy); set TRUSTED_PROXIES=* on Railway
        // where only the platform proxy can reach the container.
        $middleware->trustProxies(at: env(
            'TRUSTED_PROXIES',
            '10.0.0.0/8,172.16.0.0/12,192.168.0.0/16',
        ));

        // Global API rate limit (per IP, Redis in production).
        $middleware->throttleApi();

        $middleware->append(SecurityHeaders::class);

        $middleware->appendToGroup('api', [
            SetLocale::class,
            OptionalSanctumAuth::class,
        ]);

        // First-party SPA: session cookies + CSRF for stateful domains.
        $middleware->statefulApi();

        $middleware->validateCsrfTokens(except: [
            'payments/webhook/*',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
