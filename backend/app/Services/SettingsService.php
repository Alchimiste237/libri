<?php

namespace App\Services;

use App\Models\PlatformSetting;

class SettingsService
{
    /**
     * Values used until an administrator overrides them in the platform settings.
     *
     * @return array<string, string>
     */
    public function defaults(): array
    {
        return [
            'platform_name' => 'Libri',
            'author_pool_share' => (string) config('platform.author_pool_share', 0.60),
            'processing_fee_percent' => (string) config('platform.processing_fee_percent', 2.5),
            'min_payout_xaf' => (string) config('platform.payouts.min_amount_xaf', 10000),
            'preview_chapters' => (string) env('PLATFORM_PREVIEW_CHAPTERS', 1),
            'support_email' => (string) config('platform.support_email', 'support@libri.cm'),
            'copyright_policy' => 'Report infringing publications to rights@libri.cm. Verified claims are reviewed within 5 working days and infringing books are removed from the catalogue while the dispute is open.',
        ];
    }

    public function get(string $key, mixed $fallback = null): mixed
    {
        $value = PlatformSetting::where('key', $key)->value('value');

        return $value ?? $fallback ?? $this->defaults()[$key] ?? null;
    }

    public function float(string $key): float
    {
        return (float) $this->get($key);
    }

    public function int(string $key): int
    {
        return (int) $this->get($key);
    }

    public function set(string $key, mixed $value): void
    {
        PlatformSetting::updateOrCreate(['key' => $key], ['value' => is_string($value) ? $value : (string) $value]);
    }

    /**
     * @return array<string, string|null>
     */
    public function all(): array
    {
        $stored = PlatformSetting::pluck('value', 'key')->all();

        return array_merge($this->defaults(), $stored);
    }
}
