<?php

namespace Database\Seeders;

use App\Models\Book;
use App\Models\BookChapter;
use App\Models\Category;
use App\Models\CopyrightComplaint;
use App\Models\LibraryItem;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Plan;
use App\Models\ReadingActivity;
use App\Models\Review;
use App\Models\Subscription;
use App\Models\User;
use App\Services\EarningsService;
use App\Services\SettingsService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Demo catalogue and accounts are for local development only.
        if (app()->environment('production')) {
            $this->command?->warn('Production environment: demo seed data skipped. Use php artisan libri:create-admin to create the first administrator.');

            return;
        }

        $settings = app(SettingsService::class);
        $settings->set('platform_name', 'Libri');
        $settings->set('author_pool_share', '0.60');
        $settings->set('processing_fee_percent', '2.5');
        $settings->set('min_payout_xaf', '5000');
        $settings->set('preview_chapters', '1');

        $this->seedUsers();
        $this->seedCatalogue();
        $this->seedSubscriptions();
        $this->seedReadingActivity();
        $this->seedReviewsAndLibrary();
        $this->seedEarnings();
    }

    private function seedUsers(): void
    {
        User::create([
            'name' => 'Admin Libri',
            'email' => 'admin@libri.test',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);

        $ada = User::create([
            'name' => 'Ada Nkemdirim',
            'email' => 'ada@libri.test',
            'password' => Hash::make('password'),
            'role' => 'author',
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);
        AuthorProfileSeeder::create($ada, [
            'pen_name' => 'Ada Nkemdirim',
            'bio' => 'Novelist and short-story writer from Buea. Writes about memory, family and the sea.',
            'payout_method' => 'mobile_money',
            'payout_provider' => 'MTN Mobile Money',
            'payout_account_name' => 'Ada Nkemdirim',
            'payout_account_number' => '677123456',
        ]);

        $moussa = User::create([
            'name' => 'Moussa Diallo',
            'email' => 'moussa@libri.test',
            'password' => Hash::make('password'),
            'role' => 'author',
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);
        AuthorProfileSeeder::create($moussa, [
            'pen_name' => 'Moussa Diallo',
            'bio' => 'Teacher and non-fiction author. Makes technology and history approachable for everyday readers.',
        ]);

        $claire = User::create([
            'name' => 'Claire Mbarga',
            'email' => 'claire@libri.test',
            'password' => Hash::make('password'),
            'role' => 'author',
            'status' => 'active',
            'locale' => 'fr',
            'email_verified_at' => now(),
        ]);
        AuthorProfileSeeder::create($claire, [
            'pen_name' => 'Claire Mbarga',
            'bio' => 'Autrice et consultante en gestion. Écrit sur les entreprises qui grandissent loin des grandes capitales.',
            'payout_method' => 'bank',
            'payout_provider' => 'UBA Cameroon',
            'payout_account_name' => 'Claire Mbarga',
            'payout_account_number' => '1000234567890',
        ]);

        $amina = User::create([
            'name' => 'Amina Tchana',
            'email' => 'reader@libri.test',
            'password' => Hash::make('password'),
            'role' => 'reader',
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);

        $paul = User::create([
            'name' => 'Paul Etoundi',
            'email' => 'paul@libri.test',
            'password' => Hash::make('password'),
            'role' => 'reader',
            'status' => 'active',
            'locale' => 'fr',
            'email_verified_at' => now(),
        ]);

        User::create([
            'name' => 'Sandra Nfor',
            'email' => 'sandra@libri.test',
            'password' => Hash::make('password'),
            'role' => 'reader',
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);

        $nadia = User::create([
            'name' => 'Nadia Fotso',
            'email' => 'nadia@libri.test',
            'password' => Hash::make('password'),
            'role' => 'reader',
            'status' => 'active',
            'locale' => 'fr',
            'email_verified_at' => now(),
        ]);

        cache()->forever('demo_seed_readers', [$amina->id, $paul->id, $nadia->id]);
    }

    private function seedCatalogue(): void
    {
        $categories = collect([
            ['fiction', 'Fiction', 'Romans', 1],
            ['education', 'Education', 'Éducation', 2],
            ['business', 'Business', 'Affaires', 3],
            ['technology', 'Technology', 'Technologie', 4],
            ['history', 'History & Culture', 'Histoire & Culture', 5],
            ['children', "Children's Books", 'Jeunesse', 6],
            ['personal-development', 'Personal Development', 'Développement personnel', 7],
            ['science', 'Science', 'Science', 8],
            ['poetry', 'Poetry', 'Poésie', 9],
        ])->mapWithKeys(fn ($row) => [$row[0] => Category::create([
            'slug' => $row[0],
            'name_en' => $row[1],
            'name_fr' => $row[2],
            'sort_order' => $row[3],
        ])]);

        Plan::create([
            'code' => 'monthly',
            'name_en' => 'Monthly access',
            'name_fr' => 'Accès mensuel',
            'interval' => 'month',
            'interval_days' => 30,
            'price_xaf' => 3000,
            'price_usd' => 4.99,
            'price_eur' => 4.59,
            'is_active' => true,
            'sort_order' => 1,
        ]);

        Plan::create([
            'code' => 'yearly',
            'name_en' => 'Yearly access',
            'name_fr' => 'Accès annuel',
            'interval' => 'year',
            'interval_days' => 365,
            'price_xaf' => 30000,
            'price_usd' => 49.99,
            'price_eur' => 45.99,
            'is_active' => true,
            'sort_order' => 2,
        ]);

        cache()->forever('demo_seed_categories', $categories->map->id->all());

        $authors = User::where('role', 'author')->get()->keyBy('email');
        $ada = $authors['ada@libri.test'];
        $moussa = $authors['moussa@libri.test'];
        $claire = $authors['claire@libri.test'];

        $this->makeBook($ada, $categories['fiction'], [
            'title' => 'The Lantern Keeper',
            'language' => 'en',
            'description' => 'A novel about memory, grief and the small rituals that hold a coastal town together. When the last keeper of the Limbe lighthouse dies, his granddaughter finds a box of letters that were never sent.',
            'theme' => 'the stories we inherit',
            'protagonist' => 'Ateh',
            'place' => 'Limbe',
            'offset' => 0,
            'isbn' => '978-9956-1001-1',
            'views' => 412,
            'featured' => true,
            'published_days_ago' => 42,
        ]);

        $this->makeBook($claire, $categories['fiction'], [
            'title' => 'Les Racines du Fleuve',
            'language' => 'fr',
            'description' => 'Un roman sur une famille de pêcheurs, la montée des eaux et les liens qui résistent malgré tout. Ngo Bell revient à Yabassi pour vendre la maison de son père, et découvre que rien n’y a été rangé.',
            'theme' => 'les promesses faites aux ancêtres',
            'protagonist' => 'Ngo Bell',
            'place' => 'Yabassi',
            'offset' => 3,
            'isbn' => '978-9956-1002-8',
            'views' => 268,
            'featured' => true,
            'published_days_ago' => 30,
        ]);

        $this->makeBook($moussa, $categories['technology'], [
            'title' => 'Practical Digital Skills for Cameroon',
            'language' => 'en',
            'description' => 'A hands-on guide to email, online forms, digital payments and staying safe online — written for readers who want results with limited data and a small phone screen.',
            'theme' => 'learning with limited data',
            'protagonist' => 'Frida',
            'place' => 'Douala',
            'offset' => 1,
            'isbn' => '978-9956-1003-5',
            'views' => 331,
            'published_days_ago' => 24,
        ]);

        $this->makeBook($claire, $categories['business'], [
            'title' => 'Entreprendre à Douala',
            'language' => 'fr',
            'description' => 'Un guide pratique pour lancer une petite entreprise : trouver ses premiers clients, fixer ses prix, tenir ses comptes et grandir sans perdre le contrôle.',
            'theme' => 'les premiers clients',
            'protagonist' => 'Bertrand',
            'place' => 'Douala',
            'offset' => 5,
            'isbn' => '978-9956-1004-2',
            'views' => 187,
            'published_days_ago' => 18,
        ]);

        $this->makeBook($ada, $categories['children'], [
            'title' => 'Stories for Little Stars',
            'language' => 'en',
            'description' => 'Five gentle bedtime stories from Bamenda: a lost goat, a kind moon, and children who are braver than they think.',
            'theme' => 'a lost goat and a kind moon',
            'protagonist' => 'Nini',
            'place' => 'Bamenda',
            'offset' => 2,
            'isbn' => '978-9956-1005-9',
            'views' => 204,
            'published_days_ago' => 12,
        ]);

        $this->makeBook($moussa, $categories['history'], [
            'title' => 'A Short History of the Grassfields',
            'language' => 'en',
            'description' => 'A readable introduction to the kingdoms, trade routes and oral traditions of the Grassfields, told through the names of old roads and the families who still remember them.',
            'theme' => 'the names of old roads',
            'protagonist' => 'the archivist',
            'place' => 'Bafut',
            'offset' => 4,
            'isbn' => '978-9956-1006-6',
            'views' => 156,
            'featured' => true,
            'published_days_ago' => 60,
        ]);

        $this->makeBook($ada, $categories['technology'], [
            'title' => 'The Quiet Algorithm',
            'language' => 'en',
            'description' => 'What recommendation systems know about us, and why small choices can shape what a whole town reads.',
            'theme' => 'the habits of machines',
            'protagonist' => 'Sama',
            'place' => 'Molyko',
            'offset' => 6,
            'status' => 'pending',
            'views' => 0,
            'submitted_days_ago' => 2,
        ]);

        $this->makeBook($moussa, $categories['business'], [
            'title' => 'Marketing Your First Book',
            'language' => 'en',
            'description' => 'A short, practical playbook for independent authors: your first 100 readers, honest blurbs, and building a launch list without an ad budget.',
            'theme' => 'the first hundred readers',
            'protagonist' => 'the author',
            'place' => 'Buea',
            'offset' => 7,
            'status' => 'draft',
            'views' => 0,
        ]);

        $this->makeBook($claire, $categories['personal-development'], [
            'title' => 'Le Temps des Décisions',
            'language' => 'fr',
            'description' => 'Un essai sur les choix qui déplacent une vie, et sur ce que l’on gagne en acceptant de ne pas tout contrôler.',
            'theme' => 'les choix qui déplacent une vie',
            'protagonist' => 'Rose',
            'place' => 'Yaoundé',
            'offset' => 1,
            'status' => 'rejected',
            'rejection_reason' => 'The uploaded PDF contains scanned pages without readable text. Please re-upload a text-based PDF or EPUB.',
            'views' => 0,
            'submitted_days_ago' => 5,
        ]);

        CopyrightComplaint::create([
            'book_id' => Book::where('slug', 'a-short-history-of-the-grassfields')->value('id'),
            'reporter_name' => 'Heritage Rights Desk',
            'reporter_email' => 'rights@example.com',
            'claim' => 'Chapter 2 appears to reproduce a 1998 museum booklet without attribution or permission. Requesting review and, if confirmed, takedown.',
            'status' => 'open',
        ]);
    }

    private function makeBook(User $author, Category $category, array $meta): Book
    {
        $status = $meta['status'] ?? 'published';
        $publishedAt = $status === 'published'
            ? now()->subDays($meta['published_days_ago'] ?? 10)
            : null;

        $book = Book::create([
            'author_id' => $author->id,
            'category_id' => $category->id,
            'title' => $meta['title'],
            'slug' => Str::slug($meta['title']),
            'description' => $meta['description'],
            'language' => $meta['language'],
            'file_format' => 'epub',
            'isbn' => $meta['isbn'] ?? null,
            'published_on' => $publishedAt?->toDateString(),
            'status' => $status,
            'is_featured' => $meta['featured'] ?? false,
            'copyright_declared' => true,
            'preview_chapters' => 1,
            'view_count' => $meta['views'] ?? 0,
            'submitted_at' => in_array($status, ['published', 'pending', 'rejected'], true)
                ? now()->subDays($meta['submitted_days_ago'] ?? $meta['published_days_ago'] ?? 3)
                : null,
            'published_at' => $publishedAt,
            'rejection_reason' => $meta['rejection_reason'] ?? null,
        ]);

        $chapters = DemoContent::chapters(
            $meta['language'],
            $meta['protagonist'],
            $meta['place'],
            $meta['theme'],
            $meta['offset']
        );

        $wordCount = 0;

        foreach ($chapters as $index => $chapter) {
            $content = BookChapter::normalizeText($chapter['content']);
            $words = BookChapter::countWords($content);
            $wordCount += $words;

            BookChapter::create([
                'book_id' => $book->id,
                'position' => $index + 1,
                'title' => $chapter['title'],
                'content' => $content,
                'word_count' => $words,
            ]);
        }

        $book->update(['word_count' => $wordCount, 'page_count' => count($chapters)]);

        return $book;
    }

    private function seedSubscriptions(): void
    {
        $readers = User::whereIn('id', cache('demo_seed_readers'))->get()->keyBy('email');
        $monthly = Plan::where('code', 'monthly')->firstOrFail();
        $yearly = Plan::where('code', 'yearly')->firstOrFail();

        // Amina: active monthly plan, paid twice.
        $amina = $readers['reader@libri.test'];
        $aminaSub = Subscription::create([
            'user_id' => $amina->id,
            'plan_id' => $monthly->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'payment_provider' => 'sandbox',
            'started_at' => now()->subDays(40),
            'current_period_start' => now()->subDays(10),
            'current_period_end' => now()->addDays(20),
            'auto_renew' => true,
        ]);

        $this->makePayment($amina, $monthly, $aminaSub, 3000, now()->subMonthNoOverflow()->setDay(15));
        $this->makePayment($amina, $monthly, $aminaSub, 3000, now()->subDays(10));

        // Paul: yearly plan, paid last month.
        $paul = $readers['paul@libri.test'];
        $paulSub = Subscription::create([
            'user_id' => $paul->id,
            'plan_id' => $yearly->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 30000,
            'payment_provider' => 'sandbox',
            'started_at' => now()->subMonthNoOverflow()->setDay(10),
            'current_period_start' => now()->subMonthNoOverflow()->setDay(10),
            'current_period_end' => now()->addDays(300),
            'auto_renew' => false,
        ]);

        $this->makePayment($paul, $yearly, $paulSub, 30000, now()->subMonthNoOverflow()->setDay(10));

        // Nadia: monthly plan, paid this month.
        $nadia = $readers['nadia@libri.test'];
        $nadiaSub = Subscription::create([
            'user_id' => $nadia->id,
            'plan_id' => $monthly->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'payment_provider' => 'sandbox',
            'started_at' => now()->subDays(6),
            'current_period_start' => now()->subDays(6),
            'current_period_end' => now()->addDays(24),
            'auto_renew' => true,
        ]);

        $this->makePayment($nadia, $monthly, $nadiaSub, 3000, now()->subDays(6));
    }

    private function makePayment(User $user, Plan $plan, Subscription $subscription, float $amount, $paidAt): void
    {
        $fee = round($amount * 0.025, 2);

        Payment::create([
            'reference' => 'PAY-'.strtoupper(Str::random(8)),
            'user_id' => $user->id,
            'subscription_id' => $subscription->id,
            'plan_id' => $plan->id,
            'amount' => $amount,
            'currency' => 'XAF',
            'fee_amount' => $fee,
            'net_amount_xaf' => round($amount - $fee, 2),
            'provider' => 'sandbox',
            'provider_reference' => 'SBX-'.strtoupper(Str::random(10)),
            'method' => $user->id % 2 === 0 ? 'card' : 'mobile_money',
            'phone' => '677'.random_int(100000, 999999),
            'status' => 'succeeded',
            'paid_at' => $paidAt,
        ]);
    }

    private function seedReadingActivity(): void
    {
        $readers = User::whereIn('id', cache('demo_seed_readers'))->get()->keyBy('email');
        $authors = User::where('role', 'author')->get()->keyBy('email');

        $bookIdsByAuthor = [
            'ada@libri.test' => Book::where('author_id', $authors['ada@libri.test']->id)->published()->pluck('id')->all(),
            'claire@libri.test' => Book::where('author_id', $authors['claire@libri.test']->id)->published()->pluck('id')->all(),
            'moussa@libri.test' => Book::where('author_id', $authors['moussa@libri.test']->id)->published()->pluck('id')->all(),
        ];

        $groups = [
            'ada@libri.test' => ['reader@libri.test', 'paul@libri.test', 'nadia@libri.test'],
            'claire@libri.test' => ['reader@libri.test', 'paul@libri.test'],
            'moussa@libri.test' => ['reader@libri.test'],
        ];

        $lastMonth = now()->subMonthNoOverflow();

        foreach ($groups as $authorEmail => $readerEmails) {
            $author = $authors[$authorEmail];
            $books = $bookIdsByAuthor[$authorEmail];

            foreach ($readerEmails as $readerEmail) {
                $reader = $readers[$readerEmail];

                for ($day = 2; $day <= 21; $day++) {
                    foreach ($books as $bookId) {
                        $this->recordActivity($reader, $author, $bookId, $lastMonth->copy()->setDay($day), 1800);
                    }
                }

                for ($day = 1; $day <= max(1, now()->day - 1); $day++) {
                    foreach ($books as $bookId) {
                        $this->recordActivity($reader, $author, $bookId, now()->startOfMonth()->setDay($day), 900);
                    }
                }
            }
        }
    }

    private function recordActivity(User $reader, User $author, int $bookId, $date, int $seconds): void
    {
        ReadingActivity::updateOrCreate(
            [
                'user_id' => $reader->id,
                'book_id' => $bookId,
                'activity_date' => $date->toDateString(),
            ],
            [
                'author_id' => $author->id,
                'seconds' => $seconds,
            ]
        );
    }

    private function seedReviewsAndLibrary(): void
    {
        $users = User::whereIn('email', ['reader@libri.test', 'paul@libri.test', 'nadia@libri.test'])->get()->keyBy('email');

        $reviews = [
            ['reader@libri.test', 'the-lantern-keeper', 5, 'A gentle, beautifully observed novel. I read the last chapter twice.'],
            ['paul@libri.test', 'the-lantern-keeper', 4, 'Une histoire forte, surtout la deuxième partie.'],
            ['nadia@libri.test', 'practical-digital-skills-for-cameroon', 5, 'Enfin un guide qui parle de téléphones simples et de petites connexions.'],
            ['reader@libri.test', 'entreprendre-a-douala', 4, 'Very practical about pricing. I used the worksheet for my own shop.'],
            ['paul@libri.test', 'a-short-history-of-the-grassfields', 5, 'J’ai appris des choses sur ma propre région.'],
            ['reader@libri.test', 'stories-for-little-stars', 4, 'My niece asks for the moon story every night.'],
        ];

        foreach ($reviews as [$email, $slug, $rating, $comment]) {
            $book = Book::where('slug', $slug)->first();

            if ($book && isset($users[$email])) {
                Review::create([
                    'user_id' => $users[$email]->id,
                    'book_id' => $book->id,
                    'rating' => $rating,
                    'comment' => $comment,
                ]);
            }
        }

        $amina = $users['reader@libri.test'];

        foreach (['the-lantern-keeper', 'les-racines-du-fleuve'] as $slug) {
            $book = Book::where('slug', $slug)->first();

            if ($book) {
                LibraryItem::firstOrCreate(['user_id' => $amina->id, 'book_id' => $book->id]);
            }
        }
    }

    private function seedEarnings(): void
    {
        $period = now()->subMonthNoOverflow()->format('Y-m');
        $earnings = app(EarningsService::class);

        $earnings->calculate($period);
        $result = $earnings->runPayouts($period);

        // One paid historical payout, one still pending for the admin queue.
        $ada = User::where('email', 'ada@libri.test')->first();
        $adaPayout = $result['created']->firstWhere('author_id', $ada?->id);

        if ($adaPayout) {
            $earnings->markPayoutPaid($adaPayout);
        }

        $pending = Payout::where('status', 'pending')->first();

        if ($pending) {
            $pending->update(['notes' => 'Awaiting Mobile Money confirmation from the provider.']);
        }
    }
}
